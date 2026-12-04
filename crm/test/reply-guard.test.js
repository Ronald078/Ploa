'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { guardInbound } = require('../lib/reply-guard');
const { workspaceFixture } = require('./fixture-helpers');
const now = Date.parse('2026-11-29T03:20:00Z');

test('trava: sem texto, mensagem antiga, recusa anterior e robô da empresa', () => {
  assert.equal(guardInbound({ text: '', at: '2026-11-29T03:19:00Z', now }).skip, true);
  assert.equal(guardInbound({ text: 'Oi', at: '2026-11-29T02:00:00Z', now }).skip, true, 'antiga');
  const refused = guardInbound({ text: 'Oi de novo', at: '2026-11-29T03:19:00Z', now, history: [{ direction: 'in', text: 'Não temos interesse, obrigado' }] });
  assert.equal(refused.skip, true); assert.equal(refused.human, true);
  const bot = guardInbound({ text: 'Olá! Sou a assistente virtual da Jane Felipo', at: '2026-11-29T03:19:00Z', now });
  assert.equal(bot.skip, true); assert.equal(bot.human, true);
  assert.equal(guardInbound({ text: 'Quanto custa um site?', at: '2026-11-29T03:19:00Z', now }).skip, false);
  assert.equal(guardInbound({ text: 'Não sei ainda, me explica melhor', at: '2026-11-29T03:19:00Z', now }).kind, 'unsure', 'dúvida não é recusa: vai para você, sem marcar perdido');
});

test('no Ploa: quem recusou antes não recebe chatbot nem IA e vai para você', async (t) => {
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous' });
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: 'Não tenho interesse', messageId: 'r-1', eligible: true });
  let record = f.workspace.read().records[f.contact];
  assert.equal(record.mode, 'human');
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact && j.status === 'queued').length, 0);
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: '', messageId: 'r-2', eligible: true });
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact && j.status === 'queued').length, 0);
});

test('no Ploa: mensagem vazia não abre o chatbot', async (t) => {
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous' });
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: '', messageId: 'v-1', eligible: true });
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact && j.status === 'queued').length, 0);
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: 'Quanto custa?', messageId: 'v-2', eligible: true });
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact && j.status === 'queued').length, 1);
});

test('trava: reconhece recusas do jeito que as pessoas escrevem no WhatsApp', () => {
  const { refused } = require('../lib/reply-guard');
  for (const text of ['Obrigada mas não estou interessada.', 'obrigada mas nn estou interessada', 'n tenho interesse', 'tô sem interesse', 'Agradeço, mas não preciso', 'Dispenso, obrigado', 'Obrigado, mas já temos site', 'não estamos precisando', 'pode me remover da lista', 'ñ quero', 'no me interesa', 'Not interested, thanks'])
    assert.equal(refused(text), true, text);
  for (const text of ['Quanto custa um site?', 'Não sei ainda, me explica melhor', 'Tenho interesse sim!', 'Não tenho site ainda', 'Estou interessada, me manda o valor', 'Não entendi, como funciona?'])
    assert.equal(refused(text), false, text);
});

test('no Ploa: recusa tira o lead do funil ativo (status perdido, sem resgate)', async (t) => {
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous' });
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: 'Obrigada mas nn estou interessada', messageId: 'x-1', eligible: true });
  const lead = (await f.store.getDashboard()).leads.find((l) => l.id === f.contact);
  assert.equal(lead.status, 'perdido');
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact && j.status === 'queued').length, 0);
});

test('trava: "já tenho site" ou "já tenho quem cuida" passa a conversa para você, sem marcar como perdido', async (t) => {
  const { handoff } = require('../lib/reply-guard');
  for (const text of ['Olá, já tenho site', 'Obrigado, eu já tenho a pessoa que cuida', 'já temos um site', 'Ya tengo una web', 'We already have a website']) assert.equal(handoff(text), true, text);
  for (const text of ['Já tenho site, quero melhorar', 'Não tenho site ainda', 'Já tenho Instagram, mas queria um site', 'Quanto custa?']) assert.equal(handoff(text), false, text);
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous' });
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: 'Olá, já tenho site', messageId: 'h-1', eligible: true });
  const record = f.workspace.read().records[f.contact];
  assert.equal(record.mode, 'human');
  assert.match(record.attention.reason, /já tem site/);
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact && j.status === 'queued').length, 0);
  const lead = (await f.store.getDashboard()).leads.find((l) => l.id === f.contact);
  assert.notEqual(lead.status, 'perdido');
  // Voto da enquete "Já tenho site, quero melhorar" continua no roteiro.
  const g = workspaceFixture(t);
  await g.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous' });
  await g.workspace.ingest({ contact: g.contact, direction: 'in', actor: 'contact', text: 'Já tenho site', messageId: 'voto_true_x_1', eligible: true });
  assert.equal(g.workspace.read().jobs.filter((j) => j.contact === g.contact && j.status === 'queued').length, 1);
});

test('trava: "não sei", "quem é?" ou número errado na primeira resposta vai para você', async (t) => {
  const { guardInbound } = require('../lib/reply-guard');
  const now = Date.now(), at = new Date(now).toISOString();
  for (const text of ['Nao sei o que e o Mater lx', 'Não sei', 'Quem é?', 'Não conheço essa empresa', 'Número errado', 'Não entendi'])
    assert.equal(guardInbound({ text, at, now }).kind, 'unsure', text);
  for (const text of ['Quanto custa?', 'Sim, pode mostrar', 'Pode me explicar como funciona?'])
    assert.equal(guardInbound({ text, at, now }).skip, false, text);
  const history = [{ direction: 'in', text: 'Quero um site' }];
  assert.equal(guardInbound({ text: 'Não sei, uns 300', at, now, history }).skip, false, '"não sei" no meio da conversa responde uma pergunta');
  assert.equal(guardInbound({ text: 'Acho que é engano', at, now, history }).kind, 'unsure');
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous' });
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: 'Acho que é engano, não conheço', messageId: 'u-1', eligible: true });
  assert.equal(f.workspace.read().records[f.contact].mode, 'human');
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact && j.status === 'queued').length, 0);
});
