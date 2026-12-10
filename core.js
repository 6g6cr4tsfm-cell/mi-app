/* Kit — núcleo: utilidades, almacenamiento, inicio, navegación */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = (k, d) => { try { const v = localStorage.getItem('kit:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem('kit:' + k, JSON.stringify(v)); } catch { toast('No se pudo guardar (memoria llena)'); } };
let tt;
const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2200); };
const loaded = {};
const load = src => loaded[src] || (loaded[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete loaded[src]; no(new Error('No cargó ' + src)); }; document.head.appendChild(s); }));
const copy = async txt => {
  try { await navigator.clipboard.writeText(txt); toast('Copiado'); }
  catch { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Copiado'); } catch { toast('No se pudo copiar'); } ta.remove(); }
};
const save = async (blob, name) => {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
};
const num = v => { const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const numIn = v => { const s = String(v).trim(); if (/,/.test(s)) return num(s); const n = parseFloat(s); return isFinite(n) ? n : 0; };
const fmt = (n, d = 2) => isFinite(n) ? n.toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '—';
const money = (n, cur = '$') => cur + ' ' + (isFinite(n) ? n.toLocaleString('es-AR', { maximumFractionDigits: 2, minimumFractionDigits: Math.abs(n) < 100 && n % 1 ? 2 : 0 }) : '—');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch {} };
const seg = (el, opts, cur, onPick) => {
  el.className = 'seg';
  el.innerHTML = opts.map(([v, l]) => `<button data-v="${esc(v)}" class="${v === cur ? 'on' : ''}">${esc(l)}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('button', el).forEach(x => x.classList.toggle('on', x === b)); onPick(b.dataset.v); };
};

const ICONS = {
  book: '<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6z"/><path d="M12 6v14.5"/>',
  folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5L7 18.5M8 10L3.5 8.5"/>',
  mask: '<path d="M4 6c5-2 11-2 16 0 0 7-3 12-8 12S4 13 4 6z"/><path d="M8 10c1-.6 2-.6 3 0M13 10c1-.6 2-.6 3 0"/>',
  words: '<rect x="2" y="7" width="6" height="10" rx="1.5"/><rect x="9" y="7" width="6" height="10" rx="1.5"/><rect x="16" y="7" width="6" height="10" rx="1.5"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5 6.5-5s5.7 1.5 6.5 5"/><path d="M16 4.5a3.5 3.5 0 010 7M18 15c2 .6 3.2 2.2 3.6 5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  scale: '<path d="M12 3v18M5 21h14M4 7h16"/><path d="M7 7l-3 7a3 3 0 006 0zM17 7l-3 7a3 3 0 006 0z"/>',
  news: '<rect x="3" y="4" width="15" height="16" rx="2"/><path d="M18 8h3v10a2 2 0 01-2 2M7 8h7M7 12h7M7 16h4"/>',
  idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2.5"/><path d="M4.5 17c.5-2 2-3 3.5-3s3 1 3.5 3M14 9h5M14 13h5"/>',
  pdf: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h4"/>',
  pdftools: '<rect x="4" y="3" width="10" height="13" rx="1"/><rect x="10" y="8" width="10" height="13" rx="1"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>',
  conv: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  hours: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  spend: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  notes: '<path d="M5 3h14v18H5z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  three: '<path d="M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5L5.5 21l2-7.5L2 9h7z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 13V9M10 2h4M19 6l1-1"/>',
  track: '<circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/>',
  count: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  calc: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h4"/>',
  pass: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  tally: '<path d="M12 5v14M5 12h14"/>',
  wa: '<path d="M4 20l1.5-4A8 8 0 1112 20a8 8 0 01-4-1z"/><path d="M9 9c0 3 3 6 6 6l1-2-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  games: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M16 12h.01M18 14h.01"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  level: '<rect x="2" y="9" width="20" height="6" rx="3"/><circle cx="12" cy="12" r="1.5"/>',
  noise: '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15 9l-2 5-4 1 2-5z"/>',
  scan: '<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><path d="M4 12h16"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
  travel: '<path d="M2 16l20-6-3-3-6 3-6-4-2 1 4 5-4 2-2-1z"/><path d="M3 21h18"/>',
  split: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 12l6.4-6.4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
};
const svg = k => `<svg viewBox="0 0 24 24">${ICONS[k] || ICONS.gear}</svg>`;
const CHEV = '<svg class="chev" viewBox="0 0 9 15"><path d="M1.5 1.5l6 6-6 6"/></svg>';

/* ======= secciones ======= */
const SECTIONS = [
  { id: 'plata', name: 'Plata', desc: 'Dólar, cuotas, dividir la cuenta, gastos y deudas', icon: 'money', color: 'var(--g)', tools: ['plata', 'viaje', 'dividir', 'gastos', 'deben', 'inflacion', 'conviene', 'horas', 'calc'] },
  { id: 'estudiar', name: 'Estudiar', desc: 'Lector de PDF, resúmenes, timer y metas', icon: 'book', color: 'var(--o)', tools: ['lector', 'timer', 'cuenta', 'hoy'] },
  { id: 'docs', name: 'Documentos', desc: 'Escáner, DNI, PDF y QR', icon: 'pdf', color: 'var(--b)', tools: ['escaner', 'pdftools', 'fotos', 'qr'] },
  { id: 'org', name: 'Organizarme', desc: 'Notas, listas, calendario y atajos', icon: 'list', color: 'var(--t)', tools: ['notas', 'lista', 'evento', 'datos', 'pass', 'wa', 'conv', 'contador'] },
  { id: 'juegos', name: 'Juegos', desc: 'Impostor de fútbol y Wordle', icon: 'ball', color: 'var(--p)', tools: ['impostor', 'wordle', 'futbolista', 'juegos'] }
];
const TOOLS = [];
const tool = t => TOOLS.push(t);
const byId = id => TOOLS.find(t => t.id === id);
const secOf = id => SECTIONS.find(s => s.tools.includes(id));
let current = null, cleanup = null, depth = 0, snap = {};
const yPos = {};

const uses = () => get('uses', {});
const sorted = s => snap[s.id] || (snap[s.id] = s.tools.map(byId).filter(Boolean).sort((a, b) => (uses()[b.id] || 0) - (uses()[a.id] || 0) || s.tools.indexOf(a.id) - s.tools.indexOf(b.id)));
const ic = (t, cls = '') => `<span class="ic ${cls}" style="background:${t.color}">${svg(t.icon)}</span>`;
const rowHTML = t => `<button class="rowbtn" data-t="${t.id}">${ic(t, 'sm')}<span class="tx"><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></span>${CHEV}</button>`;
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/* ======= vistas ======= */
function homeHTML() {
  const favs = get('favs', []).map(byId).filter(Boolean);
  let d = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }); d = d.charAt(0).toUpperCase() + d.slice(1);
  let banner = '';
  const lb = get('lastbackup', 0), first = get('firstuse', Date.now()), hasData = ['notes', 'gastos', 'datos', 'deben', 'lists'].some(k => localStorage.getItem('kit:' + k));
  if (hasData && Date.now() - (lb || first) > 30 * 864e5) banner = `<div class="banner"><div>Hace más de un mes que no guardás una copia de tus datos.</div><button class="btn sm" data-t="ajustes">Guardar</button></div>`;
  return `<h2 class="bigtitle">Kit</h2><p class="lead">${esc(d)}</p>
    <div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="q" type="search" placeholder="Buscar" autocomplete="off" aria-label="Buscar"></div>
    <div id="res"></div><div id="homebody">${banner}<div id="today"></div>
    ${favs.length ? `<h3 class="sec">Favoritas</h3><div class="favrow">${favs.map(t => `<button class="app" data-t="${t.id}">${ic(t)}<span>${esc(t.name)}</span></button>`).join('')}</div>` : ''}
    <h3 class="sec">Secciones</h3><div class="sections">${SECTIONS.map(s => `<button class="sbtn" data-s="${s.id}">${ic(s)}<span><b>${esc(s.name)}</b><small>${esc(s.desc)}</small></span></button>`).join('')}</div>
    <div class="foot"><button data-t="ajustes">Respaldo y ayuda</button><button id="wel">Cómo funciona</button></div></div>`;
}
function searchRes(q) {
  const box = $('#res'), body = $('#homebody'); if (!box) return;
  q = q.trim(); body.hidden = !!q;
  if (!q) { box.innerHTML = ''; return; }
  const n = norm(q), list = TOOLS.filter(t => norm(t.name + ' ' + t.desc + ' ' + (t.tags || '')).includes(n));
  const e = encodeURIComponent(q);
  box.innerHTML = (list.length ? `<div class="group">${list.map(rowHTML).join('')}</div>` : `<p class="empty">No hay herramientas con “${esc(q)}”.</p>`) +
    `<h3 class="sec" style="font-size:15px;color:var(--mute);font-weight:600;margin-top:4px">Buscar en internet</h3><div class="webq">
    <a href="https://www.google.com/search?q=${e}" target="_blank" rel="noopener">Google</a><a href="https://www.youtube.com/results?search_query=${e}" target="_blank" rel="noopener">YouTube</a>
    <a href="https://listado.mercadolibre.com.ar/${e}" target="_blank" rel="noopener">Mercado Libre</a><a href="https://maps.google.com/?q=${e}" target="_blank" rel="noopener">Mapas</a></div>`;
}

function render(route, dir) {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  const prevKey = $('#view').dataset.key; if (prevKey) yPos[prevKey] = window.scrollY;
  const v = $('#view'); v.className = 'view' + (dir === 'fwd' ? ' enter' : dir === 'back' ? ' back' : '');
  void v.offsetWidth;
  const [kind, id] = route.includes('=') ? route.split('=') : (route ? ['t', route] : ['h', '']);
  const top = $('.top'); const back = $('#back'), fav = $('#fav');
  current = null;
  if (kind === 's' && SECTIONS.find(s => s.id === id)) {
    const s = SECTIONS.find(x => x.id === id);
    v.dataset.key = route; top.classList.add('inner'); $('#title').textContent = s.name;
    back.hidden = false; $('#backtx').textContent = 'Kit'; fav.hidden = true;
    v.innerHTML = `<h2 class="bigtitle">${esc(s.name)}</h2><p class="lead">${esc(s.desc)}</p><div class="group">${sorted(s).map(rowHTML).join('')}</div>`;
  } else if (kind === 't' && byId(id)) {
    const t = byId(id); current = t; v.dataset.key = route;
    const u = uses(); u[id] = (u[id] || 0) + 1; set('uses', u);
    top.classList.add('inner'); $('#title').textContent = t.name;
    back.hidden = false; $('#backtx').textContent = (secOf(id) || { name: 'Kit' }).name; fav.hidden = false; fav.classList.toggle('on', get('favs', []).includes(id));
    v.innerHTML = `<h2 class="bigtitle">${esc(t.name)}</h2><p class="about">${esc(t.desc)}</p>`;
    const box = document.createElement('div'); v.appendChild(box);
    try { const r = t.render(box); if (typeof r === 'function') cleanup = r; } catch (e) { box.innerHTML = `<p class="empty">Error al abrir: ${esc(e.message)}</p>`; console.error(e); }
  } else {
    v.dataset.key = 'home'; top.classList.remove('inner'); $('#title').textContent = 'Kit'; back.hidden = true; fav.hidden = true;
    v.innerHTML = homeHTML();
    $('#q').oninput = e => searchRes(e.target.value);
    if (K.renderToday) try { K.renderToday($('#today')); } catch (e) { console.error(e); }
  }
  const y = dir === 'back' ? (yPos[v.dataset.key] || 0) : 0;
  window.scrollTo(0, y); requestAnimationFrame(() => window.scrollTo(0, y));
  onScroll();
}
const parentOf = route => { const [k, id] = route.includes('=') ? route.split('=') : ['t', route]; if (k === 't' && id) { const s = secOf(id); return s ? 's=' + s.id : ''; } return ''; };
function go(route) { depth++; history.pushState({ d: depth }, '', route ? '#' + route : location.pathname); render(route, 'fwd'); }
function goBack() {
  if (depth > 0) { history.back(); return; }
  const p = parentOf(location.hash.slice(1)); history.replaceState({ d: 0 }, '', p ? '#' + p : location.pathname); render(p, 'back');
}
const onScroll = () => $('.top').classList.toggle('scrolled', window.scrollY > 30);
const open = id => go('t=' + id);
const goHome = () => { depth = 0; history.replaceState({ d: 0 }, '', location.pathname); render('', 'back'); };

/* ======= bienvenida ======= */
function welcome() {
  const w = document.createElement('div'); w.className = 'welcome';
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const F = [['plata', 'Plata', '¿Cuotas o contado? La respuesta en segundos.'], ['docs', 'Documentos', 'Tu DNI, frente y dorso, en un PDF listo.'], ['estudiar', 'Estudiar', 'Resaltá, escuchá y resumí tus apuntes.'], ['juegos', 'Juegos', 'Impostor de fútbol para jugar con amigos.']];
  w.innerHTML = `<button class="skip">Saltar</button><div class="slides">
    <section class="slide"><img class="logo" src="apple-touch-icon.png" alt=""><h2>Kit</h2><p>Plata, estudio, trámites y juegos en una sola app. Funciona sin internet, sin publicidad y sin registrarte.</p></section>
    <section class="slide"><h2 style="margin-bottom:20px">Hecho para tu día a día</h2>${F.map(([s, n, d]) => { const x = SECTIONS.find(y => y.id === s); return `<div class="feat">${ic(x)}<div><b>${n}</b><span>${d}</span></div></div>`; }).join('')}</section>
    <section class="slide"><h2>¿Qué vas a usar más?</h2><p>Lo ponemos a mano en el inicio. Podés cambiarlo cuando quieras.</p>
      <div class="pick">${F.map(([s, n]) => `<button data-p="${s}">${n}</button>`).join('')}</div>
      ${standalone ? '' : '<div class="install">Para tenerla como app: tocá <b>Compartir</b> en Safari y después <b>Agregar a inicio</b>.</div>'}</section>
  </div><div class="dots"><i class="on"></i><i></i><i></i></div><button class="btn" id="wgo">Continuar</button>`;
  document.body.appendChild(w);
  const sl = $('.slides', w), dots = $$('.dots i', w), btn = $('#wgo', w);
  const idx = () => Math.round(sl.scrollLeft / sl.clientWidth);
  sl.onscroll = () => { const i = idx(); dots.forEach((d, k) => d.classList.toggle('on', k === i)); btn.textContent = i === 2 ? 'Empezar' : 'Continuar'; };
  const PICK = { plata: ['plata', 'dividir'], docs: ['escaner'], estudiar: ['lector', 'timer'], juegos: ['impostor'] };
  const finish = () => {
    const picked = $$('.pick .on', w).map(b => b.dataset.p);
    if (picked.length) { const f = get('favs', []); picked.forEach(p => PICK[p].forEach(id => { if (!f.includes(id)) f.push(id); })); set('favs', f); }
    set('welcomed', true); w.style.transition = 'opacity .3s'; w.style.opacity = 0; setTimeout(() => { w.remove(); if (!current) render('', ''); }, 300);
  };
  $('.pick', w).onclick = e => { const b = e.target.closest('button'); if (b) b.classList.toggle('on'); };
  btn.onclick = () => { const i = idx(); if (i >= 2) finish(); else sl.scrollTo({ left: (i + 1) * sl.clientWidth, behavior: 'smooth' }); };
  $('.skip', w).onclick = finish;
}

function start() {
  if (!get('firstuse', 0)) set('firstuse', Date.now());
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-t]'); if (t && !t.closest('.welcome')) { e.preventDefault(); open(t.dataset.t); return; }
    const s = e.target.closest('[data-s]'); if (s) { go('s=' + s.dataset.s); return; }
    if (e.target.closest('#wel')) welcome();
  });
  $('#back').onclick = goBack;
  $('#fav').onclick = () => {
    if (!current) return; let f = get('favs', []);
    f = f.includes(current.id) ? f.filter(x => x !== current.id) : [...f, current.id];
    set('favs', f); $('#fav').classList.toggle('on', f.includes(current.id)); vibrate(10);
    toast(f.includes(current.id) ? 'Agregada a favoritas' : 'Sacada de favoritas');
  };
  window.addEventListener('popstate', e => { depth = (e.state && e.state.d) || 0; render(location.hash.slice(1), 'back'); });
  window.addEventListener('scroll', onScroll, { passive: true });
  /* deslizar desde el borde izquierdo para volver */
  let sx = null, sy = 0;
  document.addEventListener('touchstart', e => { const p = e.touches[0]; sx = p.clientX < 24 && !$('#back').hidden && !document.querySelector('.welcome,.modal') ? p.clientX : null; sy = p.clientY; }, { passive: true });
  document.addEventListener('touchend', e => { if (sx == null) return; const p = e.changedTouches[0]; if (p.clientX - sx > 70 && Math.abs(p.clientY - sy) < 80) goBack(); sx = null; }, { passive: true });
  const net = () => { $('#net').textContent = navigator.onLine ? '' : 'Sin internet'; };
  window.addEventListener('online', net); window.addEventListener('offline', net); net();
  history.replaceState({ d: 0 }, '', location.href);
  let h = location.hash.slice(1); if (h && !h.includes('=') && byId(h)) h = 't=' + h;
  render(h, '');
  if (!get('welcomed', false)) welcome();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* aviso con "Deshacer" */
let ut;
const undo = (msg, fn) => {
  const t = $('#toast'); t.innerHTML = `${esc(msg)} <button id="undo" style="margin-left:10px;border:0;background:transparent;color:inherit;font-weight:800;text-decoration:underline;cursor:pointer;min-height:32px">Deshacer</button>`;
  t.style.pointerEvents = 'auto'; t.classList.add('show'); clearTimeout(tt); clearTimeout(ut);
  $('#undo').onclick = () => { fn(); t.classList.remove('show'); t.style.pointerEvents = 'none'; };
  ut = setTimeout(() => { t.classList.remove('show'); t.style.pointerEvents = 'none'; }, 5000);
};
/* diálogos propios (sin alert/prompt) */
const modal = (html, onOk) => {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="mbox">${html}<div class="row" style="margin-top:14px"><button class="btn alt" data-x="0">Cancelar</button><button class="btn" data-x="1">Aceptar</button></div></div>`;
  document.body.appendChild(m);
  const close = ok => { const inp = $('input', m); if (ok) onOk(inp ? inp.value.trim() : true); m.remove(); };
  m.onclick = e => { const b = e.target.closest('[data-x]'); if (b) close(b.dataset.x === '1'); else if (e.target === m) close(false); };
  const inp = $('input', m); if (inp) { setTimeout(() => inp.focus(), 50); inp.onkeydown = e => { if (e.key === 'Enter') close(true); }; }
};
const ask = (label, val, fn) => modal(`<label style="font-size:16px;color:var(--ink)">${esc(label)}</label><input value="${esc(val)}">`, fn);
const confirmDlg = (msg, fn) => modal(`<p style="margin:0;font-size:17px">${esc(msg)}</p>`, fn);

const fresh = parent => { parent.innerHTML = ''; const d = document.createElement('div'); parent.appendChild(d); return d; };
window.K = { fresh, $, $$, esc, get, set, toast, load, copy, save, num, numIn, fmt, money, today, uid, vibrate, seg, svg, tool, TOOLS, SECTIONS, start, open, go, goHome, undo, ask, confirm: confirmDlg };
})();
