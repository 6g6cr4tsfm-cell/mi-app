/* Kit — Plata: quién me debe, ajustar por inflación, ¿cuál conviene? */
(() => {
const { $, $$, esc, get, set, toast, seg, tool, numIn, fmt, money, uid, today, undo } = K;

/* =================== QUIÉN ME DEBE =================== */
tool({
  id: 'deben', group: 'Plata', name: 'Quién me debe', desc: 'Anotá lo que prestaste y mandá el recordatorio por WhatsApp', icon: 'people', color: 'var(--g)', tags: 'deuda debe prestamo presté amigos cobrar recordar whatsapp',
  render(el) {
    let tab = get('debtab', 'me'), items = get('deben', []);
    el.innerHTML = `<div id="tb"></div><div class="card"><div class="row"><div><label for="w">Quién</label><input id="w" placeholder="Nombre" autocomplete="off"></div><div><label for="a">Cuánto</label><input id="a" inputmode="decimal" placeholder="$"></div></div>
      <label for="d">De qué (opcional)</label><input id="d" placeholder="Ej: la pizza del sábado" autocomplete="off"><button class="btn" id="add" style="width:100%;margin-top:12px">Anotar</button></div><div id="out"></div>`;
    const alias = () => { const d = get('datos', []); const x = d.find(i => /alias|cvu|cbu/i.test(i.k)); return x ? x.v : ''; };
    const paint = () => {
      const list = items.filter(i => i.dir === tab);
      const byP = {}; list.forEach(i => { byP[i.who] = (byP[i.who] || 0) + i.amount; });
      const total = list.reduce((s, i) => s + i.amount, 0);
      $('#out', el).innerHTML = !list.length ? `<p class="empty">${tab === 'me' ? 'Nadie te debe nada.' : 'No le debés a nadie.'}</p>` :
        `<div class="card"><p class="mute" style="margin:0">${tab === 'me' ? 'Te deben en total' : 'Debés en total'}</p><div class="big">${money(total)}</div>
        <div class="list">${Object.entries(byP).sort((a, b) => b[1] - a[1]).map(([w, v]) => `<div class="item"><div><b>${esc(w)}</b></div><b>${money(v)}</b></div>`).join('')}</div></div>
        <div class="group">${list.map(i => `<div class="rowbtn" style="cursor:default"><span class="tx"><b>${esc(i.who)} · ${money(i.amount)}</b><small>${esc(i.what || 'Sin detalle')} · ${new Date(i.date).toLocaleDateString('es-AR')}</small></span>
          ${tab === 'me' ? `<a class="btn alt sm" href="https://wa.me/?text=${encodeURIComponent(`Hola ${i.who}! Te escribo por los ${money(i.amount)}${i.what ? ' de ' + i.what : ''}. ${alias() ? 'Mi alias: ' + alias() + '. ' : ''}¡Gracias!`)}" target="_blank" rel="noopener" style="flex:0 0 auto;text-decoration:none">Recordar</a>` : ''}
          <button class="btn alt sm" data-pay="${i.id}" style="flex:0 0 auto">Pagado</button></div>`).join('')}</div>`;
    };
    seg($('#tb', el), [['me', 'Me deben'], ['yo', 'Debo']], tab, v => { tab = v; set('debtab', v); paint(); });
    $('#add', el).onclick = () => {
      const w = $('#w', el).value.trim(), a = numIn($('#a', el).value); if (!w || !a) return toast('Poné quién y cuánto');
      items.unshift({ id: uid(), who: w, amount: a, what: $('#d', el).value.trim(), date: Date.now(), dir: tab }); set('deben', items);
      $('#w', el).value = $('#a', el).value = $('#d', el).value = ''; paint(); toast('Anotado');
    };
    el.onclick = e => { const b = e.target.closest('[data-pay]'); if (!b) return; const idx = items.findIndex(i => i.id === b.dataset.pay); const [gone] = items.splice(idx, 1); set('deben', items); paint(); undo('Marcado como pagado', () => { items.splice(idx, 0, gone); set('deben', items); paint(); }); };
    paint();
  }
});

/* =================== AJUSTAR POR INFLACIÓN =================== */
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mLabel = f => { const [y, m] = f.split('-'); return MES[+m - 1] + ' ' + y; };
async function ipc() {
  const cached = get('ipc', null);
  if (cached && Date.now() - cached.at < 12 * 3600e3) return cached;
  const tryJ = async u => { const c = new AbortController(); const t = setTimeout(() => c.abort(), 7000); try { const r = await fetch(u, { signal: c.signal, cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); } finally { clearTimeout(t); } };
  for (const u of ['data/inflacion.json', 'https://api.argentinadatos.com/v1/finanzas/indices/inflacion']) {
    try { const j = await tryJ(u); const rows = (j.datos || j).filter(x => x.fecha && isFinite(x.valor)).map(x => [x.fecha.slice(0, 7), +x.valor]); if (rows.length > 12) { const d = { at: Date.now(), rows }; set('ipc', d); return d; } } catch {}
  }
  return cached;
}
tool({
  id: 'inflacion', group: 'Plata', name: 'Ajustar por inflación', desc: '¿Cuánto sería hoy lo que antes costaba X? Con datos del INDEC', icon: 'chart', color: 'var(--r)', tags: 'inflacion ipc indec precios ajustar actualizar alquiler sueldo aumento',
  render(el) {
    el.innerHTML = `<div class="card"><label for="v">Monto</label><input id="v" inputmode="decimal" placeholder="10000" style="font-size:22px">
      <div class="row"><div><label for="f">En</label><select id="f"></select></div><div><label for="t">Hasta</label><select id="t"></select></div></div>
      <div class="big" id="r">—</div><p class="mute" id="rd"></p></div><div class="card"><h2>Últimos meses</h2><div id="last"><div class="skel"></div><div class="skel"></div></div><p class="mute" id="src" style="margin:10px 0 0"></p></div>`;
    let rows = [];
    const calc = () => {
      const v = numIn($('#v', el).value), f = $('#f', el).value, t = $('#t', el).value; if (!rows.length) return;
      const i0 = rows.findIndex(r => r[0] === f), i1 = rows.findIndex(r => r[0] === t);
      if (i0 < 0 || i1 < 0 || i1 <= i0) { $('#r', el).textContent = '—'; $('#rd', el).textContent = i1 <= i0 ? 'Elegí un “hasta” posterior.' : ''; return; }
      let k = 1; for (let i = i0 + 1; i <= i1; i++) k *= 1 + rows[i][1] / 100;
      set('ipcsel', { f, t: t === rows[rows.length - 1][0] ? '' : t });
      $('#r', el).textContent = v ? money(Math.round(v * k)) : '+' + fmt((k - 1) * 100, 1) + '%';
      $('#rd', el).textContent = `Inflación acumulada de ${mLabel(f)} a ${mLabel(t)}: ${fmt((k - 1) * 100, 1)}%${v ? '' : '. Poné un monto para ver cuánto sería.'}`;
    };
    ipc().then(d => {
      if (!el.isConnected) return;
      if (!d) { $('#last', el).innerHTML = '<p class="mute">No pude traer los datos. Conectate a internet una vez y quedan guardados.</p>'; return; }
      rows = d.rows.filter(r => r[0] >= '2000-01');
      const opts = rows.slice().reverse().map(r => `<option value="${r[0]}">${mLabel(r[0])}</option>`).join('');
      $('#f', el).innerHTML = opts; $('#t', el).innerHTML = opts;
      const sel = get('ipcsel', {}); const lastM = rows[rows.length - 1][0];
      $('#t', el).value = sel.t || lastM; $('#f', el).value = sel.f || rows[Math.max(0, rows.length - 13)][0];
      $('#last', el).innerHTML = `<div class="list">${rows.slice(-6).reverse().map(r => `<div class="item"><div>${mLabel(r[0])}</div><b>${fmt(r[1], 1)}%</b></div>`).join('')}</div>`;
      $('#src', el).textContent = `Fuente: INDEC (vía argentinadatos.com). Último dato: ${mLabel(lastM)}.`;
      calc();
    });
    el.oninput = calc; $('#f', el).onchange = calc; $('#t', el).onchange = calc;
  }
});

/* =================== ¿CUÁL CONVIENE? =================== */
const U = { g: ['kg', 1000], kg: ['kg', 1], ml: ['litro', 1000], l: ['litro', 1], u: ['unidad', 1] };
tool({
  id: 'conviene', group: 'Plata', name: '¿Cuál conviene?', desc: 'Compará precio por kilo, litro o unidad en el súper', icon: 'scale', color: 'var(--o)', tags: 'super supermercado precio kilo litro comparar conviene oferta 2x1',
  render(el) {
    let rows = get('conv2', [{ p: '', q: '', u: 'g' }, { p: '', q: '', u: 'g' }]);
    el.innerHTML = `<div id="rows"></div><div class="row"><button class="btn alt" id="add">+ Otro producto</button><button class="btn alt" id="clr" style="flex:0 0 auto">Limpiar</button></div><div id="res" style="margin-top:14px"></div>`;
    const paint = () => {
      $('#rows', el).innerHTML = rows.map((r, i) => `<div class="card"><h2 style="font-size:16px;color:var(--mute)">Opción ${String.fromCharCode(65 + i)}</h2><div class="row">
        <div><label>Precio</label><input data-i="${i}" data-k="p" inputmode="decimal" value="${esc(r.p)}" placeholder="$"></div>
        <div><label>Cantidad</label><input data-i="${i}" data-k="q" inputmode="decimal" value="${esc(r.q)}" placeholder="500"></div>
        <div style="flex:0 0 96px"><label>Unidad</label><select data-i="${i}" data-k="u">${[['g', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['l', 'litros'], ['u', 'unid.']].map(([v, l]) => `<option value="${v}" ${r.u === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div></div>`).join('');
      solve();
    };
    const solve = () => {
      set('conv2', rows);
      const res = rows.map((r, i) => { const p = numIn(r.p), q = numIn(r.q); if (!p || !q) return null; const [name, div] = U[r.u]; return { i, per: p / (q / div), name }; }).filter(Boolean);
      const kinds = new Set(res.map(r => r.name));
      if (res.length < 2) { $('#res', el).innerHTML = '<p class="empty">Completá al menos dos opciones.</p>'; return; }
      if (kinds.size > 1) { $('#res', el).innerHTML = '<p class="empty">Usá la misma clase de unidad en todas (peso, volumen o unidades).</p>'; return; }
      const best = res.reduce((a, b) => b.per < a.per ? b : a), worst = res.reduce((a, b) => b.per > a.per ? b : a);
      $('#res', el).innerHTML = `<div class="card"><p class="mute" style="margin:0">Conviene la</p><div class="big" style="color:var(--g)">Opción ${String.fromCharCode(65 + best.i)}</div>
        <p class="mute">Ahorrás ${fmt((1 - best.per / worst.per) * 100, 0)}% frente a la más cara.</p>
        <div class="list">${res.sort((a, b) => a.per - b.per).map(r => `<div class="item"><div><b>Opción ${String.fromCharCode(65 + r.i)}</b></div><span>${money(r.per)} por ${r.name}</span></div>`).join('')}</div></div>`;
    };
    el.oninput = el.onchange = e => { const t = e.target; if (t.dataset.i != null) { rows[t.dataset.i][t.dataset.k] = t.value; solve(); } };
    $('#add', el).onclick = () => { if (rows.length >= 4) return toast('Hasta 4 opciones'); rows.push({ p: '', q: '', u: rows[0].u }); paint(); };
    $('#clr', el).onclick = () => { rows = [{ p: '', q: '', u: 'g' }, { p: '', q: '', u: 'g' }]; paint(); };
    paint();
  }
});
})();
