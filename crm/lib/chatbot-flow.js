'use strict';
// Atendimento em roteiro (chatbot): menus com opções clicáveis (enquete do WhatsApp) que também
// aceitam número ou texto livre. Quando a mensagem não se encaixa no roteiro, a IA responde.
// Este módulo é puro: decide o próximo passo; quem gera demo, envia e avisa é o workspace.

const norm = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const T = {
  // Fala em primeira pessoa, como quem mandou a primeira mensagem: a conversa continua com a mesma pessoa.
  'pt-BR': {
    hello: () => 'Obrigado por responder! Perguntei porque eu crio sites e sistemas pra negócios como o de vocês, e tive uma ideia que pode ajudar justamente nisso. Por onde você prefere começar?',
    menuTitle: 'Por onde começamos?',
    menu: ['Ver uma prévia do site do meu negócio', 'Saber valores', 'Já tenho site, quero melhorar', 'Prefiro conversar por aqui'],
    demo: (business, url) => `Fiz uma prévia de como poderia ficar o site${business ? ' da ' + business : ''}:\n${url}\n\nÉ só um rascunho pra você ter uma ideia, com fotos ilustrativas. Dá pra ajustar tudo.`,
    demoTitle: 'O que achou?',
    demoOptions: ['Gostei, quero um assim', 'Quero ajustar algumas coisas', 'Agora não'],
    noDemo: 'Te mostro sim! Antes, só quero entender melhor o negócio de vocês.',
    adjust: 'Boa! Me conta o que você mudaria ou o que não pode faltar no site.',
    later: 'Sem problema! Fico por aqui. Se mudar de ideia, é só me chamar.',
    pricing: 'O valor depende do que o site precisa fazer. Te faço duas perguntas rápidas pra acertar a proposta.',
    needTitle: 'O site precisa principalmente de quê? (pode marcar mais de uma)',
    needOptions: ['Mostrar serviços e contato', 'Agendamento online', 'Catálogo ou vendas', 'Outra coisa'],
    whenTitle: 'E pra quando você precisa?',
    whenOptions: ['O quanto antes', 'Ainda este mês', 'Sem pressa'],
    other: 'Me conta em poucas palavras o que o site precisa fazer.',
    existing: 'Legal! Qual é o endereço do site atual? Assim eu vejo o que dá pra melhorar.',
    handoff: 'Perfeito! Vou olhar isso com calma e já te chamo aqui.',
    qualified: 'Obrigado! Com isso já consigo montar a proposta. Vou olhar com calma e já te chamo aqui.',
  },
  'pt-PT': {
    hello: () => 'Obrigado pela resposta! Perguntei porque crio sites e sistemas para negócios como o vosso, e tive uma ideia que pode ajudar precisamente nisso. Por onde prefere começar?',
    menuTitle: 'Por onde começamos?',
    menu: ['Ver uma pré-visualização do website do meu negócio', 'Saber valores', 'Já tenho website, quero melhorar', 'Prefiro conversar por aqui'],
    demo: (business, url) => `Fiz uma pré-visualização de como poderia ficar o website${business ? ' de ' + business : ''}:\n${url}\n\nÉ só um rascunho para ter uma ideia, com fotografias ilustrativas. Dá para ajustar tudo.`,
    demoTitle: 'O que achou?',
    demoOptions: ['Gostei, quero um assim', 'Quero ajustar algumas coisas', 'Agora não'],
    noDemo: 'Mostro sim! Antes, só quero perceber melhor o vosso negócio.',
    adjust: 'Ótimo! Diga-me o que mudaria ou o que não pode faltar no website.',
    later: 'Sem problema! Fico por aqui. Se mudar de ideias, é só escrever.',
    pricing: 'O valor depende do que o website precisa de fazer. Faço-lhe duas perguntas rápidas para acertar a proposta.',
    needTitle: 'O website precisa principalmente de quê? (pode escolher mais de uma)',
    needOptions: ['Mostrar serviços e contacto', 'Marcações online', 'Catálogo ou vendas', 'Outra coisa'],
    whenTitle: 'E para quando precisa?',
    whenOptions: ['O quanto antes', 'Ainda este mês', 'Sem pressa'],
    other: 'Diga-me em poucas palavras o que o website precisa de fazer.',
    existing: 'Ótimo! Qual é o endereço do website atual? Assim vejo o que dá para melhorar.',
    handoff: 'Perfeito! Vou ver isto com calma e já lhe escrevo por aqui.',
    qualified: 'Obrigado! Com isto já consigo preparar a proposta. Vou ver com calma e já lhe escrevo por aqui.',
  },
  'en-US': {
    hello: () => 'Thanks for getting back to me! I asked because I build websites and systems for businesses like yours, and I had an idea that could help with exactly that. Where would you like to start?',
    menuTitle: 'Where should we start?',
    menu: ['See a preview of a website for my business', 'Ask about prices', 'I have a website and want to improve it', 'I would rather just chat here'],
    demo: (business, url) => `I made a preview of how ${business ? business + "'s" : 'your'} website could look:\n${url}\n\nIt is just a draft to give you an idea, with illustrative photos. Everything can be adjusted.`,
    demoTitle: 'What do you think?',
    demoOptions: ['I like it, I want one like this', 'I would change a few things', 'Not right now'],
    noDemo: 'Sure! First I would just like to understand your business a bit better.',
    adjust: 'Great! Tell me what you would change or what the website must have.',
    later: 'No problem! I am here if you change your mind.',
    pricing: 'The price depends on what the website needs to do. Two quick questions so I can get the proposal right.',
    needTitle: 'What does the website mainly need? (you can pick more than one)',
    needOptions: ['Show services and contact info', 'Online booking', 'Catalog or sales', 'Something else'],
    whenTitle: 'And when do you need it?',
    whenOptions: ['As soon as possible', 'This month', 'No rush'],
    other: 'Tell me in a few words what the website needs to do.',
    existing: 'Great! What is the address of your current website? I will see what can be improved.',
    handoff: 'Perfect! I will look into it and get back to you here shortly.',
    qualified: 'Thanks! That is enough for me to put together a proposal. I will look into it and get back to you here shortly.',
  },
  'es-ES': {
    hello: () => '¡Gracias por responder! Os lo preguntaba porque hago webs y sistemas para negocios como el vuestro, y se me ocurrió una idea que puede ayudar justo con eso. ¿Por dónde preferís empezar?',
    menuTitle: '¿Por dónde empezamos?',
    menu: ['Ver una vista previa de la web de mi negocio', 'Saber precios', 'Ya tengo web y quiero mejorarla', 'Prefiero hablar por aquí'],
    demo: (business, url) => `Hice una vista previa de cómo podría quedar la web${business ? ' de ' + business : ''}:\n${url}\n\nEs solo un borrador para que te hagas una idea, con fotos ilustrativas. Se puede ajustar todo.`,
    demoTitle: '¿Qué te parece?',
    demoOptions: ['Me gusta, quiero una así', 'Quiero ajustar algunas cosas', 'Ahora no'],
    noDemo: '¡Claro! Antes solo quiero entender mejor vuestro negocio.',
    adjust: '¡Genial! Cuéntame qué cambiarías o qué no puede faltar en la web.',
    later: '¡Sin problema! Sigo por aquí. Si cambias de idea, escríbeme.',
    pricing: 'El precio depende de lo que tenga que hacer la web. Dos preguntas rápidas para ajustar la propuesta.',
    needTitle: '¿Qué necesita principalmente la web? (puedes marcar varias)',
    needOptions: ['Mostrar servicios y contacto', 'Reservas online', 'Catálogo o ventas', 'Otra cosa'],
    whenTitle: '¿Y para cuándo la necesitas?',
    whenOptions: ['Lo antes posible', 'Este mes', 'Sin prisa'],
    other: 'Cuéntame en pocas palabras qué tiene que hacer la web.',
    existing: '¡Genial! ¿Cuál es la dirección de tu web actual? Así veo qué se puede mejorar.',
    handoff: '¡Perfecto! Lo miro con calma y te escribo por aquí enseguida.',
    qualified: '¡Gracias! Con esto ya puedo preparar la propuesta. Lo miro con calma y te escribo por aquí enseguida.',
  },
};

