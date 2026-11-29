'use strict';
// Filtro da vitrine: o que interessa são empresas e pessoas vendendo algo (barbearia, clínica, loja, infoproduto),
// não marcas gigantes (bancos, maquininhas, marketplaces, operadoras, multinacionais) nem conteúdo patrocinado
// por elas. Três sinais: nome do anunciante, site da oferta e número enorme de anúncios ativos.
const norm = (value) => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const NAMES = ['infinitepay', 'infinite pay', 'sicoob', 'sicredi', 'nubank', 'itau', 'bradesco', 'santander', 'caixa economica', 'caixa tem', 'banco do brasil',
  'banco inter', 'c6 bank', 'picpay', 'mercado pago', 'mercado livre', 'pagbank', 'pagseguro', 'stone pagamentos', 'cielo', 'getnet', 'sumup', 'ton maquininha',
  'shopee', 'amazon', 'magalu', 'magazine luiza', 'americanas', 'casas bahia', 'ifood', 'rappi', 'uber', 'boticario', 'eudora', 'jequiti',
  'unilever', 'nestle', 'ambev', 'coca-cola', 'coca cola', 'heineken', 'colgate', 'oral-b', 'samsung', 'motorola', 'xiaomi', 'apple', 'google', 'microsoft',
  'tiktok', 'kwai', 'netflix', 'spotify',  'tim brasil', 'renner', 'riachuelo', 'shein', 'temu', 'aliexpress', 'nike', 'adidas', 'centauro',
  'netshoes', 'dental cremer', 'smart fit', 'unimed', 'hapvida', 'sulamerica', 'porto seguro', 'sebrae', 'senai', 'sesc', 'governo', 'prefeitura',
  'ministerio', 'caixa seguradora', 'serasa', 'canva', 'mcdonald', 'burger king', 'subway', 'carrefour', 'assai', 'atacadao', 'drogasil',
  'pague menos', 'havaianas', 'o boticario', 'mercadolivre', 'bet ', 'betano', 'bet365', 'sportingbet', 'blaze'];
const DOMAINS = ['infinitepay.io', 'sicoob.com.br', 'sicredi.com.br', 'nubank.com.br', 'itau.com.br', 'bradesco.com.br', 'santander.com.br', 'caixa.gov.br', 'bb.com.br',
  'mercadopago.com', 'mercadolivre.com.br', 'pagseguro.uol.com.br', 'pagbank.com.br', 'stone.com.br', 'ton.com.br', 'cielo.com.br', 'shopee.com.br', 'amazon.com.br',
  'magazineluiza.com.br', 'americanas.com.br', 'casasbahia.com.br', 'ifood.com.br', 'natura.com.br', 'boticario.com.br', 'colgate.com.br', 'colgate.com', 'dentalcremer.com.br',
  'samsung.com', 'netflix.com', 'vivo.com.br', 'claro.com.br', 'tim.com.br', 'shein.com', 'temu.com', 'smartfit.com.br',
  'gov.br', 'sebrae.com.br', 'serasa.com.br', 'canva.com', 'unimed.coop.br'];
const WORDS = NAMES.map((name) => new RegExp('(?:^|[^a-z0-9])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim() + '(?:$|[^a-z0-9])'));

function bigBrand(ad = {}) {
  const name = norm(ad.advertiser);
  if (WORDS.some((re) => re.test(name))) return 'marca grande';
  let host = '';
  try { host = new URL(ad.offerUrl || '').hostname.replace(/^www\./, ''); } catch {}
  if (host && DOMAINS.some((d) => host === d || host.endsWith('.' + d))) return 'site de marca grande';
  const active = Number(ad.activeAds);
  if (Number.isInteger(active) && active >= 400) return 'anunciante gigante';
  return '';
}

// Mesmo criativo publicado várias vezes (ids diferentes na Biblioteca): mesmo anunciante e mesmo começo de texto.
const creativeKey = (ad = {}) => norm(ad.advertiser) + '|' + norm(ad.body || ad.title).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 160);

module.exports = { bigBrand, creativeKey };
