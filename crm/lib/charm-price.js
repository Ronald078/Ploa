'use strict';
// Preço "quebrado": valores de projeto terminam em 7 (147, 197, 247, 297...), que convertem melhor que números redondos.
// Arredonda para baixo até o número terminado em 7 mais próximo; o cliente nunca paga mais do que o cálculo deu.
// Opcionalmente prende dentro da faixa autorizada (min e max já terminam em 7 no catálogo).
function charm(value, { min = -Infinity, max = Infinity } = {}) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 10) return amount;
  let out = Math.floor((Math.floor(amount) - 7) / 10) * 10 + 7;
  if (out > amount) out -= 10;
  if (out < min) out = Number.isFinite(min) ? min : out;
  if (out > max) out = max;
  return out;
}
// O modo quebrado vale quando o catálogo já está em preços quebrados (valor de referência termina em 7).
const charmed = (reference) => Number.isInteger(Number(reference)) && Number(reference) % 10 === 7;
const charmIf = (value, reference, options) => (charmed(reference) ? charm(value, options) : value);
module.exports = { charm, charmed, charmIf };
