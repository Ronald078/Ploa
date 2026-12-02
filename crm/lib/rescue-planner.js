'use strict';
// Resgate de leads que responderam e depois sumiram.
// Regras: só quem recebeu disparo do Ploa E respondeu pelo menos uma vez; nós falamos por último;
// 1º resgate após 2 dias de silêncio, 2º resgate 5 dias depois; depois disso o lead vai para "Sem avanço".
// Envia só em horário comercial (9h–18h, segunda a sábado, no fuso do lead). Nunca inventa desconto:
// a condição especial só aparece se você cadastrar uma.

const DAY = 86400000;
const DEFAULTS = { enabled: false, firstDays: 2, secondDays: 5, closeDays: 5, offer: '', offerLast: '', dailyLimit: 15, includeHuman: false, discountPercent: 0, freeFirstMonthLast: false };

const TEXTS = {
  'pt-BR': {
    demo: 'Oi, tudo bem? Conseguiu dar uma olhada na prévia do site? Se quiser, ajusto o que precisar.',
    price: 'Oi, tudo bem? Ficou alguma dúvida sobre o site?{condicao} Se quiser, te mando a proposta certinha.',
    need: 'Oi, tudo bem? Ficou faltando só me dizer o que o site precisa ter. Assim já te mando a proposta.',
    when: 'Oi, tudo bem? Ficou faltando só me dizer pra quando você precisa do site. Assim já te mando a proposta.',
    general: 'Oi, tudo bem? Passando pra saber se ainda faz sentido conversarmos sobre o site de vocês.',
    last: 'Oi! Vou deixar seu contato separado por aqui.{condicao} Se quiser retomar o site, é só me chamar.',
    offerFirst: ' Essa semana consigo fazer com {oferta}.',
    offerLast: ' A condição de {oferta} vale até o fim da semana.',
  },
  'pt-PT': {
    demo: 'Olá, tudo bem? Conseguiu ver a pré-visualização do website? Se quiser, ajusto o que precisar.',
    price: 'Olá, tudo bem? Ficou alguma dúvida sobre o website?{condicao} Se quiser, envio-lhe a proposta certa.',
    need: 'Olá, tudo bem? Só ficou a faltar dizer-me o que o website precisa de ter. Assim envio-lhe já a proposta.',
    when: 'Olá, tudo bem? Só ficou a faltar dizer-me para quando precisa do website. Assim envio-lhe já a proposta.',
    general: 'Olá, tudo bem? Passo só para saber se ainda faz sentido falarmos sobre o vosso website.',
    last: 'Olá! Vou deixar o seu contacto guardado por aqui.{condicao} Se quiser retomar o website, é só escrever.',
    offerFirst: ' Esta semana consigo fazer com {oferta}.',
    offerLast: ' A condição de {oferta} é válida até ao fim da semana.',
  },
  'en-US': {
    demo: 'Hi, how are you? Did you get a chance to look at the website preview? I can adjust anything you need.',
    price: 'Hi, how are you? Any questions about the website?{condicao} If you like, I can send you the exact proposal.',
    need: 'Hi, how are you? You just need to tell me what the website should have, and I will send you the proposal.',
    when: 'Hi, how are you? You just need to tell me when you need the website, and I will send you the proposal.',
    general: 'Hi, how are you? Just checking whether it still makes sense to talk about your website.',
    last: 'Hi! I will keep your contact saved here.{condicao} If you want to pick up the website again, just message me.',
    offerFirst: ' This week I can do it with {oferta}.',
    offerLast: ' The {oferta} offer is valid until the end of the week.',
  },
  'es-ES': {
    demo: 'Hola, ¿qué tal? ¿Pudiste ver la vista previa de la web? Si quieres, ajusto lo que necesites.',
    price: 'Hola, ¿qué tal? ¿Te quedó alguna duda sobre la web?{condicao} Si quieres, te envío la propuesta exacta.',
    need: 'Hola, ¿qué tal? Solo falta que me digas qué tiene que tener la web. Así te envío la propuesta.',
    when: 'Hola, ¿qué tal? Solo falta que me digas para cuándo necesitas la web. Así te envío la propuesta.',
    general: 'Hola, ¿qué tal? Paso a saber si todavía tiene sentido hablar sobre vuestra web.',
    last: '¡Hola! Dejo tu contacto guardado por aquí.{condicao} Si quieres retomar la web, escríbeme.',
    offerFirst: ' Esta semana puedo hacerla con {oferta}.',
    offerLast: ' La condición de {oferta} vale hasta el final de la semana.',
  },
};
const EDITABLE = ['demo', 'price', 'need', 'when', 'general', 'last'];

