/* Kit — Juegos: impostor de fútbol, Wordle y futbolista del día */
(() => {
const { $, $$, esc, get, set, toast, copy, seg, tool, today, vibrate } = K;
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dayNum = () => Math.floor((new Date(today() + 'T12:00:00') - new Date('2026-01-01T12:00:00')) / 864e5);
const hashPick = (n, salt) => { let h = 2166136261 ^ salt; const d = dayNum(); for (const c of String(d * 7919 + salt)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return Math.abs(h) % n; };
const norm = s => s.toUpperCase().normalize('NFD').replace(/[̀-̂̄-ͯ]/g, '').normalize('NFC');

/* =================== IMPOSTOR DE FÚTBOL =================== */
tool({
  id: 'impostor', group: 'Juegos', name: 'Impostor de fútbol', desc: 'Todos tienen el mismo jugador menos uno. ¿Quién es el impostor?', icon: 'mask', color: 'var(--p)', tags: 'impostor futbol jugadores amigos previa juego grupo',
  render(el) {
    const cfg = get('impcfg', { n: 5, names: [], cat: 'todos', imps: 1 });
    const pool = cat => cat === 'arg' ? K.FUT.filter(p => p[1] === 'Argentina').map(p => p[0]) : cat === 'mundo' ? K.FUT.filter(p => p[1] !== 'Argentina').map(p => p[0]) : cat === 'ley' ? K.LEYENDAS : [...K.FUT.map(p => p[0]), ...K.LEYENDAS];
    const setup = () => {
      el.innerHTML = `<div class="card"><h2>¿Cuántos juegan?</h2><div class="row" style="align-items:center"><button class="btn alt" id="m" style="flex:0 0 56px">−</button><div class="big" id="n" style="text-align:center;margin:0">${cfg.n}</div><button class="btn alt" id="p" style="flex:0 0 56px">+</button></div>
        <label>Nombres (opcional)</label><div id="names" class="list"></div></div>
        <div class="card"><h2>Jugadores de</h2><div id="cat"></div><h2 style="margin-top:6px">Impostores</h2><div id="imp"></div></div>
        <button class="btn" id="go" style="width:100%">Empezar</button>
        <p class="mute" style="text-align:center;margin-top:12px">Se pasan el celu: cada uno ve su jugador sin que lo vean los demás. Después cada uno dice una palabra sobre el jugador, y votan en persona quién es el impostor.</p>`;
      const paintNames = () => { $('#n', el).textContent = cfg.n; $('#names', el).innerHTML = Array.from({ length: cfg.n }, (_, i) => `<input data-i="${i}" placeholder="Jugador ${i + 1}" value="${esc(cfg.names[i] || '')}">`).join('');
        seg($('#imp', el), cfg.n >= 7 ? [['1', '1'], ['2', '2']] : [['1', '1']], String(Math.min(cfg.imps, cfg.n >= 7 ? 2 : 1)), v => { cfg.imps = +v; set('impcfg', cfg); }); };
      $('#m', el).onclick = () => { cfg.n = Math.max(3, cfg.n - 1); set('impcfg', cfg); paintNames(); };
      $('#p', el).onclick = () => { cfg.n = Math.min(12, cfg.n + 1); set('impcfg', cfg); paintNames(); };
      $('#names', el).oninput = e => { cfg.names[e.target.dataset.i] = e.target.value.trim(); set('impcfg', cfg); };
      seg($('#cat', el), [['todos', 'Todos'], ['arg', 'Argentinos'], ['mundo', 'Cracks del mundo'], ['ley', 'Leyendas']], cfg.cat, v => { cfg.cat = v; set('impcfg', cfg); });
      paintNames();
      $('#go', el).onclick = () => round();
    };
    const round = () => {
      const names = Array.from({ length: cfg.n }, (_, i) => cfg.names[i] || `Jugador ${i + 1}`);
      const used = get('impused', []); let opts = pool(cfg.cat).filter(x => !used.includes(x)); if (opts.length < 3) opts = pool(cfg.cat);
      const player = opts[rnd(opts.length)]; set('impused', [...used, player].slice(-60));
      const imps = shuffle([...names.keys()]).slice(0, cfg.n >= 7 ? cfg.imps : 1);
      let i = 0;
      const pass = () => {
        if (i >= names.length) return play();
        el.innerHTML = `<div class="card" style="text-align:center"><p class="mute" style="margin:4px 0">Jugador ${i + 1} de ${names.length}</p><h2 style="font-size:26px;margin:6px 0 14px">Pasale el celu a<br>${esc(names[i])}</h2>
          <div class="reveal" id="rv"><div><b>Mantené apretado</b><span class="mute">para ver tu jugador</span></div></div>
          <button class="btn" id="nx" style="width:100%;margin-top:14px" disabled>Listo, tapar y pasar</button></div>`;
        const rv = $('#rv', el), isImp = imps.includes(i); let seen = false;
        const show = e => { e.preventDefault(); seen = true; rv.classList.add(isImp ? 'imp' : 'on'); rv.innerHTML = isImp ? '<div><b>Sos el impostor</b><span>Disimulá. No sabés quién es el jugador.</span></div>' : `<div><span>Tu jugador es</span><b>${esc(player)}</b></div>`; vibrate(15); };
        const hide = () => { rv.classList.remove('on', 'imp'); rv.innerHTML = '<div><b>Mantené apretado</b><span class="mute">para ver tu jugador</span></div>'; if (seen) $('#nx', el).disabled = false; };
        rv.onpointerdown = show; rv.onpointerup = rv.onpointerleave = rv.onpointercancel = hide; rv.oncontextmenu = e => e.preventDefault();
        $('#nx', el).onclick = () => { i++; pass(); };
      };
      const play = () => {
        const first = rnd(names.length), dir = rnd(2) ? 'para la derecha' : 'para la izquierda';
        el.innerHTML = `<div class="card" style="text-align:center"><h2 style="font-size:26px">¡A jugar!</h2><p style="margin:6px 0">Arranca <b>${esc(names[first])}</b> y sigue ${dir}.</p>
          <p class="mute">Cada uno dice una palabra sobre el jugador, sin quemarlo. Cuando terminen, voten en persona quién es el impostor.</p>
          <button class="btn" id="rv2" style="width:100%;margin-top:10px">Revelar</button></div><div id="out"></div>`;
        $('#rv2', el).onclick = () => {
          $('#rv2', el).hidden = true; vibrate(30);
          $('#out', el).innerHTML = `<div class="card" style="text-align:center"><p class="mute" style="margin:0">El jugador era</p><div class="big">${esc(player)}</div>
            <p class="mute" style="margin:8px 0 0">${imps.length > 1 ? 'Los impostores eran' : 'El impostor era'}</p><div class="big" style="color:var(--r);font-size:32px">${imps.map(k => esc(names[k])).join(' y ')}</div></div>
            <div class="row"><button class="btn" id="again">Otra ronda</button><button class="btn alt" id="cfg">Cambiar jugadores</button></div>`;
          $('#again', el).onclick = round; $('#cfg', el).onclick = setup;
        };
      };
      pass();
    };
    setup();
  }
});

/* =================== WORDLE (palabras) =================== */
const KB = ['QWERTYUIOP', 'ASDFGHJKLÑ', '⏎ZXCVBNM⌫'];
function wordleGame(el, { answer, key, onEnd, max = 6 }) {
  let st = get(key, null); if (!st || st.answer !== answer) st = { answer, rows: [], done: false, win: false };
  let cur = '';
  const score = w => { const r = Array(5).fill('x'), a = answer.split(''); w.split('').forEach((c, i) => { if (c === a[i]) { r[i] = 'g'; a[i] = null; } }); w.split('').forEach((c, i) => { if (r[i] === 'g') return; const k = a.indexOf(c); if (k >= 0) { r[i] = 'y'; a[k] = null; } }); return r; };
  el.innerHTML = `<div class="wgrid" id="g"></div><p class="mute" id="msg" style="text-align:center;min-height:22px;margin:10px 0 0"></p><div class="kb" id="kb"></div><div id="end"></div>`;
  const paint = (flipRow = -1) => {
    $('#g', el).innerHTML = Array.from({ length: max }, (_, r) => { const w = st.rows[r] || (r === st.rows.length ? cur : ''); const sc = st.rows[r] ? score(st.rows[r]) : null;
      return `<div class="wrow">${Array.from({ length: 5 }, (_, c) => `<div class="wcell ${sc ? sc[c] : ''} ${r === flipRow ? 'f' : ''}" style="${r === flipRow ? `animation-delay:${c * .12}s` : ''}">${w[c] || ''}</div>`).join('')}</div>`; }).join('');
    const best = {}; st.rows.forEach(w => score(w).forEach((s, i) => { const c = w[i]; if (best[c] !== 'g') best[c] = s === 'g' ? 'g' : best[c] === 'y' ? 'y' : s; }));
    $('#kb', el).innerHTML = KB.map(r => `<div>${r.split('').map(c => `<button data-k="${c}" class="${c === '⏎' || c === '⌫' ? 'w' : ''} ${best[c] || ''}">${c === '⏎' ? 'Enviar' : c}</button>`).join('')}</div>`).join('');
    if (st.done) { $('#kb', el).hidden = true; onEnd(st, score); }
  };
  const press = k => {
    if (st.done) return;
    if (k === '⌫') cur = cur.slice(0, -1);
    else if (k === '⏎') { if (cur.length < 5) { $('#msg', el).textContent = 'Faltan letras'; return; } st.rows.push(cur); cur = ''; st.win = st.rows[st.rows.length - 1] === answer; st.done = st.win || st.rows.length >= max; set(key, st); $('#msg', el).textContent = ''; paint(st.rows.length - 1); return; }
    else if (cur.length < 5) cur += k;
    $('#msg', el).textContent = ''; paint();
  };
  $('#kb', el).onclick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
  const onKey = e => { const k = e.key.toUpperCase(); if (k === 'ENTER') press('⏎'); else if (k === 'BACKSPACE') press('⌫'); else if (/^[A-ZÑ]$/.test(k)) press(k); };
  document.addEventListener('keydown', onKey);
  paint();
  return () => document.removeEventListener('keydown', onKey);
}
tool({
  id: 'wordle', group: 'Juegos', name: 'Wordle', desc: 'Una palabra de 5 letras por día, en castellano. 6 intentos', icon: 'words', color: 'var(--g)', tags: 'wordle palabra adivinar letras diario',
  render(el) {
    let mode = 'dia', stopG = null;
    el.innerHTML = `<div id="md"></div><div id="game"></div>`;
    const start = () => {
      if (stopG) stopG();
      const W = K.PALABRAS, answer = mode === 'dia' ? W[hashPick(W.length, 11)] : (get('wpract', null) || (() => { const a = W[rnd(W.length)]; set('wpract', a); return a; })());
      stopG = wordleGame($('#game', el), { answer, key: mode === 'dia' ? 'wdia' : 'wpr', onEnd: (st, score) => {
        const stats = get('wstats', { played: 0, wins: 0, streak: 0, best: 0, last: '' });
        if (mode === 'dia' && stats.last !== today()) { stats.played++; if (st.win) { stats.wins++; const y = new Date(Date.now() - 864e5); const ys = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0'); stats.streak = stats.last === ys ? stats.streak + 1 : 1; stats.best = Math.max(stats.best, stats.streak); } else stats.streak = 0; stats.last = today(); set('wstats', stats); }
        const grid = st.rows.map(w => score(w).map(s => s === 'g' ? '🟩' : s === 'y' ? '🟨' : '⬜').join('')).join('\n');
        $('#end', el).innerHTML = `<div class="card" style="text-align:center;margin-top:14px"><h2>${st.win ? '¡Bien!' : 'Era'} ${st.win ? '' : `<b>${st.answer}</b>`}</h2>
          ${mode === 'dia' ? `<p class="mute">Racha: ${stats.streak} · Mejor: ${stats.best} · Ganadas: ${stats.wins}/${stats.played}</p><button class="btn" id="sh">Compartir resultado</button>` : '<button class="btn" id="nw">Otra palabra</button>'}</div>`;
        if ($('#sh', el)) $('#sh', el).onclick = () => copy(`Kit Wordle ${st.win ? st.rows.length : 'X'}/6\n${grid}`);
        if ($('#nw', el)) $('#nw', el).onclick = () => { set('wpract', null); set('wpr', null); start(); };
      } });
    };
    seg($('#md', el), [['dia', 'Palabra del día'], ['libre', 'Práctica']], mode, v => { mode = v; start(); });
    start();
    return () => stopG && stopG();
  }
});

/* =================== FUTBOLISTA DEL DÍA =================== */
tool({
  id: 'futbolista', group: 'Juegos', name: 'Futbolista del día', desc: 'Adiviná el jugador: cada intento te dice país, club, posición y edad', icon: 'ball', color: 'var(--b)', tags: 'futbolista wordle futbol jugador adivinar diario',
  render(el) {
    const F = K.FUT, POS = { ARQ: 'Arquero', DEF: 'Defensor', MED: 'Mediocampista', DEL: 'Delantero' }, age = y => new Date().getFullYear() - y;
    let mode = 'dia', st, ans;
    el.innerHTML = `<div id="md"></div><div class="card"><div class="row"><input id="q" placeholder="Escribí un jugador" autocomplete="off"></div><div id="sug" class="list" style="margin-top:8px"></div><p class="mute" id="left" style="margin:8px 0 0"></p></div><div id="tb"></div><div id="end"></div>`;
    const load = () => {
      ans = mode === 'dia' ? F[hashPick(F.length, 29)] : F[get('fpract', null) ?? (() => { const k = rnd(F.length); set('fpract', k); return k; })()];
      const key = mode === 'dia' ? 'fdia' : 'fpr'; st = get(key, null); if (!st || st.a !== ans[0]) st = { a: ans[0], g: [], done: false, win: false }; st.key = key; paint();
    };
    const cell = (v, ok, near, extra = '') => `<td class="${ok ? 'g' : near ? 'y' : ''}">${esc(v)}${extra}</td>`;
    const paint = () => {
      $('#left', el).textContent = st.done ? '' : `Te quedan ${8 - st.g.length} intentos. Verde = igual, amarillo = cerca (mismo continente, misma liga o ±2 años).`;
      $('#q', el).disabled = st.done;
      $('#tb', el).innerHTML = st.g.length ? `<table class="ftab"><tr><td style="background:transparent"></td><td style="background:transparent">País</td><td style="background:transparent">Club</td><td style="background:transparent">Pos.</td><td style="background:transparent">Edad</td></tr>${st.g.map(n => { const p = F.find(x => x[0] === n); const da = age(p[6]) - age(ans[6]);
        return `<tr>${cell(p[0], p[0] === ans[0])}${cell(p[1], p[1] === ans[1], p[2] === ans[2])}${cell(p[3], p[3] === ans[3], p[4] === ans[4])}${cell(POS[p[5]].slice(0, 3) + '.', p[5] === ans[5])}${cell(age(p[6]), !da, Math.abs(da) <= 2, da ? (da > 0 ? ' ↓' : ' ↑') : '')}</tr>`; }).join('')}</table>` : '';
      if (st.done) $('#end', el).innerHTML = `<div class="card" style="text-align:center"><h2>${st.win ? '¡Lo sacaste!' : 'Era'}</h2><div class="big" style="font-size:30px">${esc(ans[0])}</div><p class="mute">${esc(ans[1])} · ${esc(ans[3])} · ${POS[ans[5]]} · ${age(ans[6])} años</p>
        ${mode === 'dia' ? '<button class="btn" id="sh">Compartir</button>' : '<button class="btn" id="nw">Otro jugador</button>'}</div>`; else $('#end', el).innerHTML = '';
      if ($('#sh', el)) $('#sh', el).onclick = () => copy(`Kit Futbolista del día ${st.win ? st.g.length : 'X'}/8\n` + st.g.map(n => { const p = F.find(x => x[0] === n); return [p[1] === ans[1] ? '🟩' : p[2] === ans[2] ? '🟨' : '⬜', p[3] === ans[3] ? '🟩' : p[4] === ans[4] ? '🟨' : '⬜', p[5] === ans[5] ? '🟩' : '⬜', p[6] === ans[6] ? '🟩' : Math.abs(p[6] - ans[6]) <= 2 ? '🟨' : '⬜'].join(''); }).join('\n'));
      if ($('#nw', el)) $('#nw', el).onclick = () => { set('fpract', null); set('fpr', null); load(); };
    };
    const n = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    $('#q', el).oninput = e => { const q = n(e.target.value.trim()); $('#sug', el).innerHTML = q.length < 2 ? '' : F.filter(p => n(p[0]).includes(q) && !st.g.includes(p[0])).slice(0, 6).map(p => `<button class="item" data-p="${esc(p[0])}" style="border:0;text-align:left;cursor:pointer;color:inherit;width:100%"><div><b>${esc(p[0])}</b></div><span class="mute">${esc(p[3])}</span></button>`).join(''); };
    $('#sug', el).onclick = e => { const b = e.target.closest('[data-p]'); if (!b || st.done) return; st.g.push(b.dataset.p); st.win = b.dataset.p === ans[0]; st.done = st.win || st.g.length >= 8; set(st.key, st); $('#q', el).value = ''; $('#sug', el).innerHTML = ''; vibrate(st.win ? 40 : 10); paint(); };
    seg($('#md', el), [['dia', 'Jugador del día'], ['libre', 'Práctica']], mode, v => { mode = v; load(); });
    load();
  }
});

/* los juegos viejos quedan hasta que estén los nuevos; ahora con nombre claro */
const old = K.TOOLS.find(t => t.id === 'juegos'); if (old) Object.assign(old, { name: 'Memotest y más', desc: 'Memotest, reflejos y ¿quién paga?' });
})();
