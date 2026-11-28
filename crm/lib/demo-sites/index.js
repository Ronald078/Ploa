'use strict';
// Demos de site por lead: dados públicos da empresa + modelo feito à mão.
// Sem dependências de Node: o mesmo código roda no Ploa e no Worker de publicação.
const restaurante = require('./restaurante');
const segments = require('./segments');

const TEMPLATES = { restaurante, ...segments };

function slugify(value) {
  return String(value || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'empresa';
}

function cleanText(value, max = 160) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

const LOCALE_BY_COUNTRY = { brasil: 'pt-BR', portugal: 'pt-PT', 'estados unidos': 'en-US', espanha: 'es-ES' };

function templateForCategory(category) {
  const c = slugify(category);
  if (/(^|-)(restaurante|restaurant|pizzaria|lanchonete|bar|cafe|cafeteria|padaria|churrascaria|hamburgueria|tasca|marisqueira)(-|$)/.test(c)) return 'restaurante';
  if (/barbearia|barbershop|barberia|barber/.test(c)) return 'barbearia';
  if (/salao|cabeleireir|hair-salon|beauty-salon|peluqueria/.test(c)) return 'salao';
  if (/estetica|aesthetic|spa|beauty-clinic/.test(c)) return 'estetica';
  if (/odontolog|dentist|dental|dentaria/.test(c)) return 'odontologia';
  if (/academia|ginasio|gym|gimnasio|fitness|crossfit/.test(c)) return 'academia';
  if (/pet|veterinari|animais|mascotas/.test(c)) return 'petshop';
  if (/loja-de-roupa|roupa|clothing|boutique|moda|ropa/.test(c)) return 'loja';
  return null;
}

// Converte uma linha da planilha de contatos em dados de demo editáveis.
function demoFromLead(lead = {}) {
  const name = cleanText(lead.nome || lead.Nome || lead.name, 80);
  const category = cleanText(lead.categoria || lead.Categoria || lead.category, 60);
  const template = templateForCategory(category);
  if (!name || !template) return null;
  const country = cleanText(lead.pais || lead['País'] || lead.country, 40);
  const locale = cleanText(lead.idioma || lead.Idioma, 10) || LOCALE_BY_COUNTRY[country.toLowerCase()] || 'pt-BR';
  const cityFull = cleanText(lead.cidade || lead.Cidade || lead.city, 120);
  const address = cleanText(lead.endereco || lead['Endereço'] || lead.address, 160);
  const extra = cleanText(lead.outroContato || lead['Outro contato (WhatsApp/Instagram)'], 400);
  const instagram = (extra.match(/https?:\/\/(?:www\.)?instagram\.com\/[^\s|]+/i) || [])[0] || '';
  const facebook = (extra.match(/https?:\/\/(?:www\.)?facebook\.com\/[^\s|]+/i) || [])[0] || '';
  return {
    version: 1,
    template,
    slug: slugify(`${name} ${cityFull.split(',')[0]}`),
    locale: ['pt-BR', 'pt-PT', 'en-US', 'es-ES'].includes(locale) ? locale : 'pt-BR',
    name,
    city: cityFull.split(',')[0].trim(),
    address: /não informado|not informed/i.test(address) ? '' : address,
    phone: String(lead.telefone || lead.Telefone || lead.numero || '').replace(/\D/g, '').slice(0, 15),
    instagram, facebook,
    style: TEMPLATES[template].suggestStyle(name),
    createdAt: new Date().toISOString(),
  };
}

function renderDemo(data, options = {}) {
  const template = TEMPLATES[data?.template];
  if (!template) throw new Error('Modelo de demo desconhecido.');
  return template.render(data, options);
}

module.exports = { TEMPLATES, slugify, demoFromLead, renderDemo, templateForCategory };
