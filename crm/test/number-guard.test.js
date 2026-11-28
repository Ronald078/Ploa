'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { warmupStatus, effectiveDailyLimit, isAlarmReply, createNumberGuard } = require('../lib/number-guard');
const { normalizeOperationSettings } = require('../lib/operation-settings');

test('aquecimento sobe o limite por etapas e termina no dia 22', () => {
  assert.deepEqual(warmupStatus('2026-11-28', '2026-11-28'), { day: 1, limit: 5, totalDays: 21 });
  assert.equal(warmupStatus('2026-11-28', '2026-12-01').limit, 10);
  assert.equal(warmupStatus('2026-11-28', '2026-12-08').limit, 20);
  assert.equal(warmupStatus('2026-11-28', '2026-12-18').limit, 30);
  assert.equal(warmupStatus('2026-11-28', '2026-12-19'), null);
  assert.equal(warmupStatus('', '2026-12-01'), null);
});

test('limite efetivo respeita o menor valor e o "sem limite"', () => {
  assert.equal(effectiveDailyLimit(35, '2026-11-28', '2026-11-29'), 5);
  assert.equal(effectiveDailyLimit(3, '2026-11-28', '2026-11-29'), 3);
  assert.equal(effectiveDailyLimit(0, '2026-11-28', '2026-11-29'), 5);
  assert.equal(effectiveDailyLimit(0, '', '2026-11-29'), 0);
  assert.equal(effectiveDailyLimit(35, '2026-01-01', '2026-11-29'), 35);
});

test('reconhece respostas de denúncia sem pegar respostas normais', () => {
  for (const text of ['Isso é spam', 'vou denunciar esse número', 'Como você conseguiu meu número?', 'quem te passou meu contacto', 'Para de me mandar mensagem', 'não me mande mais isso', 'GOLPE', 'stop messaging me', 'deja de escribirme', 'isso fere a LGPD']) assert.ok(isAlarmReply(text), text);
  for (const text of ['Olá, tenho interesse', 'Quanto custa?', 'Não tenho interesse, obrigado', 'Pode mandar o relatório', 'Bom dia!', 'qual o número do seu pix?']) assert.equal(isAlarmReply(text), false, text);
});

test('alerta vale só no dia em que aconteceu', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-guard-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let now = new Date(2026, 10, 28, 14, 0);
  const guard = createNumberGuard(dir, { now: () => now });
  assert.equal(guard.active(), null);
  guard.trip('isso é spam', '5511988887777');
  assert.equal(guard.active().contactEnding, '7777');
  now = new Date(2026, 10, 29, 8, 0);
  assert.equal(guard.active(), null);
});

test('configuração aceita e valida a data do aquecimento', () => {
  assert.equal(normalizeOperationSettings({ messages: { warmupStart: '2026-11-28' } }).messages.warmupStart, '2026-11-28');
  assert.equal(normalizeOperationSettings({ messages: { warmupStart: '' } }).messages.warmupStart, undefined);
  assert.throws(() => normalizeOperationSettings({ messages: { warmupStart: '28/11/2026' } }), /AAAA-MM-DD/);
});
