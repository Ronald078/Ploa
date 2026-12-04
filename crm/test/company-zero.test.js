'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { buildSearchPlan, loadSearchPlan } = require('../lib/search-plan');
const { createAccountData } = require('../lib/account-data');

const catalog = { categories: { Barbearia: [[['shop', 'hairdresser']]] }, markets: { Brasil: { ativo: true, idioma: 'pt-BR', iso: 'BR', ddi: '55', cidades: ['Salvador, Bahia, Brasil'] } } };

test('conta de empresa nova: busca começa sem as cidades e categorias do dono', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-empresa-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const data = createAccountData({ directory: dir, codeRoot: path.resolve(__dirname, '..', '..') });
  const { root } = data.resolve({ id: '11111111-1111-4111-8111-111111111111' }, { id: '22222222-2222-4222-8222-222222222222', role: 'owner', name: 'Empresa' });
  const plan = await loadSearchPlan(root, { codeRoot: path.resolve(__dirname, '..', '..') });
  assert.equal(plan.cityCount, 0);
  assert.equal(plan.categoryCount, 0);
  for (const file of fs.readdirSync(root)) {
    if (!file.endsWith('.json')) continue;
    assert.doesNotMatch(fs.readFileSync(path.join(root, file), 'utf8'), /Ronald|Salvador/, file + ' não pode vir com dados do dono');
  }
});

test('instalação do dono continua com a lista original', () => {
  const owner = buildSearchPlan(catalog, { search: { localities: [], categories: [] } }, { firstContact: {} });
  assert.equal(owner.cityCount, 1);
  const company = buildSearchPlan(catalog, { search: { localities: [{ market: 'Brasil', city: 'Recife, Pernambuco, Brasil' }], categories: [{ name: 'Pizzaria', key: 'cuisine', value: 'pizza' }] } }, { firstContact: {} }, { company: true });
  assert.deepEqual(company.markets[0].cities.map((c) => c.name), ['Recife, Pernambuco, Brasil']);
  assert.deepEqual(company.categories.map((c) => c.name), ['Pizzaria']);
});

test('conta de empresa: textos do chatbot, resgate e pós-venda vêm em branco e só ligam com os próprios textos', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-empresa-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { root } = createAccountData({ directory: dir, codeRoot: path.resolve(__dirname, '..', '..') }).resolve({ id: '11111111-1111-4111-8111-111111111111' }, { id: '33333333-3333-4333-8333-333333333333', role: 'owner', name: 'Empresa' });
  const { createCrmStore } = require('../lib/store');
  const { createWorkspaceService } = require('../lib/workspace-service');
  const workspace = createWorkspaceService(root, createCrmStore(root), { neutralDefaults: true, credentialStore: { available: true, load: () => ({}), save() {} }, authorize: async () => {} });
  t.after(() => workspace.close());
  const snap = workspace.publicSnapshot();
  assert.equal(snap.ownTextsRequired, true);
  for (const defaults of [snap.chatbotDefaults, snap.rescueDefaults, snap.aftercareDefaults])
    for (const value of Object.values(defaults)) assert.ok(Array.isArray(value) ? value.every((v) => v === '') : value === '', 'nenhum texto pronto do dono');
  await assert.rejects(workspace.saveSettings({ chatbot: { enabled: true, ownerPhone: '' } }), /textos do chatbot/);
  await assert.rejects(workspace.saveSettings({ rescue: { enabled: true } }), /mensagens do resgate/);
  await assert.rejects(workspace.saveSettings({ aftercare: { enabled: true } }), /mensagens do pós-venda/);
});

test('conta de empresa: IA sem as regras de estilo e de vendas do dono, só as regras do motor', () => {
  const { systemFor } = require('../lib/ai-prompt-profile');
  const company = systemFor({ accountIdentity: { name: 'Ana' } }), owner = systemFor({});
  for (const rule of ['HUMILDADE', 'PRÓXIMO PASSO', 'VOZ DO ATENDIMENTO', 'TAMANHO:', 'SUGESTÃO CONCRETA', 'AVANÇO:']) {
    assert.doesNotMatch(company, new RegExp(rule), rule);
    assert.match(owner, new RegExp(rule), 'o dono mantém ' + rule);
  }
  for (const rule of ['FATOS:', 'RECUSA:', 'COMERCIAL:']) assert.match(company, new RegExp(rule));
  assert.doesNotMatch(company, /Ronald/);
});
