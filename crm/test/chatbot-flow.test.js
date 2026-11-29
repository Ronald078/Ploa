'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chatbotStep, freeTextStep, pickOption, texts, ownerNotice } = require('../lib/chatbot-flow');
const { workspaceFixture } = require('./fixture-helpers');

test('primeira resposta abre o menu; perguntas longas ficam com a IA', () => {
  const first = chatbotStep({ language: 'pt-BR', latestMessage: 'Oi, tudo bem?', firstReply: true });
  assert.equal(first.step, 'menu');
  assert.equal(first.poll.options.length, 4);
  assert.equal(chatbotStep({ language: 'pt-BR', latestMessage: 'Oi', firstReply: false }), null);
  const long = chatbotStep({ language: 'pt-BR', latestMessage: 'Vocês fazem site com área de membros e pagamento recorrente integrado ao meu sistema atual de gestão?', firstReply: true });
  assert.equal(long.aiFallback, true);
});

test('escolha por toque, número ou palavras', () => {
  assert.equal(pickOption('menu', 'Saber valores', 'pt-BR'), 1);
  assert.equal(pickOption('menu', '3', 'pt-BR'), 2);
  assert.equal(pickOption('menu', 'opção 4', 'pt-BR'), 3);
  assert.equal(pickOption('menu', 'quanto custa?', 'pt-BR'), 1);
  assert.equal(pickOption('menu', 'quero falar com alguém', 'pt-BR'), 3);
  assert.equal(pickOption('menu', 'See a preview of a website for my business', 'en-US'), 0);
  assert.equal(pickOption('menu', '9', 'pt-BR'), -1);
  assert.equal(pickOption('demo', 'gostei muito!', 'pt-BR'), 0);
  assert.equal(pickOption('when', 'sem pressa', 'pt-BR'), 2);
  // Resposta que bate em duas opções fica com a IA.
  assert.equal(pickOption('menu', 'quero ver um exemplo e saber o preço', 'pt-BR'), -1);
});

test('caminho completo: valores, necessidade, prazo e passagem para o dono', () => {
  let s = chatbotStep({ language: 'pt-BR', latestMessage: '2', state: { step: 'menu' } });
  assert.equal(s.step, 'need');
  s = chatbotStep({ language: 'pt-BR', latestMessage: 'Agendamento online', state: { step: 'need' } });
  assert.equal(s.step, 'when'); assert.equal(s.memory.need, 'Agendamento online');
  s = chatbotStep({ language: 'pt-BR', latestMessage: 'O quanto antes', state: { step: 'when' } });
  assert.equal(s.step, 'handoff'); assert.ok(s.handoff); assert.match(s.text, /já te chamo/);
  assert.equal(chatbotStep({ language: 'pt-BR', latestMessage: 'oi', state: { step: 'handoff' } }), null);
});

test('demo: com serviço gera demo; sem serviço vai para as perguntas', () => {
  assert.equal(chatbotStep({ language: 'pt-BR', latestMessage: '1', state: { step: 'menu' }, demoAvailable: true }).demo, true);
  const without = chatbotStep({ language: 'pt-BR', latestMessage: '1', state: { step: 'menu' }, demoAvailable: false });
  assert.equal(without.step, 'need');
  assert.equal(chatbotStep({ language: 'pt-BR', latestMessage: 'Agora não', state: { step: 'demo' } }).closed, true);
});

test('necessidade aceita várias escolhas (enquete de múltipla escolha ou texto)', () => {
  const first = chatbotStep({ language: 'pt-BR', latestMessage: '2', state: { step: 'menu' } });
  assert.equal(first.poll.multiple, true);
  let s = chatbotStep({ language: 'pt-BR', latestMessage: 'Mostrar serviços e contato + Agendamento online', state: { step: 'need' } });
  assert.equal(s.step, 'when'); assert.equal(s.memory.need, 'Mostrar serviços e contato, Agendamento online');
  assert.equal(s.poll.multiple, undefined);
  s = chatbotStep({ language: 'pt-BR', latestMessage: '1 e 3', state: { step: 'need' } });
  assert.equal(s.memory.need, 'Mostrar serviços e contato, Catálogo ou vendas');
  s = chatbotStep({ language: 'pt-BR', latestMessage: 'Mostrar serviços e contato', state: { step: 'need' } });
  assert.equal(s.memory.need, 'Mostrar serviços e contato');
});

