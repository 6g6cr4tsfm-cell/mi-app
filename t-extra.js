/* Kit — extras: moneda de viaje, dividir cuenta, escáner, evento al calendario */
(() => {
const { $, $$, esc, get, set, toast, seg, tool, numIn, fmt, money, today, uid, save, load } = K;

/* =================== MONEDA DE VIAJE =================== */
const CUR = [['ILS', 'Shekel', '₪'], ['EUR', 'Euro', '€'], ['BRL', 'Real', 'R$'], ['UYU', 'Peso uruguayo', '$U'], ['CLP', 'Peso chileno', 'CLP'], ['GBP', 'Libra', '£'], ['MXN', 'Peso mexicano', 'MXN']];
async function fetchFx() {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: ctl.signal }).then(r => r.json());
    if (r.result !== 'success') throw new Error('fx');
    const data = { at: Date.now(), rates: r.rates }; set('fx', data); return data;
  } finally { clearTimeout(t); }
}
tool({
  id: 'viaje', group: 'Plata', name: 'Moneda de viaje', desc: 'Shekels, euros y más, a dólares y pesos', icon: 'travel', color: 'var(--b)', tags: 'shekel shekels israel ils euro real viaje exterior cambio moneda',
  render(el) {
    let cur = get('fxcur', 'ILS'), dir = get('fxdir', 'x2u');
    el.innerHTML = `<div id="cur"></div><div id="dir"></div>
      <div class="card"><label for="amt" id="lab"></label><input id="amt" inputmode="decimal" placeholder="100" style="font-size:22px">
      <div class="big" id="res">—</div><p class="mute" id="ars"></p>
      <div class="row"><div><label for="cas">Pesos con dólar</label><select id="cas"></select></div></div></div>
      <div class="card"><h2>Tabla rápida</h2><div class="list" id="tab"></div></div>
      <div class="card"><p class="mute" id="when"></p><button class="btn alt sm" id="upd">Actualizar cotización</button>
      <details style="margin-top:8px"><summary class="mute">Usar mi propia cotización</summary><label for="man" id="manl"></label><input id="man" inputmode="decimal" placeholder="Ej: 3,6"></details></div>`;
    let fx = get('fx', null);
    const sym = () => CUR.find(c => c[0] === cur)[2];
    const rate = () => numIn($('#man', el).value) || (fx && fx.rates[cur]) || 0; // unidades por 1 USD
    const dolarAR = () => { const d = get('dolar', null), k = $('#cas', el).value; return d && d.rates[k] ? +d.rates[k].venta : 0; };
    const fillCas = () => {
      const d = get('dolar', null); const NAMES = { oficial: 'Oficial', blue: 'Blue', bolsa: 'MEP', tarjeta: 'Tarjeta', cripto: 'Cripto' };
      const opts = d ? Object.keys(d.rates).filter(k => NAMES[k]) : [];
      $('#cas', el).innerHTML = opts.length ? opts.map(k => `<option value="${k}">${NAMES[k]}</option>`).join('') : '<option value="">Abrí "Plata" con internet</option>';
      const pv = get('fxcas', 'bolsa'); if (opts.includes(pv)) $('#cas', el).value = pv;
    };
    const calc = () => {
      set('fxcas', $('#cas', el).value);
      const r = rate(), a = numIn($('#amt', el).value), ar = dolarAR();
      $('#lab', el).textContent = dir === 'x2u' ? `Precio en ${CUR.find(c => c[0] === cur)[1].toLowerCase()} (${sym()})` : 'Dólares que tenés';
      $('#manl', el).textContent = `1 dólar = ¿cuántos ${sym()}?`;
      if (!r) { $('#res', el).textContent = '—'; $('#ars', el).textContent = 'Sin cotización: conectate y tocá Actualizar, o poné la tuya abajo.'; $('#tab', el).innerHTML = ''; return; }
      if (a) {
        const usd = dir === 'x2u' ? a / r : a, loc = dir === 'x2u' ? a : a * r;
        $('#res', el).textContent = dir === 'x2u' ? 'US$ ' + fmt(usd, 2) : sym() + ' ' + fmt(loc, 2);
        $('#ars', el).textContent = ar ? `≈ ${money(Math.round(usd * ar))} pesos` : '';
      } else { $('#res', el).textContent = '—'; $('#ars', el).textContent = ''; }
      const steps = cur === 'CLP' || cur === 'UYU' ? [500, 1000, 5000, 10000, 50000] : [5, 10, 20, 50, 100, 200, 500];
      $('#tab', el).innerHTML = steps.map(s => `<div class="item"><div><b>${sym()} ${fmt(s, 0)}</b></div><div style="flex:0 0 auto;text-align:right">US$ ${fmt(s / r, 2)}${ar ? `<br><span class="mute">${money(Math.round(s / r * ar))}</span>` : ''}</div></div>`).join('');
    };
    const when = () => {
      if (!fx) { $('#when', el).textContent = 'Todavía sin cotización guardada.'; return; }
      const m = Math.round((Date.now() - fx.at) / 60000);
      $('#when', el).textContent = `1 US$ = ${fmt(fx.rates[cur], 3)} ${sym()} · actualizado ${m < 2 ? 'recién' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : 'hace ' + Math.round(m / 1440) + ' días'}`;
    };
    seg($('#cur', el), CUR.map(c => [c[0], c[2] + ' ' + c[1]]), cur, v => { cur = v; set('fxcur', v); when(); calc(); });
    seg($('#dir', el), [['x2u', 'Moneda → dólares'], ['u2x', 'Dólares → moneda']], dir, v => { dir = v; set('fxdir', v); calc(); });
    el.oninput = calc; $('#cas', el).onchange = calc;
    const upd = async () => {
      const b = $('#upd', el); b.disabled = true;
      try { fx = await fetchFx(); if (!get('dolar', null) && K.fetchRates) await K.fetchRates().catch(() => {}); }
      catch { if (el.isConnected) toast(navigator.onLine ? 'No pude actualizar, probá en un rato' : 'Sin internet: uso la última cotización'); }
      if (!el.isConnected) return; b.disabled = false; fillCas(); when(); calc();
    };
    $('#upd', el).onclick = upd;
    fillCas(); when(); calc();
    if ((!fx || Date.now() - fx.at > 6 * 3600e3) && navigator.onLine) upd();
    setTimeout(() => $('#amt', el)?.focus(), 80);
  }
});

