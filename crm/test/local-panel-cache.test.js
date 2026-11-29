'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createLocalPanel } = require('../cloud/local-panel');

const WS = '11111111-1111-4111-8111-111111111111';
function setup({ blocked = () => false, expiresAt = Date.now() + 3600000 } = {}) {
  const calls = { session: 0, workspace: 0, access: 0 };
  let t = 1000000;
  const panel = createLocalPanel({
    origin: 'http://127.0.0.1:4313', cookie: (req, name) => (name ? WS : 'sessao'),
    accounts: { normalSession: async () => { calls.session++; return { accessToken: 'a', expiresAt, identity: { id: 'u' } }; } },
    gateway: { requireWorkspace: async () => { calls.workspace++; return { id: WS, role: 'owner' }; } },
    accessControl: { access: async () => { calls.access++; if (blocked()) return { modules: { ads: false } }; return { modules: { ads: true } }; } },
    now: () => t,
  });
  return { panel, calls, advance: (ms) => { t += ms; } };
}
const req = { headers: { cookie: 'ploa_session=x' } };

test('painel: várias páginas seguidas reaproveitam a conferência da conta', async () => {
  const { panel, calls } = setup();
  for (let i = 0; i < 12; i++) await panel.scope(req);
  assert.deepEqual(calls, { session: 1, workspace: 1, access: 1 });
});

test('painel: a conferência vence e um bloqueio passa a valer', async () => {
  let block = false;
  const { panel, calls, advance } = setup({ blocked: () => block });
  await panel.scope(req);
  block = true; advance(61000);
  await assert.rejects(panel.scope(req), /bloqueadas/);
  assert.equal(calls.access, 2);
});

test('painel: conferência "fresh" sempre consulta a nuvem', async () => {
  const { panel, calls } = setup();
  await panel.scope(req); await panel.scope(req, undefined, { fresh: true });
  assert.equal(calls.session, 2);
});

test('painel: não guarda além do vencimento do acesso da sessão', async () => {
  const { panel, calls } = setup({ expiresAt: 1000000 + 30000 });
  await panel.scope(req); await panel.scope(req);
  assert.equal(calls.session, 2);
});