test('"Outra coisa" pede texto livre e segue para o prazo', () => {
  assert.equal(chatbotStep({ language: 'pt-BR', latestMessage: 'Outra coisa', state: { step: 'need' } }).step, 'need_other');
  const next = freeTextStep({ language: 'pt-BR', latestMessage: 'Um site com cardápio e reservas', state: { step: 'need_other' } });
  assert.equal(next.step, 'when'); assert.equal(next.memory.need, 'Um site com cardápio e reservas');
});

test('fora do roteiro a IA responde e as opções voltam uma vez', () => {
  const s = chatbotStep({ language: 'pt-BR', latestMessage: 'vocês emitem nota fiscal?', state: { step: 'need' } });
  assert.equal(s.aiFallback, true); assert.equal(s.repeatPoll.title, texts('pt-BR').needTitle);
});

test('outras empresas veem o próprio nome no lugar de Ronald', () => {
  const t = texts('pt-BR', 'Marina');
  assert.equal(t.menu[3], 'Prefiro conversar por aqui');
  assert.doesNotMatch(JSON.stringify(Object.values(texts('pt-BR')).map((v) => typeof v === 'function' ? v('X', 'url') : v)), /assistente/);
  assert.equal(pickOption('menu', 'prefiro conversar com você', 'pt-BR', 'Marina'), 3);
  assert.match(ownerNotice({ leadName: 'Barbearia X', phone: '5511988887777', reason: 'Lead qualificado', need: 'Agendamento online' }), /wa\.me\/5511988887777/);
});

async function untilDelivery(workspace, ms = 5000) {
  const deadline = performance.now() + ms;
  while (performance.now() < deadline) { const d = await workspace.nextDelivery(); if (d) return d; await new Promise((r) => setTimeout(r, 30)); }
  return null;
}

test('no atendimento: menu como enquete, escolhas sem consultar a IA e aviso no WhatsApp pessoal', async (t) => {
  const f = workspaceFixture(t);
  fs.appendFileSync(path.join(f.root, 'ploa_conversas.jsonl'), JSON.stringify({ contact: f.contact, direction: 'out', actor: 'script', text: 'Olá! Vi a Empresa fictícia no Google Maps. Vocês já têm site?', at: '2026-10-22T12:00:00.000Z', messageId: 'opening' }) + '\n');
  await f.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous', chatbot: { enabled: true, ownerPhone: '55 21 98888-7777' } });
  f.workspace.setProvider({ hasKey: () => true, close() {}, generate: async () => { throw new Error('Não deve consultar a IA.'); } });
  const say = async (text, id) => {
    await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text, messageId: id, eligible: true });
    await f.workspace.mutate((d) => { d.jobs.at(-1).dueAt = 0; });
    const delivery = await untilDelivery(f.workspace);
    assert.ok(delivery, 'sem envio para: ' + text);
    await f.workspace.ack({ id: delivery.id, ok: true, messageId: 'out-' + id });
    return delivery;
  };
  let d = await say('Oi, tudo bem?', 'in-1');
  assert.equal(d.kind, 'bot'); assert.equal(d.poll.title, 'Por onde começamos?');
  d = await say('Saber valores', 'in-2');
  assert.match(d.poll.title, /O site precisa principalmente de quê/);
  d = await say('2', 'in-3');
  assert.equal(d.poll.title, 'E pra quando você precisa?');
  d = await say('O quanto antes', 'in-4');
  assert.match(d.text, /já te chamo/);
  const notice = await untilDelivery(f.workspace);
  assert.equal(notice.kind, 'notify'); assert.equal(notice.contact, '5521988887777');
  assert.match(notice.text, /Agendamento online/); assert.match(notice.text, /O quanto antes/);
  const record = f.workspace.read().records[f.contact];
  assert.equal(record.mode, 'human'); assert.equal(record.chatbot.step, 'handoff');
  const usage = Object.values(f.workspace.read().usage);
  assert.equal(usage.reduce((sum, day) => sum + (day.requests || 0), 0), 0);
  // O funil de Leads acompanha o roteiro: lead qualificado com a próxima ação para você.
  let lead;
  for (const end = performance.now() + 3000; performance.now() < end; await new Promise((r) => setTimeout(r, 50))) {
    lead = (await f.store.getDashboard()).leads.find((item) => item.id === f.contact);
    if (/proposta/.test(lead.proxima_acao || '')) break;
  }
  assert.equal(lead.status, 'qualificado');
  assert.match(lead.proxima_acao, /proposta/);
  assert.doesNotMatch(d.text, /Perfeito!/);
});

