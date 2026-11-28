'use strict';
// Segmentos de serviço/loja no mesmo padrão visual do restaurante.
const { createRenderer, esc } = require('./editorial');

const BASE = {
  'pt-PT': {
    lang: 'pt', cur: (v) => `${v.toFixed(2).replace('.', ',')} €`,
    ribbon: 'Pré-visualização criada para {n}. Fotografias, textos e preços são ilustrativos.',
    nav: ['Serviços', 'Sobre', 'Marcações', 'Contactos'], reserve: 'Marcar horário', menuLink: 'Ver serviços',
    sub: '{l} em {c}.\nMarque o seu horário em poucos segundos.', scroll: ['Deslize para ver', 'os serviços.'],
    menuEyebrow: 'Serviços', menuTitle: 'Os nossos serviços.', menuNote: 'Serviços e preços ilustrativos. Aqui entram as fotografias e a tabela real da casa.', order: 'Marcar este serviço',
    welcome: 'Bem-vindo a {n}', storyTitle: 'O seu espaço\nem {c}.', story2: 'Esta secção conta a história da casa, apresenta a equipa e mostra o espaço.', storyLink: 'Fazer uma marcação', caption: 'Imagem ilustrativa', credit: 'Imagens ilustrativas',
    bookEyebrow: 'Marcações', bookTitle: 'Marque em segundos.', bookText: 'O cliente escolhe o serviço, o dia e a hora. O pedido chega organizado por data, sem trocar dezenas de mensagens.',
    date: 'Data', time: 'Hora', people: 'Serviço', nameF: 'Nome', send: 'Pedir marcação', sent: 'Na versão final, este pedido chega diretamente até vós e fica registado na agenda.',
    visitEyebrow: 'Visite-nos', visitTitle: 'Estamos à sua espera.', address: 'Morada', hours: 'Horário', hoursV: 'Segunda a sábado\n09h00–19h00', talk: 'Falar connosco', made: 'Pré-visualização de Ronald · sites e sistemas',
    slots: ['09:00', '10:30', '14:00', '16:30', '18:00'],
  },
  'pt-BR': {
    lang: 'pt', cur: (v) => `R$ ${(Math.round(v * 4 / 5) * 5).toFixed(2).replace('.', ',')}`,
    ribbon: 'Prévia criada para {n}. Fotos, textos e preços são ilustrativos.',
    nav: ['Serviços', 'Sobre', 'Agendamento', 'Contato'], reserve: 'Agendar horário', menuLink: 'Ver serviços',
    sub: '{l} em {c}.\nAgende seu horário em poucos segundos.', scroll: ['Role para ver', 'os serviços.'],
    menuEyebrow: 'Serviços', menuTitle: 'Nossos serviços.', menuNote: 'Serviços e preços ilustrativos. Aqui entram as fotos e a tabela real da casa.', order: 'Agendar este serviço',
    welcome: 'Bem-vindo a {n}', storyTitle: 'Seu espaço\nem {c}.', story2: 'Esta seção conta a história da casa, apresenta a equipe e mostra o espaço.', storyLink: 'Fazer um agendamento', caption: 'Imagem ilustrativa', credit: 'Imagens ilustrativas',
    bookEyebrow: 'Agendamento', bookTitle: 'Agende em segundos.', bookText: 'O cliente escolhe o serviço, o dia e o horário. O pedido chega organizado por data, sem precisar trocar dezenas de mensagens.',
    date: 'Data', time: 'Horário', people: 'Serviço', nameF: 'Nome', send: 'Pedir agendamento', sent: 'Na versão final, este pedido chega direto para vocês e entra na agenda.',
    visitEyebrow: 'Venha nos visitar', visitTitle: 'Esperamos por você.', address: 'Endereço', hours: 'Horário', hoursV: 'Segunda a sábado\n9h–19h', talk: 'Fale com a gente', made: 'Prévia feita por Ronald · sites e sistemas',
    slots: ['09:00', '10:30', '14:00', '16:30', '18:00'],
  },
  'en-US': {
    lang: 'en', cur: (v) => `$${(v * 1.1).toFixed(2)}`,
    ribbon: 'Preview made for {n}. Photos, copy and prices are illustrative.',
    nav: ['Services', 'About', 'Booking', 'Contact'], reserve: 'Book now', menuLink: 'See services',
    sub: '{l} in {c}.\nBook your appointment in seconds.', scroll: ['Scroll to see', 'our services.'],
    menuEyebrow: 'Services', menuTitle: 'Our services.', menuNote: 'Illustrative services and prices. Your real photos and price list go here.', order: 'Book this service',
    welcome: 'Welcome to {n}', storyTitle: 'Your place\nin {c}.', story2: 'This section tells your story, introduces the team and shows the space.', storyLink: 'Book an appointment', caption: 'Illustrative image', credit: 'Illustrative images',
    bookEyebrow: 'Booking', bookTitle: 'Book in seconds.', bookText: 'Clients pick the service, day and time. Requests arrive organized by date, no back-and-forth messages.',
    date: 'Date', time: 'Time', people: 'Service', nameF: 'Name', send: 'Request booking', sent: 'In the final version, this request goes straight to you and into your calendar.',
    visitEyebrow: 'Visit us', visitTitle: 'We are waiting for you.', address: 'Address', hours: 'Hours', hoursV: 'Monday to Saturday\n9am–7pm', talk: 'Get in touch', made: 'Preview by Ronald · websites & systems',
    slots: ['9:00 am', '10:30 am', '2:00 pm', '4:30 pm', '6:00 pm'],
  },
  'es-ES': {
    lang: 'es', cur: (v) => `${v.toFixed(2).replace('.', ',')} €`,
    ribbon: 'Vista previa creada para {n}. Fotos, textos y precios son ilustrativos.',
    nav: ['Servicios', 'Nosotros', 'Citas', 'Contacto'], reserve: 'Pedir cita', menuLink: 'Ver servicios',
    sub: '{l} en {c}.\nPide tu cita en segundos.', scroll: ['Desliza para ver', 'los servicios.'],
    menuEyebrow: 'Servicios', menuTitle: 'Nuestros servicios.', menuNote: 'Servicios y precios ilustrativos. Aquí van las fotos y la tarifa real.', order: 'Pedir este servicio',
    welcome: 'Bienvenido a {n}', storyTitle: 'Tu espacio\nen {c}.', story2: 'Esta sección cuenta la historia del negocio, presenta al equipo y enseña el espacio.', storyLink: 'Pedir una cita', caption: 'Imagen ilustrativa', credit: 'Imágenes ilustrativas',
    bookEyebrow: 'Citas', bookTitle: 'Pide cita en segundos.', bookText: 'El cliente elige servicio, día y hora. La petición llega ordenada por fecha, sin cruzar decenas de mensajes.',
    date: 'Fecha', time: 'Hora', people: 'Servicio', nameF: 'Nombre', send: 'Pedir cita', sent: 'En la versión final, esta petición os llega directamente y entra en la agenda.',
    visitEyebrow: 'Visítanos', visitTitle: 'Te esperamos.', address: 'Dirección', hours: 'Horario', hoursV: 'Lunes a sábado\n9:00–19:00', talk: 'Contacta con nosotros', made: 'Vista previa de Ronald · webs y sistemas',
    slots: ['09:00', '10:30', '14:00', '16:30', '18:00'],
  },
};

