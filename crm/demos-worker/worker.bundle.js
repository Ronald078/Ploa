var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// ../lib/demo-sites/editorial.js
var require_editorial = __commonJS({
  "../lib/demo-sites/editorial.js"(exports, module) {
    "use strict";
    var esc = /* @__PURE__ */ __name((v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), "esc");
    var img = /* @__PURE__ */ __name((id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=72`, "img");
    function fill(text, data, label) {
      return esc(String(text).replace(/\{n\}/g, data.name).replace(/\{c\}/g, data.city || "").replace(/\{l\}/g, label || "")).replace(/\n/g, "<br>");
    }
    __name(fill, "fill");
    function createRenderer(seg) {
      const { STYLES, HEADLINES, T, defaultStyle } = seg;
      return /* @__PURE__ */ __name(function render(data, { noindex = true } = {}) {
        const t = T[data.locale] || T["pt-BR"];
        const s = STYLES[data.style] || STYLES[defaultStyle];
        const label = s.label[t.lang] || s.label.pt;
        const headSet = HEADLINES[data.style] || HEADLINES[defaultStyle];
        const head = headSet[data.locale] || headSet["pt-BR"];
        const third = seg.thirdField ? seg.thirdField(t, s) : "<select><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5+</option></select>";
        const initial = (String(data.name).trim()[0] || "?").toUpperCase();
        const mapQuery = encodeURIComponent([data.address, data.city].filter(Boolean).join(", ") || `${data.name} ${data.city}`);
        const phone = String(data.phone || "");
        const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
        const arrow = '<span aria-hidden="true">\u2197</span>';
        return `<!doctype html>
<html lang="${esc(data.locale || "pt-BR")}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${noindex ? '<meta name="robots" content="noindex, nofollow">' : ""}
<title>${esc(data.name)}${data.city ? " \xB7 " + esc(data.city) : ""}</title>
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
<div class="ctas"><a class="button gold" href="#reservas">${esc(t.reserve)} ${arrow}</a><a class="text-link" href="#ementa">${esc(t.menuLink)} <span>\u2193</span></a></div></div></div>
<div class="cue"><span class="mouse"></span><span>${esc(t.scroll[0])}<br>${esc(t.scroll[1])}</span></div></section>
<section class="section light" id="ementa"><div class="container">
<div class="top reveal"><div><div class="eyebrow">${esc(t.menuEyebrow)}</div><h2>${esc(t.menuTitle)}</h2></div><p>${esc(t.menuNote)}</p></div>
<div class="dishes">${s.dishes.map(([id, dish, price], i) => `<article class="dish reveal" style="transition-delay:${i * 120}ms"><div class="ph"><img src="${img(id, 900)}" alt="" loading="lazy"></div><h3>${esc(typeof dish === "string" ? dish : dish[data.locale] || dish[t.lang] || dish.pt)}<span>${esc(t.cur(price))}</span></h3><a href="#reservas">${esc(t.order)}</a></article>`).join("")}</div>
</div></section>
<section class="split" id="casa"><figure class="ph"><img src="${img(s.story, 1200)}" alt="" loading="lazy"><figcaption>${esc(data.name)}<small>${esc(t.caption)}</small></figcaption></figure>
<div class="copy reveal"><div class="eyebrow">${fill(t.welcome, data)}</div><h2>${fill(t.storyTitle, data)}</h2><p>${esc(t.story1)}</p><p>${esc(t.story2)}</p><a class="underlined" href="#reservas">${esc(t.storyLink)} <span>\u2197</span></a></div></section>
<section class="section light" id="reservas"><div class="container book">
<div class="reveal"><div class="eyebrow">${esc(t.bookEyebrow)}</div><h2>${esc(t.bookTitle)}</h2><p>${esc(t.bookText)}</p></div>
<form class="reveal" onsubmit="event.preventDefault();this.querySelector('.ok').style.display='block'">
<label>${esc(t.date)}<input type="date" min="${today}" value="${today}" required></label>
<label>${esc(t.time)}<select>${(t.slots || ["12:30", "13:00", "19:30", "20:00", "21:00"]).map((v, k, all) => `<option${k === all.length - 2 ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
<label>${esc(t.people)}${third}</label>
<label>${esc(t.nameF)}<input type="text" autocomplete="off"></label>
<button class="button gold" type="submit">${esc(t.send)} ${arrow}</button><p class="ok" role="status">${esc(t.sent)}</p></form></div></section>
<section class="visit" id="contactos"><div class="bg"><img src="${img(s.room, 1600)}" alt="" loading="lazy"></div><div class="container">
<div class="reveal"><div class="eyebrow">${esc(t.visitEyebrow)}</div><h2>${esc(t.visitTitle)}</h2></div>
<div class="info reveal">${data.address ? `<div><strong>${esc(t.address)}</strong><p>${esc(data.address)}</p></div>` : ""}<div><strong>${esc(t.hours)}</strong><p>${fill(t.hoursV, data)}</p></div>
${phone || data.instagram || data.facebook ? `<div><strong>${esc(t.talk)}</strong><p>${phone ? `<a href="https://wa.me/${esc(phone)}" rel="noopener">WhatsApp</a><br>` : ""}${data.instagram ? `<a href="${esc(data.instagram)}" rel="noopener">Instagram</a><br>` : ""}${data.facebook ? `<a href="${esc(data.facebook)}" rel="noopener">Facebook</a>` : ""}</p></div>` : ""}</div>
<div class="map reveal"><iframe loading="lazy" title="Mapa" src="https://www.google.com/maps?q=${mapQuery}&output=embed"></iframe></div></div></section>
<footer><div class="container"><span>\xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} ${esc(data.name)}</span><span>${esc(t.made)} \xB7 ${esc(t.credit)}: Unsplash</span></div></footer>
${phone ? `<a class="wa" href="https://wa.me/${esc(phone)}" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z"/></svg>WhatsApp</a>` : ""}
<script>
(function(){var h=document.getElementById('topo'),hero=document.getElementById('inicio');addEventListener('scroll',function(){h.classList.toggle('fixed',scrollY>hero.offsetHeight-120)},{passive:true});
var b=document.body,tg=document.querySelector('.menu-toggle');function menu(open){b.classList.toggle('menu-open',open);tg.setAttribute('aria-expanded',open)}tg.addEventListener('click',function(){menu(!b.classList.contains('menu-open'))});document.querySelectorAll('.mobile-nav a').forEach(function(a){a.addEventListener('click',function(){menu(false)})});addEventListener('keydown',function(e){if(e.key==='Escape')menu(false)});
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});document.querySelectorAll('.reveal').forEach(function(el){io.observe(el)});})();
<\/script>
</body></html>`;
      }, "render");
    }
    __name(createRenderer, "createRenderer");
    module.exports = { createRenderer, esc };
  }
});

// ../lib/demo-sites/restaurante.js
var require_restaurante = __commonJS({
  "../lib/demo-sites/restaurante.js"(exports, module) {
    "use strict";
    var STYLES = {
      sushi: {
        label: { pt: "Cozinha japonesa", en: "Japanese kitchen", es: "Cocina japonesa" },
        ink: "#111312",
        black: "#0a0b0b",
        panel: "#171a19",
        gold: "#c9a46d",
        hero: "photo-1617196034183-421b4917c92d",
        story: "photo-1502364271109-0a9a75a2a9df",
        room: "photo-1696449241254-11cf7f18ce32",
        dishes: [["photo-1617196035154-1e7e6e28b0db", { "pt": "Uramaki da casa", "en": "House uramaki", "es": "Uramaki de la casa" }, 18], ["photo-1617196034796-73dfa7b1fd56", { "pt": "Nigiri e sashimi", "en": "Nigiri & sashimi", "es": "Nigiri y sashimi" }, 16], ["photo-1635526910429-051cf1ed127e", { "pt": "Hot roll de salm\xE3o", "en": "Salmon hot roll", "es": "Hot roll de salm\xF3n" }, 13]]
      },
      pizza: {
        label: { pt: "Pizzaria e cozinha italiana", en: "Pizza & Italian kitchen", es: "Pizzer\xEDa y cocina italiana" },
        ink: "#14120f",
        black: "#0c0b09",
        panel: "#1b1814",
        gold: "#d2a56a",
        hero: "photo-1489564239502-7a532064e1c2",
        story: "photo-1594394206930-67339d922f8e",
        room: "photo-1494346480775-936a9f0d0877",
        dishes: [["photo-1600628421066-f6bda6a7b976", { "pt": "Margherita no forno a lenha", "en": "Wood-fired Margherita", "es": "Margarita al horno de le\xF1a" }, 11], ["photo-1724232822245-f430d53466e0", { "pt": "Pizzas para partilhar", "en": "Pizzas to share", "es": "Pizzas para compartir" }, 24], ["photo-1563245738-9169ff58eccf", { "pt": "Pizza da casa", "en": "House pizza", "es": "Pizza de la casa" }, 13]]
      },
      grelha: {
        label: { pt: "Grelhados", en: "Grill", es: "Brasa" },
        ink: "#131110",
        black: "#0b0a09",
        panel: "#1a1715",
        gold: "#c99a5e",
        hero: "photo-1667207393997-3fc41d39ade2",
        story: "photo-1690983325563-fe4412c4c347",
        room: "photo-1552960226-639240203497",
        dishes: [["photo-1644704265419-96ddaf628e71", { "pt": "Novilho grelhado", "en": "Grilled sirloin", "es": "Ternera a la brasa" }, 19], ["photo-1720701247839-9b8433398385", { "pt": "Bife com batata caseira", "en": "Steak & hand-cut fries", "es": "Filete con patatas caseras" }, 15], ["photo-1690983329845-638ec321647d", { "pt": "Cortes para partilhar", "en": "Cuts to share", "es": "Cortes para compartir" }, 38]]
      },
      cafe: {
        label: { pt: "Caf\xE9 e brunch", en: "Coffee & brunch", es: "Caf\xE9 y brunch" },
        ink: "#121614",
        black: "#0b0e0d",
        panel: "#18201c",
        gold: "#c6a373",
        hero: "photo-1619108977254-314da85774bd",
        story: "photo-1614822283221-92abecbbc659",
        room: "photo-1560055932-927be486d086",
        dishes: [["photo-1626920370508-cf4d8f916448", { "pt": "Croissant recheado", "en": "Filled croissant", "es": "Cruas\xE1n relleno" }, 8], ["photo-1670710028442-06a2df4bdf85", { "pt": "Brunch para dois", "en": "Brunch for two", "es": "Brunch para dos" }, 26], ["photo-1667118399331-c6d546acee11", { "pt": "Doces da casa", "en": "House pastries", "es": "Dulces de la casa" }, 5]]
      },
      casa: {
        label: { pt: "Restaurante", en: "Restaurant", es: "Restaurante" },
        ink: "#121714",
        black: "#0c100e",
        panel: "#18201b",
        gold: "#c6a373",
        hero: "photo-1712746784068-703c0c915611",
        story: "photo-1565895405227-31cffbe0cf86",
        room: "photo-1608816042754-d69cb2271bea",
        dishes: [["photo-1565895405140-6b9830a88c19", { "pt": "Prato do dia", "en": "Dish of the day", "es": "Plato del d\xEDa" }, 12], ["photo-1565895405172-75376697fb03", { "pt": "Salada da esta\xE7\xE3o", "en": "Seasonal salad", "es": "Ensalada de temporada" }, 9], ["photo-1669472546359-418a98630699", { "pt": "Sugest\xE3o do chef", "en": "Chef's suggestion", "es": "Sugerencia del chef" }, 16]]
      }
    };
    function suggestStyle(name) {
      const n = String(name || "").toLowerCase();
      if (/sushi|japan|japon|temaki|ramen|izakaya|oriental|wok/.test(n)) return "sushi";
      if (/pizz|italia|trattoria|massa|pasta|cantina/.test(n)) return "pizza";
      if (/grelha|grill|churrasc|brasa|steak|carne|halal|burger|hamburg|frango/.test(n)) return "grelha";
      if (/caf[eé]|coffee|bagel|brunch|padaria|bakery|pastelaria|doce/.test(n)) return "cafe";
      return "casa";
    }
    __name(suggestStyle, "suggestStyle");
    var HEADLINES = {
      sushi: { "pt-PT": ["Cada pe\xE7a,", "feita na hora."], "pt-BR": ["Cada pe\xE7a,", "feita na hora."], "en-US": ["Every piece,", "made to order."], "es-ES": ["Cada pieza,", "hecha al momento."] },
      pizza: { "pt-PT": ["Massa lenta,", "forno quente."], "pt-BR": ["Massa lenta,", "forno quente."], "en-US": ["Slow dough,", "hot oven."], "es-ES": ["Masa lenta,", "horno caliente."] },
      grelha: { "pt-PT": ["No ponto,", "na brasa."], "pt-BR": ["No ponto,", "na brasa."], "en-US": ["Just right,", "over the fire."], "es-ES": ["En su punto,", "a la brasa."] },
      cafe: { "pt-PT": ["Caf\xE9 bom,", "manh\xE3 melhor."], "pt-BR": ["Caf\xE9 bom,", "manh\xE3 melhor."], "en-US": ["Good coffee,", "better mornings."], "es-ES": ["Buen caf\xE9,", "mejores ma\xF1anas."] },
      casa: { "pt-PT": ["\xC0 mesa,", "como em casa."], "pt-BR": ["\xC0 mesa,", "como em casa."], "en-US": ["At our table,", "like at home."], "es-ES": ["A la mesa,", "como en casa."] }
    };
    var T = {
      "pt-PT": {
        lang: "pt",
        cur: /* @__PURE__ */ __name((v) => `${v.toFixed(2).replace(".", ",")} \u20AC`, "cur"),
        ribbon: "Pr\xE9-visualiza\xE7\xE3o criada para {n}. Fotografias, textos e pre\xE7os s\xE3o ilustrativos.",
        nav: ["Ementa", "A casa", "Reservas", "Contactos"],
        reserve: "Reservar mesa",
        menuLink: "Ver a ementa",
        sub: "{l} em {c}.\nReserve a sua mesa em poucos segundos.",
        scroll: ["Deslize para ver", "a ementa."],
        menuEyebrow: "A ementa",
        menuTitle: "Alguns dos nossos pratos.",
        menuNote: "Pratos e pre\xE7os ilustrativos. Aqui entram as fotografias e a ementa real da casa.",
        order: "Reservar para provar",
        welcome: "Bem-vindo ao {n}",
        storyTitle: "A sua mesa\nem {c}.",
        story1: "Um espa\xE7o para comer bem, sem pressa, com o atendimento de sempre.",
        story2: "Esta sec\xE7\xE3o conta a hist\xF3ria da casa, apresenta a equipa e mostra o ambiente.",
        storyLink: "Fazer uma reserva",
        caption: "Imagem ilustrativa",
        credit: "Imagens ilustrativas",
        bookEyebrow: "Reservas",
        bookTitle: "Reserve em segundos.",
        bookText: "O cliente escolhe o dia, a hora e o n\xFAmero de pessoas. O pedido chega organizado por data, sem atender o telefone.",
        date: "Data",
        time: "Hora",
        people: "Pessoas",
        nameF: "Nome",
        send: "Pedir reserva",
        sent: "Na vers\xE3o final, este pedido chega diretamente at\xE9 v\xF3s e fica registado por data e hora.",
        visitEyebrow: "Visite-nos",
        visitTitle: "Estamos \xE0 sua espera.",
        address: "Morada",
        hours: "Hor\xE1rio",
        hoursV: "Segunda a s\xE1bado\n12h00\u201315h00 \xB7 19h00\u201323h00",
        talk: "Falar connosco",
        made: "Pr\xE9-visualiza\xE7\xE3o de Ronald \xB7 sites e sistemas"
      },
      "pt-BR": {
        lang: "pt",
        cur: /* @__PURE__ */ __name((v) => `R$ ${(v * 6).toFixed(2).replace(".", ",")}`, "cur"),
        ribbon: "Pr\xE9via criada para {n}. Fotos, textos e pre\xE7os s\xE3o ilustrativos.",
        nav: ["Card\xE1pio", "A casa", "Reservas", "Contato"],
        reserve: "Reservar mesa",
        menuLink: "Ver o card\xE1pio",
        sub: "{l} em {c}.\nReserve sua mesa em poucos segundos.",
        scroll: ["Role para ver", "o card\xE1pio."],
        menuEyebrow: "O card\xE1pio",
        menuTitle: "Alguns dos nossos pratos.",
        menuNote: "Pratos e pre\xE7os ilustrativos. Aqui entram as fotos e o card\xE1pio real da casa.",
        order: "Reservar para provar",
        welcome: "Bem-vindo ao {n}",
        storyTitle: "Sua mesa\nem {c}.",
        story1: "Um lugar para comer bem, sem pressa, com aquele atendimento de sempre.",
        story2: "Esta se\xE7\xE3o conta a hist\xF3ria da casa, apresenta a equipe e mostra o ambiente.",
        storyLink: "Fazer uma reserva",
        caption: "Imagem ilustrativa",
        credit: "Imagens ilustrativas",
        bookEyebrow: "Reservas",
        bookTitle: "Reserve em segundos.",
        bookText: "O cliente escolhe o dia, o hor\xE1rio e quantas pessoas. O pedido chega organizado por data, sem precisar atender o telefone.",
        date: "Data",
        time: "Hor\xE1rio",
        people: "Pessoas",
        nameF: "Nome",
        send: "Pedir reserva",
        sent: "Na vers\xE3o final, este pedido chega direto para voc\xEAs e fica registrado por data e hor\xE1rio.",
        visitEyebrow: "Venha nos visitar",
        visitTitle: "Esperamos por voc\xEA.",
        address: "Endere\xE7o",
        hours: "Hor\xE1rio",
        hoursV: "Segunda a s\xE1bado\n11h30\u201315h00 \xB7 18h30\u201323h00",
        talk: "Fale com a gente",
        made: "Pr\xE9via feita por Ronald \xB7 sites e sistemas"
      },
      "en-US": {
        lang: "en",
        cur: /* @__PURE__ */ __name((v) => `$${(v * 1.1).toFixed(2)}`, "cur"),
        ribbon: "Preview made for {n}. Photos, copy and prices are illustrative.",
        nav: ["Menu", "Our place", "Booking", "Contact"],
        reserve: "Book a table",
        menuLink: "See the menu",
        sub: "{l} in {c}.\nBook your table in seconds.",
        scroll: ["Scroll to see", "the menu."],
        menuEyebrow: "The menu",
        menuTitle: "A few of our dishes.",
        menuNote: "Illustrative dishes and prices. Your real photos and menu go here.",
        order: "Book to taste it",
        welcome: "Welcome to {n}",
        storyTitle: "Your table\nin {c}.",
        story1: "A place to eat well, take your time and feel welcome.",
        story2: "This section tells your story, introduces the team and shows the room.",
        storyLink: "Make a booking",
        caption: "Illustrative image",
        credit: "Illustrative images",
        bookEyebrow: "Booking",
        bookTitle: "Book in seconds.",
        bookText: "Guests pick the day, time and party size. Requests arrive organized by date, no phone calls needed.",
        date: "Date",
        time: "Time",
        people: "Guests",
        nameF: "Name",
        send: "Request booking",
        sent: "In the final version, this request goes straight to you, organized by date and time.",
        visitEyebrow: "Visit us",
        visitTitle: "We are waiting for you.",
        address: "Address",
        hours: "Hours",
        hoursV: "Monday to Saturday\n11:30am\u20133pm \xB7 6:30pm\u201311pm",
        talk: "Get in touch",
        made: "Preview by Ronald \xB7 websites & systems"
      },
      "es-ES": {
        lang: "es",
        cur: /* @__PURE__ */ __name((v) => `${v.toFixed(2).replace(".", ",")} \u20AC`, "cur"),
        ribbon: "Vista previa creada para {n}. Fotos, textos y precios son ilustrativos.",
        nav: ["Carta", "La casa", "Reservas", "Contacto"],
        reserve: "Reservar mesa",
        menuLink: "Ver la carta",
        sub: "{l} en {c}.\nReserva tu mesa en segundos.",
        scroll: ["Desliza para ver", "la carta."],
        menuEyebrow: "La carta",
        menuTitle: "Algunos de nuestros platos.",
        menuNote: "Platos y precios ilustrativos. Aqu\xED van las fotos y la carta real de la casa.",
        order: "Reservar para probar",
        welcome: "Bienvenido a {n}",
        storyTitle: "Tu mesa\nen {c}.",
        story1: "Un sitio para comer bien, sin prisa, con el trato de siempre.",
        story2: "Esta secci\xF3n cuenta la historia de la casa, presenta al equipo y ense\xF1a el local.",
        storyLink: "Hacer una reserva",
        caption: "Imagen ilustrativa",
        credit: "Im\xE1genes ilustrativas",
        bookEyebrow: "Reservas",
        bookTitle: "Reserva en segundos.",
        bookText: "El cliente elige d\xEDa, hora y n\xFAmero de personas. La petici\xF3n llega ordenada por fecha, sin atender el tel\xE9fono.",
        date: "Fecha",
        time: "Hora",
        people: "Personas",
        nameF: "Nombre",
        send: "Pedir reserva",
        sent: "En la versi\xF3n final, esta petici\xF3n os llega directamente y queda registrada por fecha y hora.",
        visitEyebrow: "Vis\xEDtanos",
        visitTitle: "Te esperamos.",
        address: "Direcci\xF3n",
        hours: "Horario",
        hoursV: "Lunes a s\xE1bado\n13:00\u201316:00 \xB7 20:00\u201323:30",
        talk: "Contacta con nosotros",
        made: "Vista previa de Ronald \xB7 webs y sistemas"
      }
    };
    var render = require_editorial().createRenderer({ STYLES, HEADLINES, T, defaultStyle: "casa" });
    module.exports = { render, suggestStyle, STYLES };
  }
});

// ../lib/demo-sites/segments.js
var require_segments = __commonJS({
  "../lib/demo-sites/segments.js"(exports, module) {
    "use strict";
    var { createRenderer, esc } = require_editorial();
    var BASE = {
      "pt-PT": {
        lang: "pt",
        cur: /* @__PURE__ */ __name((v) => `${v.toFixed(2).replace(".", ",")} \u20AC`, "cur"),
        ribbon: "Pr\xE9-visualiza\xE7\xE3o criada para {n}. Fotografias, textos e pre\xE7os s\xE3o ilustrativos.",
        nav: ["Servi\xE7os", "Sobre", "Marca\xE7\xF5es", "Contactos"],
        reserve: "Marcar hor\xE1rio",
        menuLink: "Ver servi\xE7os",
        sub: "{l} em {c}.\nMarque o seu hor\xE1rio em poucos segundos.",
        scroll: ["Deslize para ver", "os servi\xE7os."],
        menuEyebrow: "Servi\xE7os",
        menuTitle: "Os nossos servi\xE7os.",
        menuNote: "Servi\xE7os e pre\xE7os ilustrativos. Aqui entram as fotografias e a tabela real da casa.",
        order: "Marcar este servi\xE7o",
        welcome: "Bem-vindo a {n}",
        storyTitle: "O seu espa\xE7o\nem {c}.",
        story2: "Esta sec\xE7\xE3o conta a hist\xF3ria da casa, apresenta a equipa e mostra o espa\xE7o.",
        storyLink: "Fazer uma marca\xE7\xE3o",
        caption: "Imagem ilustrativa",
        credit: "Imagens ilustrativas",
        bookEyebrow: "Marca\xE7\xF5es",
        bookTitle: "Marque em segundos.",
        bookText: "O cliente escolhe o servi\xE7o, o dia e a hora. O pedido chega organizado por data, sem trocar dezenas de mensagens.",
        date: "Data",
        time: "Hora",
        people: "Servi\xE7o",
        nameF: "Nome",
        send: "Pedir marca\xE7\xE3o",
        sent: "Na vers\xE3o final, este pedido chega diretamente at\xE9 v\xF3s e fica registado na agenda.",
        visitEyebrow: "Visite-nos",
        visitTitle: "Estamos \xE0 sua espera.",
        address: "Morada",
        hours: "Hor\xE1rio",
        hoursV: "Segunda a s\xE1bado\n09h00\u201319h00",
        talk: "Falar connosco",
        made: "Pr\xE9-visualiza\xE7\xE3o de Ronald \xB7 sites e sistemas",
        slots: ["09:00", "10:30", "14:00", "16:30", "18:00"]
      },
      "pt-BR": {
        lang: "pt",
        cur: /* @__PURE__ */ __name((v) => `R$ ${(Math.round(v * 4 / 5) * 5).toFixed(2).replace(".", ",")}`, "cur"),
        ribbon: "Pr\xE9via criada para {n}. Fotos, textos e pre\xE7os s\xE3o ilustrativos.",
        nav: ["Servi\xE7os", "Sobre", "Agendamento", "Contato"],
        reserve: "Agendar hor\xE1rio",
        menuLink: "Ver servi\xE7os",
        sub: "{l} em {c}.\nAgende seu hor\xE1rio em poucos segundos.",
        scroll: ["Role para ver", "os servi\xE7os."],
        menuEyebrow: "Servi\xE7os",
        menuTitle: "Nossos servi\xE7os.",
        menuNote: "Servi\xE7os e pre\xE7os ilustrativos. Aqui entram as fotos e a tabela real da casa.",
        order: "Agendar este servi\xE7o",
        welcome: "Bem-vindo a {n}",
        storyTitle: "Seu espa\xE7o\nem {c}.",
        story2: "Esta se\xE7\xE3o conta a hist\xF3ria da casa, apresenta a equipe e mostra o espa\xE7o.",
        storyLink: "Fazer um agendamento",
        caption: "Imagem ilustrativa",
        credit: "Imagens ilustrativas",
        bookEyebrow: "Agendamento",
        bookTitle: "Agende em segundos.",
        bookText: "O cliente escolhe o servi\xE7o, o dia e o hor\xE1rio. O pedido chega organizado por data, sem precisar trocar dezenas de mensagens.",
        date: "Data",
        time: "Hor\xE1rio",
        people: "Servi\xE7o",
        nameF: "Nome",
        send: "Pedir agendamento",
        sent: "Na vers\xE3o final, este pedido chega direto para voc\xEAs e entra na agenda.",
        visitEyebrow: "Venha nos visitar",
        visitTitle: "Esperamos por voc\xEA.",
        address: "Endere\xE7o",
        hours: "Hor\xE1rio",
        hoursV: "Segunda a s\xE1bado\n9h\u201319h",
        talk: "Fale com a gente",
        made: "Pr\xE9via feita por Ronald \xB7 sites e sistemas",
        slots: ["09:00", "10:30", "14:00", "16:30", "18:00"]
      },
      "en-US": {
        lang: "en",
        cur: /* @__PURE__ */ __name((v) => `$${(v * 1.1).toFixed(2)}`, "cur"),
        ribbon: "Preview made for {n}. Photos, copy and prices are illustrative.",
        nav: ["Services", "About", "Booking", "Contact"],
        reserve: "Book now",
        menuLink: "See services",
        sub: "{l} in {c}.\nBook your appointment in seconds.",
        scroll: ["Scroll to see", "our services."],
        menuEyebrow: "Services",
        menuTitle: "Our services.",
        menuNote: "Illustrative services and prices. Your real photos and price list go here.",
        order: "Book this service",
        welcome: "Welcome to {n}",
        storyTitle: "Your place\nin {c}.",
        story2: "This section tells your story, introduces the team and shows the space.",
        storyLink: "Book an appointment",
        caption: "Illustrative image",
        credit: "Illustrative images",
        bookEyebrow: "Booking",
        bookTitle: "Book in seconds.",
        bookText: "Clients pick the service, day and time. Requests arrive organized by date, no back-and-forth messages.",
        date: "Date",
        time: "Time",
        people: "Service",
        nameF: "Name",
        send: "Request booking",
        sent: "In the final version, this request goes straight to you and into your calendar.",
        visitEyebrow: "Visit us",
        visitTitle: "We are waiting for you.",
        address: "Address",
        hours: "Hours",
        hoursV: "Monday to Saturday\n9am\u20137pm",
        talk: "Get in touch",
        made: "Preview by Ronald \xB7 websites & systems",
        slots: ["9:00 am", "10:30 am", "2:00 pm", "4:30 pm", "6:00 pm"]
      },
      "es-ES": {
        lang: "es",
        cur: /* @__PURE__ */ __name((v) => `${v.toFixed(2).replace(".", ",")} \u20AC`, "cur"),
        ribbon: "Vista previa creada para {n}. Fotos, textos y precios son ilustrativos.",
        nav: ["Servicios", "Nosotros", "Citas", "Contacto"],
        reserve: "Pedir cita",
        menuLink: "Ver servicios",
        sub: "{l} en {c}.\nPide tu cita en segundos.",
        scroll: ["Desliza para ver", "los servicios."],
        menuEyebrow: "Servicios",
        menuTitle: "Nuestros servicios.",
        menuNote: "Servicios y precios ilustrativos. Aqu\xED van las fotos y la tarifa real.",
        order: "Pedir este servicio",
        welcome: "Bienvenido a {n}",
        storyTitle: "Tu espacio\nen {c}.",
        story2: "Esta secci\xF3n cuenta la historia del negocio, presenta al equipo y ense\xF1a el espacio.",
        storyLink: "Pedir una cita",
        caption: "Imagen ilustrativa",
        credit: "Im\xE1genes ilustrativas",
        bookEyebrow: "Citas",
        bookTitle: "Pide cita en segundos.",
        bookText: "El cliente elige servicio, d\xEDa y hora. La petici\xF3n llega ordenada por fecha, sin cruzar decenas de mensajes.",
        date: "Fecha",
        time: "Hora",
        people: "Servicio",
        nameF: "Nombre",
        send: "Pedir cita",
        sent: "En la versi\xF3n final, esta petici\xF3n os llega directamente y entra en la agenda.",
        visitEyebrow: "Vis\xEDtanos",
        visitTitle: "Te esperamos.",
        address: "Direcci\xF3n",
        hours: "Horario",
        hoursV: "Lunes a s\xE1bado\n9:00\u201319:00",
        talk: "Contacta con nosotros",
        made: "Vista previa de Ronald \xB7 webs y sistemas",
        slots: ["09:00", "10:30", "14:00", "16:30", "18:00"]
      }
    };
    var L = /* @__PURE__ */ __name((pt, en, es, br) => ({ "pt-PT": pt, "pt-BR": br ?? pt, "en-US": en, "es-ES": es }), "L");
    var SEGMENTS = {
      barbearia: {
        label: { pt: "Barbearia", en: "Barbershop", es: "Barber\xEDa" },
        ink: "#121714",
        black: "#0c100e",
        panel: "#18201b",
        gold: "#c6a373",
        hero: "photo-1596728325488-58c87691e9af",
        story: "photo-1503951914875-452162b0f3f1",
        room: "photo-1592647420148-bfcc177e2117",
        dishes: [["photo-1593702275687-f8b402bf1fb5", { pt: "Corte de cabelo", en: "Haircut", es: "Corte de pelo" }, 15], ["photo-1493256338651-d82f7acb2b38", { pt: "Degrad\xEA", en: "Skin fade", es: "Degradado" }, 17], ["photo-1621605815971-fbc98d665033", { pt: "Barba com toalha quente", en: "Hot towel shave", es: "Barba con toalla caliente" }, 12]],
        head: L(["Um corte \xE0", "sua medida."], ["A cut made", "for you."], ["Un corte a", "tu medida."], ["Um corte do", "seu jeito."]),
        texts: L({ story1: "Cabelo e barba com tempo, conversa e acabamento cuidado." }, { story1: "Hair and beard done with time, good talk and a careful finish." }, { story1: "Pelo y barba con calma, buena conversaci\xF3n y un acabado cuidado." })
      },
      salao: {
        label: { pt: "Sal\xE3o de beleza", en: "Hair & beauty salon", es: "Sal\xF3n de belleza" },
        ink: "#16120f",
        black: "#0e0b09",
        panel: "#1f1915",
        gold: "#cfa27a",
        hero: "photo-1580618672591-eb180b1a973f",
        story: "photo-1633681926022-84c23e8cb2d6",
        room: "photo-1600948836101-f9ffda59d250",
        dishes: [["photo-1562322140-8baeececf3df", { pt: "Corte e escova", en: "Cut & blow-dry", es: "Corte y peinado" }, 25], ["photo-1634449571010-02389ed0f9b0", { pt: "Tratamento capilar", en: "Hair treatment", es: "Tratamiento capilar" }, 30], ["photo-1595475884562-073c30d45670", { pt: "Penteado para eventos", en: "Event styling", es: "Peinado para eventos" }, 40]],
        head: L(["O seu cabelo,", "no seu melhor."], ["Your hair,", "at its best."], ["Tu pelo,", "en su mejor momento."], ["Seu cabelo,", "no seu melhor."]),
        texts: L({ story1: "Cor, corte e tratamento com quem entende do assunto, num espa\xE7o pensado para si." }, { story1: "Color, cuts and care by people who know hair, in a space made for you." }, { story1: "Color, corte y tratamiento con quien sabe, en un espacio pensado para ti." }, { story1: "Cor, corte e tratamento com quem entende do assunto, num espa\xE7o pensado para voc\xEA." })
      },
      estetica: {
        label: { pt: "Cl\xEDnica de est\xE9tica", en: "Aesthetics clinic", es: "Cl\xEDnica de est\xE9tica" },
        ink: "#14110f",
        black: "#0c0a09",
        panel: "#1d1916",
        gold: "#d0a985",
        hero: "photo-1598901986949-f593ff2a31a6",
        story: "photo-1630595271375-5073a6c0638b",
        room: "photo-1683408640631-2c99fff964d7",
        dishes: [["photo-1570172619644-dfd03ed5d881", { pt: "Limpeza de pele", en: "Deep facial cleanse", es: "Limpieza facial" }, 45], ["photo-1616394584738-fc6e612e71b9", { pt: "Hidrata\xE7\xE3o profunda", en: "Hydrating facial", es: "Hidrataci\xF3n profunda" }, 55], ["photo-1647004692483-c5d942fe1137", { pt: "Massagem facial", en: "Facial massage", es: "Masaje facial" }, 40]],
        head: L(["Cuidar de si", "\xE9 um ritual."], ["Taking care of you", "is a ritual."], ["Cuidarte", "es un ritual."], ["Cuidar de voc\xEA", "\xE9 um ritual."]),
        texts: L({ reserve: "Marcar avalia\xE7\xE3o", order: "Marcar avalia\xE7\xE3o", story1: "Tratamentos com avalia\xE7\xE3o pr\xE9via, profissionais qualificados e um ambiente calmo." }, { reserve: "Book a consultation", order: "Book a consultation", story1: "Treatments with a prior consultation, qualified professionals and a calm space." }, { reserve: "Pedir valoraci\xF3n", order: "Pedir valoraci\xF3n", story1: "Tratamientos con valoraci\xF3n previa, profesionales cualificados y un ambiente tranquilo." }, { reserve: "Agendar avalia\xE7\xE3o", order: "Agendar avalia\xE7\xE3o", story1: "Tratamentos com avalia\xE7\xE3o pr\xE9via, profissionais qualificados e um ambiente calmo." })
      },
      odontologia: {
        label: { pt: "Cl\xEDnica dent\xE1ria", en: "Dental clinic", es: "Cl\xEDnica dental" },
        ink: "#101416",
        black: "#090c0d",
        panel: "#172024",
        gold: "#b9a27e",
        hero: "photo-1489278353717-f64c6ee8a4d2",
        story: "photo-1606811841689-23dfddce3e95",
        room: "photo-1629909613654-28e377c37b09",
        dishes: [["photo-1606811971618-4486d14f3f99", { pt: "Limpeza e preven\xE7\xE3o", en: "Cleaning & prevention", es: "Limpieza y prevenci\xF3n" }, 45], ["photo-1593022356769-11f762e25ed9", { pt: "Implantes", en: "Implants", es: "Implantes" }, 0], ["photo-1677026010083-78ec7f1b84ed", { pt: "Est\xE9tica do sorriso", en: "Smile design", es: "Est\xE9tica de la sonrisa" }, 0]],
        head: L(["Um sorriso", "que d\xE1 confian\xE7a."], ["A smile", "you can trust."], ["Una sonrisa", "que da confianza."]),
        texts: L({ menuTitle: "Tratamentos.", menuEyebrow: "Tratamentos", reserve: "Marcar consulta", order: "Marcar consulta", story1: "Primeira consulta com avalia\xE7\xE3o completa e um plano de tratamento explicado sem pressa." }, { menuTitle: "Treatments.", menuEyebrow: "Treatments", reserve: "Book a visit", order: "Book a visit", story1: "A first visit with a full check-up and a treatment plan explained without rush." }, { menuTitle: "Tratamientos.", menuEyebrow: "Tratamientos", reserve: "Pedir cita", order: "Pedir cita", story1: "Primera visita con valoraci\xF3n completa y un plan de tratamiento explicado sin prisa." }, { menuTitle: "Tratamentos.", menuEyebrow: "Tratamentos", reserve: "Agendar consulta", order: "Agendar consulta", story1: "Primeira consulta com avalia\xE7\xE3o completa e um plano de tratamento explicado sem pressa." })
      },
      academia: {
        label: { pt: "Gin\xE1sio e treino", en: "Gym & training", es: "Gimnasio y entrenamiento" },
        ink: "#111111",
        black: "#080808",
        panel: "#191919",
        gold: "#c9a15f",
        hero: "photo-1641337221253-fdc7237f6b61",
        story: "photo-1605296867304-46d5465a13f1",
        room: "photo-1593079831268-3381b0db4a77",
        dishes: [["photo-1544033527-b192daee1f5b", { pt: "Muscula\xE7\xE3o", en: "Strength training", es: "Musculaci\xF3n" }, 35], ["photo-1672344048213-76b6e77304bd", { pt: "Treino funcional", en: "Functional training", es: "Entrenamiento funcional" }, 40], ["photo-1734630341082-0fec0e10126c", { pt: "Personal trainer", en: "Personal training", es: "Entrenador personal" }, 25]],
        head: L(["Treine com", "prop\xF3sito."], ["Train with", "purpose."], ["Entrena con", "prop\xF3sito."]),
        texts: L(
          { nav: ["Modalidades", "Sobre", "Aula experimental", "Contactos"], menuEyebrow: "Modalidades", menuTitle: "Escolha como treinar.", reserve: "Aula experimental", menuLink: "Ver modalidades", order: "Marcar aula experimental", people: "Modalidade", story1: "Equipamento completo, acompanhamento de perto e planos que cabem na sua rotina.", bookTitle: "Experimente uma aula.", send: "Marcar aula" },
          { nav: ["Classes", "About", "Free trial", "Contact"], menuEyebrow: "Classes", menuTitle: "Choose how you train.", reserve: "Free trial", menuLink: "See classes", order: "Book a trial", people: "Class", story1: "Full equipment, close coaching and plans that fit your routine.", bookTitle: "Try a class.", send: "Book trial" },
          { nav: ["Actividades", "Nosotros", "Clase de prueba", "Contacto"], menuEyebrow: "Actividades", menuTitle: "Elige c\xF3mo entrenar.", reserve: "Clase de prueba", menuLink: "Ver actividades", order: "Pedir clase de prueba", people: "Actividad", story1: "Equipamiento completo, seguimiento cercano y planes que encajan en tu rutina.", bookTitle: "Prueba una clase.", send: "Pedir clase" },
          { nav: ["Modalidades", "Sobre", "Aula experimental", "Contato"], menuEyebrow: "Modalidades", menuTitle: "Escolha como treinar.", reserve: "Aula experimental", menuLink: "Ver modalidades", order: "Agendar aula experimental", people: "Modalidade", story1: "Equipamento completo, acompanhamento de perto e planos que cabem na sua rotina.", bookTitle: "Experimente uma aula.", send: "Agendar aula" }
        )
      },
      petshop: {
        label: { pt: "Pet shop", en: "Pet shop & grooming", es: "Tienda y peluquer\xEDa canina" },
        ink: "#13110e",
        black: "#0b0a08",
        panel: "#1c1914",
        gold: "#d3a467",
        hero: "photo-1554692918-08fa0fdc9db3",
        story: "photo-1528846104175-4fd300ee59da",
        room: "photo-1581888227599-779811939961",
        dishes: [["photo-1611173622933-91942d394b04", { pt: "Banho", en: "Bath", es: "Ba\xF1o" }, 18], ["photo-1719464454959-9cf304ef4774", { pt: "Tosquia", "pt-BR": "Tosa", en: "Grooming", es: "Peluquer\xEDa" }, 25], ["photo-1548199973-03cce0bbc87b", { pt: "Produtos e acess\xF3rios", en: "Food & accessories", es: "Productos y accesorios" }, 0]],
        head: L(["Bem cuidado,", "muito amado."], ["Well groomed,", "well loved."], ["Bien cuidado,", "muy querido."]),
        texts: L({ reserve: "Marcar banho", order: "Marcar", story1: "Banho, tosquia e produtos escolhidos com carinho, por quem gosta mesmo de animais." }, { reserve: "Book grooming", order: "Book", story1: "Baths, grooming and products chosen with care, by people who truly love animals." }, { reserve: "Pedir cita", order: "Pedir cita", story1: "Ba\xF1o, peluquer\xEDa y productos elegidos con cari\xF1o, por quien de verdad quiere a los animales." }, { reserve: "Agendar banho", order: "Agendar", story1: "Banho, tosa e produtos escolhidos com carinho, por quem gosta mesmo de animais." })
      },
      loja: {
        label: { pt: "Loja de roupa", en: "Clothing store", es: "Tienda de ropa" },
        ink: "#15130f",
        black: "#0c0b09",
        panel: "#1d1a15",
        gold: "#c8a679",
        hero: "photo-1445205170230-053b83016050",
        story: "photo-1441984904996-e0b6ba687e04",
        room: "photo-1718985342149-7178154e0aee",
        dishes: [["photo-1612423284934-2850a4ea6b0f", { pt: "Nova cole\xE7\xE3o", en: "New collection", es: "Nueva colecci\xF3n" }, 39], ["photo-1573879500655-98f2012dd1db", { pt: "B\xE1sicos de todos os dias", en: "Everyday basics", es: "B\xE1sicos de cada d\xEDa" }, 25], ["photo-1540221652346-e5dd6b50f3e7", { pt: "Pe\xE7as em destaque", en: "Featured pieces", es: "Prendas destacadas" }, 49]],
        head: L(["Estilo que", "conta a sua hist\xF3ria."], ["Style that", "tells your story."], ["Estilo que", "cuenta tu historia."], ["Estilo que", "conta sua hist\xF3ria."]),
        texts: L(
          { nav: ["Cole\xE7\xE3o", "Sobre", "Reservar pe\xE7a", "Contactos"], menuEyebrow: "Cole\xE7\xE3o", menuTitle: "Novidades da loja.", menuNote: "Pe\xE7as e pre\xE7os ilustrativos. Aqui entram as fotografias e o cat\xE1logo real.", reserve: "Reservar pe\xE7a", menuLink: "Ver cole\xE7\xE3o", order: "Reservar esta pe\xE7a", people: "Pe\xE7a", scroll: ["Deslize para ver", "a cole\xE7\xE3o."], sub: "{l} em {c}.\nVeja as novidades e reserve antes de passar na loja.", story1: "Pe\xE7as escolhidas a dedo e atendimento de quem ajuda a montar o look.", bookTitle: "Reserve e passe para provar.", bookText: "O cliente escolhe a pe\xE7a, o dia e a hora para provar. A reserva chega organizada, sem perder vendas no direct.", send: "Reservar pe\xE7a" },
          { nav: ["Collection", "About", "Hold an item", "Contact"], menuEyebrow: "Collection", menuTitle: "New in store.", menuNote: "Illustrative items and prices. Your real photos and catalog go here.", reserve: "Hold an item", menuLink: "See collection", order: "Hold this item", people: "Item", scroll: ["Scroll to see", "the collection."], sub: "{l} in {c}.\nSee what is new and hold it before you visit.", story1: "Hand-picked pieces and help putting the look together.", bookTitle: "Hold it, then try it on.", bookText: "Customers pick the item, day and time to try it on. Holds arrive organized, no lost DMs.", send: "Hold item" },
          { nav: ["Colecci\xF3n", "Nosotros", "Reservar prenda", "Contacto"], menuEyebrow: "Colecci\xF3n", menuTitle: "Novedades de la tienda.", menuNote: "Prendas y precios ilustrativos. Aqu\xED van las fotos y el cat\xE1logo real.", reserve: "Reservar prenda", menuLink: "Ver colecci\xF3n", order: "Reservar esta prenda", people: "Prenda", scroll: ["Desliza para ver", "la colecci\xF3n."], sub: "{l} en {c}.\nMira las novedades y res\xE9rvalas antes de venir.", story1: "Prendas elegidas una a una y ayuda para montar el look.", bookTitle: "Reserva y ven a probar.", bookText: "El cliente elige prenda, d\xEDa y hora para probar. La reserva llega ordenada, sin perder ventas por mensajes.", send: "Reservar prenda" },
          { nav: ["Cole\xE7\xE3o", "Sobre", "Reservar pe\xE7a", "Contato"], menuEyebrow: "Cole\xE7\xE3o", menuTitle: "Novidades da loja.", menuNote: "Pe\xE7as e pre\xE7os ilustrativos. Aqui entram as fotos e o cat\xE1logo real.", reserve: "Reservar pe\xE7a", menuLink: "Ver cole\xE7\xE3o", order: "Reservar esta pe\xE7a", people: "Pe\xE7a", scroll: ["Role para ver", "a cole\xE7\xE3o."], sub: "{l} em {c}.\nVeja as novidades e reserve antes de passar na loja.", story1: "Pe\xE7as escolhidas a dedo e atendimento de quem ajuda a montar o look.", bookTitle: "Reserve e passe para provar.", bookText: "O cliente escolhe a pe\xE7a, o dia e o hor\xE1rio para provar. A reserva chega organizada, sem perder vendas no direct.", send: "Reservar pe\xE7a" }
        )
      }
    };
    function build(key) {
      const seg = SEGMENTS[key];
      const T = {};
      for (const locale of Object.keys(BASE)) T[locale] = { ...BASE[locale], ...seg.texts[locale] || {}, locale };
      const priceLabel = { pt: "sob consulta", en: "on request", es: "a consultar" };
      for (const locale of Object.keys(T)) {
        const t = T[locale], base = t.cur;
        t.cur = (v) => v > 0 ? base(v) : priceLabel[t.lang];
      }
      const dishes = seg.dishes.map(([id, names, price]) => [id, names, price]);
      const style = { ...seg, dishes };
      const STYLES = { base: style };
      const HEADLINES = { base: seg.head };
      const render = createRenderer({
        STYLES,
        HEADLINES,
        T,
        defaultStyle: "base",
        thirdField: /* @__PURE__ */ __name((t) => `<select>${dishes.map(([, names]) => {
          return `<option>${esc(names[t.locale] || names[t.lang] || names.pt)}</option>`;
        }).join("")}</select>`, "thirdField")
      });
      return { render, suggestStyle: /* @__PURE__ */ __name(() => "base", "suggestStyle"), STYLES };
    }
    __name(build, "build");
    module.exports = Object.fromEntries(Object.keys(SEGMENTS).map((key) => [key, build(key)]));
  }
});

// ../lib/demo-sites/index.js
var require_demo_sites = __commonJS({
  "../lib/demo-sites/index.js"(exports, module) {
    "use strict";
    var restaurante = require_restaurante();
    var segments = require_segments();
    var TEMPLATES = { restaurante, ...segments };
    function slugify(value) {
      return String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "empresa";
    }
    __name(slugify, "slugify");
    function cleanText(value, max = 160) {
      return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
    }
    __name(cleanText, "cleanText");
    var LOCALE_BY_COUNTRY = { brasil: "pt-BR", portugal: "pt-PT", "estados unidos": "en-US", espanha: "es-ES" };
    function templateForCategory(category) {
      const c = slugify(category);
      if (/(^|-)(restaurante|restaurant|pizzaria|lanchonete|bar|cafe|cafeteria|padaria|churrascaria|hamburgueria|tasca|marisqueira)(-|$)/.test(c)) return "restaurante";
      if (/barbearia|barbershop|barberia|barber/.test(c)) return "barbearia";
      if (/salao|cabeleireir|hair-salon|beauty-salon|peluqueria/.test(c)) return "salao";
      if (/estetica|aesthetic|spa|beauty-clinic/.test(c)) return "estetica";
      if (/odontolog|dentist|dental|dentaria/.test(c)) return "odontologia";
      if (/academia|ginasio|gym|gimnasio|fitness|crossfit/.test(c)) return "academia";
      if (/pet|veterinari|animais|mascotas/.test(c)) return "petshop";
      if (/loja-de-roupa|roupa|clothing|boutique|moda|ropa/.test(c)) return "loja";
      return null;
    }
    __name(templateForCategory, "templateForCategory");
    function demoFromLead(lead = {}) {
      const name = cleanText(lead.nome || lead.Nome || lead.name, 80);
      const category = cleanText(lead.categoria || lead.Categoria || lead.category, 60);
      const template = templateForCategory(category);
      if (!name || !template) return null;
      const country = cleanText(lead.pais || lead["Pa\xEDs"] || lead.country, 40);
      const locale = cleanText(lead.idioma || lead.Idioma, 10) || LOCALE_BY_COUNTRY[country.toLowerCase()] || "pt-BR";
      const cityFull = cleanText(lead.cidade || lead.Cidade || lead.city, 120);
      const address = cleanText(lead.endereco || lead["Endere\xE7o"] || lead.address, 160);
      const extra = cleanText(lead.outroContato || lead["Outro contato (WhatsApp/Instagram)"], 400);
      const instagram = (extra.match(/https?:\/\/(?:www\.)?instagram\.com\/[^\s|]+/i) || [])[0] || "";
      const facebook = (extra.match(/https?:\/\/(?:www\.)?facebook\.com\/[^\s|]+/i) || [])[0] || "";
      return {
        version: 1,
        template,
        slug: slugify(`${name} ${cityFull.split(",")[0]}`),
        locale: ["pt-BR", "pt-PT", "en-US", "es-ES"].includes(locale) ? locale : "pt-BR",
        name,
        city: cityFull.split(",")[0].trim(),
        address: /não informado|not informed/i.test(address) ? "" : address,
        phone: String(lead.telefone || lead.Telefone || lead.numero || "").replace(/\D/g, "").slice(0, 15),
        instagram,
        facebook,
        style: TEMPLATES[template].suggestStyle(name),
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    __name(demoFromLead, "demoFromLead");
    function renderDemo(data, options = {}) {
      const template = TEMPLATES[data?.template];
      if (!template) throw new Error("Modelo de demo desconhecido.");
      return template.render(data, options);
    }
    __name(renderDemo, "renderDemo");
    module.exports = { TEMPLATES, slugify, demoFromLead, renderDemo, templateForCategory };
  }
});

// worker.js
var import_demo_sites = __toESM(require_demo_sites());
var SLUG = /^[a-z0-9-]{1,80}$/;
var json = /* @__PURE__ */ __name((status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } }), "json");
function sameText(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
__name(sameText, "sameText");
async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
async function caller(request, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (token.length < 32 || token.length > 128) return null;
  if (sameText(token, env.DEMOS_TOKEN || "")) return { owner: "master", company: "Ploa" };
  const hash = await sha256(token);
  const entry = await env.DEMOS.get(`token:${hash}`, "json");
  return entry && !entry.revoked ? { owner: hash, company: entry.company || "" } : null;
}
__name(caller, "caller");
function cleanDemo(slug, raw) {
  if (!raw || typeof raw !== "object" || !import_demo_sites.default.TEMPLATES[raw.template]) return null;
  const text = /* @__PURE__ */ __name((v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max), "text");
  return {
    version: 1,
    template: raw.template,
    slug,
    locale: ["pt-BR", "pt-PT", "en-US", "es-ES"].includes(raw.locale) ? raw.locale : "pt-BR",
    name: text(raw.name, 80),
    city: text(raw.city, 80),
    address: text(raw.address, 160),
    phone: String(raw.phone || "").replace(/\D/g, "").slice(0, 15),
    instagram: /^https:\/\//.test(raw.instagram || "") ? text(raw.instagram, 160) : "",
    facebook: /^https:\/\//.test(raw.facebook || "") ? text(raw.facebook, 160) : "",
    style: text(raw.style, 20),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(cleanDemo, "cleanDemo");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const page = /^\/demo\/([^/]+)$/.exec(url.pathname);
    if (request.method === "GET" && page && SLUG.test(page[1])) {
      const data = await env.DEMOS.get(`demo:${page[1]}`, "json");
      if (!data) return new Response("Demonstra\xE7\xE3o n\xE3o encontrada.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } });
      return new Response(import_demo_sites.default.renderDemo(data), { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow", "cache-control": "public, max-age=60", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" } });
    }
    if (url.pathname === "/api/ping") {
      const who = await caller(request, env);
      return who ? json(200, { ok: true, company: who.company }) : json(401, { erro: "C\xF3digo de ativa\xE7\xE3o inv\xE1lido." });
    }
    const api = /^\/api\/demos\/([^/]+)$/.exec(url.pathname);
    if (api) {
      if (!SLUG.test(api[1])) return json(400, { erro: "Identificador inv\xE1lido." });
      const who = await caller(request, env);
      if (!who) return json(401, { erro: "N\xE3o autorizado." });
      const current = await env.DEMOS.get(`demo:${api[1]}`, "json");
      if (current && current.owner && current.owner !== who.owner && who.owner !== "master") return json(409, { erro: "Este endere\xE7o j\xE1 \xE9 usado por outra empresa." });
      if (request.method === "PUT") {
        const body = await request.json().catch(() => null);
        const demo = cleanDemo(api[1], body);
        if (!demo || !demo.name) return json(400, { erro: "Dados do demo inv\xE1lidos." });
        demo.owner = current?.owner || who.owner;
        await env.DEMOS.put(`demo:${api[1]}`, JSON.stringify(demo));
        return json(200, { ok: true, url: `${url.origin}/demo/${api[1]}` });
      }
      if (request.method === "DELETE") {
        await env.DEMOS.delete(`demo:${api[1]}`);
        return json(200, { ok: true });
      }
      return json(405, { erro: "M\xE9todo n\xE3o permitido." });
    }
    if (url.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
    return new Response("N\xE3o encontrado.", { status: 404 });
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
