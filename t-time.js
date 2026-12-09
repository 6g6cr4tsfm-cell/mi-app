/* Kit — tiempo y organización: notas, lista, 3 de hoy, timer de estudio, en qué se va el día, cuenta regresiva */
(() => {
const { $, $$, esc, get, set, toast, copy, seg, tool, uid, today, fmt } = K;
const dur = ms => { const m = Math.round(ms / 60000); const h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };
const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const lastDays = n => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return d; });
const DOW = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

/* =================== NOTAS =================== */
tool({
  id: 'notas', group: 'Organizarme', name: 'Notas', desc: 'Rápidas, con #etiquetas y búsqueda', icon: 'notes', color: 'var(--y)', tags: 'apuntes ideas anotar',
  render(el) {
    let notes = get('notes', []), editing = null, filter = '';
    const saveAll = () => set('notes', notes);
    const tagsOf = t => [...new Set((t.match(/#[\wáéíóúñü]+/gi) || []).map(x => x.toLowerCase()))];
    const list = () => {
      editing = null;
      const allTags = [...new Set(notes.flatMap(n => tagsOf(n.t)))];
      el.innerHTML = `<div class="row"><input id="s" type="search" placeholder="Buscar en notas" value="${esc(filter)}"><button class="btn" id="new" style="flex:0 0 auto">+ Nueva</button></div>
        <div style="margin:8px 0">${allTags.map(t => `<button class="chip" data-tag="${esc(t)}" style="border:0;cursor:pointer;min-height:32px;padding:4px 10px">${esc(t)}</button>`).join('')}</div>
        <div class="list" id="nl"></div>`;
      const paint = () => {
        const q = filter.toLowerCase();
        const shown = notes.filter(n => !q || n.t.toLowerCase().includes(q)).sort((a, b) => (b.pin - a.pin) || (b.u - a.u));
        $('#nl', el).innerHTML = shown.map(n => {
          const [first, ...rest] = n.t.split('\n');
          return `<button class="item" data-id="${n.id}" style="border:0;text-align:left;cursor:pointer;width:100%;flex-direction:column;align-items:stretch;gap:2px">
            <b>${n.pin ? '★ ' : ''}${esc(first.slice(0, 80) || 'Sin título')}</b><span class="mute">${esc(rest.join(' ').slice(0, 110))}</span>
            <span class="mute" style="font-size:12px">${new Date(n.u).toLocaleDateString('es-AR')}</span></button>`;
        }).join('') || `<p class="empty">${notes.length ? 'Nada coincide.' : 'Tocá “+ Nueva” para tu primera nota.'}</p>`;
      };
      paint();
      $('#s', el).oninput = e => { filter = e.target.value; paint(); };
      $('#new', el).onclick = () => { const n = { id: uid(), t: '', pin: 0, u: Date.now() }; notes.unshift(n); edit(n.id); };
      el.onclick = e => { const b = e.target.closest('[data-id]'); if (b && !editing) edit(b.dataset.id); const tg = e.target.closest('[data-tag]'); if (tg) { filter = tg.dataset.tag; $('#s', el).value = filter; paint(); } };
    };
    const edit = id => {
      editing = id; const n = notes.find(x => x.id === id);
      el.onclick = null;
      el.innerHTML = `<div class="row" style="margin-bottom:8px"><button class="btn alt sm" id="done">← Listo</button><button class="btn alt sm" id="pin">${n.pin ? 'Desfijar' : 'Fijar arriba'}</button><button class="btn alt sm" id="cp">Copiar</button><button class="btn alt sm" id="del">Borrar</button></div>
        <textarea id="t" placeholder="Escribí… La primera línea es el título. Usá #etiquetas." style="min-height:60vh;font-size:17px">${esc(n.t)}</textarea>`;
      const ta = $('#t', el); setTimeout(() => ta.focus(), 100);
      ta.oninput = () => { n.t = ta.value; n.u = Date.now(); saveAll(); };
      $('#done', el).onclick = () => { if (!n.t.trim()) notes = notes.filter(x => x !== n); saveAll(); list(); };
      $('#pin', el).onclick = () => { n.pin = n.pin ? 0 : 1; saveAll(); $('#pin', el).textContent = n.pin ? 'Desfijar' : 'Fijar arriba'; };
      $('#cp', el).onclick = () => copy(n.t);
      $('#del', el).onclick = () => { const i = notes.indexOf(n); notes.splice(i, 1); saveAll(); list(); K.undo('Nota borrada', () => { notes.splice(i, 0, n); saveAll(); list(); }); };
    };
    list();
    return () => { notes = notes.filter(x => x.t.trim()); saveAll(); };
  }
});

/* =================== LISTAS =================== */
tool({
  id: 'lista', group: 'Organizarme', name: 'Listas', desc: 'Compras y tareas con tildes', icon: 'list', color: 'var(--g)', tags: 'compras super tareas pendientes checklist',
  render(el) {
    let lists = get('lists', null) || [{ id: 'compras', name: 'Compras', items: [] }, { id: 'tareas', name: 'Tareas', items: [] }];
    let cur = get('listcur', lists[0].id); if (!lists.find(l => l.id === cur)) cur = lists[0].id;
    const saveL = () => set('lists', lists);
    const paint = () => {
      const L = lists.find(l => l.id === cur);
      el.innerHTML = `<div id="tabs"></div>
        <div class="card"><form id="f" class="row"><input id="it" placeholder="Agregar a ${esc(L.name)}…" enterkeyhint="done" autocomplete="off"><button class="btn" style="flex:0 0 auto">+</button></form>
        <div class="list" id="items" style="margin-top:10px"></div>
        <div class="row" style="margin-top:12px"><button class="btn alt sm" id="clr">Borrar tildados</button><button class="btn alt sm" id="cp">Copiar lista</button><button class="btn alt sm" id="newl">+ Lista</button>${lists.length > 1 ? '<button class="btn alt sm" id="dell">Borrar lista</button>' : ''}</div></div>`;
      const tabs = $('#tabs', el); seg(tabs, lists.map(l => [l.id, l.name]), cur, v => { cur = v; set('listcur', v); paint(); }); tabs.style.flexWrap = 'wrap';
      const items = [...L.items].sort((a, b) => a.d - b.d);
      $('#items', el).innerHTML = items.map(i => `<label class="item" style="cursor:pointer;margin:0;color:var(--ink);font-size:16px"><input type="checkbox" data-id="${i.id}" ${i.d ? 'checked' : ''} style="width:24px;height:24px;min-height:0;flex:none"><div style="${i.d ? 'text-decoration:line-through;opacity:.5' : ''}">${esc(i.t)}</div></label>`).join('') || '<p class="empty">Lista vacía.</p>';
      $('#f', el).onsubmit = e => { e.preventDefault(); const v = $('#it', el).value.trim(); if (!v) return; v.split(/\n|,(?=\s*\S)/).map(s => s.trim()).filter(Boolean).forEach(t => L.items.push({ id: uid(), t, d: 0 })); saveL(); paint(); $('#it', el).focus(); };
      $('#items', el).onchange = e => { const id = e.target.dataset.id; const it = L.items.find(x => x.id === id); if (it) { it.d = e.target.checked ? 1 : 0; saveL(); K.vibrate(10); setTimeout(paint, 250); } };
      $('#clr', el).onclick = () => { const before = L.items; L.items = L.items.filter(i => !i.d); saveL(); paint(); K.undo('Tildados borrados', () => { L.items = before; saveL(); paint(); }); };
      $('#cp', el).onclick = () => copy(L.name + ':\n' + L.items.filter(i => !i.d).map(i => '- ' + i.t).join('\n'));
      $('#newl', el).onclick = () => K.ask('Nombre de la lista nueva', '', name => { if (!name) return; const l = { id: uid(), name, items: [] }; lists.push(l); cur = l.id; set('listcur', cur); saveL(); paint(); });
      const dl = $('#dell', el); if (dl) dl.onclick = () => K.confirm(`¿Borrar la lista “${L.name}”?`, () => { lists = lists.filter(l => l !== L); cur = lists[0].id; saveL(); paint(); });
    };
    paint();
  }
});

/* =================== 3 COSAS DE HOY =================== */
tool({
  id: 'hoy', group: 'Tiempo', name: '3 cosas de hoy', desc: 'Tus 3 prioridades del día. Si las hacés, el día valió', icon: 'three', color: 'var(--y)', tags: 'prioridades objetivos dia foco',
  render(el) {
    const all = get('hoy', {}); const k = today(); if (!all[k]) all[k] = [{ t: '', d: 0 }, { t: '', d: 0 }, { t: '', d: 0 }];
    const day = all[k];
    const paint = () => {
      const done = day.filter(x => x.t && x.d).length;
      let streak = 0; for (const d of lastDays(60).reverse()) { const e = all[dayKey(d)]; if (e && e.filter(x => x.t).length && e.filter(x => x.t).every(x => x.d)) streak++; else if (dayKey(d) !== k) break; }
      el.innerHTML = `<div class="card"><h2>Hoy</h2><div class="list">${day.map((x, i) => `<div class="item"><input type="checkbox" data-c="${i}" ${x.d ? 'checked' : ''} style="width:26px;height:26px;min-height:0;flex:none" aria-label="Hecho"><input data-t="${i}" value="${esc(x.t)}" placeholder="Prioridad ${i + 1}" style="${x.d ? 'text-decoration:line-through;opacity:.6' : ''}"></div>`).join('')}</div>
        <div class="big" style="text-align:center;margin-top:12px">${done}/3</div><p class="mute" style="text-align:center">${done === 3 ? 'Día ganado.' : 'Elegí 3, no más. Lo importante primero.'}${streak > 1 ? ` · Racha: ${streak} días` : ''}</p></div>
        <div class="card"><h2>Últimos 14 días</h2><div style="display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px;align-items:end;height:90px">${lastDays(14).map(d => { const e = all[dayKey(d)]; const n = e ? e.filter(x => x.t && x.d).length : 0; return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end"><div style="width:100%;height:${n / 3 * 70 + 3}px;background:${n === 3 ? 'var(--g)' : 'var(--y)'};border-radius:4px;opacity:${n ? 1 : .25}"></div><small class="mute" style="font-size:11px">${DOW[d.getDay()]}</small></div>`; }).join('')}</div></div>`;
    };
    el.oninput = e => { const i = e.target.dataset.t; if (i != null) { day[i].t = e.target.value; set('hoy', all); } };
    el.onchange = e => { const i = e.target.dataset.c; if (i != null) { day[i].d = e.target.checked ? 1 : 0; set('hoy', all); if (e.target.checked) K.vibrate(30); paint(); } };
    paint();
  }
});

/* =================== TIMER DE ESTUDIO =================== */
let audioCtx = null;
const beep = () => { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35, 0.7].forEach(t => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(0.25, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.3); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.3); }); } catch {} };
tool({
  id: 'timer', group: 'Tiempo', name: 'Timer de estudio', desc: 'Pomodoro con registro de horas estudiadas', icon: 'timer', color: 'var(--p)', tags: 'pomodoro foco concentracion estudiar',
  render(el) {
    const cfg = get('tmcfg', { foco: 25, corto: 5, largo: 15 });
    let st = get('tm', { mode: 'foco', end: 0, left: cfg.foco * 60000, run: false, n: 0, label: '' });
    el.innerHTML = `<div id="modes"></div><div class="card" style="text-align:center">
      <div id="clock" style="font-size:clamp(64px,22vw,110px);font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.03em;line-height:1.05">25:00</div>
      <input id="lab" placeholder="¿Qué estudiás? (opcional)" value="${esc(st.label)}" style="text-align:center;margin:8px 0">
      <div class="row"><button class="btn" id="go" style="font-size:18px">Empezar</button><button class="btn alt" id="rs" style="flex:0 0 30%">Reiniciar</button></div>
      <p class="mute" id="cnt"></p></div>
      <div class="card"><h2>Estudiado</h2><div class="big" id="tod"></div><div id="wk" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;height:110px;margin-top:8px"></div><div class="list" id="bylab" style="margin-top:12px"></div></div>
      <details class="card"><summary>Ajustar minutos</summary><div class="row"><div><label>Foco</label><input id="cf" type="number" value="${cfg.foco}"></div><div><label>Descanso</label><input id="cc" type="number" value="${cfg.corto}"></div><div><label>Descanso largo</label><input id="cl" type="number" value="${cfg.largo}"></div></div></details>`;
    const len = m => (m === 'foco' ? cfg.foco : m === 'corto' ? cfg.corto : cfg.largo) * 60000;
    const store = () => set('tm', st);
    const left = () => st.run ? Math.max(0, st.end - Date.now()) : st.left;
    const modesEl = $('#modes', el);
    const setMode = m => { st = { ...st, mode: m, run: false, left: len(m), end: 0 }; store(); seg(modesEl, [['foco', 'Foco'], ['corto', 'Descanso'], ['largo', 'Descanso largo']], m, setMode); tick(); };
    seg(modesEl, [['foco', 'Foco'], ['corto', 'Descanso'], ['largo', 'Descanso largo']], st.mode, setMode);
    const log = () => {
      const lg = get('tmlog', {}); const k = today(); const lab = st.label.trim() || 'General';
      lg[k] = lg[k] || {}; lg[k][lab] = (lg[k][lab] || 0) + cfg.foco; set('tmlog', lg);
    };
    const stats = () => {
      const lg = get('tmlog', {}); const sum = o => Object.values(o || {}).reduce((s, v) => s + v, 0);
      $('#tod', el).textContent = 'Hoy: ' + dur(sum(lg[today()]) * 60000);
      const days = lastDays(7); const vals = days.map(d => sum(lg[dayKey(d)])); const mx = Math.max(60, ...vals);
      $('#wk', el).innerHTML = days.map((d, i) => `<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:100%"><small class="mute" style="font-size:11px">${vals[i] ? Math.round(vals[i] / 6) / 10 + 'h' : ''}</small><div style="width:100%;height:${vals[i] / mx * 70 + 2}px;background:var(--p);border-radius:5px;opacity:${vals[i] ? 1 : .2}"></div><small class="mute" style="font-size:11px">${DOW[d.getDay()]}</small></div>`).join('');
      const by = {}; days.forEach(d => Object.entries(lg[dayKey(d)] || {}).forEach(([l, m]) => by[l] = (by[l] || 0) + m));
      $('#bylab', el).innerHTML = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([l, m]) => `<div class="item"><div>${esc(l)}</div><b style="flex:0 0 auto">${dur(m * 60000)}</b></div>`).join('');
    };
    const finish = () => {
      beep(); K.vibrate([300, 150, 300]);
      if (st.mode === 'foco') { log(); st.n++; stats(); }
      const next = st.mode === 'foco' ? (st.n % 4 === 0 ? 'largo' : 'corto') : 'foco';
      toast(st.mode === 'foco' ? '¡Terminaste! Tomate un descanso' : 'A seguir');
      try { if (window.Notification && Notification.permission === 'granted') new Notification(st.mode === 'foco' ? 'Terminó el foco' : 'Terminó el descanso'); } catch {}
      setMode(next);
    };
    const tick = () => {
      const l = left(); const s = Math.ceil(l / 1000);
      $('#clock', el).textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
      $('#go', el).textContent = st.run ? 'Pausa' : (l < len(st.mode) ? 'Seguir' : 'Empezar');
      $('#cnt', el).textContent = `Pomodoros seguidos: ${st.n}`;
      document.title = st.run ? $('#clock', el).textContent + ' · Kit' : 'Kit';
      if (st.run && l <= 0) { st.run = false; store(); finish(); }
    };
    $('#go', el).onclick = () => {
      beep.prime = 1; try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch {}
      if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
      if (st.run) { st.left = left(); st.run = false; } else { st.end = Date.now() + st.left; st.run = true; }
      store(); tick();
    };
    $('#rs', el).onclick = () => { st.run = false; st.left = len(st.mode); store(); tick(); };
    $('#lab', el).oninput = e => { st.label = e.target.value; store(); };
    el.onchange = e => { if (['cf', 'cc', 'cl'].includes(e.target.id)) { cfg.foco = Math.max(1, +$('#cf', el).value || 25); cfg.corto = Math.max(1, +$('#cc', el).value || 5); cfg.largo = Math.max(1, +$('#cl', el).value || 15); set('tmcfg', cfg); if (!st.run) { st.left = len(st.mode); store(); tick(); } } };
    // si se terminó mientras estaba cerrada la app
    if (st.run && st.end <= Date.now()) { st.run = false; store(); if (st.mode === 'foco') { log(); st.n++; } setMode(st.mode === 'foco' ? 'corto' : 'foco'); toast('El timer terminó mientras no estabas'); }
    const iv = setInterval(tick, 250); tick(); stats();
    return () => { clearInterval(iv); document.title = 'Kit'; };
  }
});