const KEYWORDS = {
  menu: [
    /\b(exemplo|example|ejemplo|modelo|demo|previa|preview|ver como|mostra|show me|muestra)\b/,
    /\b(valor|valores|preco|precos|quanto (custa|fica|sai)|orcamento|price|prices|cost|how much|precio|precios|cuanto)\b/,
    /\b(ja tenho (um )?(site|website)|tenho (um )?(site|website)|melhorar (o )?(meu )?(site|website)|have a website|improve|ya tengo (una )?web|mejorar)\b/,
    /\b(prefiro conversar|conversar por aqui|chat here|hablar por aqui|falar com|atendimento humano|atendente|humano|pessoa real|ligar|me liga|talk to|speak (to|with)|call me|hablar con|llamar)\b/,
  ],
  demo: [
    /\b(gostei|adorei|amei|curti|quero (um|uma)? ?(assim|igual)|ficou (lindo|otimo|bom|show|top)|perfeito|i like|love it|me gusta|me encanta)\b/,
    /\b(ajust|mudar|mudaria|alterar|trocar|change|cambiar|modificar)\b/,
    /\b(agora nao|nao agora|depois|mais tarde|not now|later|ahora no|despues|no gracias)\b/,
  ],
  need: [
    /\b(servico|servicos|contato|contacto|informac|services|contact|servicios)\b/,
    /\b(agend|marcac|reserva|booking|appointment|cita)\b/,
    /\b(catalog|loja|vend|produto|shop|store|sell|tienda|venta|producto)\b/,
    /\b(outra|outro|other|otra|otro)\b/,
  ],
  when: [
    /\b(o quanto antes|urgente|logo|rapido|asap|soon|lo antes|ya|pronto)\b/,
    /\b(este mes|esse mes|neste mes|ainda este mes|this month|este mes)\b/,
    /\b(sem pressa|tranquilo|sem urgencia|no rush|sin prisa|mas adelante)\b/,
  ],
};