/* =================== DIVIDIR CUENTA (acceso directo) =================== */
tool({
  id: 'dividir', group: 'Plata', name: 'Dividir cuenta', desc: 'Partes iguales o quién le paga a quién', icon: 'split', color: 'var(--g)', tags: 'dividir cuenta propina amigos restaurante pagar deber',
  render(el) { K.dividir(el); }
});

/* =================== ESCÁNER =================== */
const loadImg = file => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
function process(img, rot, mode) {
  const MAX = 1800; let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, MAX / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
  const sw = rot % 180 ? h : w, sh = rot % 180 ? w : h;
  const c = document.createElement('canvas'); c.width = sw; c.height = sh; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, sw, sh);
  x.translate(sw / 2, sh / 2); x.rotate(rot * Math.PI / 180); x.drawImage(img, -w / 2, -h / 2, w, h); x.setTransform(1, 0, 0, 1, 0, 0);
  if (mode !== 'orig') {
    // fondo (el papel con sus sombras): achico, me quedo con lo más claro de cada zona y lo vuelvo a agrandar
    const bw = Math.max(8, Math.round(sw / 24)), bh = Math.max(8, Math.round(sh / 24));
    const s = document.createElement('canvas'); s.width = bw; s.height = bh; const sx = s.getContext('2d'); sx.drawImage(c, 0, 0, bw, bh);
    const sd = sx.getImageData(0, 0, bw, bh), g = new Float32Array(bw * bh);
    for (let i = 0; i < g.length; i++) g[i] = Math.max(sd.data[i * 4], sd.data[i * 4 + 1], sd.data[i * 4 + 2]);
    for (let pass = 0; pass < 2; pass++) { const o = g.slice(); for (let y = 0; y < bh; y++) for (let xx = 0; xx < bw; xx++) { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, x2 = xx + dx; if (yy >= 0 && yy < bh && x2 >= 0 && x2 < bw) m = Math.max(m, o[yy * bw + x2]); } g[y * bw + xx] = m; } }
    for (let i = 0; i < g.length; i++) { sd.data[i * 4] = sd.data[i * 4 + 1] = sd.data[i * 4 + 2] = g[i]; sd.data[i * 4 + 3] = 255; }
    sx.putImageData(sd, 0, 0);
    const b = document.createElement('canvas'); b.width = sw; b.height = sh; const bx = b.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(s, 0, 0, sw, sh);
    const bg = bx.getImageData(0, 0, sw, sh).data, im = x.getImageData(0, 0, sw, sh), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const f = 255 / Math.max(bg[i], 40);
      if (mode === 'doc') {
        let v = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) * f; v = (v - 70) / (230 - 70); v = v < 0 ? 0 : v > 1 ? 1 : Math.pow(v, 1.5);
        d[i] = d[i + 1] = d[i + 2] = v * 255;
      } else for (let j = 0; j < 3; j++) { let v = d[i + j] * f; v = (v - 25) / (240 - 25) * 255; d[i + j] = v < 0 ? 0 : v > 255 ? 255 : v; }
    }
    x.putImageData(im, 0, 0);
  }
  return c.toDataURL('image/jpeg', mode === 'doc' ? 0.8 : 0.85);
}
tool({
  id: 'escaner', group: 'Documentos', name: 'Escáner', desc: 'Hojas o DNI frente y dorso a PDF, con el peso que te pidan', icon: 'scan', color: 'var(--b)', tags: 'escanear scanner documento hoja pdf camara foto dni recibo tramite liviano peso mb',
  render(el) {
    let pages = [], mode = get('scanmode', 'doc'), kind = get('scankind', 'hojas'), dni = { f: null, d: null }, limit = get('scanlim', 0);
    el.innerHTML = `<div id="kind"></div><div id="body"></div>
      <div class="card"><label for="lim">Peso máximo del PDF</label><select id="lim"><option value="0">Sin límite (mejor calidad)</option><option value="2000">Menos de 2 MB</option><option value="1000">Menos de 1 MB</option><option value="500">Menos de 500 KB</option><option value="250">Menos de 250 KB</option></select>
      <p class="mute" style="margin:8px 0 0">Muchas páginas de trámites piden archivos chicos. Elegí el límite y lo achico solo.</p></div>
      <button class="btn" id="mk" style="width:100%" disabled>Crear PDF</button><p class="mute" id="sz" style="text-align:center;margin-top:8px"></p>`;
    $('#lim', el).value = String(limit); $('#lim', el).onchange = e => { limit = +e.target.value; set('scanlim', limit); };
    const redo = p => { p.out = process(p.img, p.rot, mode); };
    const ready = () => kind === 'dni' ? !!(dni.f && dni.d) : pages.length > 0;
    const paintBtn = () => { $('#mk', el).disabled = !ready(); $('#mk', el).textContent = kind === 'dni' ? 'Crear PDF del DNI' : pages.length ? `Crear PDF (${pages.length} pág.)` : 'Crear PDF'; };
    const hojas = b => {
      b.innerHTML = `<div class="card"><p class="mute" style="margin-top:0">Apoyá la hoja sobre algo oscuro y sacá la foto de frente, bien encuadrada. Podés sumar varias páginas.</p>
        <div class="row"><label class="btn filebtn">Sacar foto<input type="file" accept="image/*" capture="environment" id="cam"></label>
        <label class="btn alt filebtn">Elegir de fotos<input type="file" accept="image/*" multiple id="gal"></label></div></div>
        <div id="mode"></div><div class="scanpages" id="pp"></div><p class="empty" id="none">Todavía no hay páginas.</p>`;
      const paint = () => {
        $('#none', b).hidden = !!pages.length; paintBtn();
        $('#pp', b).innerHTML = pages.map((p, i) => `<figure><img src="${p.out}" alt="Página ${i + 1}"><figcaption><button data-a="rot" data-i="${i}" aria-label="Girar">↻</button>${i ? `<button data-a="up" data-i="${i}" aria-label="Mover antes">←</button>` : ''}<button data-a="del" data-i="${i}" aria-label="Borrar">✕</button></figcaption></figure>`).join('');
      };
      const add = async files => { for (const f of files) { try { const img = await loadImg(f); const p = { img, rot: 0 }; redo(p); pages.push(p); } catch { toast('No pude abrir una foto'); } } paint(); };
      seg($('#mode', b), [['doc', 'Documento (B/N)'], ['color', 'Color'], ['orig', 'Original']], mode, v => { mode = v; set('scanmode', v); pages.forEach(redo); paint(); });
      $('#cam', b).onchange = e => { add([...e.target.files]); e.target.value = ''; };
      $('#gal', b).onchange = e => { add([...e.target.files]); e.target.value = ''; };
      $('#pp', b).onclick = e => { const x = e.target.closest('[data-a]'); if (!x) return; const i = +x.dataset.i;
        if (x.dataset.a === 'rot') { pages[i].rot = (pages[i].rot + 90) % 360; redo(pages[i]); }
        if (x.dataset.a === 'up') [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]];
        if (x.dataset.a === 'del') pages.splice(i, 1); paint(); };
      paint();
    };
    const dniUI = b => {
      const slot = (k, t) => `<div class="card" style="text-align:center"><h2>${t}</h2>${dni[k] ? `<img src="${dni[k].out}" style="width:100%;border-radius:12px;background:#fff" alt="${t}"><div class="row" style="margin-top:8px"><button class="btn alt sm" data-r="${k}">Girar</button><label class="btn alt sm filebtn">Otra foto<input type="file" accept="image/*" capture="environment" data-k="${k}"></label></div>`
        : `<label class="btn filebtn">Sacar foto del ${t.toLowerCase()}<input type="file" accept="image/*" capture="environment" data-k="${k}"></label><label class="btn alt filebtn" style="margin-top:8px">Elegir de fotos<input type="file" accept="image/*" data-k="${k}"></label>`}</div>`;
      const paint = () => { b.innerHTML = `<p class="mute" style="margin:0 2px 12px">Sacá una foto de cada lado, de cerca y sobre algo oscuro. Te armo una hoja A4 con los dos lados en tamaño real, como piden en los trámites.</p>${slot('f', 'Frente')}${slot('d', 'Dorso')}`; paintBtn();
        $$('input[type=file]', b).forEach(inp => inp.onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const img = await loadImg(f); const p = { img, rot: 0 }; p.out = process(img, 0, 'color'); dni[inp.dataset.k] = p; } catch { toast('No pude abrir la foto'); } paint(); });
        $$('[data-r]', b).forEach(x => x.onclick = () => { const p = dni[x.dataset.r]; p.rot = (p.rot + 90) % 360; p.out = process(p.img, p.rot, 'color'); paint(); }); };
      paint();
    };
    const pick = v => { kind = v; set('scankind', v); (v === 'dni' ? dniUI : hojas)(K.fresh($('#body', el))); paintBtn(); };
    seg($('#kind', el), [['hojas', 'Hojas'], ['dni', 'DNI frente y dorso']], kind, pick); pick(kind);
    const reenc = (src, scale, q) => new Promise(ok => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = Math.max(200, Math.round(i.width * scale)); c.height = Math.max(200, Math.round(i.height * scale)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; i.src = src; });
    const build = async (scale, q) => {
      await load('lib/pdf-lib.min.js'); const doc = await PDFLib.PDFDocument.create(); const emb = async src => doc.embedJpg(await fetch(await reenc(src, scale, q)).then(r => r.arrayBuffer()));
      if (kind === 'dni') {
        const pg = doc.addPage([595.28, 841.89]), W = 85.6 / 25.4 * 72;
        let y = 841.89 - 90; for (const k of ['f', 'd']) { const j = await emb(dni[k].out); const h = W * j.height / j.width; y -= h; pg.drawImage(j, { x: (595.28 - W) / 2, y, width: W, height: h }); y -= 40; }
      } else for (const p of pages) { const j = await emb(p.out); const W = 595.28, H = W * j.height / j.width; doc.addPage([W, H]).drawImage(j, { x: 0, y: 0, width: W, height: H }); }
      return new Blob([await doc.save()], { type: 'application/pdf' });
    };
    $('#mk', el).onclick = async () => {
      const b = $('#mk', el); b.disabled = true; b.textContent = 'Armando…'; $('#sz', el).textContent = '';
      try {
        const tries = [[1, .85], [.8, .72], [.65, .62], [.5, .55], [.4, .5], [.32, .45], [.25, .4]];
        let blob; for (const [s, q] of tries) { blob = await build(s, q); if (!limit || blob.size <= limit * 1024) break; }
        const kb = Math.round(blob.size / 1024);
        $('#sz', el).textContent = `Pesa ${kb > 1024 ? fmt(kb / 1024, 1) + ' MB' : kb + ' KB'}` + (limit && blob.size > limit * 1024 ? ' (no llegué al límite: probá con menos páginas)' : '');
        await save(blob, kind === 'dni' ? `DNI ${today()}.pdf` : `Escaneo ${today()}.pdf`);
      } catch (e) { toast('No pude crear el PDF'); console.error(e); }
      if (el.isConnected) paintBtn();
    };
  }
});

