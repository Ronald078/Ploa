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
  assert.equal(guardInbound({ text: 'Não sei ainda, me explica melhor', at: '2026-11-29T03:19:00Z', now }).skip, false, 'dúvida não é recusa');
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
