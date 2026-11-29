'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createCreativeDb } = require('../lib/creative-db');
const { createMediaService } = require('../lib/creative-media');
const { createLinkImporter, classify } = require('../lib/creative-link-import');

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4b30000000049454e44ae426082', 'hex');
const lookup = async () => [{ address: '93.184.216.34', family: 4 }];

function setup(t, pages) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-creative-'));
  const db = createCreativeDb(root), media = createMediaService(db, { tools: { ffmpeg: '', ffprobe: '', tesseract: '', tessdata: '', ocrLanguages: [] } });
  t.after(() => { try { db.db.close(); } catch {} fs.rmSync(root, { recursive: true, force: true }); });
  const fetcher = async (href) => {
    const page = pages[href];
    if (!page) return new Response('nao', { status: 404 });
    return new Response(page.body, { status: 200, headers: { 'content-type': page.type } });
  };
  return { db, importer: createLinkImporter({ db, media, fetcher, lookup }) };
}

test('reconhece link da Biblioteca, do Instagram e de site comum', () => {
  assert.equal(classify('https://www.facebook.com/ads/library/?id=123456789').kind, 'meta_library');
  assert.equal(classify('https://www.instagram.com/p/AbC123/').kind, 'instagram');
  assert.equal(classify('https://www.instagram.com/reel/AbC123/?igsh=x').kind, 'instagram');
  assert.equal(classify('https://barbeariax.com.br/promo').kind, 'site');
  assert.throws(() => classify('barbearia'), /link completo/);
  assert.throws(() => classify('https://www.facebook.com/ads/library/?q=x'), /número do anúncio/);
});

test('post público do Instagram vira referência com texto e imagem', async (t) => {
  const html = '<html><head><meta property="og:title" content="Barbearia X on Instagram: &quot;Corte + barba&quot;"><meta property="og:description" content="Corte + barba por R$ 50 só esta semana"><meta property="og:image" content="https://cdn.example.com/a.png"></head></html>';
  const { db, importer } = setup(t, { 'https://www.instagram.com/p/AbC123/': { body: html, type: 'text/html' }, 'https://cdn.example.com/a.png': { body: PNG, type: 'image/png' } });
  const result = await importer.importLink({ url: 'https://www.instagram.com/p/AbC123/', niche: 'barbearia' });
  assert.equal(result.kind, 'instagram'); assert.equal(result.media, 1);
  assert.equal(result.ad.advertiser, 'Barbearia X'); assert.match(result.ad.body, /R\$ 50/);
  assert.equal(db.detail(result.ad.id).media.length, 1);
});

test('Instagram pedindo login orienta a enviar print', async (t) => {
  const { importer } = setup(t, { 'https://www.instagram.com/p/Zz9/': { body: '<html><form id="loginForm"></form></html>', type: 'text/html' } });
  await assert.rejects(importer.importLink({ url: 'https://www.instagram.com/p/Zz9/' }), /print ou o vídeo/);
});

test('site comum vira referência com o próprio site como oferta; Biblioteca entra pelo id', async (t) => {
  const html = '<html><head><title>Promo Barbearia</title><meta property="og:site_name" content="Barbearia X"><meta name="description" content="Agende online"></head></html>';
  const { importer } = setup(t, { 'https://barbeariax.com.br/promo': { body: html, type: 'text/html' } });
  const site = await importer.importLink({ url: 'https://barbeariax.com.br/promo' });
  assert.equal(site.ad.offerUrl, 'https://barbeariax.com.br/promo'); assert.equal(site.ad.advertiser, 'Barbearia X');
  const lib = await importer.importLink({ url: 'https://www.facebook.com/ads/library/?id=987654321' });
  assert.equal(lib.kind, 'meta_library'); assert.match(lib.ad.snapshotUrl, /render_ad\/\?id=987654321/);
});

test('print enviado cria a referência direto e não junta envios diferentes', (t) => {
  const { db, importer } = setup(t, {});
  const a = importer.importUpload({ base64: PNG.toString('base64'), niche: 'barbearia' });
  const b = importer.importUpload({ base64: PNG.toString('base64'), niche: 'barbearia' });
  assert.notEqual(a.ad.id, b.ad.id);
  assert.equal(db.detail(a.ad.id).media.length, 1);
  assert.throws(() => importer.importUpload({ base64: Buffer.from('texto').toString('base64') }), /PNG, JPEG/);
});
