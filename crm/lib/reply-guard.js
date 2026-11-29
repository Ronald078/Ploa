'use strict';
// Trava de segurança antes de o chatbot ou a IA responderem sozinhos.
// Não responde quando:
//  - a mensagem chegou sem texto (áudio, foto, figurinha ou mensagem que o WhatsApp não deixou ler);
//  - a mensagem é antiga (o WhatsApp reenvia conversas ao conectar um número novo);
//  - o contato já recusou antes ("não tenho interesse", "não quero"...), mesmo que o status não tenha sido marcado;
//  - quem respondeu é um robô/atendente automático da empresa.
// Nesses casos a conversa vai para você (modo humano), com o motivo.
const norm = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const REFUSAL = [
  /\bnao (tenho|temos|ha|tem) (mais )?interesse/, /\bsem interesse\b/, /\bnao (quero|queremos|preciso|precisamos)\b/, /\bnao,? obrigad/, /\bnao obg\b/,
  /\b(pare|parem) de (mandar|enviar)/, /\bnao (me )?(mande|envie|manda)/, /\bremov(e|a|er) (meu|o meu|esse|este) (numero|contato)/, /\bnao estamos interessad/,
  /\bja (temos|tenho) (site|um site|quem faz)/, /\bnao e do (meu|nosso) interesse/, /\bno (me )?interesa/, /\bno gracias\b/, /\bnot interested\b/, /\bno thanks\b/, /\bstop\b/,
  /\bbloque(ar|ei|ado)\b/, /\bdenunci(ar|ei)\b/,
];
const AUTOMATIC = [
  /\bassistente virtual\b/, /\bsou (a|o) (assistente|atendente) (virtual|automatic)/, /\bresposta automatica\b/, /\bmensagem automatica\b/, /\batendimento automatico\b/,
  /\bsou um (robo|bot|assistente)\b/, /\bvirtual assistant\b/, /\bautomatic reply\b/, /\bauto-?reply\b/, /\brespuesta automatica\b/, /\basistente virtual\b/,
  /\bnosso horario de atendimento\b/, /\bem breve (retornaremos|responderemos)\b/, /\bagradecemos (o seu|seu|o) contato\b/, /\bobrigad[oa] (pelo|por entrar em) contato\b/,
];

const refused = (text) => REFUSAL.some((re) => re.test(norm(text)));
const automatic = (text) => AUTOMATIC.some((re) => re.test(norm(text)));

function guardInbound({ text, at, history = [], now = Date.now(), maxAgeMs = 15 * 60000 }) {
  const body = String(text || '').trim();
  if (!body) return { skip: true, human: false, reason: 'Mensagem sem texto (áudio, foto ou mensagem que não deu para ler). Veja no WhatsApp e responda você.' };
  const time = Date.parse(at || '');
  if (Number.isFinite(time) && now - time > maxAgeMs) return { skip: true, human: false, reason: 'Mensagem antiga recebida ao conectar o WhatsApp. Não respondi automaticamente.' };
  const inbound = history.filter((item) => item.direction === 'in' && item.text).map((item) => item.text).concat(body);
  if (inbound.some(refused)) return { skip: true, human: true, reason: 'O contato já disse que não tem interesse. Não respondi automaticamente.' };
  if (inbound.some(automatic)) return { skip: true, human: true, reason: 'Quem respondeu foi um atendimento automático da empresa. Responda você, se quiser.' };
  return { skip: false };
}

module.exports = { guardInbound, refused, automatic };
