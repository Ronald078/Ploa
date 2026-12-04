'use strict';
// Trava de segurança antes de o chatbot ou a IA responderem sozinhos.
// Não responde quando:
//  - a mensagem chegou sem texto (áudio, foto, figurinha ou mensagem que o WhatsApp não deixou ler);
//  - a mensagem é antiga (o WhatsApp reenvia conversas ao conectar um número novo);
//  - o contato já recusou antes ("não tenho interesse", "não quero"...), mesmo que o status não tenha sido marcado;
//  - quem respondeu é um robô/atendente automático da empresa.
// Nesses casos a conversa vai para você (modo humano), com o motivo.
// Normaliza acentos e abreviações do WhatsApp ("nn", "ñ", "n", "naum", "tô", "obg", "vlw") para "nao", "estou", "obrigado".
const norm = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[.,;:!?…]+/g, ' ').replace(/\b(nn|n|naum|nao+|ñ|nope)\b/g, 'nao').replace(/\b(to|tou|tamo|tamos)\b/g, 'estou')
  .replace(/\b(obg|obgd|obgda|obgdo|brigad[oa]|vlw|valeu)\b/g, 'obrigado').replace(/\s+/g, ' ').trim();

const REFUSAL = [
  // Qualquer "não ... interesse/interessado(a)" em até 4 palavras: "não tenho interesse", "não estou interessada", "não temos mais interesse".
  /\bnao (\w+ ){0,3}interess/, /\bsem interesse\b/, /\bdesinteress/, /\bnao (quero|queremos|preciso|precisamos|necessito|necessitamos|vou querer)\b/, /\bnao,? obrigad/, /\bnao obrigado\b/,
  /\bobrigad[oa] (\w+ ){0,2}(mas|porem) (nao|ja)\b/, /\bagrade[cç]o (\w+ ){0,2}(mas|porem) (nao|ja)\b/, /\bdispenso\b/, /\bdispensamos\b/, /\bnao e (pra|para) (mim|nos|a gente)\b/,
  /\bnao (tenho|temos) (como|condic|verba|dinheiro)/, /\bnao (estou|estamos) (precisando|procurando)\b/, /\bpode (me )?(tirar|remover|excluir)\b/, /\bme (tira|remove|exclui|tire|remova)\b/,
  /\b(pare|parem) de (mandar|enviar)/, /\bnao (me )?(mande|envie|manda)/, /\bremov(e|a|er) (meu|o meu|esse|este) (numero|contato)/, /\bnao estamos interessad/,
  /\bnao e do (meu|nosso) interesse/, /\bno (me )?interesa/, /\bno gracias\b/, /\bnot interested\b/, /\bno thanks\b/, /\bstop\b/,
  /\bbloque(ar|ei|ado)\b/, /\bdenunci(ar|ei)\b/,
];
const AUTOMATIC = [
  /\bassistente virtual\b/, /\bsou (a|o) (assistente|atendente) (virtual|automatic)/, /\bresposta automatica\b/, /\bmensagem automatica\b/, /\batendimento automatico\b/,
  /\bsou um (robo|bot|assistente)\b/, /\bvirtual assistant\b/, /\bautomatic reply\b/, /\bauto-?reply\b/, /\brespuesta automatica\b/, /\basistente virtual\b/,
  /\bnosso horario de atendimento\b/, /\bem breve (retornaremos|responderemos)\b/, /\bagradecemos (o seu|seu|o) contato\b/, /\bobrigad[oa] (pelo|por entrar em) contato\b/,
];

