'use strict';
// Leitura da Biblioteca de Anúncios da Meta pelo site público (sem login), para o Brasil e outros países
// que a API oficial não cobre. Abre a página num Chrome oculto e lê só o TEXTO VISÍVEL (não os códigos
// internos da página, que mudam com frequência). Se a Meta mudar os textos da tela, devolve erro LAYOUT
// e o Ploa pausa a atualização em vez de gravar dados errados.
// Limite de páginas por hora para não sobrecarregar nem chamar atenção.
// Três camadas: (1) leitura pelos textos da tela; (2) se a tela mudar, a IA da própria empresa lê o texto
// visível e tira os anúncios; (3) os textos procurados vêm de um arquivo de regras atualizável (ad-library-rules).
const { DEFAULT_RULES } = require('./ad-library-rules');

const MONTHS = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11,
  feb: 1, apr: 3, may: 4, aug: 7, sep: 8, oct: 9, dec: 11 };
const fail = (message, code) => Object.assign(new Error(message), { code });

function libraryUrl({ query = '', country = 'BR', pageId = '' } = {}) {
  const u = new URL('https://www.facebook.com/ads/library/');
  u.searchParams.set('active_status', 'active'); u.searchParams.set('ad_type', 'all'); u.searchParams.set('country', country);
  u.searchParams.set('media_type', 'all');
  if (pageId) { u.searchParams.set('view_all_page_id', pageId); u.searchParams.set('search_type', 'page'); }
  else { u.searchParams.set('q', query); u.searchParams.set('search_type', 'keyword_unordered'); }
  return u.href;
}

