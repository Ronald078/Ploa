'use strict';
// Entrada de referências sem depender da API da Meta (funciona para anúncios do Brasil):
// - link da Biblioteca de Anúncios: cadastra o anúncio pelo id (a prévia oficial é lida depois);
// - link de post/reel do Instagram ou de qualquer site: lê só a página pública (sem login, sem cookies)
//   e aproveita título, texto, imagem/vídeo de capa e o próprio site como oferta;
// - print ou vídeo enviado do celular: cria a referência direto com a mídia.
const dns = require('node:dns/promises');
const { publicIp } = require('./creative-offer-url');

const PAGE_LIMIT = 1.5 * 1024 * 1024, MEDIA_LIMIT = 20 * 1024 * 1024;
const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));

function classify(raw) {
  let url;
  try { url = new URL(String(raw || '').trim()); } catch { throw fail('Cole um link completo, começando com https://'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw fail('Use um link http ou https.');
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\.|^pt-br\./, '');
  if (host === 'facebook.com' && url.pathname.startsWith('/ads/library')) {
    const id = url.searchParams.get('id');
    if (!/^\d{5,25}$/.test(id || '')) throw fail('Esse link da Biblioteca de Anúncios não tem o número do anúncio. Abra o anúncio e copie o link dele.');
    return { kind: 'meta_library', url, id };
  }
  if (host === 'instagram.com' && /^\/(?:[^/]+\/)?(p|reel|reels|tv)\/[A-Za-z0-9_-]+/.test(url.pathname)) return { kind: 'instagram', url };
  return { kind: 'site', url };
}

async function safeFetch(href, { accept = 'text/html', limit = PAGE_LIMIT, fetcher = fetch, lookup = dns.lookup, signal } = {}) {
  let current = new URL(href);
  for (let hop = 0; hop < 5; hop++) {
    if (!['https:', 'http:'].includes(current.protocol)) throw fail('O link redirecionou para um endereço não permitido.');
    let addresses;
    try { addresses = await lookup(current.hostname.replace(/^\[|\]$/g, ''), { all: true, verbatim: true }); } catch { throw fail('Não encontrei esse endereço. Confira o link.'); }
    if (!addresses.length || addresses.some((a) => !publicIp(a.address))) throw fail('O link aponta para uma rede privada e não pode ser lido.');
    const response = await fetcher(current.href, { redirect: 'manual', signal: signal || AbortSignal.timeout(20000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', Accept: accept, 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8' } });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const next = response.headers.get('location');
      if (!next) throw fail('O link redirecionou sem destino.');
      current = new URL(next, current);
      continue;
    }
    if (!response.ok) throw fail(`A página não liberou a leitura pública (HTTP ${response.status}).`);
    const length = Number(response.headers.get('content-length') || 0);
    if (length > limit) throw fail('O arquivo é grande demais para importar.');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > limit) throw fail('O arquivo é grande demais para importar.');
    return { url: current.href, type: response.headers.get('content-type') || '', bytes };
  }
  throw fail('O link redirecionou vezes demais.');
}

function meta(html, name) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name.replace(/:/g, '\\:')}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name.replace(/:/g, '\\:')}["']`, 'i');
  const m = re.exec(html);
  return decode(m?.[1] ?? m?.[2] ?? '').trim();
}

function readPublicPage(html) {
  const text = String(html).slice(0, PAGE_LIMIT);
  const title = meta(text, 'og:title') || decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(text)?.[1] || '').trim();
  const description = meta(text, 'og:description') || meta(text, 'description');
  const image = meta(text, 'og:image') || meta(text, 'og:image:url') || meta(text, 'twitter:image');
  const video = meta(text, 'og:video') || meta(text, 'og:video:url') || meta(text, 'og:video:secure_url');
  const site = meta(text, 'og:site_name');
  return { title, description, image, video, site, loginWall: /loginForm|"require_login":true|accounts\/login/i.test(text) && !description };
}

