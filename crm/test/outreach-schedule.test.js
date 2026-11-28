'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { scheduleDecision, createOutreachSchedule } = require('../lib/outreach-schedule');
const { normalizeOperationSettings } = require('../lib/operation-settings');

const at = (h, m) => new Date(2026, 10, 27, h, m, 0);

test('decide iniciar só no horário, dentro da janela e uma vez por dia', () => {
  assert.equal(scheduleDecision({ now: at(7, 59), scheduleTime: '08:00' }).start, false);
  assert.equal(scheduleDecision({ now: at(8, 0), scheduleTime: '08:00' }).start, true);
  assert.equal(scheduleDecision({ now: at(9, 30), scheduleTime: '08:00' }).start, true);
  assert.equal(scheduleDecision({ now: at(10, 0), scheduleTime: '08:00' }).reason, 'fora_da_janela');
  assert.equal(scheduleDecision({ now: at(8, 5), scheduleTime: '08:00', lastStartedDay: '2026-11-27' }).reason, 'ja_iniciado_hoje');
  assert.equal(scheduleDecision({ now: at(8, 5), scheduleTime: '' }).reason, 'desligado');
  assert.equal(scheduleDecision({ now: at(8, 5), scheduleTime: '25:00' }).reason, 'desligado');
});

test('agenda inicia a fila uma vez, tenta de novo após falha e respeita fila ativa', async () => {
  let clock = at(8, 1), starts = 0, active = false, fail = true;
  const logs = [];
  const schedule = createOutreachSchedule({
    readSettings: async () => ({ messages: { scheduleTime: '08:00', scheduleEnabled: true } }),
    start: () => { if (fail) throw new Error('WhatsApp iniciando'); starts++; },
    isActive: () => active, log: text => logs.push(text), now: () => clock,
    setInterval: () => ({}), clearInterval: () => {},
  });
  assert.equal((await schedule.tick()).reason, 'falha');
  await schedule.tick();
  assert.equal(logs.filter(line => line.includes('ainda não foi possível')).length, 1);
  fail = false;
  assert.equal((await schedule.tick()).start, true);
  assert.equal(starts, 1);
  assert.equal((await schedule.tick()).reason, 'ja_iniciado_hoje');
  clock = at(8, 2); clock.setDate(28); active = true;
  assert.equal((await schedule.tick()).reason, 'ja_em_execucao');
  assert.equal(starts, 1);
});

test('início automático desligado não inicia mesmo com horário', async () => {
  let starts = 0;
  const schedule = createOutreachSchedule({ readSettings: async () => ({ messages: { scheduleTime: '08:00' } }), start: () => { starts++; }, isActive: () => false, now: () => at(8, 5), setInterval: () => ({}), clearInterval: () => {} });
  assert.equal((await schedule.tick()).reason, 'desligado');
  assert.equal(starts, 0);
  assert.throws(() => normalizeOperationSettings({ messages: { scheduleEnabled: true } }), /Defina o horário/);
  assert.equal(normalizeOperationSettings({ messages: { scheduleTime: '08:00', scheduleEnabled: true } }).messages.scheduleEnabled, true);
});

test('horário programado é opcional e validado nas configurações', () => {
  assert.equal(normalizeOperationSettings({ messages: {} }).messages.scheduleTime, undefined);
  assert.equal(normalizeOperationSettings({ messages: { scheduleTime: '08:00' } }).messages.scheduleTime, '08:00');
  assert.throws(() => normalizeOperationSettings({ messages: { scheduleTime: '8h' } }), /HH:MM/);
});
