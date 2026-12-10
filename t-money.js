/* Kit — plata y números: plata, horas que cuesta, gastos, calculadora, conversor */
(() => {
const { $, $$, esc, get, set, toast, copy, seg, tool, numIn, fmt, money, uid, today } = K;

/* =================== PLATA =================== */
tool({
  id: 'plata', group: 'Plata', name: 'Dólar y cuotas', desc: 'Dólar hoy, ¿cuotas o contado?, descuentos', icon: 'money', color: 'var(--g)', tags: 'dolar blue mep cuotas dividir propina descuento porcentaje',
  render(el) {
    el.innerHTML = `<div id="tabs"></div><div id="body"></div>`;
    const body = $('#body', el);
    const m = { dolar: dolar, cuotas: cuotas, pct: pct };
    const pick = k => { set('platatab', k); m[k](K.fresh(body)); };
    let cur = get('platatab', 'dolar'); if (!m[cur]) cur = 'dolar';
    seg($('#tabs', el), [['dolar', 'Dólar'], ['cuotas', 'Cuotas'], ['pct', 'Descuentos y %']], cur, pick); pick(cur);
  }
});

const RATES_KEY = 'dolar';
async function fetchRates() {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
  try {
    const [d, o] = await Promise.all([
      fetch('https://dolarapi.com/v1/dolares', { signal: ctl.signal }).then(r => r.json()),
      fetch('https://dolarapi.com/v1/cotizaciones', { signal: ctl.signal }).then(r => r.json()).catch(() => [])
    ]);
    const rates = {};
    d.forEach(x => { rates[x.casa] = { nombre: x.nombre, compra: x.compra, venta: x.venta }; });
    (o || []).filter(x => x.moneda !== 'USD').forEach(x => { rates['m_' + x.moneda] = { nombre: x.nombre, compra: x.compra, venta: x.venta }; });
    const data = { at: Date.now(), rates }; set(RATES_KEY, data); return data;
  } finally { clearTimeout(t); }
}
function dolar(el) {
  el.innerHTML = `<div class="card"><div class="row" style="align-items:center"><h2 style="margin:0">Cotizaciones</h2><button class="btn alt sm" id="upd" style="flex:0 0 auto">Actualizar</button></div>
    <p class="mute" id="when"></p><div class="list" id="rl"></div></div>
    <div class="card"><h2>Convertir</h2>
    <label for="amt">Monto</label><input id="amt" inputmode="decimal" placeholder="100">
    <div class="row"><div><label for="dir">De</label><select id="dir"><option value="u2p">Dólares/moneda → Pesos</option><option value="p2u">Pesos → Dólares/moneda</option></select></div>
    <div><label for="cas">Tipo</label><select id="cas"></select></div></div>
    <div class="big" id="res">—</div><p class="mute" id="resd"></p>
    <details style="margin-top:8px"><summary class="mute">Usar mi propia cotización</summary><label for="man">Valor de 1 unidad en pesos</label><input id="man" inputmode="decimal" placeholder="Ej: 1250"></details></div>`;
  const NAMES = { oficial: 'Oficial', blue: 'Blue', bolsa: 'MEP', contadoconliqui: 'CCL', tarjeta: 'Tarjeta', mayorista: 'Mayorista', cripto: 'Cripto' };
  let data = get(RATES_KEY, null);
  const paint = () => {
    if (!data) { $('#when', el).textContent = 'Sin datos todavía. Conectate a internet y tocá Actualizar.'; $('#rl', el).innerHTML = ''; return; }
    const mins = Math.round((Date.now() - data.at) / 60000);
    $('#when', el).textContent = mins < 2 ? 'Actualizado recién' : `Actualizado hace ${mins < 60 ? mins + ' min' : mins < 1440 ? Math.round(mins / 60) + ' h' : Math.round(mins / 1440) + ' días'}`;
    $('#rl', el).innerHTML = Object.entries(data.rates).map(([k, r]) => `<div class="item"><div><b>${esc(NAMES[k] || r.nombre)}</b></div><div class="mute" style="flex:0 0 auto;text-align:right">Compra ${money(+r.compra)}<br><b style="color:var(--ink)">Venta ${money(+r.venta)}</b></div></div>`).join('');
    const sel = $('#cas', el); const prev = sel.value || get('dolarcas', 'blue');
    sel.innerHTML = Object.entries(data.rates).map(([k, r]) => `<option value="${esc(k)}">${esc(NAMES[k] || r.nombre)}</option>`).join('');
    if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
    calc();
  };
  const calc = () => {
    const a = numIn($('#amt', el).value); const man = numIn($('#man', el).value); const dir = $('#dir', el).value; const k = $('#cas', el).value;
    set('dolarcas', k); set('dolardir', dir);
    let r = man || (data && data.rates[k] && (dir === 'u2p' ? +data.rates[k].compra || +data.rates[k].venta : +data.rates[k].venta));
    if (!a || !r) { $('#res', el).textContent = '—'; $('#resd', el).textContent = ''; return; }
    const out = dir === 'u2p' ? a * r : a / r;
    $('#res', el).textContent = dir === 'u2p' ? money(out) : fmt(out, 2);
    $('#resd', el).textContent = `Cotización usada: ${money(r)} (${dir === 'u2p' ? 'compra: lo que te dan al vender' : 'venta: lo que pagás al comprar'})`;
  };
  $('#dir', el).value = get('dolardir', 'u2p');
  el.oninput = calc; $('#cas', el).onchange = calc; $('#dir', el).onchange = calc;
  const upd = async () => {
    $('#upd', el).disabled = true; $('#upd', el).textContent = '…';
    try { data = await fetchRates(); if (el.isConnected) paint(); } catch { if (el.isConnected) toast(navigator.onLine ? 'No pude actualizar, probá en un rato' : 'Sin internet: uso la última cotización'); }
    if (!el.isConnected) return;
    $('#upd', el).disabled = false; $('#upd', el).textContent = 'Actualizar';
  };
  $('#upd', el).onclick = upd; paint();
  if (!data || Date.now() - data.at > 30 * 60000) if (navigator.onLine) upd();
}

function dividir(el) {
  el.innerHTML = `<div id="m"></div><div id="b"></div>`;
  const simple = b => {
    b.innerHTML = `<div class="card"><label for="tot">Total de la cuenta</label><input id="tot" inputmode="decimal" placeholder="45000">
      <div class="row"><div><label for="ppl">Personas</label><input id="ppl" type="number" inputmode="numeric" value="${get('divppl', 2)}" min="1"></div>
      <div><label for="tip">Propina %</label><input id="tip" inputmode="decimal" value="${get('divtip', 10)}"></div></div>
      <p class="mute" style="margin-top:12px">Cada uno pone</p><div class="big" id="each">—</div><p class="mute" id="det"></p></div>`;
    b.oninput = () => {
      const t = numIn($('#tot', b).value), p = Math.max(1, Math.round(numIn($('#ppl', b).value))), tip = numIn($('#tip', b).value);
      set('divppl', p); set('divtip', tip);
      if (!t) { $('#each', b).textContent = '—'; $('#det', b).textContent = ''; return; }
      const total = t * (1 + tip / 100); const each = total / p;
      $('#each', b).textContent = money(Math.ceil(each));
      $('#det', b).textContent = `Total con propina: ${money(total)} · propina: ${money(total - t)}`;
    };
  };
  const uneven = b => {
    let rows = get('divrows', [{ n: '', a: '' }, { n: '', a: '' }, { n: '', a: '' }]);
    b.innerHTML = `<div class="card"><p class="mute">Anotá cuánto puso cada uno (0 si no puso nada). Te digo quién le paga a quién.</p><div id="rows" class="list"></div>
      <div class="row" style="margin-top:10px"><button class="btn alt sm" id="add">+ Persona</button><button class="btn alt sm" id="clr">Limpiar</button></div></div>
      <div class="card"><h2>Cómo se arregla</h2><div id="out"></div></div>`;
    const paint = () => {
      $('#rows', b).innerHTML = rows.map((r, i) => `<div class="row" style="align-items:center"><input data-i="${i}" data-k="n" placeholder="Nombre" value="${esc(r.n)}"><input data-i="${i}" data-k="a" placeholder="Puso $" inputmode="decimal" value="${esc(r.a)}"><button class="btn alt sm" data-del="${i}" style="flex:0 0 auto" aria-label="Quitar">✕</button></div>`).join('');
      solve();
    };
    const solve = () => {
      set('divrows', rows);
      const ppl = rows.map((r, i) => ({ n: r.n.trim() || 'Persona ' + (i + 1), a: numIn(r.a) }));
      const total = ppl.reduce((s, p) => s + p.a, 0); if (!total || ppl.length < 2) { $('#out', b).innerHTML = '<p class="mute">Completá los montos.</p>'; return; }
      const share = total / ppl.length;
      const deb = ppl.map(p => ({ n: p.n, v: p.a - share })).filter(p => p.v < -0.5).sort((x, y) => x.v - y.v);
      const cre = ppl.map(p => ({ n: p.n, v: p.a - share })).filter(p => p.v > 0.5).sort((x, y) => y.v - x.v);
      const tx = []; let i = 0, j = 0;
      while (i < deb.length && j < cre.length) { const m = Math.min(-deb[i].v, cre[j].v); tx.push(`<div class="item"><div><b>${esc(deb[i].n)}</b> le paga a <b>${esc(cre[j].n)}</b></div><b style="flex:0 0 auto">${money(Math.round(m))}</b></div>`); deb[i].v += m; cre[j].v -= m; if (Math.abs(deb[i].v) < 0.5) i++; if (cre[j].v < 0.5) j++; }
      $('#out', b).innerHTML = `<p class="mute">Total ${money(total)} · cada uno ${money(Math.round(share))}</p><div class="list">${tx.join('') || '<p class="mute">Están todos a mano.</p>'}</div>`;
    };
    b.oninput = e => { const t = e.target; if (t.dataset.i != null) { rows[t.dataset.i][t.dataset.k] = t.value; solve(); } };
    b.onclick = e => {
      const d = e.target.closest('[data-del]'); if (d) { rows.splice(+d.dataset.del, 1); paint(); }
      if (e.target.id === 'add') { rows.push({ n: '', a: '' }); paint(); }
      if (e.target.id === 'clr') { rows = rows.map(() => ({ n: '', a: '' })); paint(); }
    };
    paint();
  };
  const cur = get('divmode', 'simple');
  const pick = v => { set('divmode', v); (v === 'simple' ? simple : uneven)(K.fresh($('#b', el))); };
  seg($('#m', el), [['simple', 'Partes iguales'], ['uneven', 'Cada uno puso distinto']], cur, pick); pick(cur);
}

K.dividir = dividir; K.fetchRates = fetchRates;

function cuotas(el) {
  el.innerHTML = `<div class="card"><h2>¿Cuotas o contado?</h2>
    <label for="c">Precio de contado (con descuento si hay)</label><input id="c" inputmode="decimal" placeholder="100000">
    <div class="row"><div><label for="n">Cantidad de cuotas</label><input id="n" type="number" inputmode="numeric" value="6"></div>
    <div><label for="v">Valor de cada cuota</label><input id="v" inputmode="decimal" placeholder="18000"></div></div>
    <label for="i">Inflación mensual que esperás (%)</label><input id="i" inputmode="decimal" value="${get('infl', 2.5)}">
    <div class="big" id="ver" style="margin-top:14px">—</div><p class="mute" id="det"></p></div>`;
  el.oninput = () => {
    const c = numIn($('#c', el).value), n = Math.round(numIn($('#n', el).value)), v = numIn($('#v', el).value), i = numIn($('#i', el).value) / 100;
    set('infl', numIn($('#i', el).value));
    if (!c || !n || !v) { $('#ver', el).textContent = '—'; $('#det', el).textContent = ''; return; }
    let vp = 0; for (let k = 1; k <= n; k++) vp += v / Math.pow(1 + i, k);
    const total = v * n, rec = (total / c - 1) * 100;
    const better = vp < c;
    $('#ver', el).textContent = better ? 'Conviene en cuotas' : 'Conviene contado';
    $('#ver', el).style.color = better ? 'var(--g)' : 'var(--o)';
    $('#det', el).textContent = `Total en cuotas: ${money(total)} (${rec >= 0 ? '+' : ''}${fmt(rec, 1)}% sobre contado). Ajustado por inflación, las cuotas te cuestan hoy ${money(Math.round(vp))}: ${better ? 'ahorrás ' + money(Math.round(c - vp)) : 'pagás ' + money(Math.round(vp - c)) + ' de más'}.`;
  };
}

function pct(el) {
  el.innerHTML = `<div class="card"><h2>Descuento</h2><div class="row"><div><label for="p">Precio</label><input id="p" inputmode="decimal"></div><div><label for="d">Descuento %</label><input id="d" inputmode="decimal" placeholder="20"></div></div>
    <div class="big" id="r1">—</div><p class="mute" id="r1d"></p></div>
    <div class="card"><h2>¿Qué % es?</h2><div class="row"><div><label for="a">Parte</label><input id="a" inputmode="decimal"></div><div><label for="b">Del total</label><input id="b" inputmode="decimal"></div></div><div class="big" id="r2">—</div></div>
    <div class="card"><h2>¿Cuánto aumentó?</h2><div class="row"><div><label for="x">Antes</label><input id="x" inputmode="decimal"></div><div><label for="y">Ahora</label><input id="y" inputmode="decimal"></div></div><div class="big" id="r3">—</div></div>`;
  el.oninput = () => {
    const v = id => numIn($('#' + id, el).value);
    const p = v('p'), d = v('d'); $('#r1', el).textContent = p && d ? money(p * (1 - d / 100)) : '—'; $('#r1d', el).textContent = p && d ? 'Ahorrás ' + money(p * d / 100) : '';
    $('#r2', el).textContent = v('a') && v('b') ? fmt(v('a') / v('b') * 100, 2) + '%' : '—';
    $('#r3', el).textContent = v('x') && v('y') ? (v('y') >= v('x') ? '+' : '') + fmt((v('y') / v('x') - 1) * 100, 2) + '%' : '—';
  };
}

/* =================== ¿CUÁNTAS HORAS ME CUESTA? =================== */
tool({
  id: 'horas', group: 'Tiempo', name: '¿Cuántas horas me cuesta?', desc: 'Antes de comprar, mirá cuánto de tu tiempo vale', icon: 'hours', color: 'var(--y)', tags: 'valor hora comprar ahorro tiempo',
  render(el) {
    const cfg = get('horascfg', { mes: '', hs: 160, hora: '' });
    el.innerHTML = `<div class="card"><h2>Lo que vale tu hora</h2>
      <div class="row"><div><label for="mes">Ganás por mes</label><input id="mes" inputmode="decimal" value="${esc(cfg.mes)}" placeholder="800000"></div>
      <div><label for="hs">Horas que trabajás/mes</label><input id="hs" inputmode="numeric" value="${esc(cfg.hs)}"></div></div>
      <label for="hora">…o poné directo cuánto vale tu hora</label><input id="hora" inputmode="decimal" value="${esc(cfg.hora)}" placeholder="5000">
      <p class="mute" id="vh"></p></div>
      <div class="card"><h2>¿Lo compro?</h2>
      <div class="row"><div><label for="que">Qué es</label><input id="que" placeholder="Zapatillas"></div><div><label for="pr">Precio</label><input id="pr" inputmode="decimal"></div></div>
      <div class="big" id="res">—</div><p class="mute" id="resd"></p>
      <div class="row" id="acts" hidden><button class="btn alt" id="no">No lo compro</button><button class="btn alt" id="si">Lo compro</button></div></div>
      <div class="card"><h2>Lo que decidiste</h2><p id="saved"></p><div class="list" id="hist"></div></div>`;
    const rate = () => { const h = numIn($('#hora', el).value); if (h) return h; const m = numIn($('#mes', el).value), hs = numIn($('#hs', el).value); return m && hs ? m / hs : 0; };
    const hist = () => {
      const hs = get('horashist', []); const ahorro = hs.filter(x => !x.buy).reduce((s, x) => s + x.p, 0); const r = rate();
      $('#saved', el).innerHTML = ahorro ? `No comprando te ahorraste <b>${money(ahorro)}</b>${r ? ` = <b>${fmt(ahorro / r, 1)} horas</b> de tu vida` : ''}.` : '<span class="mute">Todavía nada.</span>';
      $('#hist', el).innerHTML = hs.slice(0, 15).map((x, i) => `<div class="item"><div>${esc(x.q || 'Algo')} · ${money(x.p)}<br><span class="mute">${x.buy ? 'Comprado' : 'No comprado'} · ${esc(x.d)}</span></div><button class="btn alt sm" data-del="${i}" aria-label="Borrar">✕</button></div>`).join('');
    };
    const calc = () => {
      set('horascfg', { mes: $('#mes', el).value, hs: $('#hs', el).value, hora: $('#hora', el).value });
      const r = rate(); $('#vh', el).textContent = r ? `Tu hora vale ${money(Math.round(r))}` : 'Completá para calcular.';
      const p = numIn($('#pr', el).value);
      if (!r || !p) { $('#res', el).textContent = '—'; $('#resd', el).textContent = ''; $('#acts', el).hidden = true; return; }
      const h = p / r; $('#res', el).textContent = h < 1 ? Math.round(h * 60) + ' minutos' : fmt(h, 1) + ' horas';
      $('#resd', el).textContent = h >= 8 ? `Son ${fmt(h / 8, 1)} días enteros de trabajo de 8 horas.` : 'de tu trabajo o estudio.';
      $('#acts', el).hidden = false;
    };
    el.oninput = calc;
    const decide = buy => { const hs = get('horashist', []); hs.unshift({ q: $('#que', el).value.trim(), p: numIn($('#pr', el).value), buy, d: today() }); set('horashist', hs.slice(0, 200)); $('#que', el).value = ''; $('#pr', el).value = ''; calc(); hist(); toast(buy ? 'Anotado' : 'Bien ahí, ahorro anotado'); };
    $('#no', el).onclick = () => decide(false); $('#si', el).onclick = () => decide(true);
    $('#hist', el).onclick = e => { const d = e.target.closest('[data-del]'); if (d) { const hs = get('horashist', []); hs.splice(+d.dataset.del, 1); set('horashist', hs); hist(); } };
    calc(); hist();
  }
});

/* =================== GASTOS =================== */
const CATS = ['Comida', 'Transporte', 'Salidas', 'Compras', 'Servicios', 'Estudio', 'Otros'];
const CCOL = ['var(--o)', 'var(--b)', 'var(--p)', 'var(--v)', 'var(--g)', 'var(--y)', 'var(--mute)'];
tool({
  id: 'gastos', group: 'Plata', name: 'Mis gastos', desc: 'Cargá en 3 segundos y mirá en qué se te va', icon: 'spend', color: 'var(--g)', tags: 'gasto presupuesto plata mes',
  render(el) {
    let cat = get('gcat', 'Comida'); const now = new Date(); let ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    el.innerHTML = `<div class="card"><div class="row" style="align-items:center"><input id="amt" inputmode="decimal" placeholder="$ monto" style="font-size:22px;font-weight:700"><button class="btn" id="add" style="flex:0 0 auto">Agregar</button></div>
      <div id="cats" style="margin-top:10px"></div><input id="note" placeholder="Nota (opcional)" style="margin-top:8px"></div>
      <div class="card"><div class="row" style="align-items:center"><button class="btn alt sm" id="pm" style="flex:0 0 auto" aria-label="Mes anterior">‹</button><h2 style="margin:0;text-align:center" id="mn"></h2><button class="btn alt sm" id="nm" style="flex:0 0 auto" aria-label="Mes siguiente">›</button></div>
      <div class="big" id="tot" style="text-align:center"></div><div id="bars"></div></div>
      <div class="card"><h2>Movimientos</h2><div class="list" id="list"></div></div>`;
    const catsEl = $('#cats', el);
    seg(catsEl, CATS.map(c => [c, c]), cat, v => { cat = v; set('gcat', v); }); catsEl.style.flexWrap = 'wrap';
    const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const paint = () => {
      const all = get('gastos', []); const mine = all.filter(g => g.d.startsWith(ym));
      const [y, m] = ym.split('-'); $('#mn', el).textContent = MES[+m - 1] + ' ' + y;
      const tot = mine.reduce((s, g) => s + g.a, 0); $('#tot', el).textContent = money(tot);
      const by = CATS.map((c, i) => ({ c, col: CCOL[i], v: mine.filter(g => g.c === c).reduce((s, g) => s + g.a, 0) })).filter(x => x.v).sort((a, b) => b.v - a.v);
      $('#bars', el).innerHTML = by.map(x => `<div style="margin:8px 0"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span>${x.c}</span><b style="flex:0 0 auto">${money(x.v)} · ${Math.round(x.v / tot * 100)}%</b></div><div style="height:8px;background:var(--card2);border-radius:9px"><div style="height:100%;width:${x.v / tot * 100}%;background:${x.col};border-radius:9px"></div></div></div>`).join('') || '<p class="empty">Sin gastos este mes.</p>';
      $('#list', el).innerHTML = mine.slice(0, 60).map(g => `<div class="item"><div><b>${money(g.a)}</b> · ${esc(g.c)}${g.n ? ' · ' + esc(g.n) : ''}<br><span class="mute">${esc(g.d.slice(8, 10) + '/' + g.d.slice(5, 7))}</span></div><button class="btn alt sm" data-del="${g.id}" aria-label="Borrar">✕</button></div>`).join('') || '<p class="empty">Nada cargado.</p>';
    };
    const add = () => {
      const a = numIn($('#amt', el).value); if (!a) return toast('Poné un monto');
      const all = get('gastos', []); all.unshift({ id: uid(), a, c: cat, n: $('#note', el).value.trim(), d: today() }); set('gastos', all);
      $('#amt', el).value = ''; $('#note', el).value = ''; ym = today().slice(0, 7); paint(); toast('Gasto agregado'); K.vibrate(20);
    };
    $('#add', el).onclick = add; $('#amt', el).onkeydown = e => { if (e.key === 'Enter') add(); };
    const shift = k => { let [y, m] = ym.split('-').map(Number); m += k; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } ym = y + '-' + String(m).padStart(2, '0'); paint(); };
    $('#pm', el).onclick = () => shift(-1); $('#nm', el).onclick = () => shift(1);
    $('#list', el).onclick = e => { const d = e.target.closest('[data-del]'); if (!d) return; const all = get('gastos', []); const i = all.findIndex(g => g.id === d.dataset.del); if (i < 0) return; const [gone] = all.splice(i, 1); set('gastos', all); paint(); K.undo('Gasto borrado', () => { const a2 = get('gastos', []); a2.splice(i, 0, gone); set('gastos', a2); paint(); }); };
    paint(); setTimeout(() => $('#amt', el).focus(), 200);
  }
});

/* =================== CALCULADORA =================== */
tool({
  id: 'calc', group: 'Rápidas', name: 'Calculadora', desc: 'Con historial que podés reusar', icon: 'calc', color: 'var(--v)', tags: 'cuenta sumar',
  render(el) {
    el.innerHTML = `<div class="card"><div id="expr" class="mute" style="min-height:24px;text-align:right;overflow-wrap:anywhere;font-size:18px"></div><div class="big" id="out" style="text-align:right">0</div>
      <div class="keys" id="keys"></div></div><div class="card"><div class="row" style="align-items:center"><h2 style="margin:0">Historial</h2><button class="btn alt sm" id="clh" style="flex:0 0 auto">Borrar</button></div><div class="list" id="hist"></div></div>`;
    const K2 = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '%', '0', ',', '='];
    $('#keys', el).innerHTML = K2.map(k => `<button class="key ${/[÷×−+=]/.test(k) ? 'op' : ''}" data-k="${k}">${k}</button>`).join('') + '<button class="key" data-k="⌫" style="grid-column:span 4">⌫ Borrar último</button>';
    let e = '';
    const evalE = s => {
      let js = s.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.');
      // "100 + 10%" = 110 (como las calculadoras del celular); "50%" solo = 0,5
      for (let i = 0; i < 10; i++) { const m = js.match(/^(.+)([+\-])\s*(\d+(?:\.\d+)?)%(.*)$/); if (!m) break; js = `((${m[1]})*(1${m[2]}${m[3]}/100))${m[4]}`; }
      js = js.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
      if (!/^[\d+\-*/(). ]*$/.test(js) || !js.trim()) return null;
      try { const v = Function('"use strict";return (' + js + ')')(); return isFinite(v) ? v : null; } catch { return null; }
    };
    const show = () => { $('#expr', el).textContent = e; const v = evalE(e); $('#out', el).textContent = v == null ? (e ? '…' : '0') : fmt(v, 8); };
    const hist = () => { $('#hist', el).innerHTML = get('calch', []).map(h => `<button class="item" style="border:0;width:100%;text-align:left;cursor:pointer" data-h="${esc(h.r)}"><div><span class="mute">${esc(h.e)} =</span> <b>${esc(h.r)}</b></div></button>`).join('') || '<p class="empty">Las cuentas que hagas aparecen acá.</p>'; };
    const press = k => {
      if (k === 'C') e = ''; else if (k === '⌫') e = e.slice(0, -1);
      else if (k === '=') { const v = evalE(e); if (v != null) { const r = fmt(v, 8); const h = get('calch', []); h.unshift({ e, r }); set('calch', h.slice(0, 30)); e = String(+v.toFixed(10)).replace('.', ','); hist(); } }
      else e += k;
      show();
    };
    $('#keys', el).onclick = ev => { const b = ev.target.closest('[data-k]'); if (b) { press(b.dataset.k); K.vibrate(8); } };
    $('#hist', el).onclick = ev => { const b = ev.target.closest('[data-h]'); if (b) { e += b.dataset.h.replace(/\./g, ''); show(); } };
    $('#clh', el).onclick = () => { set('calch', []); hist(); };
    const kb = ev => { const map = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C', '.': ',' }; const k = map[ev.key] || ev.key; if (K2.includes(k) || k === '⌫') { ev.preventDefault(); press(k); } };
    document.addEventListener('keydown', kb);
    show(); hist();
    return () => document.removeEventListener('keydown', kb);
  }
});

/* =================== CONVERSOR =================== */
const UNITS = {
  'Largo': { km: 1000, m: 1, cm: 0.01, mm: 0.001, milla: 1609.344, yarda: 0.9144, pie: 0.3048, pulgada: 0.0254 },
  'Peso': { t: 1e6, kg: 1000, g: 1, mg: 0.001, libra: 453.59237, onza: 28.349523 },
  'Temperatura': { '°C': 'c', '°F': 'f', K: 'k' },
  'Volumen': { 'm³': 1000, l: 1, ml: 0.001, galón: 3.785411784, 'taza (250 ml)': 0.25, 'cuchara (15 ml)': 0.015, 'cucharita (5 ml)': 0.005 },
  'Área': { 'km²': 1e6, ha: 1e4, 'm²': 1, 'cm²': 1e-4, 'pie²': 0.09290304, acre: 4046.8564 },
  'Velocidad': { 'km/h': 1 / 3.6, 'm/s': 1, mph: 0.44704, nudo: 0.514444 },
  'Tiempo': { año: 31536000, semana: 604800, día: 86400, hora: 3600, minuto: 60, segundo: 1 },
  'Datos': { TB: 1e12, GB: 1e9, MB: 1e6, KB: 1e3, byte: 1 },
  'Consumo': { 'km/l': 'kml', 'l/100km': 'l100', mpg: 'mpg' }
};
const special = (cat, v, from, to) => {
  if (cat === 'Temperatura') { const c = from === '°C' ? v : from === '°F' ? (v - 32) * 5 / 9 : v - 273.15; return to === '°C' ? c : to === '°F' ? c * 9 / 5 + 32 : c + 273.15; }
  if (cat === 'Consumo') { const kml = from === 'km/l' ? v : from === 'l/100km' ? 100 / v : v * 0.425144; return to === 'km/l' ? kml : to === 'l/100km' ? 100 / kml : kml / 0.425144; }
};
tool({
  id: 'conv', group: 'Rápidas', name: 'Conversor', desc: 'Largo, peso, temperatura, cocina, datos…', icon: 'conv', color: 'var(--b)', tags: 'unidades medidas convertir',
  render(el) {
    const st = get('conv', { cat: 'Largo', from: 'km', to: 'm', v: '1' });
    el.innerHTML = `<div id="cats"></div><div class="card"><input id="v" inputmode="decimal" value="${esc(st.v)}" style="font-size:22px;font-weight:700">
      <div class="row" style="margin-top:8px;align-items:center"><select id="f"></select><button class="btn alt sm" id="sw" style="flex:0 0 auto" aria-label="Invertir">⇄</button><select id="t"></select></div>
      <div class="big" id="r">—</div><button class="btn alt sm" id="cp">Copiar resultado</button></div><div class="card"><h2>Todas las equivalencias</h2><div class="list" id="all"></div></div>`;
    let cat = UNITS[st.cat] ? st.cat : 'Largo';
    const cats = $('#cats', el); seg(cats, Object.keys(UNITS).map(c => [c, c]), cat, c => { cat = c; fill(); }); cats.style.flexWrap = 'wrap';
    const conv = (v, f, t) => typeof UNITS[cat][f] === 'string' ? special(cat, v, f, t) : v * UNITS[cat][f] / UNITS[cat][t];
    const fill = (keep) => {
      const u = Object.keys(UNITS[cat]); const o = u.map(x => `<option>${esc(x)}</option>`).join('');
      $('#f', el).innerHTML = o; $('#t', el).innerHTML = o;
      $('#f', el).value = keep && u.includes(st.from) ? st.from : u[0]; $('#t', el).value = keep && u.includes(st.to) ? st.to : u[1]; calc();
    };
    const calc = () => {
      const v = numIn($('#v', el).value), f = $('#f', el).value, t = $('#t', el).value;
      set('conv', { cat, from: f, to: t, v: $('#v', el).value });
      const r = conv(v, f, t); $('#r', el).textContent = isFinite(r) ? fmt(r, 6) + ' ' + t : '—';
      $('#all', el).innerHTML = Object.keys(UNITS[cat]).filter(x => x !== f).map(x => `<div class="item"><div>${esc(x)}</div><b style="flex:0 0 auto">${fmt(conv(v, f, x), 6)}</b></div>`).join('');
    };
    el.oninput = calc; el.onchange = calc;
    $('#sw', el).onclick = () => { const f = $('#f', el).value; $('#f', el).value = $('#t', el).value; $('#t', el).value = f; calc(); };
    $('#cp', el).onclick = () => copy($('#r', el).textContent);
    fill(true);
  }
});
})();
