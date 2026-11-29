'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createManualLeads, normalizePhone } = require('../lib/manual-leads');

test('número colado de qualquer jeito vira o formato do WhatsApp', () => {
  assert.equal(normalizePhone('(71) 99256-4727', 'Brasil'), '5571992564727');
  assert.equal(normalizePhone('71 9256-4727', 'Brasil'), '557192564727');
  assert.equal(normalizePhone('+55 11 98888-7777', 'Brasil'), '5511988887777');
  assert.equal(normalizePhone('912 345 678', 'Portugal'), '351912345678');
  assert.equal(normalizePhone('00351 912345678', 'Portugal'), '351912345678');
  assert.throws(() => normalizePhone('1234', 'Brasil'), /inválido/);
});

test('fila de envio avulso: adiciona, evita duplicado e só tira o que não foi enviado', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ploa-avulso-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const q = createManualLeads(root);
  const item = q.add({ numero: '71 99256-4727', nome: 'Barbearia do Zé', categoria: 'barbearia' });
  assert.equal(item.status, 'pendente'); assert.equal(item.pais, 'Brasil');
  assert.throws(() => q.add({ numero: '(71) 99256-4727', nome: 'Outra' }), /já está na fila/);
  assert.throws(() => q.add({ numero: '71 98888-7777' }), /nome da empresa/);
  assert.equal(q.next().id, item.id);
  q.update(item.id, { status: 'enviado' });
  assert.equal(q.next(), null);
  assert.throws(() => q.remove(item.id), /ainda não foi enviado/);
  const other = q.add({ numero: '71 98888-7777', nome: 'Pet X' });
  q.remove(other.id);
  assert.equal(q.list().length, 1);
});
