'use strict';
// Início diário programado da fila de disparos, no horário local do computador.
// A janela evita disparar horas depois quando o Ploa só foi aberto mais tarde.

const SCHEDULE_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DEFAULT_WINDOW_MINUTES = 120;

function localDay(now) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function scheduleDecision({ now = new Date(), scheduleTime = '', lastStartedDay = '', windowMinutes = DEFAULT_WINDOW_MINUTES } = {}) {
  const match = SCHEDULE_PATTERN.exec(String(scheduleTime || ''));
  if (!match) return { start: false, reason: 'desligado' };
  const day = localDay(now);
  if (lastStartedDay === day) return { start: false, reason: 'ja_iniciado_hoje', day };
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const minutesTarget = Number(match[1]) * 60 + Number(match[2]);
  if (minutesNow < minutesTarget) return { start: false, reason: 'antes_do_horario', day };
  if (minutesNow >= minutesTarget + windowMinutes) return { start: false, reason: 'fora_da_janela', day };
  return { start: true, reason: 'horario', day };
}

function createOutreachSchedule({ readSettings, start, isActive, log = () => {}, now = () => new Date(),
  setInterval = global.setInterval, clearInterval = global.clearInterval, intervalMs = 30000 }) {
  let lastStartedDay = '';
  let lastFailureNotice = '';
  let timer = null;
  let ticking = false;
  async function tick() {
    if (ticking) return;
    ticking = true;
    try {
      const settings = await readSettings();
      const enabled = settings?.messages?.scheduleEnabled === true;
      const decision = scheduleDecision({ now: now(), scheduleTime: enabled ? settings.messages.scheduleTime : '', lastStartedDay });
      if (!decision.start) return decision;
      if (isActive()) { lastStartedDay = decision.day; return { start: false, reason: 'ja_em_execucao' }; }
      try {
        start();
        lastStartedDay = decision.day;
        log(`Fila iniciada automaticamente pelo horário programado (${settings.messages.scheduleTime}).`);
        return { start: true };
      } catch (error) {
        const notice = `${decision.day}:${error.message}`;
        if (notice !== lastFailureNotice) { lastFailureNotice = notice; log(`Horário programado: ainda não foi possível iniciar a fila (${error.message}). Nova tentativa em instantes.`); }
        return { start: false, reason: 'falha', error: error.message };
      }
    } catch {
      return { start: false, reason: 'configuracao_indisponivel' };
    } finally {
      ticking = false;
    }
  }
  return {
    tick,
    begin() { if (!timer) { timer = setInterval(() => { void tick(); }, intervalMs); timer?.unref?.(); } },
    stop() { if (timer) clearInterval(timer); timer = null; },
    get lastStartedDay() { return lastStartedDay; },
  };
}

module.exports = { SCHEDULE_PATTERN, scheduleDecision, createOutreachSchedule };