function normalizeRescue(raw = {}, previous = {}) {
  const value = raw && typeof raw === 'object' ? raw : {};
  const base = { ...DEFAULTS, ...previous };
  const int = (v, min, max, fallback) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; };
  const texts = {};
  const source = value.texts === undefined ? previous.texts : value.texts;
  for (const [language, values] of Object.entries(source && typeof source === 'object' ? source : {})) {
    if (!TEXTS[language] || !values || typeof values !== 'object') continue;
    const clean = {};
    for (const key of EDITABLE) if (typeof values[key] === 'string' && values[key].trim()) clean[key] = values[key].replace(/\s+/g, ' ').trim().slice(0, 400);
    if (Object.keys(clean).length) texts[language] = clean;
  }
  return {
    enabled: value.enabled === undefined ? base.enabled === true : value.enabled === true,
    firstDays: int(value.firstDays, 1, 14, base.firstDays),
    secondDays: int(value.secondDays, 1, 30, base.secondDays),
    closeDays: int(value.closeDays, 1, 30, base.closeDays),
    offer: value.offer === undefined ? String(base.offer || '') : String(value.offer || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    // Condição do último resgate (pode ser maior que a do primeiro). Vazia = usa a mesma do primeiro.
    offerLast: value.offerLast === undefined ? String(base.offerLast || '') : String(value.offerLast || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    dailyLimit: int(value.dailyLimit, 1, 100, base.dailyLimit),
    includeHuman: value.includeHuman === undefined ? base.includeHuman === true : value.includeHuman === true,
    // Bloco visual de preço: desconto no site (1º resgate de valor e último) e 1ª mensalidade grátis (só no último).
    discountPercent: int(value.discountPercent, 0, 50, Number(base.discountPercent) || 0),
    freeFirstMonthLast: value.freeFirstMonthLast === undefined ? base.freeFirstMonthLast === true : value.freeFirstMonthLast === true,
    texts,
  };
}

// price: { currency, amount } (valor fechado) ou { currency, min, max } (faixa), e monthly (mensalidade).
// Usa o riscado (~texto~) e o negrito (*texto*) do WhatsApp para a pessoa ver o desconto sem ler a mensagem.
function priceBlock(kind, language, settings, price) {
  if (!price || !['price', 'last'].includes(kind)) return '';
  const pct = Number(settings.discountPercent) || 0;
  const freeMonth = kind === 'last' && settings.freeFirstMonthLast === true && Number(price.monthly) > 0;
  if (!pct && !freeMonth) return '';
  const locale = TEXTS[language] ? language : 'pt-BR';
  const money = (v) => new Intl.NumberFormat(locale, { style: 'currency', currency: price.currency || 'BRL' }).format(v);
  const cut = (v) => require('./charm-price').charmIf(Math.round(v * (1 - pct / 100) * 100) / 100, v);
  const words = { 'pt-BR': ['Site', 'de desconto', 'Mensalidade do 1º mês', ' a '], 'pt-PT': ['Website', 'de desconto', 'Mensalidade do 1.º mês', ' a '], 'en-US': ['Website', 'off', 'First month fee', ' to '], 'es-ES': ['Web', 'de descuento', 'Cuota del 1.er mes', ' a '] }[locale];
  const lines = [];
  if (pct) {
    if (Number.isFinite(price.amount) && price.amount > 0) lines.push(`${words[0]}: ~${money(price.amount)}~ *${money(cut(price.amount))}* (${pct}% ${words[1]})`);
    else if (price.min > 0 && price.max > 0) lines.push(`${words[0]}: ~${money(price.min)}${words[3]}${money(price.max)}~ *${money(cut(price.min))}${words[3]}${money(cut(price.max))}* (${pct}% ${words[1]})`);
  }
  if (freeMonth) lines.push(`${words[2]}: ~${money(price.monthly)}~ *${money(0)}*`);
  return lines.join('\n');
}

// Preço de referência do lead: o último valor apresentado, ou a oferta cadastrada para o país dele.
function priceFor(record = {}, offers = []) {
  const monthlyOf = (text) => { const m = /(\d+(?:[.,]\d{1,2})?)\s*(?:\/\s*m[eê]s|por m[eê]s|ao m[eê]s|mensais|per month|al mes|por mes)/i.exec(String(text || '')); return m ? Number(m[1].replace(',', '.')) : 0; };
  const quoted = record.lastQuotedOffer;
  if (quoted) {
    const fixed = Number(quoted.amount);
    return { currency: quoted.currency, monthly: monthlyOf(quoted.maintenance),
      ...(quoted.pricingMode === 'range' || !Number.isFinite(fixed) ? { min: Number(quoted.amountMin ?? quoted.amount) || 0, max: Number(quoted.amountMax) || 0 } : { amount: fixed }) };
  }
  const offer = offers[0];
  if (!offer) return null;
  return { currency: offer.currency, monthly: monthlyOf(offer.maintenance),
    ...(offer.pricingMode === 'range' ? { min: Number(offer.amount) || 0, max: Number(offer.amountMax) || 0 } : { amount: Number(offer.amount) || 0 }) };
}

function languageOf(lead) {
  return lead.classificacao_idioma || (/^351/.test(lead.id || lead.numero) ? 'pt-PT' : /^34/.test(lead.id || lead.numero) ? 'es-ES' : /^1/.test(lead.id || lead.numero) ? 'en-US' : 'pt-BR');
}

function localHour(now, zone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(now);
    return { hour: Number(parts.find((p) => p.type === 'hour').value), weekday: parts.find((p) => p.type === 'weekday').value };
  } catch { return { hour: now.getHours(), weekday: 'Mon' }; }
}
function businessHours(now, zone) {
  const { hour, weekday } = localHour(now, zone || 'America/Sao_Paulo');
  return weekday !== 'Sun' && hour >= 9 && hour < 18;
}

