'use strict';
// Modelo "restaurante" no padrão visual dos sites do Ronald (Atlas, Farias, Lóra):
// fundo escuro, Cormorant + Manrope, dourado, botões retos com ↗, fotografia grande
// e seções editoriais. Fotografias: Unsplash (licença livre), sempre marcadas como ilustrativas.

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=72`;

const STYLES = {
  sushi: {
    label: { pt: 'Cozinha japonesa', en: 'Japanese kitchen', es: 'Cocina japonesa' },
    ink: '#111312', black: '#0a0b0b', panel: '#171a19', gold: '#c9a46d',
    hero: 'photo-1617196034183-421b4917c92d', story: 'photo-1502364271109-0a9a75a2a9df', room: 'photo-1696449241254-11cf7f18ce32',
    dishes: [['photo-1617196035154-1e7e6e28b0db', {"pt":"Uramaki da casa","en":"House uramaki","es":"Uramaki de la casa"}, 18], ['photo-1617196034796-73dfa7b1fd56', {"pt":"Nigiri e sashimi","en":"Nigiri & sashimi","es":"Nigiri y sashimi"}, 16], ['photo-1635526910429-051cf1ed127e', {"pt":"Hot roll de salmão","en":"Salmon hot roll","es":"Hot roll de salmón"}, 13]],
  },
  pizza: {
    label: { pt: 'Pizzaria e cozinha italiana', en: 'Pizza & Italian kitchen', es: 'Pizzería y cocina italiana' },
    ink: '#14120f', black: '#0c0b09', panel: '#1b1814', gold: '#d2a56a',
    hero: 'photo-1489564239502-7a532064e1c2', story: 'photo-1594394206930-67339d922f8e', room: 'photo-1494346480775-936a9f0d0877',
    dishes: [['photo-1600628421066-f6bda6a7b976', {"pt":"Margherita no forno a lenha","en":"Wood-fired Margherita","es":"Margarita al horno de leña"}, 11], ['photo-1724232822245-f430d53466e0', {"pt":"Pizzas para partilhar","en":"Pizzas to share","es":"Pizzas para compartir"}, 24], ['photo-1563245738-9169ff58eccf', {"pt":"Pizza da casa","en":"House pizza","es":"Pizza de la casa"}, 13]],
  },
  grelha: {
    label: { pt: 'Grelhados', en: 'Grill', es: 'Brasa' },
    ink: '#131110', black: '#0b0a09', panel: '#1a1715', gold: '#c99a5e',
    hero: 'photo-1667207393997-3fc41d39ade2', story: 'photo-1690983325563-fe4412c4c347', room: 'photo-1552960226-639240203497',
    dishes: [['photo-1644704265419-96ddaf628e71', {"pt":"Novilho grelhado","en":"Grilled sirloin","es":"Ternera a la brasa"}, 19], ['photo-1720701247839-9b8433398385', {"pt":"Bife com batata caseira","en":"Steak & hand-cut fries","es":"Filete con patatas caseras"}, 15], ['photo-1690983329845-638ec321647d', {"pt":"Cortes para partilhar","en":"Cuts to share","es":"Cortes para compartir"}, 38]],
  },
  cafe: {
    label: { pt: 'Café e brunch', en: 'Coffee & brunch', es: 'Café y brunch' },
    ink: '#121614', black: '#0b0e0d', panel: '#18201c', gold: '#c6a373',
    hero: 'photo-1619108977254-314da85774bd', story: 'photo-1614822283221-92abecbbc659', room: 'photo-1560055932-927be486d086',
    dishes: [['photo-1626920370508-cf4d8f916448', {"pt":"Croissant recheado","en":"Filled croissant","es":"Cruasán relleno"}, 8], ['photo-1670710028442-06a2df4bdf85', {"pt":"Brunch para dois","en":"Brunch for two","es":"Brunch para dos"}, 26], ['photo-1667118399331-c6d546acee11', {"pt":"Doces da casa","en":"House pastries","es":"Dulces de la casa"}, 5]],
  },
  casa: {
    label: { pt: 'Restaurante', en: 'Restaurant', es: 'Restaurante' },
    ink: '#121714', black: '#0c100e', panel: '#18201b', gold: '#c6a373',
    hero: 'photo-1712746784068-703c0c915611', story: 'photo-1565895405227-31cffbe0cf86', room: 'photo-1608816042754-d69cb2271bea',
    dishes: [['photo-1565895405140-6b9830a88c19', {"pt":"Prato do dia","en":"Dish of the day","es":"Plato del día"}, 12], ['photo-1565895405172-75376697fb03', {"pt":"Salada da estação","en":"Seasonal salad","es":"Ensalada de temporada"}, 9], ['photo-1669472546359-418a98630699', {"pt":"Sugestão do chef","en":"Chef's suggestion","es":"Sugerencia del chef"}, 16]],
  },
};

function suggestStyle(name) {
  const n = String(name || '').toLowerCase();
  if (/sushi|japan|japon|temaki|ramen|izakaya|oriental|wok/.test(n)) return 'sushi';
  if (/pizz|italia|trattoria|massa|pasta|cantina/.test(n)) return 'pizza';
  if (/grelha|grill|churrasc|brasa|steak|carne|halal|burger|hamburg|frango/.test(n)) return 'grelha';
  if (/caf[eé]|coffee|bagel|brunch|padaria|bakery|pastelaria|doce/.test(n)) return 'cafe';
  return 'casa';
}

const HEADLINES = {
  sushi: { 'pt-PT': ['Cada peça,', 'feita na hora.'], 'pt-BR': ['Cada peça,', 'feita na hora.'], 'en-US': ['Every piece,', 'made to order.'], 'es-ES': ['Cada pieza,', 'hecha al momento.'] },
  pizza: { 'pt-PT': ['Massa lenta,', 'forno quente.'], 'pt-BR': ['Massa lenta,', 'forno quente.'], 'en-US': ['Slow dough,', 'hot oven.'], 'es-ES': ['Masa lenta,', 'horno caliente.'] },
  grelha: { 'pt-PT': ['No ponto,', 'na brasa.'], 'pt-BR': ['No ponto,', 'na brasa.'], 'en-US': ['Just right,', 'over the fire.'], 'es-ES': ['En su punto,', 'a la brasa.'] },
  cafe: { 'pt-PT': ['Café bom,', 'manhã melhor.'], 'pt-BR': ['Café bom,', 'manhã melhor.'], 'en-US': ['Good coffee,', 'better mornings.'], 'es-ES': ['Buen café,', 'mejores mañanas.'] },
  casa: { 'pt-PT': ['À mesa,', 'como em casa.'], 'pt-BR': ['À mesa,', 'como em casa.'], 'en-US': ['At our table,', 'like at home.'], 'es-ES': ['A la mesa,', 'como en casa.'] },
};

const T = {
  'pt-PT': {
    lang: 'pt', cur: (v) => `${v.toFixed(2).replace('.', ',')} €`,
    ribbon: 'Pré-visualização criada para {n}. Fotografias, textos e preços são ilustrativos.',
    nav: ['Ementa', 'A casa', 'Reservas', 'Contactos'], reserve: 'Reservar mesa', menuLink: 'Ver a ementa',
    sub: '{l} em {c}.\nReserve a sua mesa em poucos segundos.', scroll: ['Deslize para ver', 'a ementa.'],
    menuEyebrow: 'A ementa', menuTitle: 'Alguns dos nossos pratos.', menuNote: 'Pratos e preços ilustrativos. Aqui entram as fotografias e a ementa real da casa.', order: 'Reservar para provar',
    welcome: 'Bem-vindo ao {n}', storyTitle: 'A sua mesa\nem {c}.', story1: 'Um espaço para comer bem, sem pressa, com o atendimento de sempre.', story2: 'Esta secção conta a história da casa, apresenta a equipa e mostra o ambiente.', storyLink: 'Fazer uma reserva', caption: 'Imagem ilustrativa', credit: 'Imagens ilustrativas',
    bookEyebrow: 'Reservas', bookTitle: 'Reserve em segundos.', bookText: 'O cliente escolhe o dia, a hora e o número de pessoas. O pedido chega organizado por data, sem atender o telefone.',
    date: 'Data', time: 'Hora', people: 'Pessoas', nameF: 'Nome', send: 'Pedir reserva', sent: 'Na versão final, este pedido chega diretamente até vós e fica registado por data e hora.',
    visitEyebrow: 'Visite-nos', visitTitle: 'Estamos à sua espera.', address: 'Morada', hours: 'Horário', hoursV: 'Segunda a sábado\n12h00–15h00 · 19h00–23h00', talk: 'Falar connosco', made: 'Pré-visualização de Ronald · sites e sistemas',
  },
  'pt-BR': {
    lang: 'pt', cur: (v) => `R$ ${(v * 6).toFixed(2).replace('.', ',')}`,
    ribbon: 'Prévia criada para {n}. Fotos, textos e preços são ilustrativos.',
    nav: ['Cardápio', 'A casa', 'Reservas', 'Contato'], reserve: 'Reservar mesa', menuLink: 'Ver o cardápio',
    sub: '{l} em {c}.\nReserve sua mesa em poucos segundos.', scroll: ['Role para ver', 'o cardápio.'],
    menuEyebrow: 'O cardápio', menuTitle: 'Alguns dos nossos pratos.', menuNote: 'Pratos e preços ilustrativos. Aqui entram as fotos e o cardápio real da casa.', order: 'Reservar para provar',
    welcome: 'Bem-vindo ao {n}', storyTitle: 'Sua mesa\nem {c}.', story1: 'Um lugar para comer bem, sem pressa, com aquele atendimento de sempre.', story2: 'Esta seção conta a história da casa, apresenta a equipe e mostra o ambiente.', storyLink: 'Fazer uma reserva', caption: 'Imagem ilustrativa', credit: 'Imagens ilustrativas',
    bookEyebrow: 'Reservas', bookTitle: 'Reserve em segundos.', bookText: 'O cliente escolhe o dia, o horário e quantas pessoas. O pedido chega organizado por data, sem precisar atender o telefone.',
    date: 'Data', time: 'Horário', people: 'Pessoas', nameF: 'Nome', send: 'Pedir reserva', sent: 'Na versão final, este pedido chega direto para vocês e fica registrado por data e horário.',
    visitEyebrow: 'Venha nos visitar', visitTitle: 'Esperamos por você.', address: 'Endereço', hours: 'Horário', hoursV: 'Segunda a sábado\n11h30–15h00 · 18h30–23h00', talk: 'Fale com a gente', made: 'Prévia feita por Ronald · sites e sistemas',
  },
  'en-US': {
    lang: 'en', cur: (v) => `$${(v * 1.1).toFixed(2)}`,
    ribbon: 'Preview made for {n}. Photos, copy and prices are illustrative.',
    nav: ['Menu', 'Our place', 'Booking', 'Contact'], reserve: 'Book a table', menuLink: 'See the menu',
    sub: '{l} in {c}.\nBook your table in seconds.', scroll: ['Scroll to see', 'the menu.'],
    menuEyebrow: 'The menu', menuTitle: 'A few of our dishes.', menuNote: 'Illustrative dishes and prices. Your real photos and menu go here.', order: 'Book to taste it',
    welcome: 'Welcome to {n}', storyTitle: 'Your table\nin {c}.', story1: 'A place to eat well, take your time and feel welcome.', story2: 'This section tells your story, introduces the team and shows the room.', storyLink: 'Make a booking', caption: 'Illustrative image', credit: 'Illustrative images',
    bookEyebrow: 'Booking', bookTitle: 'Book in seconds.', bookText: 'Guests pick the day, time and party size. Requests arrive organized by date, no phone calls needed.',
    date: 'Date', time: 'Time', people: 'Guests', nameF: 'Name', send: 'Request booking', sent: 'In the final version, this request goes straight to you, organized by date and time.',
    visitEyebrow: 'Visit us', visitTitle: 'We are waiting for you.', address: 'Address', hours: 'Hours', hoursV: 'Monday to Saturday\n11:30am–3pm · 6:30pm–11pm', talk: 'Get in touch', made: 'Preview by Ronald · websites & systems',
  },
  'es-ES': {
    lang: 'es', cur: (v) => `${v.toFixed(2).replace('.', ',')} €`,
    ribbon: 'Vista previa creada para {n}. Fotos, textos y precios son ilustrativos.',
    nav: ['Carta', 'La casa', 'Reservas', 'Contacto'], reserve: 'Reservar mesa', menuLink: 'Ver la carta',
    sub: '{l} en {c}.\nReserva tu mesa en segundos.', scroll: ['Desliza para ver', 'la carta.'],
    menuEyebrow: 'La carta', menuTitle: 'Algunos de nuestros platos.', menuNote: 'Platos y precios ilustrativos. Aquí van las fotos y la carta real de la casa.', order: 'Reservar para probar',
    welcome: 'Bienvenido a {n}', storyTitle: 'Tu mesa\nen {c}.', story1: 'Un sitio para comer bien, sin prisa, con el trato de siempre.', story2: 'Esta sección cuenta la historia de la casa, presenta al equipo y enseña el local.', storyLink: 'Hacer una reserva', caption: 'Imagen ilustrativa', credit: 'Imágenes ilustrativas',
    bookEyebrow: 'Reservas', bookTitle: 'Reserva en segundos.', bookText: 'El cliente elige día, hora y número de personas. La petición llega ordenada por fecha, sin atender el teléfono.',
    date: 'Fecha', time: 'Hora', people: 'Personas', nameF: 'Nombre', send: 'Pedir reserva', sent: 'En la versión final, esta petición os llega directamente y queda registrada por fecha y hora.',
    visitEyebrow: 'Visítanos', visitTitle: 'Te esperamos.', address: 'Dirección', hours: 'Horario', hoursV: 'Lunes a sábado\n13:00–16:00 · 20:00–23:30', talk: 'Contacta con nosotros', made: 'Vista previa de Ronald · webs y sistemas',
  },
};

const render = require('./editorial').createRenderer({ STYLES, HEADLINES, T, defaultStyle: 'casa' });

module.exports = { render, suggestStyle, STYLES };