// Cliente que já tem site, já tem quem cuida ou está satisfeito: não é recusa, mas quem conduz é você.
const HANDOFF = [
  /\bja (tenho|temos|possuo|possuimos|tem) (um |o |nosso |meu )?(site|website|pagina|loja virtual|sistema|app|aplicativo)\b/, /\bja (tenho|temos|tem) (a |uma )?(pessoa|alguem|quem|um rapaz|uma moca|um cara|empresa|agencia|designer|programador|desenvolvedor|webdesigner)\b/,
  /\b(trabalho|trabalhamos) com (uma|um) (agencia|empresa|designer|programador)\b/, /\bo (site|meu site|nosso site) (esta|ta|ja esta) (como eu quero|bom|otimo|funcionando|atendendo)\b/,
  /\bestou (satisfeit|feliz) com o (meu |nosso )?site\b/, /\bya (tengo|tenemos) (una |un )?(web|pagina|sitio)\b/, /\bwe already have (a |an )?(website|site)\b/, /\bi already have (a |an )?(website|site)\b/,
];
const refused = (text) => REFUSAL.some((re) => re.test(norm(text)));
const automatic = (text) => AUTOMATIC.some((re) => re.test(norm(text)));
// "Já tenho site, quero melhorar" é pedido de melhoria (opção do menu): aí o atendimento continua.
const WANTS_CHANGE = /\b(quero|queria|gostaria de|preciso|precisamos|queremos) (\w+ ){0,2}(melhorar|mudar|refazer|atualizar|modernizar|trocar|um novo|uma nova)\b/;
const handoff = (text) => HANDOFF.some((re) => re.test(norm(text))) && !WANTS_CHANGE.test(norm(text));
// Dúvida, confusão ou número errado: "não sei...", "não conheço", "quem é?", "número errado", "não é aqui". Não é interesse; você conduz.
const UNSURE = [
  /^(ola |oi |bom dia |boa tarde |boa noite |hmm+ |hum+ )?(eu )?nao sei\b/, /\bnao (conheco|conhecemos|sei o que e|sei do que|sei quem|entendi|percebi|faco ideia)\b/,
  /\b(numero|contato) (errado|enganado)\b/, /\bengano\b/, /\bnao e (aqui|daqui|este numero|esse numero|o (restaurante|salao|estabelecimento|negocio))\b/, /\bnao (trabalho|sou|somos) (mais )?(ai|aqui|desse|dessa|do|da)\b/,
  /^(quem (e|fala|e voce|sao voces)|quem esta falando|de onde (e|fala|voce e)|como (conseguiu|arranjou|tem) (o )?meu numero)\b/, /\bwrong number\b/, /\bwho is this\b/, /\bno se (que|quien)\b/, /\bnumero equivocado\b/,
];
const unsure = (text) => UNSURE.some((re) => re.test(norm(text)));
const wrongContact = (text) => [/\b(numero|contato) (errado|enganado)\b/, /\bengano\b/, /\bnao conheco\b/, /\bwrong number\b/, /\bnumero equivocado\b/, /\bnao e (aqui|daqui|este numero|esse numero)\b/].some((re) => re.test(norm(text)));

function guardInbound({ text, at, history = [], now = Date.now(), maxAgeMs = 15 * 60000, isVote = false }) {
  const body = String(text || '').trim();
  if (!body) return { skip: true, human: false, reason: 'Mensagem sem texto (áudio, foto ou mensagem que não deu para ler). Veja no WhatsApp e responda você.' };
  const time = Date.parse(at || '');
  if (Number.isFinite(time) && now - time > maxAgeMs) return { skip: true, human: false, reason: 'Mensagem antiga recebida ao conectar o WhatsApp. Não respondi automaticamente.' };
  const inbound = history.filter((item) => item.direction === 'in' && item.text).map((item) => item.text).concat(body);
  if (inbound.some(refused)) return { skip: true, human: true, kind: 'refused', reason: 'O contato já disse que não tem interesse. Não respondi automaticamente.' };
  if (inbound.some(automatic)) return { skip: true, human: true, kind: 'automatic', reason: 'Quem respondeu foi um atendimento automático da empresa. Responda você, se quiser.' };
  // Votos da enquete ("Já tenho site, quero melhorar") são escolha do cliente dentro do roteiro, não passam aqui.
  if (!isVote && handoff(body)) return { skip: true, human: true, kind: 'handoff', reason: 'O cliente disse que já tem site ou já tem quem cuide. Não respondi: a conversa fica com você.' };
  // Na primeira resposta, qualquer dúvida/confusão vai para você. Depois, só número errado/engano
  // ("não sei" no meio da conversa costuma ser resposta a uma pergunta, como o orçamento).
  const firstReply = !history.some((item) => item.direction === 'in' && String(item.text || '').trim());
  if (!isVote && (firstReply ? unsure(body) : wrongContact(body))) return { skip: true, human: true, kind: 'unsure', reason: 'O contato está em dúvida, não entendeu a mensagem ou pode ser número errado. Não respondi: a conversa fica com você.' };
  return { skip: false };
}

module.exports = { guardInbound, refused, automatic, handoff, unsure };
