'use strict';
// Envio avulso: você cola o número de uma empresa (achada no Instagram, por exemplo) e o Ploa manda
// a primeira mensagem com a copy pronta, pelo mesmo caminho dos disparos (ritmo, limite do dia,
// aquecimento, proteção do número e confirmação do WhatsApp).
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const FILE = path.join('.ploa-local', 'envios-avulsos.json');
const COUNTRY_CODES = { brasil: '55', portugal: '351', espanha: '34', 'estados unidos': '1' };
const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

function normalizePhone(raw, country = 'Brasil') {
  let digits = String(raw || '').replace(/\D/g, '').replace(/^00/, '');
  const code = COUNTRY_CODES[String(country).toLowerCase()] || '';
  if (code === '55' && /^0?\d{10,11}$/.test(digits)) digits = '55' + digits.replace(/^0/, '');
  else if (code === '351' && /^9\d{8}$/.test(digits)) digits = '351' + digits;
  else if (code === '34' && /^[67]\d{8}$/.test(digits)) digits = '34' + digits;
  else if (code === '1' && /^\d{10}$/.test(digits)) digits = '1' + digits;
  if (!/^[1-9]\d{9,14}$/.test(digits)) throw fail('Número inválido. Cole com DDD (e o código do país, se não for do Brasil).');
  return digits;
}

function createManualLeads(root) {
  const file = path.join(root, FILE);
  const read = () => { try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); return Array.isArray(v) ? v : []; } catch { return []; } };
  const write = (items) => { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = file + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(items.slice(-300), null, 2)); fs.renameSync(tmp, file); };
  return {
    list: () => read().slice().reverse(),
    add(body = {}) {
      const country = String(body.pais || 'Brasil').trim().slice(0, 40) || 'Brasil';
      const numero = normalizePhone(body.numero, country);
      const nome = String(body.nome || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!nome) throw fail('Informe o nome da empresa (ele entra na mensagem).');
      const categoria = String(body.categoria || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const cidade = String(body.cidade || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      const items = read();
      if (items.some((item) => item.numero === numero && ['pendente', 'enviando'].includes(item.status))) throw fail('Esse número já está na fila de envio avulso.', 409);
      const item = { id: randomUUID(), numero, nome, categoria, cidade, pais: country, status: 'pendente', criadoEm: new Date().toISOString() };
      write([...items, item]);
      return item;
    },
    remove(id) {
      const items = read(), item = items.find((x) => x.id === id);
      if (!item) throw fail('Envio não encontrado.', 404);
      if (item.status !== 'pendente') throw fail('Só dá para tirar da fila o que ainda não foi enviado.', 409);
      write(items.filter((x) => x.id !== id));
    },
    // Usado pelo processo do WhatsApp.
    next: () => read().find((item) => item.status === 'pendente') || null,
    update(id, patch) { const items = read(); const i = items.findIndex((x) => x.id === id); if (i < 0) return null; items[i] = { ...items[i], ...patch, atualizadoEm: new Date().toISOString() }; write(items); return items[i]; },
  };
}

module.exports = { createManualLeads, normalizePhone };
