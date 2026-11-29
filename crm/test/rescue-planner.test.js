'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { planRescue, normalizeRescue, rescueText, businessHours } = require('../lib/rescue-planner');
const { workspaceFixture } = require('./fixture-helpers');

const settings = (extra = {}) => normalizeRescue({ enabled: true, ...extra });
const lead = { id: '5511999999999', status: 'qualificado', fuso: 'America/Sao_Paulo' };
const ev = (direction, at, actor = direction === 'out' ? 'ai' : 'contact', text = 'x') => ({ contact: lead.id, direction, actor, at, text });
// Terça, 14h em São Paulo.
const tuesday = (days = 0) => new Date(Date.parse('2026-12-01T17:00:00Z') + days * 86400000);

test('só resgata quem recebeu disparo e respondeu; nunca quem nunca respondeu', () => {
  const opening = ev('out', '2026-11-25T12:00:00Z', 'script');
  assert.equal(planRescue({ lead, events: [opening], settings: settings(), now: tuesday() }), null);
  const events = [opening, ev('in', '2026-11-25T13:00:00Z'), ev('out', '2026-11-25T13:01:00Z')];
  const plan = planRescue({ lead, record: { chatbot: { step: 'demo' } }, events, settings: settings(), now: tuesday() });
  assert.equal(plan.action, 'send'); assert.equal(plan.attempt, 1); assert.equal(plan.kind, 'demo');
  assert.match(plan.text, /prévia do site/);
  // Sem disparo do Ploa (conversa pessoal): nada.
  assert.equal(planRescue({ lead, events: events.slice(1), settings: settings(), now: tuesday() }), null);
});

test('espera os dias certos, horário comercial e para quando a pessoa fala por último', () => {
  const events = [ev('out', '2026-11-30T12:00:00Z', 'script'), ev('in', '2026-11-30T13:00:00Z'), ev('out', '2026-11-30T13:01:00Z')];
  assert.equal(planRescue({ lead, events, settings: settings(), now: tuesday() }), null, 'menos de 2 dias');
  assert.ok(planRescue({ lead, events, settings: settings(), now: tuesday(2) }));
  assert.equal(businessHours(new Date('2026-12-01T23:30:00Z'), 'America/Sao_Paulo'), false);
  assert.equal(businessHours(new Date('2026-12-06T15:00:00Z'), 'America/Sao_Paulo'), false, 'domingo');
  const replied = [...events, ev('in', '2026-11-30T14:00:00Z')];
  assert.equal(planRescue({ lead, events: replied, settings: settings(), now: tuesday(5) }), null);
});

test('segundo resgate, depois "Sem avanço"; conversas com você ficam de fora por padrão', () => {
  const events = [ev('out', '2026-11-20T12:00:00Z', 'script'), ev('in', '2026-11-20T13:00:00Z'), ev('out', '2026-11-20T13:01:00Z')];
  const first = { rescue: { count: 1, lastAt: '2026-11-26T17:00:00Z' } };
  assert.equal(planRescue({ lead, record: first, events, settings: settings(), now: tuesday() }).kind, 'last');
  const second = { rescue: { count: 2, lastAt: '2026-11-24T17:00:00Z' } };
  assert.equal(planRescue({ lead, record: second, events, settings: settings(), now: tuesday() }).action, 'close');
  assert.equal(planRescue({ lead, record: { mode: 'human' }, events, settings: settings(), now: tuesday() }), null);
  assert.ok(planRescue({ lead, record: { mode: 'human' }, events, settings: settings({ includeHuman: true }), now: tuesday() }));
  for (const status of ['ganho', 'perdido', 'nao_contatar']) assert.equal(planRescue({ lead: { ...lead, status }, events, settings: settings(), now: tuesday() }), null);
});

test('condição especial só aparece quando cadastrada', () => {
  assert.doesNotMatch(rescueText('price', 'pt-BR', settings()), /condição|desconto|\{/);
  assert.match(rescueText('price', 'pt-BR', settings({ offer: '10% de desconto' })), /Essa semana consigo fazer com 10% de desconto\./);
  assert.match(rescueText('last', 'pt-BR', settings({ offer: '10% de desconto' })), /vale até o fim da semana/);
  const custom = settings({ texts: { 'pt-BR': { demo: 'E aí, viu o site?' } } });
  assert.equal(rescueText('demo', 'pt-BR', custom), 'E aí, viu o site?');
});

test('no Ploa: resgate entra na fila e respeita o limite do dia', async (t) => {
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ rescue: { enabled: true, dailyLimit: 1 } });
  await f.workspace.ingest({ contact: f.contact, direction: 'out', actor: 'ai', text: 'Fiz uma prévia do site', messageId: 'ai-1', at: '2026-11-27T12:00:00Z' });
  await f.workspace.nextDelivery(); // marca o WhatsApp como conectado
  let result = await f.workspace.runRescue(tuesday());
  assert.equal(result.sent, 1);
  const job = f.workspace.read().jobs.find((j) => j.rescue === 1);
  assert.equal(job.status, 'ready'); assert.equal(job.kind, 'bot');
  result = await f.workspace.runRescue(tuesday());
  assert.equal(result.sent, 0, 'já tem resgate na fila');
});

