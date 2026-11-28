'use strict';
// Proteção do número do WhatsApp:
// - modo aquecimento: limite diário baixo nos primeiros dias de um número novo, subindo sozinho;
// - alerta de denúncia: resposta hostil (spam, denúncia, "como conseguiu meu número") bloqueia o
//   contato, não recebe resposta automática e pausa a fila pelo resto do dia.
const fs = require('node:fs');
const path = require('node:path');

// [até o dia N (inclusive), limite do dia]
const WARMUP_STEPS = [[3, 5], [7, 10], [14, 20], [21, 30]];
const WARMUP_DAYS = WARMUP_STEPS[WARMUP_STEPS.length - 1][0];

function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function daysBetween(start, today) {
  const [a, b] = [start, today].map((d) => Date.UTC(...d.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))));
  return Math.floor((b - a) / 86400000);
}

// Devolve { day, limit } enquanto o aquecimento vale, ou null quando acabou ou está desligado.
function warmupStatus(warmupStart, today = localDate()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(warmupStart || ''))) return null;
  const day = Math.max(1, daysBetween(warmupStart, today) + 1);
  const step = WARMUP_STEPS.find(([until]) => day <= until);
  return step ? { day, limit: step[1], totalDays: WARMUP_DAYS } : null;
}

// Limite efetivo do dia: o menor entre o configurado (0 = sem limite) e o do aquecimento.
function effectiveDailyLimit(dailyLimit, warmupStart, today = localDate()) {
  const warm = warmupStatus(warmupStart, today);
  if (!warm) return dailyLimit;
  return dailyLimit ? Math.min(dailyLimit, warm.limit) : warm.limit;
}

function normalize(text) {
  return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
}

const ALARM_PATTERNS = [
  /\bspam\b/, /\bdenunci/, /\breport(ed)? (you|this|your)\b/, /\bvou (te )?bloquear\b/, /\bbloquead[oa]\b/, /\bgolpe\b/, /\bgolpista/, /\bfraude\b/, /\bscam\b/,
  /(como|onde) (voce |vc |tu )?(conseguiu|arranjou|pegou|achou|obteve) (o |este |esse )?(meu )?(numero|contacto|contato)/,
  /quem (te |lhe )?(deu|passou|forneceu) (o |este |esse )?(meu )?(numero|contacto|contato)/,
  /\bpar(e|a|em) de (me )?(mandar|enviar|incomodar)/, /\bpara de (me )?(mandar|enviar|incomodar)/, /\bnao (me )?(mande|envie) mais\b/,
  /\bstop (messaging|texting|sending)\b/, /\bleave me alone\b/,
  /\bdeja de (escribir|enviar|molestar)/, /\bno (me )?(escribas|envies) mas\b/,
  /\blgpd\b/, /\brgpd\b/, /\bgdpr\b/, /\bprocon\b/,
];

function isAlarmReply(text) {
  const t = normalize(text);
  return t.length > 0 && t.length < 600 && ALARM_PATTERNS.some((re) => re.test(t));
}

function createNumberGuard(root, { now = () => new Date() } = {}) {
  const file = path.join(root, '.ploa-local', 'alerta-numero.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
  return {
    trip(reason, contactEnding = '') {
      const state = { date: localDate(now()), at: now().toISOString(), reason: String(reason).slice(0, 200), contactEnding: String(contactEnding).slice(-4) };
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(state, null, 2));
      return state;
    },
    // Alerta vale só no dia em que aconteceu; no dia seguinte a fila pode voltar.
    active() { const s = read(); return s && s.date === localDate(now()) ? s : null; },
    clear() { try { fs.rmSync(file, { force: true }); } catch {} },
  };
}

module.exports = { WARMUP_STEPS, warmupStatus, effectiveDailyLimit, isAlarmReply, createNumberGuard, localDate };