const STEP_OPTIONS = { menu: 'menu', demo: 'demoOptions', need: 'needOptions', when: 'whenOptions' };

// O nome do dono aparece nos textos ("Falar com o Ronald"); outras empresas usam o nome configurado.
// owner: nome do dono ("Ronald") ou { name, overrides } com os textos editados na tela de atendimento.
function texts(language, owner = 'Ronald') {
  const name = owner && typeof owner === 'object' ? owner.name || 'Ronald' : owner || 'Ronald';
  const overrides = owner && typeof owner === 'object' ? owner.overrides?.[T[language] ? language : 'pt-BR'] : null;
  let base = T[language] || T['pt-BR'];
  if (overrides && typeof overrides === 'object') {
    base = { ...base };
    for (const key of EDITABLE) {
      const value = overrides[key];
      if (Array.isArray(base[key])) {
        if (Array.isArray(value) && value.length === base[key].length && value.every((v) => typeof v === 'string' && v.trim())) base[key] = value.map((v) => v.trim());
      } else if (typeof value === 'string' && value.trim()) {
        const text = value.trim();
        if (key === 'hello') base.hello = () => text;
        else if (key === 'demo') base.demo = (business, url) => text.replace(/\{empresa\}/g, business || '').replace(/\{link\}/g, url);
        else base[key] = text;
      }
    }
  }
  if (name === 'Ronald') return base;
  const swap = (v) => typeof v === 'string' ? v.replace(/\b(?:o |a |el |al )?Ronald(?:'s)?\b/g, (m) => (/^al /.test(m) ? 'a ' : '') + name) : Array.isArray(v) ? v.map(swap) : typeof v === 'function' ? (...a) => swap(v(...a)) : v;
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, swap(v)]));
}

