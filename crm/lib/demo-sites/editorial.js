'use strict';
// Base visual comum dos demos (padrão Atlas/Farias/Lóra). Cada segmento fornece estilos, fotos e textos.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=72`;

function fill(text, data, label) {
  return esc(String(text).replace(/\{n\}/g, data.name).replace(/\{c\}/g, data.city || '').replace(/\{l\}/g, label || '')).replace(/\n/g, '<br>');
}

function createRenderer(seg) {
  const { STYLES, HEADLINES, T, defaultStyle } = seg;
  return function render(data, { noindex = true } = {}) {
  const t = T[data.locale] || T['pt-BR'];
  const s = STYLES[data.style] || STYLES[defaultStyle];
  const label = s.label[t.lang] || s.label.pt;
  const headSet = HEADLINES[data.style] || HEADLINES[defaultStyle];
  const head = headSet[data.locale] || headSet['pt-BR'];
  const third = seg.thirdField ? seg.thirdField(t, s) : '<select><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5+</option></select>';
  const initial = (String(data.name).trim()[0] || '?').toUpperCase();
  const mapQuery = encodeURIComponent([data.address, data.city].filter(Boolean).join(', ') || `${data.name} ${data.city}`);
  const phone = String(data.phone || '');
  const today = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const arrow = '<span aria-hidden="true">↗</span>';
  return `<!doctype html>
<html lang="${esc(data.locale || 'pt-BR')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${noindex ? '<meta name="robots" content="noindex, nofollow">' : ''}
<title>${esc(data.name)}${data.city ? ' · ' + esc(data.city) : ''}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Manrope:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="preload" as="image" href="${img(s.hero, 1600)}">
<style>
:root{--ink:${s.ink};--black:${s.black};--panel:${s.panel};--paper:#f3f0e9;--gold:${s.gold};--muted:#adb0a8;--line:rgba(243,240,233,.16);--dline:rgba(18,23,20,.16);--serif:'Cormorant Garamond',Georgia,serif;--sans:'Manrope',Arial,sans-serif}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:90px}body{margin:0;background:var(--ink);color:var(--paper);font:14px/1.75 var(--sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}img{display:block;width:100%;height:100%;object-fit:cover}::selection{background:var(--gold);color:var(--ink)}
.container{width:min(1240px,calc(100% - 96px));margin:auto}
.ribbon{position:relative;z-index:60;background:var(--black);color:var(--gold);text-align:center;font-size:11px;letter-spacing:.04em;padding:9px 16px;border-bottom:1px solid var(--line)}
.header{position:absolute;left:0;right:0;z-index:50;height:96px;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:0 max(48px,calc((100% - 1240px)/2));background:linear-gradient(#0c100ee6,#0c100e20);border-bottom:1px solid var(--line)}
.header.fixed{position:fixed;top:0;height:76px;background:color-mix(in srgb,var(--ink) 96%,transparent);animation:down .35s ease}@keyframes down{from{transform:translateY(-100%)}}
.brand{display:flex;align-items:center;gap:13px;min-width:0}.mark{font:500 54px/1 var(--serif);color:var(--gold);width:40px;text-align:center;position:relative;flex:none}.mark:after{content:'';position:absolute;left:4px;right:2px;bottom:10px;height:1px;background:var(--gold);transform:rotate(-24deg)}
.bname{font:400 24px/1 var(--serif);letter-spacing:.12em;text-transform:uppercase;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bname small{display:block;font:700 9px var(--sans);letter-spacing:.38em;padding-top:8px;color:var(--muted)}
.nav{display:flex;gap:30px;font-size:11px}.nav a{position:relative;padding:13px 0}.nav a:after{content:'';position:absolute;left:0;right:0;bottom:2px;height:1px;background:var(--gold);transform:scaleX(0);transform-origin:left;transition:transform .25s}.nav a:hover:after{transform:scaleX(1)}
.button{display:inline-flex;align-items:center;justify-content:center;gap:26px;min-height:52px;padding:15px 24px;border:1px solid transparent;font:700 11px var(--sans);letter-spacing:.03em;cursor:pointer;transition:background .25s,color .25s,border-color .25s}
.button span{font-size:18px;line-height:1;transition:transform .25s}.button:hover span{transform:translate(3px,-3px)}
.gold{background:var(--gold);color:var(--ink)}.gold:hover{background:#dcbd8f}.outline{border-color:color-mix(in srgb,var(--gold) 60%,transparent);color:var(--paper);background:transparent}.outline:hover{background:var(--gold);color:var(--ink)}.small{min-height:44px;padding:12px 18px}
.hero{position:relative;min-height:100svh;display:flex;align-items:center;overflow:hidden;isolation:isolate;background:var(--black)}
.hero-media{position:absolute;inset:0 0 0 auto;width:72%;z-index:-2}.hero-media img{animation:zoom 14s ease-out both}@keyframes zoom{from{transform:scale(1.08)}to{transform:scale(1)}}
.hero-shade{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--black) 0%,color-mix(in srgb,var(--black) 96%,transparent) 22%,color-mix(in srgb,var(--black) 80%,transparent) 36%,color-mix(in srgb,var(--black) 25%,transparent) 58%,transparent 75%),linear-gradient(0deg,var(--black) 0%,transparent 30%)}
.hero-copy{padding-top:96px;max-width:620px}.eyebrow{display:flex;align-items:center;gap:16px;color:var(--gold);font-size:11px;font-weight:600;letter-spacing:.02em}.eyebrow i{display:block;width:34px;height:1px;background:currentColor}
h1{font:400 clamp(54px,8.4vw,112px)/.92 var(--serif);letter-spacing:-.01em;margin:26px 0 30px}h1 em{font-style:italic;color:var(--gold)}
.sub{font-size:14px;color:#dcd8ce;margin:0 0 34px}.ctas{display:flex;flex-wrap:wrap;align-items:center;gap:30px}.text-link{display:inline-flex;gap:12px;align-items:center;min-height:44px;font-size:12px;font-weight:700}.text-link span{color:var(--gold)}
.cue{position:absolute;left:max(48px,calc((100% - 1240px)/2));bottom:34px;display:flex;gap:14px;align-items:center;font-size:11px;line-height:1.5;color:#cfccc3}.mouse{width:22px;height:36px;border:1px solid var(--line);border-radius:12px;position:relative}.mouse:after{content:'';position:absolute;left:50%;top:8px;width:1px;height:7px;background:var(--paper);animation:wheel 1.8s infinite}@keyframes wheel{to{transform:translateY(9px);opacity:0}}
.light{background:var(--paper);color:var(--ink)}.light .eyebrow{color:#8b693e}.section{padding:120px 0}
.top{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:end;margin-bottom:56px}h2{font:400 clamp(40px,5vw,66px)/1 var(--serif);margin:16px 0 0}.top p{color:#5d625d;max-width:430px;margin:0 0 6px auto}
.dishes{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}.dish .ph{aspect-ratio:4/5;overflow:hidden}.dish .ph img{transition:transform .8s}.dish:hover .ph img{transform:scale(1.05)}
.dish h3{font:500 27px/1.1 var(--serif);margin:20px 0 10px;display:flex;justify-content:space-between;gap:12px}.dish h3 span{font:600 13px var(--sans);color:#7b6646;white-space:nowrap;padding-top:6px}
.dish a{display:inline-flex;align-items:center;min-height:44px;font-size:12px;font-weight:700;text-decoration:underline;text-decoration-color:#8b693e;text-underline-offset:6px}
.split{display:grid;grid-template-columns:1fr 1fr;min-height:620px}.split .ph{position:relative;margin:0}.split .ph:after{content:'';position:absolute;inset:0;background:linear-gradient(0deg,#000a,transparent 45%)}.split figcaption{position:absolute;z-index:1;left:44px;bottom:38px;font:400 30px/1.1 var(--serif)}.split figcaption small{display:block;font:400 11px var(--sans);margin-top:10px;opacity:.75}
.split .copy{background:var(--panel);display:flex;flex-direction:column;justify-content:center;padding:80px 8%}.copy p{color:#c8c9c2;max-width:420px}.underlined{display:inline-flex;align-items:center;min-height:44px;gap:60px;align-self:flex-start;margin-top:22px;padding-bottom:4px;border-bottom:1px solid var(--gold);font-size:11px;font-weight:700}
.book{display:grid;grid-template-columns:.85fr 1.15fr;gap:80px;align-items:start}.book p{color:#5d625d;max-width:400px}
form{display:grid;grid-template-columns:1fr 1fr;gap:26px 28px}label{display:grid;gap:8px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6d716b}
input,select{font:500 16px var(--sans);min-height:46px;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--dline);padding:10px 0;border-radius:0;outline:none}input:focus,select:focus{border-color:#8b693e}
form .button{grid-column:1/-1;justify-self:start}.ok{grid-column:1/-1;display:none;border-left:2px solid #8b693e;padding:4px 0 4px 16px;color:#4b504b;margin:0}
.visit{position:relative;isolation:isolate;padding:130px 0}.visit .bg{position:absolute;inset:0;z-index:-2}.visit:before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--black) 30%,color-mix(in srgb,var(--black) 72%,transparent))}
.info{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:34px;margin-top:50px;max-width:900px}.info strong{display:block;color:var(--gold);font-size:11px;letter-spacing:.16em;text-transform:uppercase;margin-bottom:8px}.info p{margin:0;color:#d8d5cc}.info p a{display:inline-flex;align-items:center;min-height:44px;text-decoration:underline;text-underline-offset:5px;text-decoration-color:var(--gold)}
.map{margin-top:56px;max-width:900px;height:280px;border:1px solid var(--line)}.map iframe{width:100%;height:100%;border:0;filter:grayscale(1) contrast(1.05) brightness(.8)}
footer{border-top:1px solid var(--line);padding:34px 0 100px;font-size:11px;color:var(--muted)}footer .container{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}
.wa{position:fixed;right:22px;bottom:22px;z-index:70;display:flex;gap:10px;align-items:center;background:#167c42;color:#fff;border-radius:999px;padding:14px 22px;font-weight:700;font-size:12px;box-shadow:0 14px 40px #0006}
.reveal{opacity:0;transform:translateY(26px);transition:opacity .9s ease,transform .9s ease}.reveal.in{opacity:1;transform:none}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--gold);outline-offset:4px}
.menu-toggle{display:none;width:48px;height:48px;border:1px solid var(--line);background:transparent;color:var(--paper);cursor:pointer;padding:0;align-items:center;justify-content:center}
.menu-toggle i{display:block;width:20px;height:1px;background:currentColor;position:relative}.menu-toggle i:before,.menu-toggle i:after{content:'';position:absolute;left:0;width:20px;height:1px;background:currentColor;transition:transform .25s}.menu-toggle i:before{top:-6px}.menu-toggle i:after{top:6px}
.menu-open .menu-toggle i{background:transparent}.menu-open .menu-toggle i:before{transform:translateY(6px) rotate(45deg)}.menu-open .menu-toggle i:after{transform:translateY(-6px) rotate(-45deg)}
.mobile-nav{position:fixed;inset:0;z-index:45;background:var(--ink);display:none;flex-direction:column;justify-content:center;gap:6px;padding:110px 28px 40px}.menu-open .mobile-nav{display:flex}.menu-open{overflow:hidden}
.mobile-nav a:not(.button){font:400 40px/1.25 var(--serif);padding:6px 0;border-bottom:1px solid var(--line)}.mobile-nav .button{margin-top:28px;font-size:13px}
@media (min-width:1600px){.container{width:min(1440px,calc(100% - 160px))}body{font-size:15px}.header,.header.fixed{padding:0 max(80px,calc((100% - 1440px)/2))}.cue{left:max(80px,calc((100% - 1440px)/2))}}
@media (max-width:1100px){.nav{gap:20px}.book{gap:48px}.split .copy{padding:64px 6%}}
@media (max-width:900px){body{font-size:15px}.container{width:calc(100% - 40px)}.nav,.header>.button{display:none}.menu-toggle{display:inline-flex}.header,.header.fixed{height:72px;padding:0 20px}.bname{font-size:18px;max-width:calc(100vw - 150px)}
.hero{min-height:92svh;align-items:flex-end;padding-bottom:56px}.hero-media{width:100%}.hero-shade{background:linear-gradient(0deg,var(--black) 12%,color-mix(in srgb,var(--black) 78%,transparent) 42%,color-mix(in srgb,var(--black) 10%,transparent) 78%,color-mix(in srgb,var(--black) 30%,transparent))}.hero-media img{object-position:65% center}.hero-copy{padding-top:120px}
h1{font-size:clamp(48px,12vw,76px);margin:20px 0 22px}.sub{font-size:15px}.ctas{gap:18px}.ctas .button{flex:1 1 100%}.text-link{min-height:44px}.button{font-size:13px;min-height:54px}
.top,.split,.book{grid-template-columns:1fr}.info{grid-template-columns:1fr 1fr}.top{margin-bottom:36px}.top p{margin:0}.dishes{grid-template-columns:1fr 1fr;gap:18px}.dish .ph{aspect-ratio:4/5}.dish:last-child:nth-child(odd){grid-column:1/-1}.dish:last-child:nth-child(odd) .ph{aspect-ratio:16/8}
.split .ph{min-height:420px}.split figcaption{left:24px;bottom:26px}.split .copy{padding:64px 20px}.section{padding:88px 0}.visit{padding:96px 0}.cue{display:none}
.book{gap:36px}form{gap:24px}input,select{font-size:16px;min-height:48px}label{font-size:11px}.dish a,.underlined{display:inline-flex;align-items:center;min-height:44px}.map{height:240px}
.wa{right:16px;bottom:16px;width:56px;height:56px;padding:0;justify-content:center;font-size:0;gap:0}.wa svg{width:24px;height:24px}}
@media (max-width:600px){.dishes,.info,form{grid-template-columns:1fr}.dish .ph,.dish:last-child:nth-child(odd) .ph{aspect-ratio:4/3}.dish h3{font-size:25px}h2{font-size:clamp(36px,10vw,48px)}.ribbon{font-size:10px;padding:7px 14px}.split .ph{min-height:340px}.underlined{gap:30px}}
@media (max-width:380px){.container{width:calc(100% - 32px)}.header,.header.fixed{padding:0 16px}.mark{font-size:44px;width:32px}h1{font-size:46px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.reveal{opacity:1;transform:none}}
</style>
</head>
<body>
<div class="ribbon">${fill(t.ribbon, data)}</div>
<header class="header" id="topo"><a class="brand" href="#inicio"><span class="mark">${esc(initial)}</span><span class="bname">${esc(data.name)}<small>${esc(label)}</small></span></a>
<nav class="nav"><a href="#ementa">${esc(t.nav[0])}</a><a href="#casa">${esc(t.nav[1])}</a><a href="#reservas">${esc(t.nav[2])}</a><a href="#contactos">${esc(t.nav[3])}</a></nav>
<a class="button outline small" href="#reservas">${esc(t.reserve)} ${arrow}</a>
<button class="menu-toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="menu-movel"><i></i></button></header>
<nav class="mobile-nav" id="menu-movel" aria-label="Menu"><a href="#ementa">${esc(t.nav[0])}</a><a href="#casa">${esc(t.nav[1])}</a><a href="#reservas">${esc(t.nav[2])}</a><a href="#contactos">${esc(t.nav[3])}</a><a class="button gold" href="#reservas">${esc(t.reserve)} ${arrow}</a></nav>
<section class="hero" id="inicio">
<div class="hero-media"><img src="${img(s.hero, 1600)}" alt="" fetchpriority="high"></div><div class="hero-shade"></div>
<div class="container"><div class="hero-copy"><div class="eyebrow">${esc(data.name)} <i></i> ${esc(data.city || label)}</div>
<h1>${esc(head[0])}<br><em>${esc(head[1])}</em></h1><p class="sub">${fill(t.sub, data, label)}</p>
<div class="ctas"><a class="button gold" href="#reservas">${esc(t.reserve)} ${arrow}</a><a class="text-link" href="#ementa">${esc(t.menuLink)} <span>↓</span></a></div></div></div>
<div class="cue"><span class="mouse"></span><span>${esc(t.scroll[0])}<br>${esc(t.scroll[1])}</span></div></section>
<section class="section light" id="ementa"><div class="container">
<div class="top reveal"><div><div class="eyebrow">${esc(t.menuEyebrow)}</div><h2>${esc(t.menuTitle)}</h2></div><p>${esc(t.menuNote)}</p></div>
<div class="dishes">${s.dishes.map(([id, dish, price], i) => `<article class="dish reveal" style="transition-delay:${i * 120}ms"><div class="ph"><img src="${img(id, 900)}" alt="" loading="lazy"></div><h3>${esc(typeof dish === 'string' ? dish : dish[data.locale] || dish[t.lang] || dish.pt)}<span>${esc(t.cur(price))}</span></h3><a href="#reservas">${esc(t.order)}</a></article>`).join('')}</div>
</div></section>
<section class="split" id="casa"><figure class="ph"><img src="${img(s.story, 1200)}" alt="" loading="lazy"><figcaption>${esc(data.name)}<small>${esc(t.caption)}</small></figcaption></figure>
<div class="copy reveal"><div class="eyebrow">${fill(t.welcome, data)}</div><h2>${fill(t.storyTitle, data)}</h2><p>${esc(t.story1)}</p><p>${esc(t.story2)}</p><a class="underlined" href="#reservas">${esc(t.storyLink)} <span>↗</span></a></div></section>
<section class="section light" id="reservas"><div class="container book">
<div class="reveal"><div class="eyebrow">${esc(t.bookEyebrow)}</div><h2>${esc(t.bookTitle)}</h2><p>${esc(t.bookText)}</p></div>
<form class="reveal" onsubmit="event.preventDefault();this.querySelector('.ok').style.display='block'">
<label>${esc(t.date)}<input type="date" min="${today}" value="${today}" required></label>
<label>${esc(t.time)}<select>${(t.slots || ['12:30','13:00','19:30','20:00','21:00']).map((v, k, all) => `<option${k === all.length - 2 ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
<label>${esc(t.people)}${third}</label>
<label>${esc(t.nameF)}<input type="text" autocomplete="off"></label>
<button class="button gold" type="submit">${esc(t.send)} ${arrow}</button><p class="ok" role="status">${esc(t.sent)}</p></form></div></section>
<section class="visit" id="contactos"><div class="bg"><img src="${img(s.room, 1600)}" alt="" loading="lazy"></div><div class="container">
<div class="reveal"><div class="eyebrow">${esc(t.visitEyebrow)}</div><h2>${esc(t.visitTitle)}</h2></div>
<div class="info reveal">${data.address ? `<div><strong>${esc(t.address)}</strong><p>${esc(data.address)}</p></div>` : ''}<div><strong>${esc(t.hours)}</strong><p>${fill(t.hoursV, data)}</p></div>
${phone || data.instagram || data.facebook ? `<div><strong>${esc(t.talk)}</strong><p>${phone ? `<a href="https://wa.me/${esc(phone)}" rel="noopener">WhatsApp</a><br>` : ''}${data.instagram ? `<a href="${esc(data.instagram)}" rel="noopener">Instagram</a><br>` : ''}${data.facebook ? `<a href="${esc(data.facebook)}" rel="noopener">Facebook</a>` : ''}</p></div>` : ''}</div>
<div class="map reveal"><iframe loading="lazy" title="Mapa" src="https://www.google.com/maps?q=${mapQuery}&output=embed"></iframe></div></div></section>
<footer><div class="container"><span>© ${new Date().getFullYear()} ${esc(data.name)}</span><span>${esc(t.made)} · ${esc(t.credit)}: Unsplash</span></div></footer>
${phone ? `<a class="wa" href="https://wa.me/${esc(phone)}" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z"/></svg>WhatsApp</a>` : ''}
<script>
(function(){var h=document.getElementById('topo'),hero=document.getElementById('inicio');addEventListener('scroll',function(){h.classList.toggle('fixed',scrollY>hero.offsetHeight-120)},{passive:true});
var b=document.body,tg=document.querySelector('.menu-toggle');function menu(open){b.classList.toggle('menu-open',open);tg.setAttribute('aria-expanded',open)}tg.addEventListener('click',function(){menu(!b.classList.contains('menu-open'))});document.querySelectorAll('.mobile-nav a').forEach(function(a){a.addEventListener('click',function(){menu(false)})});addEventListener('keydown',function(e){if(e.key==='Escape')menu(false)});
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});document.querySelectorAll('.reveal').forEach(function(el){io.observe(el)});})();
</script>
</body></html>`;
  };
}

module.exports = { createRenderer, esc };
