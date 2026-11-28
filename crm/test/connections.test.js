'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { connectionStatus, markSeen } = require('../lib/connections');
const { credentialDirectory } = require('../lib/runtime-paths');

function root(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-conn-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }

test('instalação do dono não recebe tutoriais', (t) => {
  const dir = root(t);
  const status = connectionStatus(dir);
  assert.equal(status.managed, false);
  assert.ok(Object.values(status.features).every((f) => f.showGuide === false));
});

test('empresa nova vê tutoriais até cada conexão ficar pronta', (t) => {
  const dir = root(t);
  fs.writeFileSync(path.join(dir, '.ploa-account.json'), '{}');
  let status = connectionStatus(dir);
  assert.ok(['whatsapp', 'ai', 'demos', 'search'].every((id) => status.features[id].showGuide));
  assert.equal(status.features.meta.showGuide, false);
  fs.writeFileSync(path.join(dir, 'diagnostico_conexao_whatsapp.jsonl'), '{"state":"qr"}\n{"state":"ready"}\n');
  fs.mkdirSync(credentialDirectory(dir, 'ai'), { recursive: true });
  fs.writeFileSync(path.join(credentialDirectory(dir, 'ai'), 'credenciais-ia.dpapi.json'), '{}');
  fs.mkdirSync(path.join(dir, '.ploa-local'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ploa-local', 'demos-service.json'), '{}');
  status = markSeen(dir, 'search');
  assert.equal(status.features.whatsapp.showGuide, false);
  assert.equal(status.features.ai.showGuide, false);
  assert.equal(status.features.demos.showGuide, false);
  assert.equal(status.features.search.showGuide, false);
  assert.throws(() => markSeen(dir, 'outra'), /desconhecida/);
});
