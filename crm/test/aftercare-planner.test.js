'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { planAftercare, normalizeAftercare, aftercareText } = require('../lib/aftercare-planner');

const settings = normalizeAftercare({ enabled: true, referralReward: 'R$ 200 de desconto no próximo projeto' });
const lead = { id: '5571999990000', nome: 'Barbearia do Zé', status: 'ganho', pais: 'Brasil' };

test('pós-venda: conferência, indicação com recompensa e novidades, na ordem e no tempo certo', () => {
  const since = '2026-11-01T13:00:00Z';
  const at = (d) => new Date(Date.parse(since) + d * 86400000);
  assert.equal(planAftercare({ lead, record: { aftercare: { since, sent: {} } }, settings, now: at(10) }), null, 'cedo demais');
  const check = planAftercare({ lead, record: { aftercare: { since, sent: {} } }, settings, now: new Date('2026-11-24T14:00:00Z') });
  assert.equal(check.step, 'checkin');
  assert.match(check.text, /Barbearia do Zé/);
  const ref = planAftercare({ lead, record: { aftercare: { since, sent: { checkin: 'x' } } }, settings, now: new Date('2026-12-16T14:00:00Z') });
  assert.equal(ref.step, 'referral');
  assert.match(ref.text, /R\$ 200 de desconto/);
  assert.equal(planAftercare({ lead, record: { aftercare: { since, sent: { checkin: 'x', referral: 'y', upsell: 'z' } } }, settings, now: new Date('2027-06-01T14:00:00Z') }), null, 'acabou');
});

test('pós-venda: não interrompe conversa recente, só para clientes e só se ligado', () => {
  const since = '2026-10-01T13:00:00Z', now = new Date('2026-11-24T14:00:00Z');
  const record = { aftercare: { since, sent: {} } };
  assert.equal(planAftercare({ lead, record, settings, now, events: [{ contact: lead.id, direction: 'in', at: '2026-11-22T10:00:00Z' }] }), null);
  assert.equal(planAftercare({ lead: { ...lead, status: 'proposta' }, record, settings, now }), null);
  assert.equal(planAftercare({ lead, record, settings: { ...settings, enabled: false }, now }), null);
  assert.match(aftercareText('upsell', 'es-ES', settings, { nome: 'Bar X' }), /Bar X/);
});
