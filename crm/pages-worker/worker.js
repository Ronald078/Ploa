// Serviço de páginas do Ploa (Cloudflare Worker + KV), sem modelos de demo.
// Publica as páginas modeladas no minerador de anúncios com link próprio, na conta Cloudflare da empresa.
// GET  /p/:slug            → página publicada (sem scripts, noindex)
// GET  /api/ping           → confere a senha de publicação (Bearer)
// PUT  /api/pages/:slug    → grava/atualiza { html, title } (Bearer)
// DELETE /api/pages/:slug  → remove (Bearer)

const SLUG = /^[a-z0-9-]{1,80}$/;
const MAX_HTML = 2 * 1024 * 1024;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

function sameText(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function ownerOf(request, env) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return token.length >= 32 && sameText(token, env.DEMOS_TOKEN || '') ? 'master' : null;
}

// Usado também pelo serviço de demos do dono (worker.js de demos importa esta função).
export async function handlePages(request, env, url, caller = ownerOf) {
  // Link curto: /nome-da-pagina (também aceita o antigo /p/nome).
  const page = /^\/(?:p\/)?([^/]+)$/.exec(url.pathname);
  if (request.method === 'GET' && page && SLUG.test(page[1])) {
    const html = await env.DEMOS.get(`page:${page[1]}`);
    if (!html && !url.pathname.startsWith('/p/')) return null; // pode ser um demo
    if (!html) return new Response('Página não encontrada.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' } });
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'public, max-age=60',
      'content-security-policy': "default-src 'none'; img-src data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'",
      'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' } });
  }
  const api = /^\/api\/pages\/([^/]+)$/.exec(url.pathname);
  if (!api) return null;
  if (!SLUG.test(api[1])) return json(400, { erro: 'Identificador inválido.' });
  const who = await caller(request, env);
  if (!who) return json(401, { erro: 'Não autorizado.' });
  if (request.method === 'PUT') {
    const body = await request.json().catch(() => null);
    const html = typeof body?.html === 'string' ? body.html : '';
    if (!html || html.length > MAX_HTML) return json(400, { erro: 'Página vazia ou grande demais.' });
    if (await env.DEMOS.get(`demo:${api[1]}`)) return json(409, { erro: 'Esse nome já é usado por um demo. Escolha outro.' });
    await env.DEMOS.put(`page:${api[1]}`, html);
    return json(200, { ok: true, url: `${url.origin}/${api[1]}` });
  }
  if (request.method === 'DELETE') { await env.DEMOS.delete(`page:${api[1]}`); return json(200, { ok: true }); }
  return json(405, { erro: 'Método não permitido.' });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/ping') return (await ownerOf(request, env)) ? json(200, { ok: true }) : json(401, { erro: 'Não autorizado.' });
    const pages = await handlePages(request, env, url);
    if (pages) return pages;
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
    return new Response('Não encontrado.', { status: 404 });
  },
};
