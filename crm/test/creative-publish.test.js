'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { createCreativeMiner } = require('../lib/creative-miner');

function fixture(t, { company = false } = {}) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ploa-publish-test-'));
  if (company) fs.writeFileSync(path.join(root, '.ploa-account.json'), '{}');
  const closers = [];
  t.after(async () => { for (const close of closers.reverse()) await close(); fs.rmSync(root, { recursive: true, force: true }); });
  return { root, track: (m) => { closers.push(() => m.close()); return m; } };
}
const credentials = { load: () => ({}), save() {} };
const workspace = { analyzeCreative() { throw new Error('Não deve chamar IA'); } };

test('empresa nova começa sem contexto do dono e precisa descrever o negócio antes de criar', (t) => {
  const f = fixture(t, { company: true });
  const miner = f.track(createCreativeMiner({ root: f.root, credentials, workspace, autoStart: false }));
  assert.equal(miner.snapshot().settings.businessContext, '');
  const ad = miner.importUpload({ base64: fs.readFileSync(path.join(__dirname, 'fixtures/creative-text.png')).toString('base64'), niche: 'barbearia' }).ad;
  assert.throws(() => miner.enqueue('model', { adId: ad.id }), /Sobre o seu negócio/);
  miner.saveSettings({ businessContext: 'Barbearia em Salvador, corte e barba.' });
  assert.ok(miner.enqueue('model', { adId: ad.id }));
});

test('instalação do dono mantém o contexto padrão dele', (t) => {
  const f = fixture(t);
  const miner = f.track(createCreativeMiner({ root: f.root, credentials, workspace, autoStart: false }));
  assert.match(miner.snapshot().settings.businessContext, /Ronald/);
});

test('publicar página: pede Cloudflare quando não conectada e grava o link quando publica', async (t) => {
  const f = fixture(t);
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push([url, init?.method, JSON.parse(init?.body || '{}')]); return new Response('{"ok":true}', { status: 200 }); };
  const miner = f.track(createCreativeMiner({ root: f.root, credentials, workspace, autoStart: false, fetchImpl }));
  const ad = miner.importUpload({ base64: fs.readFileSync(path.join(__dirname, 'fixtures/creative-text.png')).toString('base64'), advertiser: 'Barbearia São José' }).ad;
  await assert.rejects(miner.publishSite(ad.id), /Modele a página/);
  // Página modelada (como se a IA já tivesse gerado o plano do site).
  const page = { hero: { title: 'Corte e barba', subtitle: 'Agende pelo WhatsApp', cta: 'Agendar' }, sections: [1, 2, 3].map((n) => ({ title: 'Seção ' + n, body: 'Texto da seção ' + n + '.', points: ['Ponto A', 'Ponto B'] })), finalCta: { title: 'Vamos?', text: 'Chame no WhatsApp', button: 'Chamar' }, seo: { title: 'Barbearia', description: 'Barbearia em Salvador' }, visualBrief: 'Escuro e dourado' };
  const { createCreativeDb } = require('../lib/creative-db');
  const db = createCreativeDb(f.root); db.putSite(ad.id, { page, config: { brand: 'Barbearia São José', country: 'BR' }, sourceUrl: 'https://exemplo.com' }); db.db.close();
  await assert.rejects(miner.publishSite(ad.id), /Cloudflare/);
  fs.mkdirSync(path.join(f.root, '.ploa-local'), { recursive: true });
  fs.writeFileSync(path.join(f.root, '.ploa-local', 'demos-service.json'), JSON.stringify({ origin: 'https://ploa-demos.empresa.workers.dev', token: 'ploa_' + 'a'.repeat(48) }));
  const result = await miner.publishSite(ad.id);
  assert.match(result.url, /^https:\/\/ploa-demos\.empresa\.workers\.dev\/barbearia-sao-jose-[a-f0-9]{6}$/);
  assert.equal(calls.at(-1)[1], 'PUT'); assert.match(calls.at(-1)[2].html, /Corte e barba/);
  assert.equal(miner.detail(ad.id).site.publishedUrl, result.url);
  const again = await miner.publishSite(ad.id);
  assert.equal(again.url, result.url, 'mantém o mesmo link ao republicar');
  // Nome escolhido na hora de modelar vira o link.
  const named = await miner.publishSite(ad.id, { name: 'Barbearia São José' });
  assert.equal(named.url, 'https://ploa-demos.empresa.workers.dev/barbearia-sao-jose');
  await assert.rejects(miner.publishSite(ad.id, { name: '!!!' }), /Escolha um nome/);
});