/* =================== EN QUÉ SE ME VA EL DÍA =================== */
const ACTS = [['Estudio', 'var(--p)'], ['Trabajo', 'var(--b)'], ['Celular', 'var(--o)'], ['Ejercicio', 'var(--g)'], ['Social', 'var(--y)'], ['Descanso', 'var(--v)'], ['Otro', 'var(--mute)']];
tool({
  id: 'dia', group: 'Tiempo', name: 'En qué se me va el día', desc: 'Tocá lo que hacés y mirá el resumen real', icon: 'track', color: 'var(--b)', tags: 'tiempo registro habitos productividad',
  render(el) {
    let log = get('track', []), cur = get('trackcur', null), view = 'hoy';
    const col = a => (ACTS.find(x => x[0] === a) || ACTS[6])[1];
    const totals = (from, to) => { const t = {}; [...log, ...(cur ? [{ a: cur.a, s: cur.s, e: Date.now() }] : [])].forEach(x => { const s = Math.max(x.s, from), e = Math.min(x.e, to); if (e > s) t[x.a] = (t[x.a] || 0) + (e - s); }); return t; };
    const paint = () => {
      el.innerHTML = `<div class="card"><p class="mute" style="margin-top:0">Tocá lo que estás haciendo ahora. Cambiás tocando otra.</p>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${ACTS.map(([a, c]) => `<button class="btn ${cur && cur.a === a ? '' : 'alt'}" data-a="${a}" style="${cur && cur.a === a ? `background:${c};color:#111` : `border-left:6px solid ${c}`};min-height:56px">${a}</button>`).join('')}</div>
        <div id="now" style="margin-top:12px;text-align:center"></div></div>
        <div id="vw"></div><div class="card" id="sum"></div>`;
      seg($('#vw', el), [['hoy', 'Hoy'], ['semana', 'Últimos 7 días']], view, v => { view = v; summary(); });
      summary(); now();
    };
    const now = () => {
      const n = $('#now', el); if (!n) return;
      n.innerHTML = cur ? `<b>${esc(cur.a)}</b> desde hace <b>${dur(Date.now() - cur.s)}</b><br><button class="btn alt sm" id="stop" style="margin-top:8px">Parar</button>` : '<span class="mute">Nada en curso.</span>';
      const s = $('#stop', el); if (s) s.onclick = () => { stop(); paint(); };
    };
    const stop = () => { if (cur) { if (Date.now() - cur.s > 30000) log.push({ a: cur.a, s: cur.s, e: Date.now() }); cur = null; set('track', log.slice(-3000)); set('trackcur', null); } };
    const summary = () => {
      const d0 = new Date(); d0.setHours(0, 0, 0, 0); const from = view === 'hoy' ? +d0 : +d0 - 6 * 86400000;
      const t = totals(from, Date.now()); const tot = Object.values(t).reduce((a, b) => a + b, 0);
      $('#sum', el).innerHTML = `<h2>${view === 'hoy' ? 'Hoy' : 'Últimos 7 días'} · ${dur(tot)} registrados</h2>` + (tot ? Object.entries(t).sort((a, b) => b[1] - a[1]).map(([a, ms]) => `<div style="margin:10px 0"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span>${esc(a)}</span><b style="flex:0 0 auto">${dur(ms)} · ${Math.round(ms / tot * 100)}%</b></div><div style="height:10px;background:var(--card2);border-radius:9px"><div style="height:100%;width:${ms / tot * 100}%;background:${col(a)};border-radius:9px"></div></div></div>`).join('') + (view === 'semana' && t.Celular ? `<p class="mute">Celular: ${dur(t.Celular / 7)} por día en promedio.</p>` : '') : '<p class="empty">Sin registros todavía.</p>');
    };
    el.onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a; if (cur && cur.a === a) return;
      stop(); cur = { a, s: Date.now() }; set('trackcur', cur); K.vibrate(15); paint();
    };
    paint(); const iv = setInterval(() => { now(); }, 30000);
    return () => clearInterval(iv);
  }
});