// Onde o lead parou, para escolher a mensagem.
function stageOf(record = {}) {
  const step = record.chatbot?.step;
  if (record.lastQuotedOffer) return 'price';
  if (step === 'demo') return 'demo';
  if (step === 'need' || step === 'need_other') return 'need';
  if (step === 'when') return 'when';
  return 'general';
}

function rescueText(kind, language, settings) {
  const base = TEXTS[language] || TEXTS['pt-BR'];
  const custom = settings.texts?.[TEXTS[language] ? language : 'pt-BR']?.[kind];
  const template = custom || base[kind];
  const offer = String((kind === 'last' && settings.offerLast) || settings.offer || '').trim();
  const condition = offer ? (kind === 'last' ? base.offerLast : base.offerFirst).replace('{oferta}', offer) : '';
  return template.replace('{condicao}', kind === 'price' || kind === 'last' ? condition : '').replace(/\s+/g, ' ').trim();
}

// Decide o próximo passo do resgate para um lead. Devolve { action: 'send'|'close', ... } ou null.
function planRescue({ lead, record = {}, events = [], settings, now = new Date(), offers = [] }) {
  if (!settings?.enabled) return null;
  if (lead.vinculo_pendente || ['ganho', 'perdido', 'nao_contatar', 'automatico'].includes(lead.status)) return null;
  if (record.mode === 'human' && !settings.includeHuman) return null;
  const mine = events.filter((e) => e.contact === lead.id && ['in', 'out'].includes(e.direction) && (e.text || e.direction === 'in'));
  const prospected = mine.some((e) => e.direction === 'out' && e.actor === 'script');
  const replies = mine.filter((e) => e.direction === 'in' && e.actor !== 'bot');
  if (!prospected || !replies.length) return null;
  const last = mine.reduce((acc, e) => (Date.parse(e.at) > Date.parse(acc?.at || 0) ? e : acc), null);
  if (!last || last.direction !== 'out') return null; // a pessoa falou por último: é a vez de responder, não de resgatar
  const lastInAt = Math.max(...replies.map((e) => Date.parse(e.at) || 0));
  const rescue = record.rescue && Date.parse(record.rescue.lastAt) > lastInAt ? record.rescue : { count: 0 };
  const since = now.getTime() - Date.parse(rescue.count ? rescue.lastAt : last.at);
  const language = languageOf(lead);
  if (rescue.count >= 2) {
    return since >= settings.closeDays * DAY ? { action: 'close', reason: 'Sem resposta depois de 2 resgates.' } : null;
  }
  const wait = (rescue.count === 0 ? settings.firstDays : settings.secondDays) * DAY;
  if (since < wait || !businessHours(now, lead.fuso)) return null;
  const kind = rescue.count === 0 ? stageOf(record) : 'last';
  const block = priceBlock(kind, language, settings, priceFor(record, offers));
  return { action: 'send', attempt: rescue.count + 1, kind, text: [rescueText(kind, language, settings), block].filter(Boolean).join('\n\n'), language };
}

function defaultRescueTexts(language = 'pt-BR') {
  const base = TEXTS[language] || TEXTS['pt-BR'];
  return Object.fromEntries(EDITABLE.map((key) => [key, base[key]]));
}

module.exports = { planRescue, normalizeRescue, rescueText, priceBlock, priceFor, stageOf, businessHours, defaultRescueTexts, DEFAULTS, EDITABLE };