test('último resgate pode ter condição maior que o primeiro', () => {
  const s = normalizeRescue({ enabled: true, offer: '20% de desconto no site', offerLast: '20% de desconto no site e a primeira mensalidade grátis' });
  assert.match(rescueText('price', 'pt-BR', s), /com 20% de desconto no site\./);
  assert.doesNotMatch(rescueText('price', 'pt-BR', s), /mensalidade/);
  assert.match(rescueText('last', 'pt-BR', s), /primeira mensalidade grátis vale até o fim da semana/);
});

test('preço em destaque: valor riscado e novo valor; mensalidade grátis só no último', () => {
  const { priceBlock, priceFor } = require('../lib/rescue-planner');
  const s = normalizeRescue({ enabled: true, discountPercent: 20, freeFirstMonthLast: true });
  const fixed = { currency: 'BRL', amount: 179, monthly: 50 };
  assert.equal(priceBlock('price', 'pt-BR', s, fixed).replace(/ /g, ' '), 'Site: ~R$ 179,00~ *R$ 143,20* (20% de desconto)');
  assert.match(priceBlock('last', 'pt-BR', s, fixed).replace(/ /g, ' '), /Mensalidade do 1º mês: ~R\$ 50,00~ \*R\$ 0,00\*/);
  assert.equal(priceBlock('demo', 'pt-BR', s, fixed), '');
  assert.equal(priceBlock('price', 'pt-BR', normalizeRescue({}), fixed), '');
  const range = priceFor({}, [{ currency: 'BRL', pricingMode: 'range', amount: 150, amountMax: 250, maintenance: 'R$50 por mês: hospedagem' }]);
  assert.deepEqual(range, { currency: 'BRL', monthly: 50, min: 150, max: 250 });
  assert.match(priceBlock('price', 'pt-BR', s, range).replace(/ /g, ' '), /~R\$ 150,00 a R\$ 250,00~ \*R\$ 120,00 a R\$ 200,00\*/);
});

test('no dashboard: resgate conta envios e quem voltou a responder depois dele', async (t) => {
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ rescue: { enabled: true, dailyLimit: 5 } });
  await f.workspace.ingest({ contact: f.contact, direction: 'out', actor: 'ai', text: 'Fiz uma prévia do site', messageId: 'ai-1', at: '2026-11-27T12:00:00Z' });
  await f.workspace.nextDelivery();
  assert.equal((await f.workspace.runRescue(tuesday())).sent, 1);
  let report = await f.workspace.reports();
  assert.equal(report.rescue.leads, 1);
  assert.equal(report.rescue.messages, 1);
  assert.equal(report.rescue.replied, 0);
  const history = f.workspace.read().records[f.contact].rescue.history;
  assert.equal(history.length, 1);
  await f.workspace.mutate((data) => { data.records[f.contact].lastInboundAt = new Date(Date.parse(history[0].at) + 3600000).toISOString(); });
  report = await f.workspace.reports();
  assert.equal(report.rescue.replied, 1);
  assert.equal(report.rescue.byAttempt[1].replied, 1);
});

test('no Ploa: resgate nunca vai para quem já recusou', async (t) => {
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ rescue: { enabled: true, dailyLimit: 5 } });
  await f.workspace.ingest({ contact: f.contact, direction: 'out', actor: 'ai', text: 'Fiz uma prévia do site', messageId: 'ai-1', at: '2026-11-27T12:00:00Z' });
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: 'obrigada mas nn estou interessada', messageId: 'in-r', at: '2026-11-27T12:05:00Z' });
  await f.workspace.nextDelivery();
  assert.equal((await f.workspace.runRescue(tuesday())).sent, 0);
  const lead = (await f.store.getDashboard()).leads.find((l) => l.id === f.contact);
  assert.equal(lead.status, 'perdido');
});
