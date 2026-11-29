'use strict';
// Monta o serviço de demos na conta Cloudflare da própria empresa (nada passa pela conta do dono do Ploa).
// Com um token de API da pessoa: acha a conta, cria o KV, sobe o Worker com uma senha própria
// e liga o endereço workers.dev. O token de API não é guardado; só o endereço e a senha de publicação.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const API = 'https://api.cloudflare.com/client/v4';
const SCRIPT_DEFAULT = 'site-demonstracao';
const OWNER_BUNDLE = path.join(__dirname, '..', 'demos-worker', 'worker.bundle.js');
// Sem os modelos do dono (instalação de outra empresa), sobe o serviço só de páginas.
const PAGES_WORKER = path.join(__dirname, '..', 'pages-worker', 'worker.js');
const BUNDLE = fs.existsSync(OWNER_BUNDLE) ? OWNER_BUNDLE : PAGES_WORKER;

function fail(message, statusCode = 400) { return Object.assign(new Error(message), { statusCode }); }

function client(apiToken, fetcher) {
  return async function call(method, url, body, headers = {}) {
    let response;
    try {
      response = await fetcher(API + url, {
        method, redirect: 'error', signal: AbortSignal.timeout(30000),
        headers: { authorization: `Bearer ${apiToken}`, ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...headers },
        body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
      });
    } catch { throw fail('Não foi possível falar com a Cloudflare. Confira a internet e tente de novo.', 502); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      const code = data.errors?.[0]?.code;
      if (response.status === 401 || response.status === 403 || code === 10000 || code === 9109) {
        throw fail('A Cloudflare recusou o token. Crie o token com o modelo "Edit Cloudflare Workers" e cole de novo.', 400);
      }
      const err = fail('A Cloudflare não aceitou um dos passos: ' + (data.errors?.[0]?.message || `HTTP ${response.status}`), 502);
      err.cfStatus = response.status;
      throw err;
    }
    return data.result;
  };
}

async function setupCloudflareDemos({ apiToken, accountId = '', script: SCRIPT = SCRIPT_DEFAULT, fetch: fetcher = global.fetch, bundle = BUNDLE, wait = (ms) => new Promise((r) => setTimeout(r, ms)), pingTries = 12 }) {
  apiToken = String(apiToken || '').trim();
  if (!/^[A-Za-z0-9_.-]{30,200}$/.test(apiToken)) throw fail('Token da Cloudflare inválido. Copie o token inteiro que a Cloudflare mostrou.');
  const call = client(apiToken, fetcher);

  const accounts = await call('GET', '/accounts?per_page=50');
  const account = accountId ? accounts.find((a) => a.id === accountId) : accounts[0];
  if (!account) throw fail('Esse token não dá acesso a nenhuma conta da Cloudflare. Crie o token de novo com o modelo "Edit Cloudflare Workers".');
  const acc = `/accounts/${account.id}`;

  const namespaces = await call('GET', `${acc}/storage/kv/namespaces?per_page=100`);
  const kv = namespaces.find((n) => n.title === SCRIPT) || await call('POST', `${acc}/storage/kv/namespaces`, { title: SCRIPT });

  const secret = 'ploa_' + crypto.randomBytes(24).toString('hex');
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify({
    main_module: 'worker.js', compatibility_date: '2026-11-01',
    bindings: [{ type: 'kv_namespace', name: 'DEMOS', namespace_id: kv.id }, { type: 'secret_text', name: 'DEMOS_TOKEN', text: secret }],
  })], { type: 'application/json' }), 'metadata');
  form.append('worker.js', new Blob([fs.readFileSync(bundle)], { type: 'application/javascript+module' }), 'worker.js');
  await call('PUT', `${acc}/workers/scripts/${SCRIPT}`, form);

  let subdomain = null;
  try { subdomain = (await call('GET', `${acc}/workers/subdomain`))?.subdomain || null; } catch (error) { if (!error.cfStatus) throw error; }
  if (!subdomain) {
    const base = String(account.name || 'ploa').normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase().replace(/^-+|-+$/g, '').slice(0, 20) || 'ploa';
    subdomain = (await call('PUT', `${acc}/workers/subdomain`, { subdomain: `${base}-${crypto.randomBytes(3).toString('hex')}` })).subdomain;
  }
  await call('POST', `${acc}/workers/scripts/${SCRIPT}/subdomain`, { enabled: true, previews_enabled: false });

  const origin = `https://${SCRIPT}.${subdomain}.workers.dev`;
  // Endereço novo pode levar alguns segundos para responder.
  let live = false;
  for (let i = 0; i < pingTries && !live; i++) {
    const ping = await fetcher(origin + '/api/ping', { headers: { authorization: `Bearer ${secret}` }, redirect: 'error', signal: AbortSignal.timeout(10000) }).catch(() => null);
    live = Boolean(ping?.ok);
    if (!live) await wait(5000);
  }
  return { provider: 'cloudflare', origin, token: secret, accountId: account.id, live, configuredAt: new Date().toISOString() };
}

module.exports = { setupCloudflareDemos, BUNDLE, PAGES_WORKER };
