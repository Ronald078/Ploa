'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { charm, charmIf } = require('../lib/charm-price');
const { priceBlock } = require('../lib/rescue-planner');

test('preço quebrado: arredonda para baixo até terminar em 7, dentro da faixa', () => {
  assert.equal(charm(212.5), 207);
  assert.equal(charm(247 * 0.8), 197);
  assert.equal(charm(250), 247);
  assert.equal(charm(147), 147);
  assert.equal(charm(150, { min: 147, max: 247 }), 147);
  assert.equal(charm(140, { min: 147, max: 247 }), 147, 'nunca abaixo do mínimo autorizado');
});

test('preço quebrado só vale para catálogo quebrado (termina em 7)', () => {
  assert.equal(charmIf(212.5, 150), 212.5);
  assert.equal(charmIf(212.5, 147), 207);
});

test('resgate mostra o riscado e o novo valor quebrados', () => {
  const text = priceBlock('last', 'pt-BR', { discountPercent: 20, freeFirstMonthLast: true }, { currency: 'BRL', min: 147, max: 247, monthly: 49.9 });
  assert.match(text, /~R\$\s147,00 a R\$\s247,00~ \*R\$\s117,00 a R\$\s197,00\*/);
  assert.match(text, /~R\$\s49,90~/);
});
