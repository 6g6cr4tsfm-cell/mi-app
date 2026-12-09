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

/* categorías: reacomodo central (pisa el group de cada herramienta) */
const GROUP = {
  calc: 'Cuentas', conv: 'Cuentas', contador: 'Cuentas',
  plata: 'Plata', viaje: 'Plata', dividir: 'Plata', gastos: 'Plata', horas: 'Plata',
  timer: 'Tiempo', hoy: 'Tiempo', dia: 'Tiempo', cuenta: 'Tiempo',
  notas: 'Organizarme', lista: 'Organizarme', evento: 'Organizarme',
  pdf: 'Documentos', pdftools: 'Documentos', escaner: 'Documentos', qr: 'Documentos', fotos: 'Documentos',
  wa: 'Atajos', buscar: 'Atajos', datos: 'Atajos', pass: 'Atajos',
  nivel: 'Herramientas', ruido: 'Herramientas', brujula: 'Herramientas',
  juegos: 'Diversión', playlist: 'Diversión', ajustes: 'Ajustes'
};
const ORDER = ['Cuentas', 'Plata', 'Tiempo', 'Organizarme', 'Documentos', 'Atajos', 'Herramientas', 'Diversión', 'Ajustes'];
const TOOLS = [];
const tool = t => { if (GROUP[t.id]) t.group = GROUP[t.id]; TOOLS.push(t); };
let current = null, cleanup = null, homeY = 0, snap = null;

/* cuántas veces usaste cada herramienta (arranca con las últimas usadas) */
const uses = () => {
  let u = get('uses', null);
  if (!u) { u = {}; get('recent', []).forEach((id, i) => { u[id] = 8 - i; }); set('uses', u); }
  return u;
};
/* orden fijo durante la sesión: se recalcula al abrir la app, así nada salta de lugar al volver */
const order = () => {
  if (snap) return snap;
  const u = uses(), idx = id => TOOLS.findIndex(t => t.id === id);
  const score = g => TOOLS.filter(t => t.group === g).reduce((s, t) => s + (u[t.id] || 0), 0);
  const groups = [...new Set(TOOLS.map(t => t.group))];
  const pos = g => { const i = ORDER.indexOf(g); return i < 0 ? 50 : i; };
  groups.sort((a, b) => (a === 'Ajustes') - (b === 'Ajustes') || score(b) - score(a) || pos(a) - pos(b));
  snap = groups.map(g => [g, TOOLS.filter(t => t.group === g).sort((a, b) => (u[b.id] || 0) - (u[a.id] || 0) || idx(a.id) - idx(b.id))]);
  return snap;
};

const tileHTML = t => {
  const fav = get('favs', []).includes(t.id);
  return `<button class="tile" data-id="${t.id}"><span class="ic" style="background:${t.color}">${svg(t.icon)}</span><span><b>${esc(t.name)}${fav ? ' <span class="star">★</span>' : ''}</b><small>${esc(t.desc)}</small></span></button>`;
};

function renderHome() {
  const q = ($('#q')?.value || '').trim().toLowerCase();
  const favs = get('favs', []), rec = get('recent', []);
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const match = t => !q || norm(t.name + ' ' + t.desc + ' ' + (t.tags || '')).includes(norm(q));
  const byId = id => TOOLS.find(t => t.id === id);
  let html = '';
  if (!q) {
    const f = favs.map(byId).filter(Boolean);
    const groups = order();
    html += `<nav class="cats">${f.length ? '<button data-go="g-fav">★</button>' : ''}${groups.map(([g], i) => `<button data-go="g-${i}">${esc(g)}</button>`).join('')}</nav>`;
    if (f.length) html += `<h3 class="sec" id="g-fav">Favoritas</h3><div class="grid">${f.map(tileHTML).join('')}</div>`;
    groups.forEach(([g, ts], i) => { html += `<h3 class="sec" id="g-${i}">${esc(g)} <span>${ts.length}</span></h3><div class="grid">${ts.map(tileHTML).join('')}</div>`; });
  } else {
    const list = TOOLS.filter(match);
    html = list.length ? `<div class="grid">${list.map(tileHTML).join('')}</div>` : `<p class="empty">Nada con “${esc(q)}”.</p>`;
  }
  $('#tiles').innerHTML = html;
}

function open(id, push = true) {
  const t = TOOLS.find(x => x.id === id);
  if (!t) return goHome(push);
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  if (!current && !$('#home').hidden) homeY = window.scrollY;
  current = t;
  const rec = get('recent', []).filter(x => x !== id); rec.unshift(id); set('recent', rec.slice(0, 8));
  const u = uses(); u[id] = (u[id] || 0) + 1; set('uses', u);
  $('#home').hidden = true; const sc = $('#screen'); sc.hidden = false; sc.innerHTML = ''; sc.className = 'view';
  $('#title').textContent = t.name; $('#back').hidden = false; $('#fav').hidden = false;
  $('#fav').classList.toggle('on', get('favs', []).includes(id));
  if (push && location.hash !== '#' + id) location.hash = id;
  window.scrollTo(0, 0);
  const box = document.createElement('div'); sc.appendChild(box); // contenedor nuevo: los eventos de una herramienta no se pasan a otra
  try { const r = t.render(box); if (typeof r === 'function') cleanup = r; }
  catch (e) { sc.innerHTML = `<p class="empty">Error al abrir: ${esc(e.message)}</p>`; console.error(e); }
}
function goHome(push = true) {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  current = null;
  $('#screen').hidden = true; $('#screen').innerHTML = ''; $('#home').hidden = false;
  $('#title').textContent = 'Kit'; $('#back').hidden = true; $('#fav').hidden = true;
  if (push && location.hash) history.pushState('', '', location.pathname);
  renderHome();
  window.scrollTo(0, homeY); requestAnimationFrame(() => window.scrollTo(0, homeY)); // volvés donde estabas
}
function route() { const id = location.hash.slice(1); id ? open(id, false) : goHome(false); }

function start() {
  $('#tiles').onclick = e => {
    const c = e.target.closest('[data-go]');
    if (c) { const h = document.getElementById(c.dataset.go); if (h) window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); return; }
    const b = e.target.closest('.tile'); if (b) open(b.dataset.id);
  };
  $('#back').onclick = () => goHome();
  $('#fav').onclick = () => {
    if (!current) return; let f = get('favs', []);
    f = f.includes(current.id) ? f.filter(x => x !== current.id) : [...f, current.id];
    set('favs', f); $('#fav').classList.toggle('on', f.includes(current.id));
    toast(f.includes(current.id) ? 'Agregada a favoritas' : 'Sacada de favoritas');
  };
  $('#q').oninput = renderHome;
  window.addEventListener('hashchange', route);
  const net = () => { $('#net').textContent = navigator.onLine ? '' : 'Sin internet'; };
  window.addEventListener('online', net); window.addEventListener('offline', net); net();
  route();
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
window.K = { fresh, $, $$, esc, get, set, toast, load, copy, save, num, numIn, fmt, money, today, uid, vibrate, seg, svg, tool, TOOLS, start, open, goHome, undo, ask, confirm: confirmDlg };
})();
