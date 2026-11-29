'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCard, parseTotal, parseStart, libraryUrl, createAdLibraryWeb } = require('../lib/ad-library-web');

test('lê o total de resultados como aparece na tela', () => {
  assert.equal(parseTotal('Filtros\n~29.000 resultados\nEsses resultados'), 29000);
  assert.equal(parseTotal('~91 resultados'), 91);
  assert.equal(parseTotal('1 resultado'), 1);
  assert.equal(parseTotal('~1,2 mil resultados'), 1200);
  assert.equal(parseTotal('impulsiona seus resultados'), null);
});

test('lê a data de início em português', () => {
  assert.equal(parseStart('Veiculação iniciada em 13 de jun de 2025'), '2025-06-13T00:00:00.000Z');
  assert.equal(parseStart('Veiculação iniciada em 2 de out de 2026'), '2026-10-02T00:00:00.000Z');
});

test('converte o texto visível de um card em referência', () => {
  const card = {
    text: 'Ativo\nIdentificação da biblioteca: 1251308259890914\nVeiculação iniciada em 13 de jun de 2025\nPlataformas\nEsse anúncio tem várias versões\nVer detalhes do anúncio\nTaggy Contact.com\nPatrocinado\n💎 Sofisticação e tecnologia!\n✅ Acrílico premium\n0:00 / 1:02\nHTTPS://WWW.TAGGYCONTACT.COM/PRODUCT\nSaiba mais',
    links: ['https://www.facebook.com/100080780972265/', 'https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.taggycontact.com%2Fproduct&h=x'],
    image: 'https://scontent.example/x.jpg',
  };
  const ad = parseCard(card);
  assert.equal(ad.externalId, '1251308259890914');
  assert.equal(ad.advertiser, 'Taggy Contact.com');
  assert.equal(ad.deliveryStart, '2025-06-13T00:00:00.000Z');
  assert.equal(ad.status, 'active');
  assert.equal(ad.variants, 2);
  assert.equal(ad.offerUrl, 'https://www.taggycontact.com/product');
  assert.equal(ad.body, '💎 Sofisticação e tecnologia!\n✅ Acrílico premium');
  assert.equal(parseCard({ text: 'sem id' }), null);
});

test('monta os endereços da Biblioteca', () => {
  assert.match(libraryUrl({ query: 'barbearia', country: 'BR' }), /country=BR.*q=barbearia/);
  assert.match(libraryUrl({ pageId: '102119312262202' }), /view_all_page_id=102119312262202/);
});

test('limite de consultas por hora e aviso quando a página muda', async () => {
  const tab = { setExtraHTTPHeaders: async () => {}, goto: async () => {}, evaluate: async () => ({ body: 'página diferente', cards: [] }), close: async () => {} };
  let t = 0;
  const lib = createAdLibraryWeb({ launch: async () => ({ newPage: async () => tab, close: async () => {} }), perHour: 1, now: () => (t += 30000), wait: async () => {} });
  await assert.rejects(lib.advertiserCount('123456789'), (e) => e.code === 'LAYOUT');
  await assert.rejects(lib.advertiserCount('123456789'), (e) => e.code === 'RATE');
});

test('camada 2: quando a tela muda, a IA da empresa lê o texto visível', async () => {
  const tab = { setExtraHTTPHeaders: async () => {}, goto: async () => {}, evaluate: async () => ({ body: 'Layout novo da Meta\nAnúncio 998877665544 da Loja X', cards: [] }), close: async () => {} };
  let t = 0, asked = 0;
  const aiExtract = async (text) => { asked++; assert.match(text, /Layout novo/); return { total: '~1.200', ads: [{ libraryId: '998877665544', advertiser: 'Loja X', startDate: '13 de jun de 2025', text: 'Oferta da semana', link: 'https://lojax.com' }, { libraryId: 'sem número', advertiser: 'Y', startDate: '', text: '', link: '' }] }; };
  const lib = createAdLibraryWeb({ launch: async () => ({ newPage: async () => tab, close: async () => {} }), now: () => (t += 2000), wait: async () => {}, aiExtract });
  const result = await lib.search({ query: 'loja', limit: 10, advertisers: 0 });
  assert.equal(asked, 1);
  assert.equal(result.viaAi, true);
  assert.equal(result.total, 1200);
  assert.equal(result.ads.length, 1);
  assert.equal(result.ads[0].externalId, '998877665544');
  assert.equal(result.ads[0].deliveryStart, '2025-06-13T00:00:00.000Z');
  assert.equal(result.ads[0].offerUrl, 'https://lojax.com');
});

test('camada 3: regras novas mudam o texto procurado na tela', () => {
  const { validateRules, DEFAULT_RULES } = require('../lib/ad-library-rules');
  const rules = validateRules({ ...DEFAULT_RULES, version: 2, cardId: 'ID da biblioteca|Library ID', sponsored: 'Conteúdo patrocinado|Sponsored' });
  const ad = parseCard({ text: 'ID da biblioteca: 123456789\nLoja Y\nConteúdo patrocinado\nPromo de verão', links: [] }, rules);
  assert.equal(ad.externalId, '123456789');
  assert.equal(ad.advertiser, 'Loja Y');
  assert.equal(parseCard({ text: 'ID da biblioteca: 123456789' }), null, 'as regras antigas não reconhecem o texto novo');
  assert.throws(() => validateRules({ version: 2, cardId: '(' }));
  assert.throws(() => validateRules({ version: 2, cardId: 'x'.repeat(301) }));
  assert.throws(() => validateRules({ version: 'a' }));
});

test('camada 3: baixa regras mais novas, guarda e ignora arquivo inválido ou mais antigo', async () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const { createRulesStore, DEFAULT_RULES } = require('../lib/ad-library-rules');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-rules-'));
  let body = JSON.stringify({ version: 1, cardId: 'X' }), t = 0;
  const fetchImpl = async () => ({ ok: true, text: async () => body });
  const store = createRulesStore({ root, fetchImpl, now: () => (t += 3600000 * 13) });
  assert.equal((await store.refresh()).changed, false, 'mesma versão não troca');
  body = '{"version":3,"cardId":"("}';
  assert.equal((await store.refresh()).changed, false, 'regra quebrada é recusada');
  body = JSON.stringify({ ...DEFAULT_RULES, version: 3, sponsored: 'Pago por|Sponsored' });
  assert.equal((await store.refresh()).changed, true);
  assert.equal(store.get().sponsored, 'Pago por|Sponsored');
  const again = createRulesStore({ root, fetchImpl: null });
  assert.equal(again.get().version, 3, 'fica guardado para a próxima abertura');
  fs.rmSync(root, { recursive: true, force: true });
});
