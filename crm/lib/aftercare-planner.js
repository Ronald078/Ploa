'use strict';
// Pós-venda automático (plano de vendas, etapa 7): a venda não termina no pagamento.
// Para quem virou cliente (status "ganho"): conferir se está tudo bem, pedir indicação e oferecer novidades.
// Conta a partir do dia em que o Ploa viu o lead como cliente. Nunca interrompe uma conversa recente.
const { businessHours } = require('./rescue-planner');

const DAY = 86400000;
const DEFAULTS = { enabled: false, checkinDays: 21, referralDays: 45, upsellDays: 120, referralReward: '', dailyLimit: 5 };
const STEPS = ['checkin', 'referral', 'upsell'];

const TEXTS = {
  'pt-BR': {
    checkin: 'Oi, {nome}! Passando pra saber como está o site: está tudo funcionando bem e do jeito que vocês queriam? Se precisar de qualquer ajuste, é só me falar.',
    referral: 'Oi, {nome}! Fico feliz que o site esteja no ar. Se você conhecer outro negócio que também precise de um site ou sistema, eu agradeço muito a indicação{recompensa}. Pode me passar o contato ou só falar de mim pra pessoa.',
    reward: ' (como agradecimento, {premio})',
    upsell: 'Oi, {nome}! Tudo certo por aí? Se em algum momento quiserem acrescentar algo novo ao site, como agendamento, pedidos ou um catálogo, me chama que eu te mostro as opções.',
  },
  'pt-PT': {
    checkin: 'Olá, {nome}! Só para saber como está o website: está tudo a funcionar bem e como queriam? Se precisarem de algum ajuste, é só dizer.',
    referral: 'Olá, {nome}! Fico contente por o website estar no ar. Se conhecerem outro negócio que também precise de um website ou sistema, agradeço muito a recomendação{recompensa}. Podem passar-me o contacto ou só falar de mim.',
    reward: ' (como agradecimento, {premio})',
    upsell: 'Olá, {nome}! Está tudo bem por aí? Se quiserem acrescentar algo novo ao website, como marcações, encomendas ou um catálogo, digam-me que eu mostro-vos as opções.',
  },
  'es-ES': {
    checkin: '¡Hola, {nome}! Solo quería saber qué tal va la web: ¿funciona todo bien y como queríais? Si necesitáis algún ajuste, decídmelo.',
    referral: '¡Hola, {nome}! Me alegra que la web ya esté funcionando. Si conocéis otro negocio que también necesite una web o un sistema, os agradezco mucho la recomendación{recompensa}. Podéis pasarme el contacto o simplemente hablarle de mí.',
    reward: ' (como agradecimiento, {premio})',
    upsell: '¡Hola, {nome}! ¿Todo bien por ahí? Si en algún momento queréis añadir algo nuevo a la web, como reservas, pedidos o un catálogo, escribidme y os enseño las opciones.',
  },
  'en-US': {
    checkin: 'Hi, {nome}! Just checking in on the website: is everything working well and the way you wanted? If you need any changes, just let me know.',
    referral: 'Hi, {nome}! Glad the website is live. If you know another business that could use a website or system, I’d really appreciate the referral{recompensa}. You can send me their contact or just mention me to them.',
    reward: ' (as a thank-you, {premio})',
    upsell: 'Hi, {nome}! Hope all is well. If you ever want to add something new to the website, like bookings, orders or a catalog, reach out and I’ll show you the options.',
  },
};

function normalizeAftercare(raw = {}, previous = {}) {
  const base = { ...DEFAULTS, ...previous, ...(raw && typeof raw === 'object' ? raw : {}) };
  const days = (v, d) => Math.min(365, Math.max(3, Math.round(Number(v)) || d));
  return {
    enabled: base.enabled === true,
    checkinDays: days(base.checkinDays, 21),
    referralDays: days(base.referralDays, 45),
    upsellDays: days(base.upsellDays, 120),
    referralReward: String(base.referralReward || '').trim().slice(0, 120),
    dailyLimit: Math.min(20, Math.max(1, Math.round(Number(base.dailyLimit)) || 5)),
    texts: Object.fromEntries(Object.entries(base.texts && typeof base.texts === 'object' ? base.texts : {}).filter(([lang]) => TEXTS[lang]).map(([lang, v]) => [lang, Object.fromEntries(STEPS.map((k) => [k, String(v?.[k] || '').trim().slice(0, 600)]).filter(([, t]) => t))])),
  };
}

function languageOf(lead = {}) {
  const country = String(lead.pais || '');
  if (/portugal/i.test(country)) return 'pt-PT';
  if (/espanha|españa|spain/i.test(country)) return 'es-ES';
  if (/estados unidos|united states|canad/i.test(country)) return 'en-US';
  return 'pt-BR';
}

// requireCustom: conta de empresa só envia com o texto que ela mesma escreveu.
function aftercareText(step, language, settings, lead, { requireCustom = false } = {}) {
  const custom = settings.texts?.[language]?.[step];
  if (requireCustom && !custom) return '';
  const t = custom ? { ...(TEXTS[language] || TEXTS['pt-BR']), [step]: custom } : (TEXTS[language] || TEXTS['pt-BR']);
  const reward = step === 'referral' && settings.referralReward ? t.reward.replace('{premio}', settings.referralReward) : '';
  return t[step].replace('{recompensa}', reward).replace('{nome}', String(lead.nome || '').trim() || '').replace(/,\s*!/, '!').trim();
}

// Devolve { step, text } quando chega a hora do próximo passo; null caso contrário.
function planAftercare({ lead, record = {}, events = [], settings, now = new Date(), requireCustom = false }) {
  if (!settings?.enabled || lead.status !== 'ganho' || lead.vinculo_pendente) return null;
  const care = record.aftercare;
  if (!care?.since) return null; // o runner marca "since" na primeira vez que vê o cliente
  const sent = care.sent || {};
  const next = STEPS.find((step) => !sent[step]);
  if (!next) return null;
  const wait = { checkin: settings.checkinDays, referral: settings.referralDays, upsell: settings.upsellDays }[next] * DAY;
  if (now.getTime() - Date.parse(care.since) < wait) return null;
  // Conversa nos últimos 5 dias: não interrompe; tenta de novo depois.
  const recent = events.some((e) => e.contact === lead.id && ['in', 'out'].includes(e.direction) && now.getTime() - Date.parse(e.at) < 5 * DAY);
  if (recent || !businessHours(now, lead.fuso)) return null;
  const text = aftercareText(next, languageOf(lead), settings, lead, { requireCustom });
  return text ? { step: next, text } : null;
}

const defaultAftercareTexts = (language = 'pt-BR') => Object.fromEntries(STEPS.map((k) => [k, (TEXTS[language] || TEXTS['pt-BR'])[k]]));
module.exports = { planAftercare, normalizeAftercare, aftercareText, defaultAftercareTexts, DEFAULTS, STEPS };