const L = (pt, en, es, br) => ({ 'pt-PT': pt, 'pt-BR': br ?? pt, 'en-US': en, 'es-ES': es });

const SEGMENTS = {
  barbearia: {
    label: { pt: 'Barbearia', en: 'Barbershop', es: 'Barbería' },
    ink: '#121714', black: '#0c100e', panel: '#18201b', gold: '#c6a373',
    hero: 'photo-1596728325488-58c87691e9af', story: 'photo-1503951914875-452162b0f3f1', room: 'photo-1592647420148-bfcc177e2117',
    dishes: [['photo-1593702275687-f8b402bf1fb5', { pt: 'Corte de cabelo', en: 'Haircut', es: 'Corte de pelo' }, 15], ['photo-1493256338651-d82f7acb2b38', { pt: 'Degradê', en: 'Skin fade', es: 'Degradado' }, 17], ['photo-1621605815971-fbc98d665033', { pt: 'Barba com toalha quente', en: 'Hot towel shave', es: 'Barba con toalla caliente' }, 12]],
    head: L(['Um corte à', 'sua medida.'], ['A cut made', 'for you.'], ['Un corte a', 'tu medida.'], ['Um corte do', 'seu jeito.']),
    texts: L({ story1: 'Cabelo e barba com tempo, conversa e acabamento cuidado.' }, { story1: 'Hair and beard done with time, good talk and a careful finish.' }, { story1: 'Pelo y barba con calma, buena conversación y un acabado cuidado.' }),
  },
  salao: {
    label: { pt: 'Salão de beleza', en: 'Hair & beauty salon', es: 'Salón de belleza' },
    ink: '#16120f', black: '#0e0b09', panel: '#1f1915', gold: '#cfa27a',
    hero: 'photo-1580618672591-eb180b1a973f', story: 'photo-1633681926022-84c23e8cb2d6', room: 'photo-1600948836101-f9ffda59d250',
    dishes: [['photo-1562322140-8baeececf3df', { pt: 'Corte e escova', en: 'Cut & blow-dry', es: 'Corte y peinado' }, 25], ['photo-1634449571010-02389ed0f9b0', { pt: 'Tratamento capilar', en: 'Hair treatment', es: 'Tratamiento capilar' }, 30], ['photo-1595475884562-073c30d45670', { pt: 'Penteado para eventos', en: 'Event styling', es: 'Peinado para eventos' }, 40]],
    head: L(['O seu cabelo,', 'no seu melhor.'], ['Your hair,', 'at its best.'], ['Tu pelo,', 'en su mejor momento.'], ['Seu cabelo,', 'no seu melhor.']),
    texts: L({ story1: 'Cor, corte e tratamento com quem entende do assunto, num espaço pensado para si.' }, { story1: 'Color, cuts and care by people who know hair, in a space made for you.' }, { story1: 'Color, corte y tratamiento con quien sabe, en un espacio pensado para ti.' }, { story1: 'Cor, corte e tratamento com quem entende do assunto, num espaço pensado para você.' }),
  },
  estetica: {
    label: { pt: 'Clínica de estética', en: 'Aesthetics clinic', es: 'Clínica de estética' },
    ink: '#14110f', black: '#0c0a09', panel: '#1d1916', gold: '#d0a985',
    hero: 'photo-1598901986949-f593ff2a31a6', story: 'photo-1630595271375-5073a6c0638b', room: 'photo-1683408640631-2c99fff964d7',
    dishes: [['photo-1570172619644-dfd03ed5d881', { pt: 'Limpeza de pele', en: 'Deep facial cleanse', es: 'Limpieza facial' }, 45], ['photo-1616394584738-fc6e612e71b9', { pt: 'Hidratação profunda', en: 'Hydrating facial', es: 'Hidratación profunda' }, 55], ['photo-1647004692483-c5d942fe1137', { pt: 'Massagem facial', en: 'Facial massage', es: 'Masaje facial' }, 40]],
    head: L(['Cuidar de si', 'é um ritual.'], ['Taking care of you', 'is a ritual.'], ['Cuidarte', 'es un ritual.'], ['Cuidar de você', 'é um ritual.']),
    texts: L({ reserve: 'Marcar avaliação', order: 'Marcar avaliação', story1: 'Tratamentos com avaliação prévia, profissionais qualificados e um ambiente calmo.' }, { reserve: 'Book a consultation', order: 'Book a consultation', story1: 'Treatments with a prior consultation, qualified professionals and a calm space.' }, { reserve: 'Pedir valoración', order: 'Pedir valoración', story1: 'Tratamientos con valoración previa, profesionales cualificados y un ambiente tranquilo.' }, { reserve: 'Agendar avaliação', order: 'Agendar avaliação', story1: 'Tratamentos com avaliação prévia, profissionais qualificados e um ambiente calmo.' }),
  },
  odontologia: {
    label: { pt: 'Clínica dentária', en: 'Dental clinic', es: 'Clínica dental' },
    ink: '#101416', black: '#090c0d', panel: '#172024', gold: '#b9a27e',
    hero: 'photo-1489278353717-f64c6ee8a4d2', story: 'photo-1606811841689-23dfddce3e95', room: 'photo-1629909613654-28e377c37b09',
    dishes: [['photo-1606811971618-4486d14f3f99', { pt: 'Limpeza e prevenção', en: 'Cleaning & prevention', es: 'Limpieza y prevención' }, 45], ['photo-1593022356769-11f762e25ed9', { pt: 'Implantes', en: 'Implants', es: 'Implantes' }, 0], ['photo-1677026010083-78ec7f1b84ed', { pt: 'Estética do sorriso', en: 'Smile design', es: 'Estética de la sonrisa' }, 0]],
    head: L(['Um sorriso', 'que dá confiança.'], ['A smile', 'you can trust.'], ['Una sonrisa', 'que da confianza.']),
    texts: L({ menuTitle: 'Tratamentos.', menuEyebrow: 'Tratamentos', reserve: 'Marcar consulta', order: 'Marcar consulta', story1: 'Primeira consulta com avaliação completa e um plano de tratamento explicado sem pressa.' }, { menuTitle: 'Treatments.', menuEyebrow: 'Treatments', reserve: 'Book a visit', order: 'Book a visit', story1: 'A first visit with a full check-up and a treatment plan explained without rush.' }, { menuTitle: 'Tratamientos.', menuEyebrow: 'Tratamientos', reserve: 'Pedir cita', order: 'Pedir cita', story1: 'Primera visita con valoración completa y un plan de tratamiento explicado sin prisa.' }, { menuTitle: 'Tratamentos.', menuEyebrow: 'Tratamentos', reserve: 'Agendar consulta', order: 'Agendar consulta', story1: 'Primeira consulta com avaliação completa e um plano de tratamento explicado sem pressa.' }),
  },
  academia: {
    label: { pt: 'Ginásio e treino', en: 'Gym & training', es: 'Gimnasio y entrenamiento' },
    ink: '#111111', black: '#080808', panel: '#191919', gold: '#c9a15f',
    hero: 'photo-1641337221253-fdc7237f6b61', story: 'photo-1605296867304-46d5465a13f1', room: 'photo-1593079831268-3381b0db4a77',
    dishes: [['photo-1544033527-b192daee1f5b', { pt: 'Musculação', en: 'Strength training', es: 'Musculación' }, 35], ['photo-1672344048213-76b6e77304bd', { pt: 'Treino funcional', en: 'Functional training', es: 'Entrenamiento funcional' }, 40], ['photo-1734630341082-0fec0e10126c', { pt: 'Personal trainer', en: 'Personal training', es: 'Entrenador personal' }, 25]],
    head: L(['Treine com', 'propósito.'], ['Train with', 'purpose.'], ['Entrena con', 'propósito.']),
    texts: L({ nav: ['Modalidades', 'Sobre', 'Aula experimental', 'Contactos'], menuEyebrow: 'Modalidades', menuTitle: 'Escolha como treinar.', reserve: 'Aula experimental', menuLink: 'Ver modalidades', order: 'Marcar aula experimental', people: 'Modalidade', story1: 'Equipamento completo, acompanhamento de perto e planos que cabem na sua rotina.', bookTitle: 'Experimente uma aula.', send: 'Marcar aula' },
      { nav: ['Classes', 'About', 'Free trial', 'Contact'], menuEyebrow: 'Classes', menuTitle: 'Choose how you train.', reserve: 'Free trial', menuLink: 'See classes', order: 'Book a trial', people: 'Class', story1: 'Full equipment, close coaching and plans that fit your routine.', bookTitle: 'Try a class.', send: 'Book trial' },
      { nav: ['Actividades', 'Nosotros', 'Clase de prueba', 'Contacto'], menuEyebrow: 'Actividades', menuTitle: 'Elige cómo entrenar.', reserve: 'Clase de prueba', menuLink: 'Ver actividades', order: 'Pedir clase de prueba', people: 'Actividad', story1: 'Equipamiento completo, seguimiento cercano y planes que encajan en tu rutina.', bookTitle: 'Prueba una clase.', send: 'Pedir clase' },
      { nav: ['Modalidades', 'Sobre', 'Aula experimental', 'Contato'], menuEyebrow: 'Modalidades', menuTitle: 'Escolha como treinar.', reserve: 'Aula experimental', menuLink: 'Ver modalidades', order: 'Agendar aula experimental', people: 'Modalidade', story1: 'Equipamento completo, acompanhamento de perto e planos que cabem na sua rotina.', bookTitle: 'Experimente uma aula.', send: 'Agendar aula' }),
  },
  petshop: {
    label: { pt: 'Pet shop', en: 'Pet shop & grooming', es: 'Tienda y peluquería canina' },
    ink: '#13110e', black: '#0b0a08', panel: '#1c1914', gold: '#d3a467',
    hero: 'photo-1554692918-08fa0fdc9db3', story: 'photo-1528846104175-4fd300ee59da', room: 'photo-1581888227599-779811939961',
    dishes: [['photo-1611173622933-91942d394b04', { pt: 'Banho', en: 'Bath', es: 'Baño' }, 18], ['photo-1719464454959-9cf304ef4774', { pt: 'Tosquia', 'pt-BR': 'Tosa', en: 'Grooming', es: 'Peluquería' }, 25], ['photo-1548199973-03cce0bbc87b', { pt: 'Produtos e acessórios', en: 'Food & accessories', es: 'Productos y accesorios' }, 0]],
    head: L(['Bem cuidado,', 'muito amado.'], ['Well groomed,', 'well loved.'], ['Bien cuidado,', 'muy querido.']),
    texts: L({ reserve: 'Marcar banho', order: 'Marcar', story1: 'Banho, tosquia e produtos escolhidos com carinho, por quem gosta mesmo de animais.' }, { reserve: 'Book grooming', order: 'Book', story1: 'Baths, grooming and products chosen with care, by people who truly love animals.' }, { reserve: 'Pedir cita', order: 'Pedir cita', story1: 'Baño, peluquería y productos elegidos con cariño, por quien de verdad quiere a los animales.' }, { reserve: 'Agendar banho', order: 'Agendar', story1: 'Banho, tosa e produtos escolhidos com carinho, por quem gosta mesmo de animais.' }),
  },
  loja: {
    label: { pt: 'Loja de roupa', en: 'Clothing store', es: 'Tienda de ropa' },
    ink: '#15130f', black: '#0c0b09', panel: '#1d1a15', gold: '#c8a679',
    hero: 'photo-1445205170230-053b83016050', story: 'photo-1441984904996-e0b6ba687e04', room: 'photo-1718985342149-7178154e0aee',
    dishes: [['photo-1612423284934-2850a4ea6b0f', { pt: 'Nova coleção', en: 'New collection', es: 'Nueva colección' }, 39], ['photo-1573879500655-98f2012dd1db', { pt: 'Básicos de todos os dias', en: 'Everyday basics', es: 'Básicos de cada día' }, 25], ['photo-1540221652346-e5dd6b50f3e7', { pt: 'Peças em destaque', en: 'Featured pieces', es: 'Prendas destacadas' }, 49]],
    head: L(['Estilo que', 'conta a sua história.'], ['Style that', 'tells your story.'], ['Estilo que', 'cuenta tu historia.'], ['Estilo que', 'conta sua história.']),
    texts: L({ nav: ['Coleção', 'Sobre', 'Reservar peça', 'Contactos'], menuEyebrow: 'Coleção', menuTitle: 'Novidades da loja.', menuNote: 'Peças e preços ilustrativos. Aqui entram as fotografias e o catálogo real.', reserve: 'Reservar peça', menuLink: 'Ver coleção', order: 'Reservar esta peça', people: 'Peça', scroll: ['Deslize para ver', 'a coleção.'], sub: '{l} em {c}.\nVeja as novidades e reserve antes de passar na loja.', story1: 'Peças escolhidas a dedo e atendimento de quem ajuda a montar o look.', bookTitle: 'Reserve e passe para provar.', bookText: 'O cliente escolhe a peça, o dia e a hora para provar. A reserva chega organizada, sem perder vendas no direct.', send: 'Reservar peça' },
      { nav: ['Collection', 'About', 'Hold an item', 'Contact'], menuEyebrow: 'Collection', menuTitle: 'New in store.', menuNote: 'Illustrative items and prices. Your real photos and catalog go here.', reserve: 'Hold an item', menuLink: 'See collection', order: 'Hold this item', people: 'Item', scroll: ['Scroll to see', 'the collection.'], sub: '{l} in {c}.\nSee what is new and hold it before you visit.', story1: 'Hand-picked pieces and help putting the look together.', bookTitle: 'Hold it, then try it on.', bookText: 'Customers pick the item, day and time to try it on. Holds arrive organized, no lost DMs.', send: 'Hold item' },
      { nav: ['Colección', 'Nosotros', 'Reservar prenda', 'Contacto'], menuEyebrow: 'Colección', menuTitle: 'Novedades de la tienda.', menuNote: 'Prendas y precios ilustrativos. Aquí van las fotos y el catálogo real.', reserve: 'Reservar prenda', menuLink: 'Ver colección', order: 'Reservar esta prenda', people: 'Prenda', scroll: ['Desliza para ver', 'la colección.'], sub: '{l} en {c}.\nMira las novedades y resérvalas antes de venir.', story1: 'Prendas elegidas una a una y ayuda para montar el look.', bookTitle: 'Reserva y ven a probar.', bookText: 'El cliente elige prenda, día y hora para probar. La reserva llega ordenada, sin perder ventas por mensajes.', send: 'Reservar prenda' },
      { nav: ['Coleção', 'Sobre', 'Reservar peça', 'Contato'], menuEyebrow: 'Coleção', menuTitle: 'Novidades da loja.', menuNote: 'Peças e preços ilustrativos. Aqui entram as fotos e o catálogo real.', reserve: 'Reservar peça', menuLink: 'Ver coleção', order: 'Reservar esta peça', people: 'Peça', scroll: ['Role para ver', 'a coleção.'], sub: '{l} em {c}.\nVeja as novidades e reserve antes de passar na loja.', story1: 'Peças escolhidas a dedo e atendimento de quem ajuda a montar o look.', bookTitle: 'Reserve e passe para provar.', bookText: 'O cliente escolhe a peça, o dia e o horário para provar. A reserva chega organizada, sem perder vendas no direct.', send: 'Reservar peça' }),
  },
};

function build(key) {
  const seg = SEGMENTS[key];
  const T = {};
  for (const locale of Object.keys(BASE)) T[locale] = { ...BASE[locale], ...(seg.texts[locale] || {}), locale };
  const priceLabel = { pt: 'sob consulta', en: 'on request', es: 'a consultar' };
  for (const locale of Object.keys(T)) {
    const t = T[locale], base = t.cur;
    t.cur = (v) => (v > 0 ? base(v) : priceLabel[t.lang]);
  }
  const dishes = seg.dishes.map(([id, names, price]) => [id, names, price]);
  const style = { ...seg, dishes };
  const STYLES = { base: style };
  const HEADLINES = { base: seg.head };
  const render = createRenderer({
    STYLES, HEADLINES, T, defaultStyle: 'base',
    thirdField: (t) => `<select>${dishes.map(([, names]) => { return `<option>${esc(names[t.locale] || names[t.lang] || names.pt)}</option>`; }).join('')}</select>`,
  });
  return { render, suggestStyle: () => 'base', STYLES };
}

module.exports = Object.fromEntries(Object.keys(SEGMENTS).map((key) => [key, build(key)]));