test('vitrine automática busca uma categoria por vez, em rodízio, sem aparecer na fila visível', async (t) => {
  const f = fixture(t);
  const miner = createCreativeMiner({ root: f.root, credentials, workspace, autoStart: false });
  const first = miner.showcaseStep();
  assert.equal(first.kind, 'web_search');
  assert.equal(first.showcase, true);
  assert.equal(miner.showcaseStep(), null, 'não empilha outra busca enquanto uma está na fila');
  const jobs = miner.snapshot().jobs.filter((job) => job.kind === 'web_search');
  assert.equal(jobs.length, 1);
  miner.cancel(first.id);
  const second = miner.showcaseStep();
  assert.notEqual(second, null);
  await miner.close();
});

test('anunciante escalando: avisa quando os anúncios ativos dobram ou sobem muito, e não por pouca variação', async (t) => {
  const f = fixture(t);
  const alerts = [];
  const ws = { ...workspace, notifyOwner: async (item) => { alerts.push(item); return { queued: true }; } };
  const miner = f.track(createCreativeMiner({ root: f.root, credentials, workspace: ws, autoStart: false }));
  miner.importData({ ads: [{ externalId: '5550001', advertiser: 'Barbearia Alfa', body: 'Corte e barba', country: 'BR', niche: 'barbearia', advertiserPageId: '123456789', activeAds: 10, activeAdsAt: '2026-11-01T00:00:00.000Z' }] });
  assert.equal(miner.scaling('123456789', 14), null, 'subida pequena não avisa');
  assert.equal(miner.scaling('123456789', 25).before, 10, 'mais que dobrou e passou de 20');
  assert.equal(miner.scaling('123456789', 18), null, 'quase dobrou mas abaixo de 20');
  assert.equal(miner.scaling('999', 80), null, 'anunciante sem leitura anterior não avisa');
});

test('vitrine em lote: vários nichos de uma vez, pulando os que já existem', async (t) => {
  const f = fixture(t);
  const miner = createCreativeMiner({ root: f.root, credentials, workspace, autoStart: false });
  miner.importData({ ads: [{ externalId: '7770001', advertiser: 'Barbearia X', body: 'Corte', country: 'BR', niche: 'barbearia' }] });
  const jobs = miner.showcaseBatch(7);
  const niches = jobs.map((job) => miner.snapshot().jobs.find((j) => j.id === job.id)).filter(Boolean);
  assert.equal(jobs.length, 7);
  assert.equal(niches.length, 7);
  assert.ok(jobs.every((job) => job.kind === 'web_search' && job.showcase));
  assert.equal(miner.showcaseBatch(7).length, 1, 'a fila tem no máximo 8 tarefas');
  await miner.close();
});

test('vitrine limpa: tira marcas gigantes e criativos repetidos, mas guarda modelados e favoritos', async (t) => {
  const f = fixture(t);
  const miner = f.track(createCreativeMiner({ root: f.root, credentials, workspace, autoStart: false }));
  const snap = (id) => 'https://www.facebook.com/ads/archive/render_ad/?id=' + id;
  miner.importData({ ads: [
    { externalId: '9000001', advertiser: 'InfinitePay', body: 'Dia a dia na barbearia', country: 'BR', niche: 'barbearia', snapshotUrl: snap('9000001') },
    { externalId: '9000002', advertiser: 'Barbearia do Zé', body: 'Corte + barba por 40', country: 'BR', niche: 'barbearia', snapshotUrl: snap('9000002') },
    { externalId: '9000003', advertiser: 'Barbearia do Zé', body: 'Corte + barba por 40', country: 'BR', niche: 'barbearia', snapshotUrl: snap('9000003') },
    { externalId: '9000004', advertiser: 'Sicoob', body: 'Tudo começou com uma maquininha', country: 'BR', niche: 'barbearia' },
  ] });
  assert.equal(miner.cleanShowcase().removed, 2);
  const left = miner.snapshot({ limit: 50 }).ads.map((ad) => ad.advertiser).sort();
  assert.deepEqual(left, ['Barbearia do Zé', 'Sicoob'], 'Sicoob ficou porque foi importado à mão (sem vir da Biblioteca)');
});
