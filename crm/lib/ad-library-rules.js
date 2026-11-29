'use strict';
// Regras de leitura da Biblioteca de Anúncios (camada 3).
// São só TEXTOS que o Ploa procura na tela (ex.: "Identificação da biblioteca", "Patrocinado"), nunca código.
// Ficam num arquivo publicado no GitHub do Ploa: quando a Meta muda um texto, basta atualizar esse arquivo
// e todas as instalações passam a ler certo de novo, sem instalador novo. Se o arquivo não vier ou vier
// inválido, o Ploa continua com as regras que já tem.
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_URL = 'https://raw.githubusercontent.com/Ronald078/Ploa/main/regras/biblioteca-anuncios.json';
const DEFAULT_RULES = Object.freeze({
  version: 1,
  cardId: 'Identificação da biblioteca|Library ID',
  sponsored: 'Patrocinado|Sponsored',
  total: ['~?\\s*([\\d.,]+)\\s*(mil)?\\s*resultados?\\b', '~?\\s*([\\d.,]+)\\s*(K)?\\s*results?\\b'],
  start: 'Veiculação iniciada em|Started running on',
  noAds: 'Nenhum anúncio|No ads match',
  details: 'Ver detalhes do anúncio|See ad details',
  about: 'Sobre o anunciante|About the advertiser',
  pageIdLabel: 'Identificação|ID',
  versions: '(\\d+)\\s+(?:anúncios usam|ads use)',
  multiVersions: 'várias versões|multiple versions',
  active: 'Ativo|Active',
  close: 'Fechar|Close',
});
const KEYS = Object.keys(DEFAULT_RULES).filter((key) => key !== 'version');

// Só aceita textos curtos que compilam como expressão; qualquer coisa estranha derruba o arquivo inteiro.
function validateRules(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Regras inválidas.');
  const version = Number(raw.version);
  if (!Number.isInteger(version) || version < 1 || version > 1e6) throw new Error('Versão das regras inválida.');
  const out = { version };
  for (const key of KEYS) {
    const value = raw[key] === undefined ? DEFAULT_RULES[key] : raw[key];
    const list = Array.isArray(DEFAULT_RULES[key]) ? value : [value];
    if (!Array.isArray(list) || !list.length || list.length > 4) throw new Error('Regra inválida: ' + key);
    for (const item of list) {
      if (typeof item !== 'string' || !item.trim() || item.length > 300) throw new Error('Regra inválida: ' + key);
      new RegExp(item, 'i');
    }
    out[key] = Array.isArray(DEFAULT_RULES[key]) ? [...list] : list[0];
  }
  return out;
}

function createRulesStore({ root, fetchImpl = globalThis.fetch, url = process.env.PLOA_AD_RULES_URL || DEFAULT_URL, now = () => Date.now(), everyMs = 12 * 3600000 } = {}) {
  const file = path.join(root, '.ploa-local', 'ad-library-rules.json');
  let current = DEFAULT_RULES, checkedAt = 0, pending = null;
  try {
    const saved = validateRules(JSON.parse(fs.readFileSync(file, 'utf8')));
    if (saved.version >= DEFAULT_RULES.version) current = saved;
  } catch {}
  async function refresh({ force = false } = {}) {
    if (!fetchImpl || !url) return { changed: false };
    // Mesmo forçado, no máximo uma consulta a cada 30 minutos.
    if (now() - checkedAt < (force ? 30 * 60000 : everyMs)) return { changed: false };
    if (pending) return pending;
    pending = (async () => {
      checkedAt = now();
      try {
        const response = await fetchImpl(url, { signal: AbortSignal.timeout(10000), headers: { Accept: 'application/json' } });
        if (!response.ok) return { changed: false };
        const text = await response.text();
        if (text.length > 20000) return { changed: false };
        const next = validateRules(JSON.parse(text));
        if (next.version <= current.version) return { changed: false };
        current = next;
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(next, null, 2));
        return { changed: true, version: next.version };
      } catch { return { changed: false }; } finally { pending = null; }
    })();
    return pending;
  }
  return { get: () => current, refresh, url };
}

module.exports = { DEFAULT_RULES, DEFAULT_URL, validateRules, createRulesStore };
