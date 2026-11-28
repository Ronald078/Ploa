'use strict';
// Estado das conexões externas de cada empresa, para os tutoriais "Antes de começar".
// Só contas de empresa (com .ploa-account.json) recebem tutorial; a instalação do dono segue igual.
const fs = require('node:fs');
const path = require('node:path');
const { credentialDirectory } = require('./runtime-paths');

const FEATURES = ['whatsapp', 'ai', 'demos', 'meta', 'search'];
const SEEN_FILE = path.join('.ploa-local', 'onboarding.json');

function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } }

function whatsappPaired(root) {
  try {
    const text = fs.readFileSync(path.join(root, 'diagnostico_conexao_whatsapp.jsonl'), 'utf8');
    return /"state":"ready"/.test(text);
  } catch { return false; }
}

function connectionStatus(root) {
  const managed = fs.existsSync(path.join(root, '.ploa-account.json'));
  const seen = readJson(path.join(root, SEEN_FILE), {}).seen || {};
  const ready = {
    whatsapp: whatsappPaired(root),
    ai: fs.existsSync(path.join(credentialDirectory(root, 'ai'), 'credenciais-ia.dpapi.json')),
    demos: fs.existsSync(path.join(root, '.ploa-local', 'demos-service.json')),
    meta: fs.existsSync(path.join(credentialDirectory(root, 'minerador'), 'credenciais-ia.dpapi.json')),
    search: Boolean(seen.search),
  };
  // Anúncios (Meta) fica sem tutorial por enquanto, a pedido do Ronald.
  const PAUSED = new Set(['meta']);
  const features = Object.fromEntries(FEATURES.map((id) => [id, { ready: ready[id], seen: Boolean(seen[id]), showGuide: managed && !PAUSED.has(id) && !ready[id] && !seen[id] }]));
  // Sem os modelos do dono, a empresa precisa ter o próprio modelo antes de usar o Demo de sites.
  if (managed && !require('./demo-store').templatesAvailable()) features.demos = { ...features.demos, ready: false, showGuide: true, needsTemplate: true };
  return { managed, features };
}

function markSeen(root, feature) {
  if (!FEATURES.includes(feature)) throw Object.assign(new Error('Função desconhecida.'), { statusCode: 400 });
  const file = path.join(root, SEEN_FILE);
  const data = readJson(file, {});
  data.seen = { ...(data.seen || {}), [feature]: new Date().toISOString() };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return connectionStatus(root);
}

module.exports = { FEATURES, connectionStatus, markSeen };