/* =================== CUENTA REGRESIVA =================== */
tool({
  id: 'cuenta', group: 'Tiempo', name: 'Cuenta regresiva', desc: 'Días que faltan para lo que te importa', icon: 'count', color: 'var(--o)', tags: 'faltan dias fecha viaje examen cumpleaños',
  render(el) {
    let ev = get('countdown', []);
    const paint = () => {
      const now = Date.now(); ev.sort((a, b) => new Date(a.d) - new Date(b.d));
      el.innerHTML = `<div class="card"><h2>Agregar</h2><input id="n" placeholder="Ej: Examen de mate"><div class="row"><div><label for="d">Fecha</label><input id="d" type="date"></div><div><label for="h">Hora (opcional)</label><input id="h" type="time"></div></div>
        <button class="btn" id="add" style="width:100%;margin-top:10px">Agregar</button></div><div class="list" id="l"></div>`;
      $('#l', el).innerHTML = ev.map(x => {
        const t = new Date(x.d + 'T' + (x.h || '00:00')); const ms = t - now; const days = Math.floor(Math.abs(ms) / 86400000); const hrs = Math.floor(Math.abs(ms) % 86400000 / 3600000);
        const txt = ms >= 0 ? (days ? `Faltan <b>${days}</b> días${hrs ? ` y ${hrs} h` : ''}` : `Faltan <b>${hrs} h ${Math.floor(ms % 3600000 / 60000)} min</b>`) : `Fue hace ${days} días`;
        return `<div class="card" style="margin:0;display:flex;gap:10px;align-items:center;${ms < 0 ? 'opacity:.5' : ''}"><div style="flex:1"><b style="font-size:18px">${esc(x.n)}</b><div style="font-size:20px">${txt}</div><span class="mute">${t.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}${x.h ? ' · ' + x.h : ''}</span></div><button class="btn alt sm" data-del="${x.id}" aria-label="Borrar">✕</button></div>`;
      }).join('') || '<p class="empty">Agregá algo que estés esperando.</p>';
      $('#add', el).onclick = () => { const n = $('#n', el).value.trim(), d = $('#d', el).value; if (!n || !d) return toast('Poné nombre y fecha'); ev.push({ id: uid(), n, d, h: $('#h', el).value }); set('countdown', ev); paint(); };
      $('#l', el).onclick = e => { const b = e.target.closest('[data-del]'); if (b) { const i = ev.findIndex(x => x.id === b.dataset.del); const [g] = ev.splice(i, 1); set('countdown', ev); paint(); K.undo('Borrado', () => { ev.push(g); set('countdown', ev); paint(); }); } };
    };
    paint(); const iv = setInterval(() => { if (!document.activeElement || !el.contains(document.activeElement)) paint(); }, 60000);
    return () => clearInterval(iv);
  }
});
})();
