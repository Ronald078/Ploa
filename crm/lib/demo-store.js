'use strict';
// Demos de site guardados localmente (demos.json) e publicação no serviço de demos.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
// Os modelos são exclusivos do dono do Ploa: ficam só na instalação dele e não vão no instalador nem no GitHub.
const TEMPLATES_DIR = path.join(__dirname, 'demo-sites');
function templatesAvailable() { return fs.existsSync(path.join(TEMPLATES_DIR, 'index.js')); }
function sites() {
  if (!templatesAvailable()) throw Object.assign(new Error('Esta empresa ainda não tem um modelo de site próprio. Crie o seu modelo para gerar demos.'), { statusCode: 409 });
  return require('./demo-sites');
}
const demoFromLead = (...a) => sites().demoFromLead(...a);
const renderDemo = (...a) => sites().renderDemo(...a);
const slugify = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'empresa';

const FILE = 'demos.json';
const DEMOS_ORIGIN = 'https://site-demonstracao.ronaldsites.workers.dev';
const EDITABLE = ['name', 'city', 'address', 'phone', 'instagram', 'facebook', 'style', 'locale'];

function readAll(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, FILE), 'utf8')); } catch { return {}; }
}
function writeAll(root, all) {
  const file = path.join(root, FILE), tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2));
  if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.bak`);
  fs.renameSync(tmp, file);
}
function fail(message, statusCode = 400) { return Object.assign(new Error(message), { statusCode }); }

function pythonCommand() {
  const portable = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'Python', 'Python312', 'python.exe');
  return process.env.CRM_PYTHON_COMMAND || (process.platform === 'win32' && fs.existsSync(portable) ? portable : 'python');
}

function findLeadRow(root, codeRoot, phone) {
  const file = path.join(root, 'contatos.xlsx');
  if (!fs.existsSync(file)) return Promise.resolve(null);
  return new Promise((resolve, reject) => execFile(pythonCommand(), ['-B', path.join(codeRoot, 'crm', 'demo_lead.py'), file, String(phone)],
    { windowsHide: true, timeout: 90000, maxBuffer: 1024 * 1024, encoding: 'utf8' }, (error, stdout) => {
      if (error) { reject(fail('Não foi possível ler a planilha de contatos.', 500)); return; }
      try { resolve(JSON.parse(stdout)); } catch { reject(fail('Planilha de contatos inválida.', 500)); }
    }));
}

function sanitizeEdit(current, patch = {}) {
  const next = { ...current };
  for (const key of EDITABLE) {
    if (patch[key] === undefined) continue;
    const value = String(patch[key] ?? '').replace(/\s+/g, ' ').trim().slice(0, key === 'address' ? 160 : 120);
    if (key === 'name' && !value) throw fail('O nome da empresa é obrigatório.');
    if (key === 'style' && !sites().TEMPLATES[next.template].STYLES?.[value] && value) throw fail('Estilo desconhecido.');
    if (key === 'locale' && !['pt-BR', 'pt-PT', 'en-US', 'es-ES'].includes(value)) throw fail('Idioma desconhecido.');
    if ((key === 'instagram' || key === 'facebook') && value && !/^https:\/\//.test(value)) throw fail('Use um link começando com https://.');
    next[key] = key === 'phone' ? value.replace(/\D/g, '').slice(0, 15) : value;
  }
  next.updatedAt = new Date().toISOString();
  return next;
}

// Clientes já contatados (log de envios), com nome, data e se responderam.
function listCandidates(root, demos, limit = 300) {
  const read = (file, fallback) => { try { return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')); } catch { return fallback; } };
  const leads = read('leads.json', {}), map = read('mapeamento_contatos.json', {});
  // Resposta real = mensagem com texto do próprio contato depois do nosso primeiro envio.
  const replied = new Map(), firstOut = new Map(), lastText = new Map(), names = new Map();
  try {
    for (const line of fs.readFileSync(path.join(root, 'ploa_conversas.jsonl'), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let r; try { r = JSON.parse(line); } catch { continue; }
      const key = String(r.contact || ''); const phone = key.endsWith('@lid') ? String(map[key]?.numero || '') : key.split('@')[0];
      if (!phone) continue;
      if (r.contactName) names.set(phone, r.contactName);
      if (r.direction === 'out' && !firstOut.has(phone)) firstOut.set(phone, r.at);
      if (r.direction === 'in' && r.actor === 'contact' && String(r.text || '').trim() && firstOut.has(phone) && String(r.at) > String(firstOut.get(phone))) {
        replied.set(phone, r.at); lastText.set(phone, String(r.text).trim().slice(0, 120));
      }
    }
  } catch {}
  const sent = new Map();
  try {
    for (const line of fs.readFileSync(path.join(root, 'registro_envios_diarios.jsonl'), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try { const r = JSON.parse(line); if (r.numero) sent.set(String(r.numero), r.at || r.data || ''); } catch {}
    }
  } catch {}
  for (const n of read('numeros_enviados.json', [])) if (!sent.has(String(n))) sent.set(String(n), leads[n]?.ultimo_contato || '');
  const demoByPhone = new Map(Object.values(demos).filter((d) => d.leadPhone).map((d) => [d.leadPhone.slice(-9), d]));
  return [...sent.entries()].map(([phone, at]) => {
    const lead = leads[phone] || {};
    const demo = demoByPhone.get(phone.slice(-9));
    return { phone, name: lead.nome || names.get(phone) || demo?.name || '', contactedAt: at, replied: replied.has(phone), repliedAt: replied.get(phone) || '', lastReply: lastText.get(phone) || '', demo: demo ? { slug: demo.slug, url: demo.url || '', publishedAt: demo.publishedAt || '' } : null };
  }).sort((a, b) => Number(b.replied) - Number(a.replied) || String(b.repliedAt || b.contactedAt).localeCompare(String(a.repliedAt || a.contactedAt))).slice(0, limit);
}

function createDemoStore({ root, codeRoot = root, publishConfig = () => null, fetch: fetcher = global.fetch }) {
  return {
    candidates: (limit) => listCandidates(root, readAll(root), limit),
    list: () => Object.values(readAll(root)).sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt))),
    get: (slug) => readAll(root)[slug] || null,
    // fallback: dados do lead no CRM, para quem ainda não está na planilha (ex.: contato de teste).
    async createFromLead(phone, fallback = null) {
      sites();
      const row = await findLeadRow(root, codeRoot, phone).catch(() => null) || fallback;
      if (!row) throw fail('Lead não encontrado na planilha de contatos.', 404);
      const data = demoFromLead(row);
      if (!data) throw fail('Ainda não há modelo de demo para a categoria deste lead.', 422);
      const all = readAll(root);
      let slug = data.slug, n = 2;
      while (all[slug] && all[slug].phone !== data.phone) slug = `${data.slug}-${n++}`;
      data.slug = slug; data.leadPhone = String(phone).replace(/\D/g, '');
      all[slug] = { ...(all[slug] || {}), ...data, updatedAt: new Date().toISOString() };
      writeAll(root, all);
      return all[slug];
    },
    update(slug, patch) {
      const all = readAll(root);
      if (!all[slug]) throw fail('Demo não encontrado.', 404);
      all[slug] = sanitizeEdit(all[slug], patch);
      writeAll(root, all);
      return all[slug];
    },
    remove(slug) { const all = readAll(root); delete all[slug]; writeAll(root, all); },
    render(slug) { const data = readAll(root)[slug]; if (!data) throw fail('Demo não encontrado.', 404); return renderDemo(data); },
    async publish(slug) {
      const config = publishConfig();
      if (!config?.origin || !config?.token) throw fail('O serviço de demos ainda não está configurado.', 409);
      const all = readAll(root), data = all[slug];
      if (!data) throw fail('Demo não encontrado.', 404);
      const response = await fetcher(`${config.origin}/api/demos/${encodeURIComponent(slug)}`, {
        method: 'PUT', redirect: 'error', signal: AbortSignal.timeout(20000),
        headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw fail('O serviço de demos recusou a publicação.', 502);
      all[slug] = { ...data, publishedAt: new Date().toISOString(), url: `${config.origin}/${encodeURIComponent(slug)}` };
      writeAll(root, all);
      return all[slug];
    },
  };
}

module.exports = { createDemoStore, sanitizeEdit, slugify, templatesAvailable, DEMOS_ORIGIN };
