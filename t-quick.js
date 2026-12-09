/* Kit — rápidas: WhatsApp, búsqueda, mis datos, contraseñas, contador, juegos, playlists, sensores, ajustes */
(() => {
const { $, $$, esc, get, set, toast, copy, seg, tool, uid, fmt, numIn } = K;

/* número de WhatsApp: normaliza a formato internacional (Argentina por defecto) */
K.waNumber = raw => {
  const s = String(raw || '').trim(); let d = s.replace(/\D/g, ''); if (!d) return '';
  if (s.startsWith('+') || s.startsWith('00')) { d = d.replace(/^00/, ''); if (d.startsWith('54') && !d.startsWith('549') && d.length === 12) d = '549' + d.slice(2); return d; }
  if (d.startsWith('549')) return d;
  if (d.startsWith('54') && d.length === 12) return '549' + d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10 && d.startsWith('15')) return '54911' + d.slice(2);
  if (d.length === 12 && /^(\d{2,4})15/.test(d)) { const m = d.match(/^(\d{2,4})15(\d+)$/); if (m && (m[1] + m[2]).length === 10) return '549' + m[1] + m[2]; }
  if (d.length === 8) return '54911' + d;
  if (d.length === 10) return '549' + d;
  return d;
};

/* =================== WHATSAPP SIN AGENDAR =================== */
tool({
  id: 'wa', group: 'Rápidas', name: 'WhatsApp sin agendar', desc: 'Escribí el número y abrí el chat directo', icon: 'wa', color: 'var(--g)', tags: 'mensaje chat numero',
  render(el) {
    el.innerHTML = `<div class="card"><label for="n">Número (ej: 11 2345 6789)</label>
      <div class="row"><input id="n" inputmode="tel" autocomplete="tel" style="font-size:22px;font-weight:700"><button class="btn alt sm" id="paste" style="flex:0 0 auto">Pegar</button></div>
      <label for="m">Mensaje (opcional)</label><input id="m" placeholder="Hola!">
      <p class="mute" id="fmt"></p><a class="btn" id="go" style="display:block;text-align:center;text-decoration:none;font-size:18px" target="_blank" rel="noopener">Abrir chat</a>
      <p class="mute" style="font-size:13px">Si es de otro país, empezá con + y el código (ej: +972…).</p></div>
      <div class="card"><h2>Recientes</h2><div class="list" id="rec"></div></div>`;
    const upd = () => {
      const n = K.waNumber($('#n', el).value), m = $('#m', el).value.trim();
      $('#fmt', el).textContent = n ? 'Se abre: +' + n : '';
      $('#go', el).href = n ? `https://wa.me/${n}${m ? '?text=' + encodeURIComponent(m) : ''}` : '#';
    };
    const rec = () => { $('#rec', el).innerHTML = get('warec', []).map(r => `<div class="item"><div>+${esc(r.n)}${r.m ? '<br><span class="mute">' + esc(r.m) + '</span>' : ''}</div><a class="btn sm" href="https://wa.me/${esc(r.n)}" target="_blank" rel="noopener" style="text-decoration:none">Abrir</a></div>`).join('') || '<p class="empty">Los números que abras quedan acá.</p>'; };
    el.oninput = upd;
    $('#go', el).onclick = e => { const n = K.waNumber($('#n', el).value); if (!n) { e.preventDefault(); return toast('Poné un número'); } const r = get('warec', []).filter(x => x.n !== n); r.unshift({ n, m: $('#m', el).value.trim() }); set('warec', r.slice(0, 15)); setTimeout(rec, 300); };
    $('#paste', el).onclick = async () => { try { $('#n', el).value = await navigator.clipboard.readText(); upd(); } catch { toast('Mantené apretado el campo y elegí Pegar'); } };
    upd(); rec(); setTimeout(() => $('#n', el).focus(), 200);
  }
});

/* =================== BÚSQUEDA MÚLTIPLE =================== */
const ENGINES = [
  ['Google', q => 'https://www.google.com/search?q=' + q], ['YouTube', q => 'https://www.youtube.com/results?search_query=' + q],
  ['MercadoLibre', q => 'https://listado.mercadolibre.com.ar/' + q.replace(/%20/g, '-')], ['Maps', q => 'https://www.google.com/maps/search/' + q],
  ['Imágenes', q => 'https://www.google.com/search?tbm=isch&q=' + q], ['Wikipedia', q => 'https://es.wikipedia.org/w/index.php?search=' + q],
  ['Traducir', q => 'https://translate.google.com/?sl=auto&tl=es&text=' + q], ['Spotify', q => 'https://open.spotify.com/search/' + q],
  ['TikTok', q => 'https://www.tiktok.com/search?q=' + q], ['Amazon', q => 'https://www.amazon.com/s?k=' + q]
];
tool({
  id: 'buscar', group: 'Rápidas', name: 'Búsqueda múltiple', desc: 'Escribí una vez y elegí dónde buscar', icon: 'search', color: 'var(--b)', tags: 'google youtube mercadolibre maps',
  render(el) {
    el.innerHTML = `<div class="card"><input id="q" type="search" placeholder="¿Qué buscás?" enterkeyhint="search" style="font-size:20px"><div class="grid" id="eng" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px"></div></div>
      <div class="card"><h2>Recientes</h2><div id="rec"></div></div>`;
    const paint = () => {
      const q = encodeURIComponent($('#q', el).value.trim());
      $('#eng', el).innerHTML = ENGINES.map(([n, f]) => `<a class="btn ${q ? '' : 'alt'}" data-n="${n}" href="${q ? esc(f(q)) : '#'}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">${n}</a>`).join('');
    };
    const rec = () => { $('#rec', el).innerHTML = get('srec', []).map(s => `<button class="chip" data-s="${esc(s)}" style="border:0;min-height:36px;padding:6px 12px;cursor:pointer;font-size:14px">${esc(s)}</button>`).join('') || '<p class="mute">—</p>'; };
    $('#q', el).oninput = paint;
    $('#eng', el).onclick = e => { const a = e.target.closest('a'); const v = $('#q', el).value.trim(); if (!v) { e.preventDefault(); return toast('Escribí algo primero'); } const r = get('srec', []).filter(x => x !== v); r.unshift(v); set('srec', r.slice(0, 12)); setTimeout(rec, 300); };
    $('#rec', el).onclick = e => { const b = e.target.closest('[data-s]'); if (b) { $('#q', el).value = b.dataset.s; paint(); } };
    paint(); rec(); setTimeout(() => $('#q', el).focus(), 200);
  }
});

/* =================== MIS DATOS Y TEXTOS RÁPIDOS =================== */
tool({
  id: 'datos', group: 'Rápidas', name: 'Mis datos y textos', desc: 'Alias, CBU, mail, frases: copiá en un toque', icon: 'me', color: 'var(--v)', tags: 'alias cbu cvu mail direccion copiar plantillas respuestas',
  render(el) {
    let items = get('datos', null) || [
      { id: uid(), k: 'Alias', v: '' }, { id: uid(), k: 'CBU / CVU', v: '' }, { id: uid(), k: 'Mail', v: '' }, { id: uid(), k: 'Dirección', v: '' },
      { id: uid(), k: 'Texto: estoy llegando', v: 'Estoy llegando, en 10 minutos estoy ahí.', t: 1 }
    ];
    let editMode = false;
    const paint = () => {
      el.innerHTML = `<p class="mute" style="margin-top:0">${editMode ? 'Editá, agregá o borrá.' : 'Tocá cualquiera para copiarlo.'}</p>
        <div class="list" id="l"></div>
        <div class="row" style="margin-top:12px"><button class="btn ${editMode ? '' : 'alt'}" id="ed">${editMode ? 'Listo' : 'Editar'}</button>${editMode ? '<button class="btn alt" id="add">+ Agregar</button>' : ''}</div>`;
      $('#l', el).innerHTML = items.map(i => editMode
        ? `<div class="card" style="margin:0"><input data-id="${i.id}" data-f="k" value="${esc(i.k)}" placeholder="Nombre (ej: Alias)"><textarea data-id="${i.id}" data-f="v" placeholder="Contenido" style="min-height:70px;margin-top:6px">${esc(i.v)}</textarea><button class="btn alt sm" data-del="${i.id}" style="margin-top:6px">Borrar</button></div>`
        : `<button class="item" data-cp="${i.id}" style="border:0;text-align:left;width:100%;cursor:pointer;${i.v ? '' : 'opacity:.5'}"><div><span class="mute" style="font-size:13px">${esc(i.k)}</span><br><b style="overflow-wrap:anywhere">${esc(i.v || 'Tocá Editar para completar')}</b></div><span class="mute" style="flex:0 0 auto">Copiar</span></button>`).join('');
    };
    el.onclick = e => {
      if (e.target.id === 'ed') { editMode = !editMode; items = items.filter(i => i.k.trim() || i.v.trim()); set('datos', items); paint(); return; }
      if (e.target.id === 'add') { items.push({ id: uid(), k: '', v: '' }); paint(); $$('input', el).pop().focus(); return; }
      const d = e.target.closest('[data-del]'); if (d) { items = items.filter(i => i.id !== d.dataset.del); set('datos', items); paint(); return; }
      const c = e.target.closest('[data-cp]'); if (c) { const i = items.find(x => x.id === c.dataset.cp); if (i && i.v) { copy(i.v); K.vibrate(15); } else { editMode = true; paint(); } }
    };
    el.oninput = e => { const t = e.target; if (t.dataset.id) { const i = items.find(x => x.id === t.dataset.id); i[t.dataset.f] = t.value; set('datos', items); } };
    paint();
  }
});

/* =================== CONTRASEÑAS =================== */
const WORDS = 'casa perro gato luna sol mar rio arbol nube fuego tierra viento piedra flor hoja rama monte valle playa arena barco tren avion auto moto bici calle plaza ciudad pueblo campo bosque lago isla puente torre muro puerta ventana mesa silla cama libro papel lapiz radio reloj llave anillo cofre mapa brujula vela farol lampara espejo cuadro guitarra piano tambor flauta canto baile risa sueño fiesta mate cafe pan queso leche miel azucar sal limon naranja manzana pera uva banana frutilla tomate papa cebolla zapato gorra campera bufanda guante media remera camisa tigre leon zorro lobo oso aguila halcon cuervo pez tiburon ballena delfin pulpo cangrejo rojo azul verde negro blanco gris dorado plata rapido lento alto bajo fuerte suave grande chico nuevo viejo feliz valiente'.split(' ');
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
tool({
  id: 'pass', group: 'Rápidas', name: 'Contraseñas', desc: 'Generá contraseñas seguras al instante', icon: 'pass', color: 'var(--mute)', tags: 'clave password seguridad',
  render(el) {
    const o = get('passcfg', { mode: 'fuerte', len: 16, num: true, sym: true, up: true, words: 4 });
    el.innerHTML = `<div id="m"></div><div class="card"><div id="pw" style="font:700 22px/1.4 ui-monospace,Menlo,monospace;overflow-wrap:anywhere;min-height:62px;padding:8px 0"></div>
      <div class="row"><button class="btn" id="cp">Copiar</button><button class="btn alt" id="re">Otra</button></div><p class="mute" id="str"></p></div><div class="card" id="opts"></div>`;
    const gen = () => {
      if (o.mode === 'facil') { const w = Array.from({ length: o.words }, () => WORDS[rnd(WORDS.length)]); w[rnd(w.length)] = w[rnd(w.length)].replace(/^./, c => c.toUpperCase()); return w.join('-') + '-' + (10 + rnd(90)); }
      let cs = 'abcdefghijkmnopqrstuvwxyz'; if (o.up) cs += 'ABCDEFGHJKLMNPQRSTUVWXYZ'; if (o.num) cs += '23456789'; if (o.sym) cs += '!@#$%&*?-_+=';
      let p = ''; for (let i = 0; i < o.len; i++) p += cs[rnd(cs.length)]; return p;
    };
    const show = () => { set('passcfg', o); const p = gen(); $('#pw', el).textContent = p; const bits = o.mode === 'facil' ? o.words * Math.log2(WORDS.length) + 6 : o.len * Math.log2((25 + (o.up ? 24 : 0) + (o.num ? 8 : 0) + (o.sym ? 12 : 0))); $('#str', el).textContent = bits > 75 ? 'Muy segura' : bits > 55 ? 'Segura' : 'Débil: hacela más larga'; };
    const opts = () => {
      $('#opts', el).innerHTML = o.mode === 'facil' ? `<label>Cantidad de palabras: <b id="wv">${o.words}</b></label><input type="range" min="3" max="7" id="w" value="${o.words}">`
        : `<label>Largo: <b id="lv">${o.len}</b></label><input type="range" min="8" max="40" id="len" value="${o.len}">
          ${[['up', 'Mayúsculas'], ['num', 'Números'], ['sym', 'Símbolos']].map(([k, l]) => `<label style="display:flex;gap:10px;align-items:center;color:var(--ink);font-size:16px;margin:10px 0"><input type="checkbox" data-k="${k}" ${o[k] ? 'checked' : ''} style="width:24px;height:24px;min-height:0">${l}</label>`).join('')}`;
    };
    seg($('#m', el), [['fuerte', 'Fuerte'], ['facil', 'Fácil de recordar']], o.mode, v => { o.mode = v; opts(); show(); });
    $('#opts', el).oninput = e => { if (e.target.id === 'len') { o.len = +e.target.value; $('#lv', el).textContent = o.len; } if (e.target.id === 'w') { o.words = +e.target.value; $('#wv', el).textContent = o.words; } if (e.target.dataset.k) o[e.target.dataset.k] = e.target.checked; show(); };
    $('#cp', el).onclick = () => copy($('#pw', el).textContent); $('#re', el).onclick = show;
    opts(); show();
  }
});

/* =================== CONTADOR =================== */
tool({
  id: 'contador', group: 'Rápidas', name: 'Contador', desc: 'Contá gente, vueltas, repeticiones', icon: 'tally', color: 'var(--y)', tags: 'contar clicker tally',
  render(el) {
    let cs = get('counters', [{ id: 'c1', n: 'Contador', v: 0 }]); let cur = get('countercur', cs[0].id); if (!cs.find(c => c.id === cur)) cur = cs[0].id;
    const paint = () => {
      const c = cs.find(x => x.id === cur);
      el.innerHTML = `<div id="tabs"></div><button id="plus" style="width:100%;height:min(52vh,420px);border:0;border-radius:24px;background:var(--card);color:var(--ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px">
        <span style="font-size:clamp(80px,30vw,160px);font-weight:800;font-variant-numeric:tabular-nums;line-height:1">${c.v}</span><span class="mute">Tocá para sumar</span></button>
        <div class="row" style="margin-top:12px"><button class="btn alt" id="minus">−1</button><button class="btn alt" id="reset">A cero</button><button class="btn alt" id="new">+ Otro</button></div>
        <div class="row" style="margin-top:8px"><input id="name" value="${esc(c.n)}" aria-label="Nombre del contador">${cs.length > 1 ? '<button class="btn alt sm" id="del" style="flex:0 0 auto">Borrar</button>' : ''}</div>`;
      const tabs = $('#tabs', el); seg(tabs, cs.map(x => [x.id, x.n + ': ' + x.v]), cur, v => { cur = v; set('countercur', v); paint(); }); tabs.style.flexWrap = 'wrap';
      const upd = d => { c.v = Math.max(0, c.v + d); set('counters', cs); $('#plus span', el).textContent = c.v; K.vibrate(d > 0 ? 12 : 30); };
      $('#plus', el).onclick = () => upd(1); $('#minus', el).onclick = () => upd(-1);
      $('#reset', el).onclick = () => { const old = c.v; c.v = 0; set('counters', cs); paint(); K.undo('Puesto a cero', () => { c.v = old; set('counters', cs); paint(); }); };
      $('#new', el).onclick = () => { const n = { id: uid(), n: 'Contador ' + (cs.length + 1), v: 0 }; cs.push(n); cur = n.id; set('counters', cs); set('countercur', cur); paint(); };
      $('#name', el).onchange = e => { c.n = e.target.value || 'Contador'; set('counters', cs); paint(); };
      const d = $('#del', el); if (d) d.onclick = () => { cs = cs.filter(x => x !== c); cur = cs[0].id; set('counters', cs); paint(); };
    };
    paint();
  }
});

/* =================== JUEGOS =================== */
tool({
  id: 'juegos', group: 'Diversión', name: 'Juegos', desc: 'Memotest, reflejos y ¿quién paga?', icon: 'games', color: 'var(--p)', tags: 'jugar memoria sorteo dado moneda',
  render(el) {
    el.innerHTML = `<div id="tabs"></div><div id="body"></div>`;
    let stop = null;
    const m = { memo, reflejos, sorteo };
    const pick = k => { if (stop) stop(); stop = null; set('juegotab', k); stop = m[k](K.fresh($('#body', el))) || null; };
    const cur = get('juegotab', 'memo');
    seg($('#tabs', el), [['memo', 'Memotest'], ['reflejos', 'Reflejos'], ['sorteo', '¿Quién paga?']], cur, pick); pick(cur);
    return () => { if (stop) stop(); };
  }
});
function memo(el) {
  const SYM = ['★', '♥', '♦', '♣', '♠', '●', '▲', '■'];
  let cards, open = [], moves = 0, found = 0, lock = false, t0 = 0;
  const start = () => {
    cards = [...SYM, ...SYM].map(s => ({ s, up: 0, ok: 0 })); for (let i = cards.length - 1; i > 0; i--) { const j = rnd(i + 1); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    open = []; moves = 0; found = 0; t0 = 0; paint();
  };
  const paint = () => {
    const best = get('memobest', null);
    el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><span>Movimientos: <b>${moves}</b></span><span class="mute">${best ? 'Récord: ' + best + ' mov.' : ''}</span><button class="btn alt sm" id="new" style="flex:0 0 auto">Nuevo</button></div>
      <div class="memo" style="margin-top:12px">${cards.map((c, i) => `<button data-i="${i}" class="${c.ok ? 'ok' : c.up ? 'up' : ''}" aria-label="Carta">${c.up || c.ok ? c.s : ''}</button>`).join('')}</div>
      ${found === 8 ? `<p class="big" style="text-align:center">¡Ganaste en ${moves}!</p><p class="mute" style="text-align:center">${Math.round((Date.now() - t0) / 1000)} segundos</p>` : ''}</div>`;
    $('#new', el).onclick = start;
  };
  el.onclick = e => {
    const b = e.target.closest('[data-i]'); if (!b || lock) return; const c = cards[b.dataset.i]; if (c.up || c.ok) return;
    if (!t0) t0 = Date.now();
    c.up = 1; open.push(c); K.vibrate(8);
    if (open.length === 2) {
      moves++; lock = true;
      if (open[0].s === open[1].s) { open.forEach(x => { x.ok = 1; x.up = 0; }); found++; open = []; lock = false; if (found === 8) { const best = get('memobest', null); if (!best || moves < best) set('memobest', moves); K.vibrate([50, 50, 100]); } }
      else setTimeout(() => { open.forEach(x => x.up = 0); open = []; lock = false; paint(); }, 700);
    }
    paint();
  };
  start();
}
function reflejos(el) {
  let state = 'idle', t = 0, to = 0; const tries = [];
  el.innerHTML = `<div class="card"><div class="react" id="pad"></div><p class="mute" id="info" style="text-align:center"></p></div>`;
  const pad = $('#pad', el);
  const paint = (bg, txt, info) => { pad.style.background = bg; pad.style.color = bg === 'var(--card2)' ? 'var(--ink)' : '#111'; pad.textContent = txt; $('#info', el).textContent = info || `Récord: ${get('reflbest', '—')} ms${tries.length ? ' · Promedio: ' + Math.round(tries.reduce((a, b) => a + b, 0) / tries.length) + ' ms' : ''}`; };
  paint('var(--card2)', 'Tocá para empezar');
  pad.onpointerdown = () => {
    if (state === 'idle' || state === 'done') { state = 'wait'; paint('var(--o)', 'Esperá el verde…'); to = setTimeout(() => { state = 'go'; t = performance.now(); paint('var(--g)', '¡AHORA!'); }, 1200 + rnd(2500)); }
    else if (state === 'wait') { clearTimeout(to); state = 'done'; paint('var(--card2)', 'Muy temprano. Tocá para reintentar'); }
    else if (state === 'go') { const ms = Math.round(performance.now() - t); tries.push(ms); const b = get('reflbest', null); if (!b || ms < b) set('reflbest', ms); state = 'done'; K.vibrate(20); paint('var(--card2)', ms + ' ms · Tocá para otra'); }
  };
  return () => clearTimeout(to);
}
function sorteo(el) {
  el.innerHTML = `<div class="card"><h2>¿Quién paga? / Sorteo</h2><label for="n">Nombres (uno por línea o separados por coma)</label><textarea id="n" style="min-height:90px">${esc(get('sorteonames', ''))}</textarea>
    <button class="btn" id="go" style="width:100%;margin-top:10px">Sortear</button><div class="big" id="res" style="text-align:center;min-height:56px"></div></div>
    <div class="card"><div class="row"><button class="btn alt" id="coin">Moneda</button><button class="btn alt" id="dice">Dado</button><button class="btn alt" id="num">Número 1–100</button></div><div class="big" id="r2" style="text-align:center;min-height:56px"></div></div>`;
  const roll = (out, values, final) => { let i = 0; const iv = setInterval(() => { out.textContent = values[rnd(values.length)]; if (++i > 14) { clearInterval(iv); out.textContent = final; K.vibrate(40); } }, 70); };
  $('#go', el).onclick = () => { const v = $('#n', el).value; set('sorteonames', v); const ns = v.split(/[\n,]+/).map(s => s.trim()).filter(Boolean); if (ns.length < 2) return toast('Poné al menos 2 nombres'); roll($('#res', el), ns, ns[rnd(ns.length)]); };
  $('#coin', el).onclick = () => roll($('#r2', el), ['Cara', 'Cruz'], rnd(2) ? 'Cara' : 'Cruz');
  $('#dice', el).onclick = () => roll($('#r2', el), ['1', '2', '3', '4', '5', '6'], String(1 + rnd(6)));
  $('#num', el).onclick = () => roll($('#r2', el), ['?'].concat(Array.from({ length: 9 }, (_, i) => String(i * 11 + 3))), String(1 + rnd(100)));
}

/* =================== PLAYLISTS =================== */
const MOODS = { Estudiar: 'study focus', Entrenar: 'workout gym', Previa: 'previa fiesta', Relajar: 'chill relax', Manejar: 'road trip', Dormir: 'sleep', Feliz: 'happy', Bajón: 'sad', Concentrarme: 'deep focus instrumental' };
const GENRES = ['Cualquiera', 'Cumbia', 'Reggaeton', 'Trap', 'Rock nacional', 'Pop', 'Electrónica', 'Indie', 'Lofi', 'Jazz', 'Clásica', 'Hip hop', 'Cuarteto', 'Rock', 'R&B', 'Hebrea'];
tool({
  id: 'playlist', group: 'Diversión', name: 'Playlists', desc: 'Elegí para qué y abrila en Spotify', icon: 'music', color: 'var(--g)', tags: 'musica spotify canciones',
  render(el) {
    const st = get('plcfg', { mood: 'Estudiar', genre: 'Cualquiera', era: '' });
    el.innerHTML = `<div class="card"><h2>¿Para qué?</h2><div id="mo"></div><h2>Estilo</h2><div id="ge"></div>
      <label for="era">Época (opcional)</label><select id="era"><option value="">Cualquiera</option><option>2020s</option><option>2010s</option><option>2000s</option><option>90s</option><option>80s</option></select>
      <a class="btn" id="sp" style="display:block;text-align:center;text-decoration:none;margin-top:14px;font-size:18px" target="_blank" rel="noopener">Abrir playlists en Spotify</a>
      <a class="btn alt" id="yt" style="display:block;text-align:center;text-decoration:none;margin-top:8px" target="_blank" rel="noopener">Buscar en YouTube Music</a>
      <p class="mute" id="q"></p></div>
      <div class="card"><h2>Mis combinaciones</h2><button class="btn alt sm" id="fav">Guardar esta</button><div class="list" id="favs" style="margin-top:8px"></div></div>`;
    const mo = $('#mo', el), ge = $('#ge', el);
    seg(mo, Object.keys(MOODS).map(m => [m, m]), st.mood, v => { st.mood = v; upd(); }); mo.style.flexWrap = 'wrap';
    seg(ge, GENRES.map(g => [g, g]), st.genre, v => { st.genre = v; upd(); }); ge.style.flexWrap = 'wrap';
    $('#era', el).value = st.era;
    const query = s => [s.genre !== 'Cualquiera' ? s.genre : '', MOODS[s.mood], s.era].filter(Boolean).join(' ');
    const upd = () => {
      st.era = $('#era', el).value; set('plcfg', st); const q = query(st);
      $('#sp', el).href = 'https://open.spotify.com/search/' + encodeURIComponent(q) + '/playlists';
      $('#yt', el).href = 'https://music.youtube.com/search?q=' + encodeURIComponent(q + ' playlist');
      $('#q', el).textContent = 'Busca: “' + q + '”';
    };
    const favs = () => { $('#favs', el).innerHTML = get('plfavs', []).map((f, i) => `<div class="item"><div>${esc(f.mood)} · ${esc(f.genre)}${f.era ? ' · ' + esc(f.era) : ''}</div><a class="btn sm" href="https://open.spotify.com/search/${encodeURIComponent(query(f))}/playlists" target="_blank" rel="noopener" style="text-decoration:none">Abrir</a><button class="btn alt sm" data-del="${i}" aria-label="Borrar">✕</button></div>`).join('') || '<p class="mute">Guardá las que más usás.</p>'; };
    $('#era', el).onchange = upd;
    $('#fav', el).onclick = () => { const f = get('plfavs', []); f.unshift({ ...st }); set('plfavs', f.slice(0, 12)); favs(); toast('Guardada'); };
    $('#favs', el).onclick = e => { const d = e.target.closest('[data-del]'); if (d) { const f = get('plfavs', []); f.splice(+d.dataset.del, 1); set('plfavs', f); favs(); } };
    upd(); favs();
  }
});

/* =================== SENSORES: nivel, ruido, brújula =================== */
const needMotionPerm = async () => {
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === 'function') { const r = await D.requestPermission(); if (r !== 'granted') throw new Error('Permiso denegado'); }
};
tool({
  id: 'nivel', group: 'Herramientas', name: 'Nivel', desc: 'Para colgar cuadros derechos', icon: 'level', color: 'var(--o)', tags: 'burbuja inclinacion angulo',
  render(el) {
    el.innerHTML = `<div class="card" style="text-align:center"><button class="btn" id="st" style="width:100%">Activar sensor</button>
      <div style="position:relative;height:90px;background:var(--card2);border-radius:45px;margin:18px 0;overflow:hidden"><div style="position:absolute;left:50%;top:0;bottom:0;width:2px;background:var(--line)"></div>
      <div id="bub" style="position:absolute;top:15px;left:calc(50% - 30px);width:60px;height:60px;border-radius:50%;background:var(--g);transition:left .08s"></div></div>
      <div class="big" id="deg">—</div><p class="mute">Apoyá el borde largo o corto del celular sobre lo que querés nivelar.</p>
      <button class="btn alt sm" id="cal">Calibrar en cero</button></div>`;
    let off = get('nivoff', 0), last = 0;
    const on = e => {
      const portrait = window.innerHeight >= window.innerWidth;
      let a = portrait ? (e.gamma || 0) : (e.beta || 0); last = a; a -= off;
      const c = Math.max(-45, Math.min(45, a));
      $('#bub', el).style.left = `calc(50% - 30px + ${c / 45 * 42}%)`;
      $('#bub', el).style.background = Math.abs(a) < 0.5 ? 'var(--g)' : Math.abs(a) < 3 ? 'var(--y)' : 'var(--o)';
      $('#deg', el).textContent = (Math.abs(a) < 0.5 ? '✓ ' : '') + fmt(Math.abs(a), 1) + '°';
    };
    $('#st', el).onclick = async () => { try { await needMotionPerm(); window.addEventListener('deviceorientation', on); $('#st', el).hidden = true; } catch { toast('Necesito permiso de movimiento'); } };
    $('#cal', el).onclick = () => { off = last; set('nivoff', off); toast('Calibrado'); };
    return () => window.removeEventListener('deviceorientation', on);
  }
});
tool({
  id: 'ruido', group: 'Herramientas', name: 'Medidor de ruido', desc: 'Cuánto ruido hay (aproximado)', icon: 'noise', color: 'var(--v)', tags: 'decibeles db sonido volumen',
  render(el) {
    el.innerHTML = `<div class="card" style="text-align:center"><button class="btn" id="st" style="width:100%">Empezar a medir</button>
      <div class="big" id="db" style="font-size:72px">—</div><p id="lvl" style="font-size:18px;margin:0"></p>
      <div style="height:14px;background:var(--card2);border-radius:9px;margin:14px 0;overflow:hidden"><div id="bar" style="height:100%;width:0;background:var(--g);transition:width .1s"></div></div>
      <p class="mute">Máximo: <b id="mx">—</b> dB · Es aproximado: el micrófono del celular no está calibrado.</p></div>`;
    let stream, ctx, raf, mx = 0;
    const LV = [[30, 'Silencio'], [45, 'Biblioteca'], [60, 'Charla normal'], [70, 'Tránsito / TV fuerte'], [85, 'Ruido fuerte (molesta)'], [100, 'Muy fuerte: cuidá tus oídos'], [200, 'Peligroso']];
    const stopAll = () => { cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => {}); stream = ctx = null; };
    $('#st', el).onclick = async () => {
      if (stream) { stopAll(); $('#st', el).textContent = 'Empezar a medir'; return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        ctx = new (window.AudioContext || window.webkitAudioContext)(); const an = ctx.createAnalyser(); an.fftSize = 2048; ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Float32Array(an.fftSize); let sm = 0; $('#st', el).textContent = 'Parar';
        const loop = () => {
          an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const rms = Math.sqrt(s / buf.length);
          const db = Math.max(20, Math.min(120, 20 * Math.log10(rms || 1e-6) + 94)); sm = sm ? sm * 0.85 + db * 0.15 : db; mx = Math.max(mx, sm);
          $('#db', el).textContent = Math.round(sm); $('#mx', el).textContent = Math.round(mx);
          $('#lvl', el).textContent = LV.find(([l]) => sm < l)[1];
          const b = $('#bar', el); b.style.width = (sm - 20) / 100 * 100 + '%'; b.style.background = sm < 70 ? 'var(--g)' : sm < 85 ? 'var(--y)' : 'var(--o)';
          raf = requestAnimationFrame(loop);
        };
        loop();
      } catch { stopAll(); toast('Necesito permiso del micrófono'); }
    };
    return stopAll;
  }
});
tool({
  id: 'brujula', group: 'Herramientas', name: 'Brújula', desc: 'Para dónde queda el norte', icon: 'compass', color: 'var(--b)', tags: 'norte orientacion',
  render(el) {
    el.innerHTML = `<div class="card" style="text-align:center"><button class="btn" id="st" style="width:100%">Activar brújula</button>
      <div style="position:relative;width:min(80vw,300px);margin:16px auto">
      <div style="position:absolute;left:50%;top:-6px;transform:translateX(-50%);width:0;height:0;border:11px solid transparent;border-top:20px solid var(--y);z-index:1" aria-hidden="true"></div>
      <svg id="dial" viewBox="0 0 200 200" style="width:100%;display:block;transition:transform .15s">
        <circle cx="100" cy="100" r="94" fill="var(--card2)" stroke="var(--line)" stroke-width="3"/>
        ${Array.from({ length: 36 }, (_, i) => `<line x1="100" y1="10" x2="100" y2="${i % 9 === 0 ? 24 : 17}" stroke="var(--mute)" stroke-width="${i % 9 === 0 ? 3 : 1.5}" transform="rotate(${i * 10} 100 100)"/>`).join('')}
        <text x="100" y="44" text-anchor="middle" font-size="20" font-weight="800" fill="#ef4444">N</text><text x="160" y="107" text-anchor="middle" font-size="16" fill="var(--ink)">E</text>
        <text x="100" y="170" text-anchor="middle" font-size="16" fill="var(--ink)">S</text><text x="40" y="107" text-anchor="middle" font-size="16" fill="var(--ink)">O</text>
      </svg></div>
      <div class="big" id="hd">—</div><p class="mute">Alejalo de metales e imanes. Si marca raro, mové el celular haciendo un 8.</p></div>`;
    const card = h => ['Norte', 'Noreste', 'Este', 'Sureste', 'Sur', 'Suroeste', 'Oeste', 'Noroeste'][Math.round(h / 45) % 8];
    const on = e => {
      let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute && e.alpha != null ? 360 - e.alpha : null);
      if (h == null) { $('#hd', el).textContent = 'Sin brújula'; return; }
      $('#dial', el).style.transform = `rotate(${-h}deg)`; $('#hd', el).textContent = Math.round(h) + '° ' + card(h);
    };
    $('#st', el).onclick = async () => { try { await needMotionPerm(); window.addEventListener('deviceorientationabsolute', on); window.addEventListener('deviceorientation', on); $('#st', el).hidden = true; } catch { toast('Necesito permiso de movimiento'); } };
    return () => { window.removeEventListener('deviceorientation', on); window.removeEventListener('deviceorientationabsolute', on); };
  }
});

/* =================== AJUSTES Y AYUDA =================== */
tool({
  id: 'ajustes', group: 'Ajustes', name: 'Respaldo y ayuda', desc: 'Guardá una copia de tus datos, cómo instalar', icon: 'gear', color: 'var(--mute)', tags: 'backup copia seguridad instalar ayuda',
  render(el) {
    const keys = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('kit:')) o[k] = localStorage.getItem(k); } } catch {} return o; };
    const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    el.innerHTML = `${standalone ? '' : `<div class="card" style="border:2px solid var(--y)"><h2>Instalala en tu iPhone</h2><ol style="margin:0;padding-left:20px;line-height:1.8"><li>Abrí esta página en <b>Safari</b>.</li><li>Tocá el botón <b>Compartir</b> (cuadrado con flecha).</li><li>Elegí <b>Agregar a inicio</b> y después <b>Agregar</b>.</li><li>Abrila desde el ícono: ya anda sin internet.</li></ol></div>`}
      <div class="card"><h2>Respaldo</h2><p class="mute">Tus notas, gastos, listas y registros viven solo en este celular. Guardá una copia de vez en cuando.</p>
      <div class="row"><button class="btn" id="exp">Guardar copia</button><button class="btn alt" id="cpb">Copiar como texto</button></div>
      <p class="mute" id="lastbk"></p>
      <h2 style="margin-top:16px">Recuperar</h2><div class="row">${'<label class="btn alt filebtn">Desde archivo<input type="file" accept=".json,application/json,text/plain"></label>'}</div>
      <textarea id="imp" placeholder="…o pegá acá la copia en texto" style="margin-top:8px;min-height:80px"></textarea><button class="btn alt" id="doimp" style="margin-top:8px">Recuperar desde el texto</button></div>
      <div class="card"><h2>Truco para abrirla más rápido</h2><p class="mute" style="margin:0">Mantené apretado el ícono de Kit y arrastralo a la barra de abajo de tu pantalla de inicio (el dock). Así la tenés siempre a un toque, en cualquier página.</p></div>
      <div class="card"><h2>Ordenar el inicio</h2><p class="mute" style="margin-top:0">Abrí cualquier herramienta y tocá la ★ de arriba para fijarla en Favoritas.</p><button class="btn alt sm" id="clrrec">Borrar “Últimas usadas”</button></div>
      <p class="mute" style="text-align:center">Kit v1</p>`;
    const dump = () => JSON.stringify({ app: 'kit', v: 1, at: new Date().toISOString(), data: keys() });
    const lb = get('lastbackup', null); $('#lastbk', el).textContent = lb ? 'Última copia: ' + new Date(lb).toLocaleDateString('es-AR') : 'Nunca guardaste una copia.';
    $('#exp', el).onclick = async () => { await K.save(new Blob([dump()], { type: 'application/json' }), 'kit-respaldo-' + K.today() + '.json'); set('lastbackup', Date.now()); };
    $('#cpb', el).onclick = () => { copy(dump()); set('lastbackup', Date.now()); };
    const restore = txt => {
      try { const o = JSON.parse(txt); if (o.app !== 'kit' || !o.data) throw 0; K.confirm('Esto reemplaza tus datos actuales por los de la copia. ¿Seguir?', () => { Object.entries(o.data).forEach(([k, v]) => localStorage.setItem(k, v)); toast('Listo, datos recuperados'); setTimeout(() => location.reload(), 800); }); }
      catch { toast('Eso no parece una copia de Kit'); }
    };
    $('input[type=file]', el).onchange = async e => { const f = e.target.files[0]; if (f) restore(await f.text()); };
    $('#doimp', el).onclick = () => restore($('#imp', el).value.trim());
    $('#clrrec', el).onclick = () => { set('recent', []); toast('Listo'); };
  }
});
})();