// "~29.000 resultados", "109 resultados", "~1,2 mil resultados", "1 resultado"
function parseTotal(text, rules = DEFAULT_RULES) {
  let m = null;
  for (const source of rules.total) { m = new RegExp(source, 'i').exec(String(text || '')); if (m) break; }
  if (!m) return null;
  let n = Number(m[1].replace(/\./g, '').replace(',', '.'));
  if (m[2]) n = Math.round(n * 1000);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function parseStart(text, rules = DEFAULT_RULES) {
  const m = new RegExp('(?:' + rules.start + ')\\s+(\\d{1,2})\\s+(?:de\\s+)?([a-zç]{3})[a-zç.]*\\s+(?:de\\s+)?(\\d{4})', 'i').exec(String(text || '')) || /(?:Veiculação iniciada em|Started running on)\s+(\d{1,2})\s+(?:de\s+)?([a-zç]{3})[a-zç.]*\s+(?:de\s+)?(\d{4})/i.exec(String(text || ''));
  if (!m) return null;
  const month = MONTHS[m[2].toLowerCase()];
  return month === undefined ? null : new Date(Date.UTC(Number(m[3]), month, Number(m[1]))).toISOString();
}

// Converte o texto de um card no formato de referência do minerador.
function parseCard(card, rules = DEFAULT_RULES) {
  const text = String(card.text || '');
  const id = new RegExp('(?:' + rules.cardId + '):\\s*(\\d{5,25})', 'i').exec(text)?.[1];
  if (!id) return null;
  const lines = text.split('\n').map((l) => l.trim()).filter((l) => l && l !== '​');
  const sponsored = lines.findIndex((l) => new RegExp('^(?:' + rules.sponsored + ')$', 'i').test(l));
  const advertiser = sponsored > 0 ? lines[sponsored - 1] : '';
  const after = sponsored >= 0 ? lines.slice(sponsored + 1) : [];
  const stop = after.findIndex((l) => /^\d+:\d{2}\s*\/\s*\d+:\d{2}$/.test(l) || /^[A-Z0-9.-]+\.[A-Z]{2,}(\/.*)?$/.test(l) || /^HTTPS?:\/\//.test(l));
  const body = (stop >= 0 ? after.slice(0, stop) : after.slice(0, 12)).join('\n').slice(0, 4000);
  const versions = Number(new RegExp(rules.versions, 'i').exec(text)?.[1]) || (new RegExp(rules.multiVersions, 'i').test(text) ? 2 : 0);
  let offerUrl = '';
  for (const href of card.links || []) {
    try { const u = new URL(href); if (u.hostname === 'l.facebook.com') { offerUrl = new URL(u.searchParams.get('u')).href; break; } } catch {}
  }
  const pageId = (card.links || []).map((h) => /facebook\.com\/(\d{6,25})\/?$/.exec(h)?.[1]).find(Boolean) || '';
  return {
    externalId: id, advertiser: advertiser || 'Não informado', body, title: body.split('\n')[0].slice(0, 95) || `Anúncio ${id}`,
    deliveryStart: parseStart(text, rules), status: new RegExp('\\b(?:' + rules.active + ')\\b').test(text) ? 'active' : 'unknown', variants: versions,
    offerUrl, pageId, referenceUrl: `https://www.facebook.com/ads/library/?id=${id}`, image: card.image || '', video: card.video || '',
  };
}

// Executado dentro da página: separa cada card pelo "Identificação da biblioteca".
const EXTRACT = (cardId) => {
  const out = [], only = new RegExp('^(?:' + cardId + '):\\s*\\d+$'), any = new RegExp('(?:' + cardId + ')', 'g');
  const labels = [...document.querySelectorAll('div,span')].filter((el) => el.children.length === 0 && only.test((el.textContent || '').trim()));
  for (const label of labels) {
    let card = label;
    while (card.parentElement && ((card.parentElement.innerText || '').match(any) || []).length === 1) card = card.parentElement;
    const img = [...card.querySelectorAll('img')].find((i) => i.naturalWidth > 120 || i.width > 120);
    const video = card.querySelector('video');
    out.push({ text: card.innerText || '', links: [...card.querySelectorAll('a')].map((a) => a.href), image: img?.src || '', video: video?.poster || '' });
  }
  return { body: (document.body.innerText || '').slice(0, 20000), cards: out };
};

function createAdLibraryWeb({ launch, perHour = 20, now = () => Date.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), rules: getRules = () => DEFAULT_RULES, aiExtract = null, aiPerHour = 6 } = {}) {
  const opened = [], aiUsed = [];
  let browser = null;
  async function page() {
    if (!browser) browser = await launch();
    return browser.newPage();
  }
  function budget() {
    const hour = now() - 3600000;
    while (opened.length && opened[0] < hour) opened.shift();
    if (opened.length >= perHour) throw fail(`Limite de ${perHour} consultas por hora à Biblioteca atingido. Tente de novo mais tarde.`, 'RATE');
    opened.push(now());
  }
  // Identificação da página do anunciante: abre "Ver detalhes do anúncio" → "Sobre o anunciante" na própria
  // página de resultados (sem carregar outra página) e lê "Identificação: N".
  const PAGE_ID = async (libraryId, r) => {
    const sleep = (ms) => new Promise((res) => setTimeout(res, ms)), any = new RegExp('(?:' + r.cardId + ')', 'g');
    const label = [...document.querySelectorAll('div,span')].find((el) => el.children.length === 0 && (el.textContent || '').includes(libraryId) && new RegExp('(?:' + r.cardId + ')').test(el.textContent || ''));
    if (!label) return '';
    let card = label;
    while (card.parentElement && ((card.parentElement.innerText || '').match(any) || []).length === 1) card = card.parentElement;
    const open = [...card.querySelectorAll('div[role=button],a,span')].find((b) => new RegExp('(?:' + r.details + ')').test(b.innerText || ''));
    if (!open) return '';
    open.click(); await sleep(2500);
    const dialog = [...document.querySelectorAll('[role=dialog]')].pop();
    const about = dialog && [...dialog.querySelectorAll('div,span')].find((e) => e.children.length === 0 && new RegExp('^(?:' + r.about + ')$').test(e.textContent.trim()));
    if (about) { about.click(); await sleep(2000); }
    const id = new RegExp('(?:' + r.pageIdLabel + '):\\s*(\\d{6,25})').exec(dialog?.innerText || '')?.[1] || '';
    const close = dialog && [...dialog.querySelectorAll('div[role=button],[aria-label]')].find((b) => new RegExp('^(?:' + r.close + ')$').test((b.getAttribute('aria-label') || b.innerText || '').trim()));
    if (close) close.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(800);
    return id;
  };
  // Camada 2: a IA da empresa lê o texto visível quando os textos da tela não batem mais.
  async function rescue(body, kind) {
    if (!aiExtract || !String(body || '').trim()) return null;
    const hour = now() - 3600000; while (aiUsed.length && aiUsed[0] < hour) aiUsed.shift();
    if (aiUsed.length >= aiPerHour) return null;
    aiUsed.push(now());
    try {
      const out = await aiExtract(String(body).slice(0, 9000), kind);
      const total = Number(String(out?.total || '').replace(/\D/g, ''));
      const ads = (out?.ads || []).map((ad) => ({
        externalId: String(ad.libraryId || '').replace(/\D/g, ''), advertiser: String(ad.advertiser || '').slice(0, 120) || 'Não informado',
        body: String(ad.text || '').slice(0, 4000), title: String(ad.text || '').split('\n')[0].slice(0, 95), deliveryStart: parseStart(ad.startDate) || parseStart('Veiculação iniciada em ' + ad.startDate),
        status: 'active', variants: 0, offerUrl: /^https?:\/\//i.test(ad.link || '') ? ad.link : '', pageId: '', image: '', video: '',
      })).filter((ad) => /^\d{5,25}$/.test(ad.externalId)).map((ad) => ({ ...ad, title: ad.title || `Anúncio ${ad.externalId}`, referenceUrl: `https://www.facebook.com/ads/library/?id=${ad.externalId}` }));
      if (!ads.length && !Number.isFinite(total)) return null;
      if (kind === 'count' && !(total > 0) && !ads.length) return null;
      return { total: total > 0 ? total : ads.length, ads, viaAi: true };
    } catch { return null; }
  }
  async function read(url, { scrolls = 2, pageIds = 0, kind = 'search' } = {}) {
    budget();
    const rules = getRules();
    const noAds = new RegExp(rules.noAds, 'i');
    const tab = await page();
    try {
      await tab.setExtraHTTPHeaders({ 'Accept-Language': 'pt-BR,pt;q=0.9' });
      await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      // Espera aparecer o total de resultados (texto visível) ou desistir.
      const started = now();
      let data = null;
      while (now() - started < 25000) {
        // A página pode recarregar sozinha no começo (navegação interna): tenta de novo.
        try { data = await tab.evaluate(EXTRACT, rules.cardId); } catch { await wait(1000); continue; }
        if (parseTotal(data.body, rules) !== null || noAds.test(data.body)) break;
        await wait(1000);
      }
      for (let i = 0; i < scrolls && data; i++) { try { await tab.evaluate(() => window.scrollBy(0, document.body.scrollHeight)); await wait(1500); data = await tab.evaluate(EXTRACT, rules.cardId); } catch { break; } }
      const total = data ? parseTotal(data.body, rules) : null;
      const parsed = data ? data.cards.map((card) => parseCard(card, rules)).filter(Boolean) : [];
      // Tela diferente (sem total, ou com resultados mas nenhum card reconhecido): tenta a IA antes de desistir.
      if (data && !noAds.test(data.body) && (total === null || (kind === 'search' && total > 0 && !parsed.length))) {
        const saved = await rescue(data.body, kind);
        if (saved) return saved;
      }
      if (!data || (total === null && !noAds.test(data.body))) {
        throw fail('Não consegui ler a Biblioteca de Anúncios: a página mudou ou bloqueou o acesso. A atualização ficou pausada.', 'LAYOUT');
      }
      const ads = parsed;
      // Descobre a identificação da página dos principais anunciantes (um anúncio de cada).
      const seen = new Set();
      for (const ad of ads) {
        if (seen.size >= pageIds) break;
        if (seen.has(ad.advertiser)) continue;
        seen.add(ad.advertiser);
        try { ad.advertiserPageId = await tab.evaluate(PAGE_ID, ad.externalId, rules); } catch { ad.advertiserPageId = ''; }
      }
      for (const ad of ads) if (!ad.advertiserPageId) ad.advertiserPageId = ads.find((x) => x.advertiser === ad.advertiser && x.advertiserPageId)?.advertiserPageId || '';
      return { total: total || 0, ads };
    } finally { await tab.close().catch(() => {}); }
  }
  return {
    search: ({ query, country = 'BR', limit = 30, advertisers = 8 }) => read(libraryUrl({ query, country }), { scrolls: Math.min(5, Math.ceil(limit / 10)), pageIds: advertisers }).then((r) => ({ ...r, ads: r.ads.slice(0, limit) })),
    advertiserCount: (pageId, country = 'BR') => read(libraryUrl({ pageId, country }), { scrolls: 0, kind: 'count' }).then((r) => r.total),
    close: async () => { if (browser) await browser.close().catch(() => {}); browser = null; },
  };
}

// Chrome oculto com a assinatura normal (a mesma configuração usada pelo WhatsApp do Ploa).
function defaultLaunch() {
  const puppeteer = require('puppeteer');
  const { whatsappBrowserOptions } = require('./whatsapp-browser-options');
  const options = whatsappBrowserOptions();
  return puppeteer.launch({ ...options, headless: true });
}

module.exports = { createAdLibraryWeb, defaultLaunch, parseCard, parseTotal, parseStart, libraryUrl };
