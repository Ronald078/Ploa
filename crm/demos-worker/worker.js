// Serviço público dos demos de site (Cloudflare Worker + KV).
// GET /demo/:slug          → página do demo (noindex)
// GET /api/ping            → confere um código de ativação (Bearer)
// PUT /api/demos/:slug     → grava/atualiza um demo (Bearer)
// DELETE /api/demos/:slug  → remove um demo (Bearer)
// Credenciais: DEMOS_TOKEN (dono) ou códigos de ativação por empresa guardados no KV como
// "token:<sha256>". Cada demo guarda quem o criou; outra empresa não consegue sobrescrevê-lo.
import demoSites from '../lib/demo-sites/index.js';

const SLUG = /^[a-z0-9-]{1,80}$/;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

function sameText(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Devolve a identidade do chamador ou null.
async function caller(request, env) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token.length < 32 || token.length > 128) return null;
  if (sameText(token, env.DEMOS_TOKEN || '')) return { owner: 'master', company: 'Ploa' };
  const hash = await sha256(token);
  const entry = await env.DEMOS.get(`token:${hash}`, 'json');
  return entry && !entry.revoked ? { owner: hash, company: entry.company || '' } : null;
}

function cleanDemo(slug, raw) {
  if (!raw || typeof raw !== 'object' || !demoSites.TEMPLATES[raw.template]) return null;
  const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  return {
    version: 1, template: raw.template, slug,
    locale: ['pt-BR', 'pt-PT', 'en-US', 'es-ES'].includes(raw.locale) ? raw.locale : 'pt-BR',
    name: text(raw.name, 80), city: text(raw.city, 80), address: text(raw.address, 160),
    phone: String(raw.phone || '').replace(/\D/g, '').slice(0, 15),
    instagram: /^https:\/\//.test(raw.instagram || '') ? text(raw.instagram, 160) : '',
    facebook: /^https:\/\//.test(raw.facebook || '') ? text(raw.facebook, 160) : '',
    style: text(raw.style, 20), updatedAt: new Date().toISOString(),
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const page = /^\/demo\/([^/]+)$/.exec(url.pathname);
    if (request.method === 'GET' && page && SLUG.test(page[1])) {
      const data = await env.DEMOS.get(`demo:${page[1]}`, 'json');
      if (!data) return new Response('Demonstração não encontrada.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' } });
      return new Response(demoSites.renderDemo(data), { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'public, max-age=60', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' } });
    }
    if (url.pathname === '/api/ping') {
      const who = await caller(request, env);
      return who ? json(200, { ok: true, company: who.company }) : json(401, { erro: 'Código de ativação inválido.' });
    }
    const api = /^\/api\/demos\/([^/]+)$/.exec(url.pathname);
    if (api) {
      if (!SLUG.test(api[1])) return json(400, { erro: 'Identificador inválido.' });
      const who = await caller(request, env);
      if (!who) return json(401, { erro: 'Não autorizado.' });
      const current = await env.DEMOS.get(`demo:${api[1]}`, 'json');
      if (current && current.owner && current.owner !== who.owner && who.owner !== 'master') return json(409, { erro: 'Este endereço já é usado por outra empresa.' });
      if (request.method === 'PUT') {
        const body = await request.json().catch(() => null);
        const demo = cleanDemo(api[1], body);
        if (!demo || !demo.name) return json(400, { erro: 'Dados do demo inválidos.' });
        demo.owner = current?.owner || who.owner;
        await env.DEMOS.put(`demo:${api[1]}`, JSON.stringify(demo));
        return json(200, { ok: true, url: `${url.origin}/demo/${api[1]}` });
      }
      if (request.method === 'DELETE') { await env.DEMOS.delete(`demo:${api[1]}`); return json(200, { ok: true }); }
      return json(405, { erro: 'Método não permitido.' });
    }
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
    return new Response('Não encontrado.', { status: 404 });
  },
};
