'use strict';
// Gera um código de ativação do serviço de demos para uma empresa.
// Uso: node crm/tools/demos-issue-code.js "Nome da empresa"
// O código aparece uma única vez; no serviço fica só o hash. Para revogar, apague a chave token:<hash> no KV.
const crypto = require('node:crypto');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const NAMESPACE = '7d0316b9ea364f13a74a52391c7140f6';
const company = String(process.argv[2] || '').trim().slice(0, 80);
if (!company) { console.error('Informe o nome da empresa.'); process.exit(1); }
const code = 'ploa_' + crypto.randomBytes(24).toString('hex');
const hash = crypto.createHash('sha256').update(code).digest('hex');
const value = JSON.stringify({ company, createdAt: new Date().toISOString() });
const wrangler = path.resolve(__dirname, '../../node_modules/wrangler/bin/wrangler.js');
const result = spawnSync(process.execPath, [wrangler, 'kv', 'key', 'put', `token:${hash}`, value, '--namespace-id', NAMESPACE, '--remote'],
  { cwd: path.resolve(__dirname, '../demos-worker'), encoding: 'utf8' });
if (result.status !== 0) { console.error('Não foi possível registrar o código no Cloudflare.', (result.stderr || '').slice(-400)); process.exit(1); }
console.log(`Código de ativação para ${company}:\n${code}\nEntregue à empresa; ela cola em Mensagens → Demo de sites.`);