function createLinkImporter({ db, media, fetcher = fetch, lookup = dns.lookup }) {
  async function attach(adId, href) {
    if (!href) return false;
    try {
      const file = await safeFetch(href, { accept: 'image/*,video/*', limit: MEDIA_LIMIT, fetcher, lookup });
      if (!/^(image|video)\//i.test(file.type)) return false;
      media.add(adId, file.bytes.toString('base64'));
      return true;
    } catch { return false; }
  }

  async function importLink(body = {}) {
    const niche = String(body.niche || '').trim().slice(0, 90) || 'Sem nicho';
    const country = ['BR','PT','ES','US','MX','AR','CO','CL','PE','GB','CA','AU','FR','IT','DE'].includes(body.country) ? body.country : 'BR';
    const target = classify(body.url);
    if (target.kind === 'meta_library') {
      const ad = db.upsert({ source: 'import', externalId: target.id, referenceUrl: `https://www.facebook.com/ads/library/?id=${target.id}`,
        snapshotUrl: `https://www.facebook.com/ads/archive/render_ad/?id=${target.id}`, title: body.title || `Anúncio ${target.id}`,
        advertiser: body.advertiser || 'Não informado', body: body.text || '', niche, country, status: 'active', activeAds: body.activeAds });
      return { ad: db.detail(ad.id), kind: target.kind, media: 0, note: 'Anúncio da Biblioteca cadastrado. Se a prévia pública não carregar, envie um print ou vídeo dele.' };
    }
    const page = await safeFetch(target.url.href, { fetcher, lookup });
    if (!/html/i.test(page.type)) throw fail('Esse link não abre uma página. Envie o print ou o vídeo do anúncio.');
    const info = readPublicPage(page.bytes.toString('utf8'));
    if (target.kind === 'instagram' && (info.loginWall || (!info.description && !info.image))) {
      throw fail('O Instagram pediu login para mostrar esse post. Salve o print ou o vídeo no celular e envie pelo botão "Enviar print ou vídeo".', 422);
    }
    const advertiser = body.advertiser || (target.kind === 'instagram' ? (/^([^:•(]+?)(?:\s+on Instagram|\s+no Instagram|:)/i.exec(info.title)?.[1] || info.title).trim() : info.site || target.url.hostname.replace(/^www\./, ''));
    const ad = db.upsert({ source: 'import', referenceUrl: target.url.href, title: body.title || info.title || target.url.hostname,
      advertiser: advertiser || 'Não informado', body: body.text || info.description || '', niche, country,
      activeAds: body.activeAds, ...(target.kind === 'site' ? { offerUrl: target.url.href, offerSource: 'manual' } : {}) });
    let added = 0;
    if (await attach(ad.id, info.video)) added++;
    if (await attach(ad.id, info.image)) added++;
    return { ad: db.detail(ad.id), kind: target.kind, media: added,
      note: added ? 'Referência importada com a mídia da página.' : 'Referência importada. A página não liberou imagem ou vídeo; se quiser, envie o print ou o vídeo.' };
  }

  // Print ou vídeo do celular, sem precisar cadastrar o anúncio antes.
  function importUpload(body = {}) {
    if (typeof body.base64 !== 'string' || !body.base64) throw fail('Escolha um print ou vídeo.');
    const ad = db.upsert({ source: 'import', title: String(body.title || '').trim() || 'Referência enviada', advertiser: String(body.advertiser || '').trim() || 'Não informado',
      body: String(body.text || ''), niche: String(body.niche || '').trim() || 'Sem nicho', activeAds: body.activeAds, country: ['BR','PT','ES','US','MX','AR','CO','CL','PE','GB','CA','AU','FR','IT','DE'].includes(body.country) ? body.country : 'BR',
      externalId: 'upload-' + require('node:crypto').randomUUID(), offerUrl: body.offerUrl || '' });
    try { media.add(ad.id, body.base64); } catch (error) { db.db.prepare('DELETE FROM ads WHERE id=?').run(ad.id); throw fail(error.message); }
    return { ad: db.detail(ad.id), kind: 'upload', media: 1 };
  }

  return { importLink, importUpload, attach };
}

module.exports = { createLinkImporter, classify, readPublicPage, safeFetch };