// Textos que a pessoa pode editar na tela de atendimento (o significado de cada opção fica fixo).
const EDITABLE = ['hello', 'menuTitle', 'menu', 'demo', 'demoTitle', 'demoOptions', 'noDemo', 'adjust', 'later', 'pricing', 'needTitle', 'needOptions', 'whenTitle', 'whenOptions', 'other', 'existing', 'qualified', 'handoff'];
function defaultTexts(language = 'pt-BR') {
  const t = T[language] || T['pt-BR'];
  return Object.fromEntries(EDITABLE.map((key) => [key, key === 'hello' ? t.hello() : key === 'demo' ? t.demo('{empresa}', '{link}') : t[key]]));
}
function normalizeTexts(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  for (const [language, values] of Object.entries(raw)) {
    if (!T[language] || !values || typeof values !== 'object') continue;
    const clean = {};
    for (const key of EDITABLE) {
      const base = T[language][key], value = values[key];
      if (Array.isArray(base) && Array.isArray(value) && value.length === base.length) {
        const list = value.map((v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 100));
        if (list.every(Boolean)) clean[key] = list;
      } else if (!Array.isArray(base) && typeof value === 'string' && value.trim()) clean[key] = value.trim().slice(0, key === 'demo' ? 600 : 400);
    }
    if (clean.demo && !clean.demo.includes('{link}')) delete clean.demo;
    if (Object.keys(clean).length) out[language] = clean;
  }
  return out;
}

// Escolha da pessoa: número (1, "2.", "opção 3"), texto da opção (voto da enquete) ou palavra-chave.
function pickOption(step, message, language, owner) {
  const t = texts(language, owner), options = t[STEP_OPTIONS[step]];
  if (!options) return -1;
  const value = norm(message);
  if (!value) return -1;
  const number = /^(?:op(?:cao|tion|cion)?\s*)?([1-9])\s*[).:-]?$/.exec(value);
  if (number) { const i = Number(number[1]) - 1; return i < options.length ? i : -1; }
  const exact = [t, ...Object.values(T)].map((x) => x[STEP_OPTIONS[step]].map(norm));
  for (const list of exact) { const i = list.indexOf(value); if (i >= 0) return i; }
  if (value.length > 140) return -1;
  const hits = KEYWORDS[step].map((re, i) => (re.test(value) ? i : -1)).filter((i) => i >= 0);
  return hits.length === 1 ? hits[0] : -1;
}

// "O que o site precisa" aceita mais de uma opção; as outras perguntas, uma só.
const poll = (title, options, multiple = false) => ({ title, options: options.slice(0, 12), ...(multiple ? { multiple: true } : {}) });

