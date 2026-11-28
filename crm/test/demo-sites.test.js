'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { demoFromLead, renderDemo, slugify } = require('../lib/demo-sites');
const { createDemoStore, sanitizeEdit } = require('../lib/demo-store');

const lead = { Nome: 'Sushi do Chris', Categoria: 'Restaurante', Cidade: 'Lisboa, Distrito de Lisboa, Portugal', 'Endereço': 'R. Infantaria 16 - Lisboa', Telefone: '+351 964 503 524', 'Outro contato (WhatsApp/Instagram)': 'Rede social: https://www.facebook.com/123 | E-mail: x@y.z', 'País': 'Portugal', Idioma: 'pt-PT' };

test('gera dados de demo a partir da linha da planilha', () => {
  const data = demoFromLead(lead);
  assert.equal(data.slug, 'sushi-do-chris-lisboa');
  assert.equal(data.style, 'sushi');
  assert.equal(data.locale, 'pt-PT');
  assert.equal(data.phone, '351964503524');
  assert.equal(data.facebook, 'https://www.facebook.com/123');
  assert.equal(demoFromLead({ ...lead, Categoria: 'Oficina mecânica' }), null);
  assert.equal(demoFromLead({ ...lead, Categoria: 'Barbearia' }).template, 'barbearia');
  assert.equal(demoFromLead({ ...lead, Categoria: 'Clínica odontológica' }).template, 'odontologia');
  assert.equal(slugify('Ação & Cia!'), 'acao-cia');
});

test('página escapa dados e não é indexada', () => {
  const html = renderDemo({ ...demoFromLead(lead), name: '<script>alert(1)</script>' });
  assert.ok(!html.includes('<script>alert(1)'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('noindex'));
  for (const locale of ['pt-BR', 'en-US', 'es-ES']) assert.ok(renderDemo({ ...demoFromLead(lead), locale }).length > 3000);
});

test('edição valida campos e guarda localmente', () => {
  const base = demoFromLead(lead);
  assert.throws(() => sanitizeEdit(base, { name: '' }), /obrigatório/);
  assert.throws(() => sanitizeEdit(base, { instagram: 'http://x' }), /https/);
  assert.throws(() => sanitizeEdit(base, { locale: 'fr-FR' }), /Idioma/);
  assert.equal(sanitizeEdit(base, { style: 'cafe' }).style, 'cafe');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-demo-'));
  try {
    fs.writeFileSync(path.join(root, 'demos.json'), JSON.stringify({ [base.slug]: base }));
    const store = createDemoStore({ root });
    assert.equal(store.update(base.slug, { city: 'Porto' }).city, 'Porto');
    assert.ok(store.render(base.slug).includes('Porto'));
    assert.equal(store.list().length, 1);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('publicar exige serviço configurado e envia com token', async () => {
  const base = demoFromLead(lead);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-demo-'));
  try {
    fs.writeFileSync(path.join(root, 'demos.json'), JSON.stringify({ [base.slug]: base }));
    await assert.rejects(createDemoStore({ root }).publish(base.slug), /não está configurado/);
    const calls = [];
    const store = createDemoStore({ root, publishConfig: () => ({ origin: 'https://demos.example', token: 't'.repeat(32) }), fetch: async (url, init) => { calls.push({ url, init }); return { ok: true }; } });
    const published = await store.publish(base.slug);
    assert.equal(published.url, 'https://demos.example/demo/sushi-do-chris-lisboa');
    assert.equal(calls[0].init.headers.authorization, 'Bearer ' + 't'.repeat(32));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