/* =================== EVENTO AL CALENDARIO =================== */
const pad = n => String(n).padStart(2, '0');
const icsDate = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';
const icsDay = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
const icsTxt = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function buildICS(e) {
  const [Y, M, D] = e.date.split('-').map(Number), [h, m] = (e.time || '09:00').split(':').map(Number);
  const start = new Date(Y, M - 1, D, h, m), now = new Date();
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kit//ES', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:' + uid() + '@kit',
    'DTSTAMP:' + now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'SUMMARY:' + icsTxt(e.title || 'Recordatorio')];
  if (e.dur === 'all') { const n = new Date(Y, M - 1, D + 1); L.push('DTSTART;VALUE=DATE:' + icsDay(start), 'DTEND;VALUE=DATE:' + icsDay(n)); }
  else { L.push('DTSTART:' + icsDate(start), 'DTEND:' + icsDate(new Date(start.getTime() + (+e.dur || 30) * 60000))); }
  if (e.notes) L.push('DESCRIPTION:' + icsTxt(e.notes));
  if (e.rep) L.push('RRULE:FREQ=' + e.rep);
  if (e.alarm !== '') L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsTxt(e.title || 'Recordatorio'), 'TRIGGER:' + (e.alarm === '0' ? 'PT0M' : '-PT' + e.alarm + 'M'), 'END:VALARM');
  L.push('END:VEVENT', 'END:VCALENDAR');
  return L.join('\r\n');
}
tool({
  id: 'evento', group: 'Organizarme', name: 'Al calendario', desc: 'Armá un evento con aviso y mandalo al calendario del iPhone', icon: 'cal', color: 'var(--p)', tags: 'calendario evento recordatorio agenda aviso alarma turno',
  render(el) {
    const nextHour = () => { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); return d; };
    const d0 = nextHour();
    el.innerHTML = `<div class="card"><label for="ti">¿Qué?</label><input id="ti" placeholder="Ej: Turno dentista" autocomplete="off">
      <div class="row" id="quick" style="margin-top:10px"></div>
      <div class="row"><div><label for="da">Día</label><input id="da" type="date"></div><div><label for="ho">Hora</label><input id="ho" type="time"></div></div>
      <div class="row"><div><label for="du">Duración</label><select id="du"><option value="30">30 min</option><option value="60">1 hora</option><option value="120">2 horas</option><option value="all">Todo el día</option></select></div>
      <div><label for="al">Aviso</label><select id="al"><option value="0">En el momento</option><option value="10">10 min antes</option><option value="60">1 hora antes</option><option value="1440">1 día antes</option><option value="">Sin aviso</option></select></div></div>
      <div class="row"><div><label for="re">Repetir</label><select id="re"><option value="">No</option><option value="DAILY">Todos los días</option><option value="WEEKLY">Cada semana</option><option value="MONTHLY">Cada mes</option><option value="YEARLY">Cada año</option></select></div></div>
      <label for="no">Notas (opcional)</label><input id="no" autocomplete="off">
      <div class="row" style="margin-top:14px"><button class="btn" id="go">Agregar al calendario</button></div>
      <button class="btn alt sm" id="sh" style="margin-top:8px;width:100%">¿No se abrió? Compartir como archivo</button></div>
      <div class="card" id="hist"></div>`;
    $('#da', el).value = d0.getFullYear() + '-' + pad(d0.getMonth() + 1) + '-' + pad(d0.getDate()); $('#ho', el).value = pad(d0.getHours()) + ':00';
    $('#al', el).value = get('evalarm', '10'); $('#du', el).value = get('evdur', '60');
    const setDT = (d, hh) => { $('#da', el).value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); $('#ho', el).value = hh; };
    const Q = [['En 1 hora', () => { const d = new Date(Date.now() + 3600e3); setDT(d, pad(d.getHours()) + ':' + pad(d.getMinutes())); }],
      ['Hoy 21:00', () => setDT(new Date(), '21:00')], ['Mañana 9:00', () => { const d = new Date(); d.setDate(d.getDate() + 1); setDT(d, '09:00'); }],
      ['Sábado 11:00', () => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); setDT(d, '11:00'); }]];
    $('#quick', el).innerHTML = Q.map((q, i) => `<button class="btn alt sm" data-q="${i}" style="flex:1 0 auto">${q[0]}</button>`).join('');
    $('#quick', el).onclick = e => { const b = e.target.closest('[data-q]'); if (b) Q[+b.dataset.q][1](); };
    const read = () => ({ title: $('#ti', el).value.trim(), date: $('#da', el).value, time: $('#ho', el).value, dur: $('#du', el).value, alarm: $('#al', el).value, rep: $('#re', el).value, notes: $('#no', el).value.trim() });
    const remember = e => { set('evalarm', e.alarm); set('evdur', e.dur); const h = get('evhist', []).filter(x => x.title !== e.title); h.unshift({ title: e.title, dur: e.dur, alarm: e.alarm, rep: e.rep, notes: e.notes }); set('evhist', h.slice(0, 6)); paintHist(); };
    const paintHist = () => {
      const h = get('evhist', []);
      $('#hist', el).innerHTML = h.length ? `<h2>Para repetir rápido</h2><div class="list">${h.map((x, i) => `<button class="item" data-h="${i}" style="border:0;text-align:left;cursor:pointer;color:inherit"><div><b>${esc(x.title || 'Recordatorio')}</b></div><span class="mute">Usar</span></button>`).join('')}</div>` : '<p class="mute" style="margin:0">Los eventos que crees quedan acá para volver a usarlos con un toque.</p>';
    };
    $('#hist', el).onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; const x = get('evhist', [])[+b.dataset.h]; $('#ti', el).value = x.title; $('#du', el).value = x.dur; $('#al', el).value = x.alarm; $('#re', el).value = x.rep || ''; $('#no', el).value = x.notes || ''; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const ok = () => { const e = read(); if (!e.title) { toast('Poné qué es'); $('#ti', el).focus(); return null; } if (!e.date) { toast('Elegí el día'); return null; } return e; };
    $('#go', el).onclick = () => {
      const e = ok(); if (!e) return; remember(e);
      const url = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(buildICS(e));
      const w = window.open(url, '_blank'); if (!w) location.href = url;
    };
    $('#sh', el).onclick = () => { const e = ok(); if (!e) return; remember(e); save(new Blob([buildICS(e)], { type: 'text/calendar' }), (e.title || 'evento').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40) + '.ics'); };
    paintHist();
  }
});
})();