// Várias escolhas numa resposta ("1 e 2", "Agendamento online + Catálogo ou vendas"): devolve os índices.
function pickMany(step, message, language, owner) {
  const parts = String(message || '').split(/\s*(?:\+|,|;|\/|\be\b|\band\b|\by\b)\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return [];
  const picks = [...new Set(parts.map((p) => pickOption(step, p, language, owner)))];
  return picks.length >= 2 && picks.every((i) => i >= 0) ? picks.sort() : [];
}

// state: record.chatbot ({ step, startedAt }). Devolve null quando a IA deve responder.
function chatbotStep({ language, latestMessage, contactName = '', business = '', state = null, demoAvailable = false, firstReply = false, owner }) {
  const t = texts(language, owner);
  const step = state?.step || null;
  if (step === 'handoff' || step === 'closed' || step === 'ai') return null;
  if (!step) {
    if (!firstReply) return null;
    const choice = pickOption('menu', latestMessage, language, owner);
    if (choice >= 0) return chatbotStep({ language, latestMessage, contactName, business, state: { step: 'menu' }, demoAvailable, owner });
    // Pergunta longa e específica: deixa a IA responder e não força o menu.
    if (norm(latestMessage).length > 160 || /\?/.test(latestMessage) && norm(latestMessage).length > 60) return { step: 'ai', aiFallback: true };
    return { step: 'menu', text: t.hello(contactName), poll: poll(t.menuTitle, t.menu) };
  }
  if (step === 'need') {
    const many = pickMany('need', latestMessage, language, owner);
    if (many.length) {
      const chosen = many.filter((i) => i !== 3).map((i) => t.needOptions[i]);
      if (!chosen.length) return { step: 'need_other', text: t.other };
      return { step: 'when', poll: poll(t.whenTitle, t.whenOptions), memory: { need: chosen.join(', ') } };
    }
  }
  const choice = pickOption(step, latestMessage, language, owner);
  if (choice < 0) return { step, aiFallback: true, repeatPoll: STEP_OPTIONS[step] ? poll(t[step === 'menu' ? 'menuTitle' : step + 'Title'], t[STEP_OPTIONS[step]], step === 'need') : null };
  if (step === 'menu') {
    if (choice === 0) return demoAvailable ? { step: 'demo', demo: true } : { step: 'need', text: t.noDemo, poll: poll(t.needTitle, t.needOptions, true) };
    if (choice === 1) return { step: 'need', text: t.pricing, poll: poll(t.needTitle, t.needOptions, true), memory: { interest: 'price' } };
    if (choice === 2) return { step: 'ai', text: t.existing, memory: { interest: 'improve_existing' } };
    return { step: 'handoff', text: t.handoff, handoff: 'O lead pediu para falar com você.' };
  }
  if (step === 'demo') {
    if (choice === 0) return { step: 'need', text: t.pricing, poll: poll(t.needTitle, t.needOptions, true), hot: 'O lead gostou do demo e quer um site assim.' };
    if (choice === 1) return { step: 'ai', text: t.adjust, hot: 'O lead viu o demo e quer ajustes.' };
    return { step: 'closed', text: t.later, closed: true };
  }
  if (step === 'need') {
    if (choice === 3) return { step: 'need_other', text: t.other };
    return { step: 'when', poll: poll(t.whenTitle, t.whenOptions), memory: { need: t.needOptions[choice] } };
  }
  if (step === 'when') {
    return { step: 'handoff', text: t.qualified, memory: { timing: t.whenOptions[choice] }, handoff: 'Lead qualificado: pronto para receber a proposta.', hot: true };
  }
  return null;
}

// Texto livre depois de "Outra coisa": guarda e segue para o prazo.
function freeTextStep({ language, latestMessage, state, owner }) {
  if (state?.step !== 'need_other') return null;
  const t = texts(language, owner);
  if (norm(latestMessage).length < 3) return null;
  return { step: 'when', poll: poll(t.whenTitle, t.whenOptions), memory: { need: String(latestMessage).trim().slice(0, 300) } };
}

function demoMessage(language, business, url, owner) { return texts(language, owner).demo(business, url); }
function demoPoll(language, owner) { const t = texts(language, owner); return poll(t.demoTitle, t.demoOptions); }

function ownerNotice({ leadName, phone, reason, need, timing, lastMessage }) {
  return [`🔥 Ploa: ${reason}`, `Lead: ${leadName || 'sem nome'} (+${phone})`, need ? `Precisa: ${need}` : '', timing ? `Prazo: ${timing}` : '',
    lastMessage ? `Última mensagem: "${String(lastMessage).slice(0, 200)}"` : '', `Abrir conversa: https://wa.me/${phone}`].filter(Boolean).join('\n');
}

module.exports = { chatbotStep, freeTextStep, pickOption, demoMessage, demoPoll, ownerNotice, texts, defaultTexts, normalizeTexts, EDITABLE };
