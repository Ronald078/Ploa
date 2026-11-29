'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { setupCloudflareDemos, BUNDLE } = require('../lib/cloudflare-demos');

const TOKEN = 'a'.repeat(40);
const ok = (result) => new Response(JSON.stringify({ success: true, result }), { status: 200 });

function fakeCloudflare({ subdomain = 'minhaempresa', namespaces = [] } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push([init.method || 'GET', url]);
    if (url.endsWith('/api/ping')) return new Response('{}', { status: init.headers.authorization.startsWith('Bearer ploa_') ? 200 : 401 });
    assert.equal(init.headers.authorization, 'Bearer ' + TOKEN);
    const u = url.replace('https://api.cloudflare.com/client/v4', '');
    if (u.startsWith('/accounts?')) return ok([{ id: 'acc1', name: 'Minha Empresa' }]);
    if (u.startsWith('/accounts/acc1/storage/kv/namespaces?')) return ok(namespaces);
    if (u === '/accounts/acc1/storage/kv/namespaces') return ok({ id: 'kv1', title: 'site-demonstracao' });
    if (u === '/accounts/acc1/workers/scripts/site-demonstracao' && init.method === 'PUT') {
      const meta = JSON.parse(await init.body.get('metadata').text());
      assert.deepEqual(meta.bindings.map((b) => b.name), ['DEMOS', 'DEMOS_TOKEN']);
      assert.equal(meta.bindings[0].namespace_id, namespaces[0]?.id || 'kv1');
      return ok({});
    }
    if (u === '/accounts/acc1/workers/subdomain' && init.method === 'GET') return subdomain ? ok({ subdomain }) : new Response(JSON.stringify({ success: false, errors: [{ code: 10007, message: 'not found' }] }), { status: 404 });
    if (u === '/accounts/acc1/workers/subdomain' && init.method === 'PUT') return ok({ subdomain: JSON.parse(init.body).subdomain });
    if (u === '/accounts/acc1/workers/scripts/site-demonstracao/subdomain') return ok({});
    throw new Error('rota inesperada ' + u);
  };
  return { fetch, calls };
}

test('o pacote do Worker existe para subir na conta da empresa', { skip: !fs.existsSync(BUNDLE) && 'modelos do dono não acompanham esta cópia' }, () => {
  assert.match(fs.readFileSync(BUNDLE, 'utf8'), /export\s*\{/);
});

test('monta o serviço na conta Cloudflare da própria empresa', async () => {
  const cf = fakeCloudflare();
  const service = await setupCloudflareDemos({ apiToken: TOKEN, fetch: cf.fetch, wait: async () => {} });
  assert.equal(service.origin, 'https://site-demonstracao.minhaempresa.workers.dev');
  assert.match(service.token, /^ploa_[0-9a-f]{48}$/);
  assert.equal(service.live, true);
  assert.equal(JSON.stringify(service).includes(TOKEN), false, 'token de API não fica salvo');
});

test('cria o subdomínio workers.dev quando a conta é nova e reaproveita o KV', async () => {
  const cf = fakeCloudflare({ subdomain: null, namespaces: [{ id: 'kvOld', title: 'site-demonstracao' }] });
  const service = await setupCloudflareDemos({ apiToken: TOKEN, fetch: cf.fetch, wait: async () => {} });
  assert.match(service.origin, /^https:\/\/site-demonstracao\.minha-empresa-[0-9a-f]{6}\.workers\.dev$/);
  assert.equal(cf.calls.some(([m, u]) => m === 'POST' && u.endsWith('/storage/kv/namespaces')), false);
});

test('token recusado vira mensagem clara', async () => {
  const fetch = async () => new Response(JSON.stringify({ success: false, errors: [{ code: 10000, message: 'Authentication error' }] }), { status: 403 });
  await assert.rejects(setupCloudflareDemos({ apiToken: TOKEN, fetch }), /Edit Cloudflare Workers/);
  await assert.rejects(setupCloudflareDemos({ apiToken: 'curto', fetch }), /inválido/);
});