test('quem escreve primeiro (contato pessoal) não recebe resposta automática', async (t) => {
  const f = workspaceFixture(t);
  await f.workspace.saveSettings({ provider: 'groq', enabled: true, dataConsent: true, freeAccountConfirmed: true, apiKey: 'fixture-not-a-real-api-key', responseMode: 'autonomous' });
  await f.workspace.ingest({ contact: '5571988776655', direction: 'in', actor: 'contact', text: 'E aí, bora jogar hoje?', messageId: 'amigo-1', eligible: true });
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === '5571988776655').length, 0);
  // Conversa que você começou pelo celular (amigo): mesmo com "IA nas conversas que eu iniciar", não responde.
  await f.workspace.saveSettings({ autoExternal: true });
  await f.workspace.ingest({ contact: '5571984672854', direction: 'out', actor: 'human', origin: 'whatsapp_external', text: 'Se liga nisso', messageId: 'eu-1' });
  await f.workspace.ingest({ contact: '5571984672854', direction: 'in', actor: 'contact', text: 'Ficou muito bom', messageId: 'amigo-2', eligible: true });
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === '5571984672854').length, 0);
  await f.workspace.ingest({ contact: f.contact, direction: 'in', actor: 'contact', text: 'Quero saber mais', messageId: 'lead-1', eligible: true });
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === f.contact).length, 1);
  // Liberar o contato para a IA na conversa permite que ela atenda, mesmo sem disparo.
  await f.workspace.command('5571984672854', { action: 'mode', mode: 'automatic' });
  assert.equal(f.workspace.read().records['5571984672854'].aiOptIn, true);
  await f.workspace.ingest({ contact: '5571984672854', direction: 'in', actor: 'contact', text: 'Quanto custa um site?', messageId: 'amigo-3', eligible: true });
  assert.equal(f.workspace.read().jobs.filter((j) => j.contact === '5571984672854').length, 1);
});

test('número pessoal inválido é recusado', async (t) => {
  const f = workspaceFixture(t);
  await assert.rejects(f.workspace.saveSettings({ chatbot: { enabled: true, ownerPhone: '123' } }), /código do país/);
});

test('textos editados na tela substituem os padrão sem mudar o papel das opções', () => {
  const { normalizeTexts, defaultTexts } = require('../lib/chatbot-flow');
  const defaults = defaultTexts('pt-BR');
  assert.match(defaults.demo, /\{empresa\}/); assert.match(defaults.demo, /\{link\}/);
  const overrides = normalizeTexts({ 'pt-BR': { hello: 'Opa, beleza?', menu: ['Ver modelo', 'Preço', 'Tenho site', 'Me liga'], demo: 'Olha só {empresa}: {link}', needOptions: ['a'] }, 'xx-YY': { hello: 'x' } });
  assert.deepEqual(Object.keys(overrides), ['pt-BR']);
  assert.equal(overrides['pt-BR'].needOptions, undefined);
  const owner = { name: 'Ronald', overrides };
  const first = chatbotStep({ language: 'pt-BR', latestMessage: 'oi', firstReply: true, owner });
  assert.equal(first.text, 'Opa, beleza?'); assert.equal(first.poll.options[3], 'Me liga');
  assert.equal(chatbotStep({ language: 'pt-BR', latestMessage: 'Me liga', state: { step: 'menu' }, owner }).step, 'handoff');
  assert.equal(texts('pt-BR', owner).demo('Barbearia X', 'https://x'), 'Olha só Barbearia X: https://x');
  assert.equal(normalizeTexts({ 'pt-BR': { demo: 'sem link' } })['pt-BR'], undefined);
});

test('aviso avulso para o dono: vai para o número de avisos e não repete o mesmo assunto', async (t) => {
  const f = workspaceFixture(t);
  assert.equal((await f.workspace.notifyOwner({ text: 'Teste', key: 'x' })).reason, 'no_owner');
  await f.workspace.saveSettings({ chatbot: { enabled: false, ownerPhone: '55 71 98125-8469' } });
  assert.equal((await f.workspace.notifyOwner({ text: 'Anunciante escalando', key: 'scale:1' })).queued, true);
  assert.equal((await f.workspace.notifyOwner({ text: 'Anunciante escalando', key: 'scale:1' })).queued, false);
  const jobs = f.workspace.read().jobs.filter((j) => j.kind === 'notify');
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].contact, '5571981258469');
});
