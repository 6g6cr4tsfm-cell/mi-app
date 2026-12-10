/* Kit — Estudiar: lector de PDF con biblioteca, resaltado, notas, voz, plan de lectura y resúmenes con Claude */
(() => {
const { $, $$, esc, get, set, toast, load, copy, save, seg, tool, uid } = K;
const idb = K.idb;
const pdfjs = async () => { await load('lib/pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js'; return pdfjsLib; };
const pdflib = async () => { await load('lib/pdf-lib.min.js'); return PDFLib; };
const DAY = 864e5;
const lib = () => get('lib', []);
const setLib = l => set('lib', l);
const upd = (id, ch) => { const l = lib(); const it = l.find(x => x.id === id); if (it) Object.assign(it, ch); setLib(l); return it; };
const ann = id => get('ann:' + id, { hl: {}, notes: {} });
const setAnn = (id, a) => set('ann:' + id, a);
const dstr = d => new Date(d).toISOString().slice(0, 10);
const daysLeft = date => Math.max(1, Math.ceil((new Date(date + 'T23:59:59') - Date.now()) / DAY));
function todayTarget(it) {
  const g = it.goal; if (!g) return null;
  const elapsed = Math.floor((Date.now() - new Date(g.start + 'T00:00:00')) / DAY);
  const total = Math.max(1, Math.ceil((new Date(g.date + 'T00:00:00') - new Date(g.start + 'T00:00:00')) / DAY) + 1);
  const per = Math.ceil((it.pages - g.from + 1) / total);
  return { upto: Math.min(it.pages, g.from - 1 + per * (elapsed + 1)), per, done: (it.page || 1) >= it.pages };
}
const modal = (html, setup) => {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="mbox">${html}<button class="btn alt" data-close style="width:100%;margin-top:12px">Cerrar</button></div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) close(); };
  setup && setup(m.firstElementChild, close); return close;
};

/* PDF de texto (para resúmenes) */
const CP = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const clean = s => String(s).replace(/→/g, '->').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[‐-‒]/g, '-').replace(/\t/g, '  ')
  .split('').map(c => c.charCodeAt(0) < 256 || CP.includes(c) ? c : '').join('');
async function textPDF(title, text) {
  const { PDFDocument, StandardFonts, rgb } = await pdflib();
  const doc = await PDFDocument.create(); const F = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 56; let page = doc.addPage([W, H]), y = H - M;
  const wrap = (txt, font, size, maxW) => { const out = []; let line = ''; for (const w of txt.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (font.widthOfTextAtSize(t, size) > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
  const put = (txt, font, size, gap, indent = 0, color = rgb(0.1, 0.1, 0.12)) => {
    for (const l of wrap(clean(txt), font, size, W - 2 * M - indent)) { if (y < M + size) { page = doc.addPage([W, H]); y = H - M; } page.drawText(l, { x: M + indent, y, size, font, color }); y -= size * 1.38; }
    y -= gap;
  };
  put(title, B, 22, 6); put(new Date().toLocaleDateString('es-AR'), F, 10, 16, 0, rgb(0.45, 0.45, 0.5));
  for (let raw of text.split('\n')) {
    const l = raw.trim(); if (!l) { y -= 6; continue; }
    const m = l.match(/^(#{1,3})\s+(.*)/);
    if (m) { y -= 6; put(m[2].replace(/\*\*/g, ''), B, m[1].length === 1 ? 17 : 14, 4); continue; }
    const b = l.match(/^([-*•]|\d+[.)])\s+(.*)/);
    if (b) { put((b[1].match(/\d/) ? b[1] + ' ' : '• ') + b[2].replace(/\*\*/g, ''), /^\*\*/.test(b[2]) ? B : F, 11.5, 3, 12); continue; }
    put(l.replace(/\*\*/g, ''), /^\*\*.*\*\*$/.test(l) ? B : F, 11.5, 5);
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
async function addToLib(buf, name, kind = 'pdf', from) {
  let pages = 1;
  try { const d = await (await pdfjs()).getDocument({ data: new Uint8Array(buf.slice(0)) }).promise; pages = d.numPages; d.destroy(); } catch {}
  const id = uid(); await idb.set('lib:' + id, buf);
  const l = lib(); l.unshift({ id, name: name.replace(/\.pdf$/i, ''), pages, page: 1, added: Date.now(), last: Date.now(), kind, from }); setLib(l);
  return id;
}
K.addToLib = addToLib;

tool({
  id: 'lector', group: 'Estudiar', name: 'Lector para estudiar', desc: 'Tus PDF con resaltador, notas, lectura en voz alta, plan y resúmenes', icon: 'book', color: 'var(--o)', tags: 'pdf leer libro apunte resaltar subrayar estudiar resumen voz escuchar plan',
  render(root) {
    let stop = null;
    const showLib = async () => {
      if (stop) { stop(); stop = null; }
      /* traer el PDF del lector viejo, una sola vez */
      if (!get('libmigr', false)) { set('libmigr', true); const old = get('pdflast', null), buf = await idb.get('lastpdf'); if (old && buf) { const id = await addToLib(buf, old.name); upd(id, { page: old.page || 1 }); } }
      const l = lib().sort((a, b) => (b.last || 0) - (a.last || 0));
      root.innerHTML = `<label class="btn filebtn" style="margin-bottom:16px">Agregar PDF<input type="file" accept="application/pdf,.pdf" multiple></label>
        ${l.length ? `<div class="group">${l.map(it => { const t = todayTarget(it); const pct = Math.round(((it.page || 1) / it.pages) * 100);
          return `<button class="rowbtn" data-open="${it.id}"><span class="ic sm" style="background:${it.kind === 'resumen' ? 'var(--v)' : 'var(--o)'}">${K.svg(it.kind === 'resumen' ? 'notes' : 'book')}</span><span class="tx"><b>${esc(it.name)}</b>
          <small>${it.kind === 'resumen' ? 'Resumen' : `Pág. ${it.page || 1} de ${it.pages} · ${pct}%`}${t && !t.done ? ` · Hoy: hasta pág. ${t.upto}` : ''}</small>${it.kind !== 'resumen' ? `<span class="prog"><i style="width:${pct}%"></i></span>` : ''}</span>
          <span data-del="${it.id}" style="color:var(--mute);padding:8px;font-size:15px" aria-label="Borrar">✕</span></button>`; }).join('')}</div>`
        : `<div class="card" style="text-align:center"><p style="margin:6px 0 4px;font-weight:600">Tu biblioteca está vacía</p><p class="mute" style="margin:0">Agregá un apunte o un libro en PDF. Queda guardado en el celular y sigue donde lo dejaste.</p></div>`}
        <div class="card"><h2>Qué podés hacer</h2><p class="mute" style="margin:0">Resaltar con el dedo, dejar notas por página, que te lo lea en voz alta, ponerte una fecha para terminarlo y armar un resumen en PDF con Claude.</p></div>`;
      $('input[type=file]', root).onchange = async e => { for (const f of e.target.files) { toast('Guardando…'); await addToLib(await f.arrayBuffer(), f.name); } showLib(); };
      root.onclick = e => {
        const d = e.target.closest('[data-del]'); if (d) { e.stopPropagation(); const it = lib().find(x => x.id === d.dataset.del); K.confirm(`¿Borrar “${it.name}” de la biblioteca?`, ok => { if (!ok) return; setLib(lib().filter(x => x.id !== it.id)); idb.set('lib:' + it.id, null); localStorage.removeItem('kit:ann:' + it.id); showLib(); }); return; }
        const o = e.target.closest('[data-open]'); if (o) openDoc(o.dataset.open);
      };
    };

    const openDoc = async id => {
      const it = lib().find(x => x.id === id); const buf = await idb.get('lib:' + id);
      if (!it || !buf) { toast('No encontré el archivo'); return showLib(); }
      upd(id, { last: Date.now() });
      root.onclick = null;
      root.innerHTML = `<div class="pdfbar"><button class="iconbtn" id="lb" aria-label="Biblioteca"><svg viewBox="0 0 24 24"><path d="M4 5h4v14H4zM10 5h4v14h-4z"/><path d="M16 6l3.5-1 3 13.5-3.5 1z"/></svg></button><span id="pg">–</span>
        <button class="iconbtn" id="mk" aria-label="Resaltar"><svg viewBox="0 0 24 24"><path d="M15 4l5 5-9.5 9.5H6v-4.5z"/><path d="M4 21h16"/></svg></button><button class="iconbtn" id="nt" aria-label="Nota"><svg viewBox="0 0 24 24"><path d="M5 3h14v18H5z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg></button><button class="iconbtn" id="sp" aria-label="Escuchar"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg></button><button class="iconbtn" id="mo" aria-label="Más opciones"><svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/></svg></button></div>
        <div id="goal" class="mute" style="margin:-2px 4px 10px"></div><div id="undo" hidden style="margin-bottom:10px"><button class="btn alt sm" id="ud">Deshacer último trazo</button> <span class="mute">Pasá el dedo sobre el texto</span></div>
        <div class="pages" id="pages"></div>`;
      const pagesEl = $('#pages', root);
      let doc, zoom = get('pdfzoom', 1), observer, alive = true, marking = false, A = ann(id), speaking = null, st;
      root.classList.toggle('night', get('pdfnight', false));
      try { doc = await (await pdfjs()).getDocument({ data: new Uint8Array(buf.slice(0)) }).promise; } catch { toast('No pude abrir ese PDF'); return showLib(); }
      if (doc.numPages !== it.pages) upd(id, { pages: doc.numPages });
      const showGoal = () => { const cur = lib().find(x => x.id === id), t = todayTarget(cur); $('#goal', root).textContent = t ? (t.done ? '¡Terminaste! 🎉' : (cur.page || 1) >= t.upto ? `Hoy ya cumpliste (hasta la pág. ${t.upto}).` : `Hoy te toca leer hasta la pág. ${t.upto} (${t.per} por día).`) : ''; };
      showGoal();

      const drawHL = (c, p) => {
        const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
        x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,214,10,.42)'; x.lineWidth = c.width * 0.028;
        for (const s of (A.hl[p] || [])) { x.beginPath(); s.forEach(([px, py], i) => i ? x.lineTo(px * c.width, py * c.height) : x.moveTo(px * c.width, py * c.height)); if (s.length === 1) x.lineTo(s[0][0] * c.width + 1, s[0][1] * c.height); x.stroke(); }
      };
      const layout = async startPage => {
        if (observer) observer.disconnect(); pagesEl.innerHTML = '';
        const v1 = (await doc.getPage(1)).getViewport({ scale: 1 });
        const W = Math.min(pagesEl.clientWidth || 358, 900) * zoom;
        for (let i = 1; i <= doc.numPages; i++) { const d = document.createElement('div'); d.className = 'ph'; d.dataset.p = i; d.style.width = W + 'px'; d.style.maxWidth = zoom > 1 ? 'none' : '100%'; d.style.aspectRatio = v1.width + '/' + v1.height; pagesEl.appendChild(d); }
        pagesEl.style.overflowX = zoom > 1 ? 'auto' : ''; pagesEl.style.alignItems = zoom > 1 ? 'flex-start' : 'center';
        observer = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) draw(en.target); }), { rootMargin: '900px 0px' });
        $$('.ph', pagesEl).forEach(d => observer.observe(d));
        const t = pagesEl.children[Math.min(startPage, doc.numPages) - 1]; if (t) setTimeout(() => t.scrollIntoView(), 60);
        setTimeout(updPg, 200);
      };
      const draw = async d => {
        if (d.dataset.done) return; d.dataset.done = '1';
        const p = +d.dataset.p, page = await doc.getPage(p), w = d.clientWidth || 358, v = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: (w / v.width) * Math.min(window.devicePixelRatio || 1, 2.5) });
        const wrap = document.createElement('div'); wrap.className = 'pagew'; wrap.dataset.p = p; wrap.style.width = w + 'px';
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = w + 'px';
        const h = document.createElement('canvas'); h.className = 'hl'; h.width = Math.round(vp.width / 2); h.height = Math.round(vp.height / 2);
        wrap.append(c, h);
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        if (!alive) return;
        d.replaceWith(wrap); drawHL(h, p); noteBadge(wrap);
        let cur = null;
        const pt = e => { const r = h.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
        h.onpointerdown = e => { if (!marking) return; e.preventDefault(); h.setPointerCapture(e.pointerId); cur = [pt(e)]; (A.hl[p] = A.hl[p] || []).push(cur); };
        h.onpointermove = e => { if (!cur) return; const q = pt(e), l = cur[cur.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.004) { cur.push(q.map(n => Math.round(n * 1000) / 1000)); drawHL(h, p); } };
        h.onpointerup = h.onpointercancel = () => { if (cur) { cur = null; setAnn(id, A); hist.push(p); } };
      };
      const hist = [];
      const noteBadge = w => { const p = +w.dataset.p; $('.pnote', w)?.remove(); if (A.notes[p]) { const b = document.createElement('button'); b.className = 'pnote'; b.textContent = 'Nota'; b.onclick = () => editNote(p); w.appendChild(b); } };
      const curPage = () => { const mid = window.innerHeight * 0.35; for (const k of pagesEl.children) { const r = k.getBoundingClientRect(); if (r.bottom > mid) return +k.dataset.p; } return doc.numPages; };
      const updPg = () => { if (!doc || !alive) return; const p = curPage(); $('#pg', root).textContent = `${p} / ${doc.numPages}`; const cur = lib().find(x => x.id === id); if (cur && p !== cur.page) { upd(id, { page: p }); showGoal(); } };
      const onScroll = () => { clearTimeout(st); st = setTimeout(updPg, 150); };
      window.addEventListener('scroll', onScroll, { passive: true });

      const editNote = p => modal(`<h2 style="margin:0 0 8px">Nota de la página ${p}</h2><textarea id="nn" placeholder="Lo importante de esta página…">${esc(A.notes[p] || '')}</textarea><button class="btn" id="ns" style="width:100%;margin-top:10px">Guardar</button>`, (b, close) => {
        $('#ns', b).onclick = () => { const v = $('#nn', b).value.trim(); if (v) A.notes[p] = v; else delete A.notes[p]; setAnn(id, A); const w = pagesEl.querySelector(`.pagew[data-p="${p}"]`); if (w) noteBadge(w); close(); toast(v ? 'Nota guardada' : 'Nota borrada'); };
        setTimeout(() => $('#nn', b).focus(), 100);
      });
      $('#nt', root).onclick = () => editNote(curPage());
      $('#mk', root).onclick = () => { marking = !marking; root.classList.toggle('marking', marking); $('#mk', root).classList.toggle('on', marking); $('#undo', root).hidden = !marking; if (marking) toast('Resaltador activado'); };
      $('#ud', root).onclick = () => { const p = hist.pop(); if (!p || !A.hl[p]) return; A.hl[p].pop(); setAnn(id, A); const h = pagesEl.querySelector(`.pagew[data-p="${p}"] canvas.hl`); if (h) drawHL(h, p); };
      $('#lb', root).onclick = showLib;
      $('#pg', root).onclick = () => goTo();

      /* leer en voz alta */
      const pageText = async p => (await (await doc.getPage(p)).getTextContent()).items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
      const voice = () => { const vs = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang)); return vs.find(v => /es[-_]AR/i.test(v.lang)) || vs.find(v => /es[-_](MX|US|419)/i.test(v.lang)) || vs[0]; };
      const stopSpeak = () => { if (!speaking) return; speaking.on = false; speechSynthesis.cancel(); speaking.bar.remove(); speaking = null; $('#sp', root).classList.remove('on'); };
      const speakFrom = async p => {
        if (!('speechSynthesis' in window)) return toast('Tu navegador no puede leer en voz alta');
        stopSpeak(); const bar = document.createElement('div'); bar.className = 'player';
        bar.innerHTML = `<button class="btn alt sm" data-a="pp">Pausa</button><span>Leyendo pág. <b id="spg">${p}</b></span><button class="btn alt sm" data-a="rate">${get('rate', 1)}x</button><button class="btn alt sm" data-a="x">✕</button>`;
        document.body.appendChild(bar); speaking = { on: true, bar, p }; $('#sp', root).classList.add('on');
        bar.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'x') stopSpeak(); if (a === 'pp') { if (speechSynthesis.paused) { speechSynthesis.resume(); e.target.textContent = 'Pausa'; } else { speechSynthesis.pause(); e.target.textContent = 'Seguir'; } } if (a === 'rate') { const r = { 1: 1.25, 1.25: 1.5, 1.5: 0.85, 0.85: 1 }[get('rate', 1)] || 1; set('rate', r); e.target.textContent = r + 'x'; toast('Cambia desde la próxima frase'); } };
        let empty = 0;
        for (let q = p; q <= doc.numPages && speaking && speaking.on; q++) {
          $('#spg', bar).textContent = q; const t = await pageText(q);
          if (!t) { if (++empty >= 2) { toast('Este PDF no tiene texto para leer (parece escaneado)'); break; } continue; }
          const tgt = pagesEl.children[q - 1]; if (tgt && q !== p) tgt.scrollIntoView({ behavior: 'smooth' });
          const parts = t.match(/[^.!?;:]{1,220}[.!?;:]?/g) || [t];
          for (const part of parts) {
            if (!speaking || !speaking.on) break;
            await new Promise(ok => { const u = new SpeechSynthesisUtterance(part); const v = voice(); if (v) u.voice = v; u.lang = v ? v.lang : 'es-AR'; u.rate = get('rate', 1); u.onend = u.onerror = ok; speechSynthesis.speak(u); });
          }
        }
        stopSpeak();
      };
      if ('speechSynthesis' in window) speechSynthesis.getVoices();
      $('#sp', root).onclick = () => speaking ? stopSpeak() : speakFrom(curPage());

      /* más opciones */
      const goTo = () => modal(`<h2 style="margin:0 0 8px">Ir a página</h2><input id="gp" type="number" inputmode="numeric" min="1" max="${doc.numPages}" placeholder="1 a ${doc.numPages}"><button class="btn" id="gg" style="width:100%;margin-top:10px">Ir</button>`, (b, close) => { $('#gg', b).onclick = () => { const n = +$('#gp', b).value; const t = pagesEl.children[n - 1]; if (t) { t.scrollIntoView(); close(); } }; setTimeout(() => $('#gp', b).focus(), 100); });
      const plan = () => { const cur = lib().find(x => x.id === id);
        modal(`<h2 style="margin:0 0 6px">Plan de lectura</h2><p class="mute" style="margin:0 0 6px">Elegí hasta cuándo querés terminarlo y te digo cuántas páginas leer por día.</p>
          <label for="pd">Terminarlo para el</label><input id="pd" type="date" min="${dstr(Date.now())}" value="${cur.goal ? cur.goal.date : dstr(Date.now() + 14 * DAY)}"><p class="big" id="pr" style="font-size:28px"></p>
          <button class="btn" id="ps" style="width:100%">Guardar plan</button>${cur.goal ? '<button class="btn danger" id="px" style="width:100%;margin-top:8px">Quitar plan</button>' : ''}`, (b, close) => {
          const calc = () => { const d = $('#pd', b).value; if (!d) return; const per = Math.ceil((cur.pages - (cur.page || 1) + 1) / daysLeft(d)); $('#pr', b).textContent = per === 1 ? '1 página por día' : `${per} páginas por día`; };
          $('#pd', b).oninput = calc; calc();
          $('#ps', b).onclick = () => { upd(id, { goal: { date: $('#pd', b).value, start: dstr(Date.now()), from: lib().find(x => x.id === id).page || 1 } }); showGoal(); close(); toast('Plan guardado'); };
          if ($('#px', b)) $('#px', b).onclick = () => { upd(id, { goal: null }); showGoal(); close(); };
        }); };
      const review = async () => {
        const close = modal(`<h2 style="margin:0 0 8px">Repasar</h2><div id="rv"><div class="skel"></div><div class="skel"></div></div>`);
        const out = []; const pages = [...new Set([...Object.keys(A.hl), ...Object.keys(A.notes)].map(Number))].filter(p => (A.hl[p] || []).length || A.notes[p]).sort((a, b) => a - b);
        for (const p of pages) {
          let txt = '';
          if ((A.hl[p] || []).length) {
            const pg = await doc.getPage(p), v = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent(); const got = [];
            for (const i of tc.items) { if (!i.str.trim()) continue; const x0 = i.transform[4] / v.width, h = Math.abs(i.transform[3]) || 10, y1 = 1 - i.transform[5] / v.height, y0 = y1 - h / v.height, x1 = x0 + i.width / v.width;
              if (A.hl[p].some(s => s.some(([px, py]) => px >= x0 - .01 && px <= x1 + .01 && py >= y0 - .012 && py <= y1 + .012))) got.push(i.str); }
            txt = got.join(' ').replace(/\s+/g, ' ').trim() || '(resaltado sobre una imagen)';
          }
          out.push({ p, txt, note: A.notes[p] || '' });
        }
        const box = document.querySelector('.modal #rv'); if (!box) return;
        if (!out.length) { box.innerHTML = '<p class="mute">Todavía no resaltaste ni anotaste nada en este PDF.</p>'; return; }
        const plain = out.map(o => `Pág. ${o.p}:${o.txt ? '\n«' + o.txt + '»' : ''}${o.note ? '\nNota: ' + o.note : ''}`).join('\n\n');
        box.innerHTML = `<div class="list" style="max-height:52vh;overflow:auto">${out.map(o => `<div class="item" style="display:block"><b>Pág. ${o.p}</b>${o.txt ? `<div style="background:rgba(255,214,10,.3);border-radius:6px;padding:4px 6px;margin-top:4px">${esc(o.txt)}</div>` : ''}${o.note ? `<div class="mute" style="margin-top:4px">📝 ${esc(o.note)}</div>` : ''}<button class="btn alt sm" data-go="${o.p}" style="margin-top:6px">Ir a la página</button></div>`).join('')}</div>
          <div class="row" style="margin-top:10px"><button class="btn alt" id="rc">Copiar todo</button><button class="btn" id="rq">Preguntas con Claude</button></div>`;
        box.onclick = e => { const g = e.target.closest('[data-go]'); if (g) { pagesEl.children[g.dataset.go - 1].scrollIntoView(); close(); } };
        $('#rc', box).onclick = () => copy(plain);
        $('#rq', box).onclick = async () => { await copy(`Estoy estudiando "${it.name}". Con estos resaltados y notas, haceme 10 preguntas de repaso de a una, esperá mi respuesta y corregime:\n\n${plain}`); toast('Pedido copiado: pegalo en Claude'); setTimeout(() => window.open('https://claude.ai/new', '_blank'), 600); };
      };
      const summarize = () => {
        const kinds = { corto: 'un resumen corto (máximo una página) con lo más importante', estudiar: 'un resumen para estudiar, con títulos (#), subtítulos (##) y viñetas (-) con los conceptos clave y definiciones', repasar: 'un resumen con títulos y viñetas y, al final, 10 preguntas de repaso con sus respuestas' };
        let k = get('sumkind', 'estudiar');
        modal(`<h2 style="margin:0 0 6px">Resumir con Claude</h2><div id="sk"></div>
          <p class="mute" style="margin:4px 0 10px"><b>1.</b> Tocá el botón: se copia el pedido y se abre compartir. Elegí <b>Claude</b>, pegá el pedido y enviá.</p>
          <button class="btn" id="s1" style="width:100%">Copiar pedido y compartir PDF</button>
          <p class="mute" style="margin:14px 0 6px"><b>2.</b> Copiá la respuesta de Claude, volvé y pegala acá:</p>
          <textarea id="st" placeholder="Pegá acá el resumen"></textarea><button class="btn" id="s2" style="width:100%;margin-top:8px">Crear PDF del resumen</button>`, (b, close) => {
          seg($('#sk', b), [['corto', 'Corto'], ['estudiar', 'Para estudiar'], ['repasar', 'Con preguntas']], k, v => { k = v; set('sumkind', v); });
          $('#s1', b).onclick = async () => {
            await copy(`Hacé ${kinds[k]} del PDF adjunto ("${it.name}"). Escribilo en castellano rioplatense, claro y sin relleno. Usá solo texto con # para títulos y - para viñetas.`);
            const f = new File([buf], it.name + '.pdf', { type: 'application/pdf' });
            if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch {} }
            else { toast('Pedido copiado. Abrí Claude y adjuntá el PDF'); window.open('https://claude.ai/new', '_blank'); }
          };
          $('#s2', b).onclick = async () => {
            const t = $('#st', b).value.trim(); if (t.length < 20) return toast('Pegá primero el resumen');
            $('#s2', b).disabled = true; $('#s2', b).textContent = 'Armando…';
            try { const blob = await textPDF('Resumen: ' + it.name, t); const nid = await addToLib(await blob.arrayBuffer(), 'Resumen de ' + it.name, 'resumen', id); close(); toast('Resumen guardado en tu biblioteca'); await save(blob, `Resumen de ${it.name}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, '')); }
            catch (e) { console.error(e); toast('No pude armar el PDF'); $('#s2', b).disabled = false; $('#s2', b).textContent = 'Crear PDF del resumen'; }
          };
        });
      };
      $('#mo', root).onclick = () => modal(`<div class="group" style="margin:0">
          <button class="rowbtn" data-m="sum"><span class="tx"><b>Resumir con Claude</b><small>Te arma un PDF de resumen</small></span></button>
          <button class="rowbtn" data-m="rev"><span class="tx"><b>Repasar</b><small>Todos tus resaltados y notas juntos</small></span></button>
          <button class="rowbtn" data-m="plan"><span class="tx"><b>Plan de lectura</b><small>Páginas por día hasta tu fecha</small></span></button>
          <button class="rowbtn" data-m="find"><span class="tx"><b>Buscar una palabra</b></span></button>
          <button class="rowbtn" data-m="go"><span class="tx"><b>Ir a página</b></span></button>
          <button class="rowbtn" data-m="nite"><span class="tx"><b>Modo noche</b><small>Invierte los colores para leer de noche</small></span></button>
          <button class="rowbtn" data-m="zi"><span class="tx"><b>Agrandar</b></span></button><button class="rowbtn" data-m="zo"><span class="tx"><b>Achicar</b></span></button></div>`, (b, close) => {
          b.onclick = async e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; close();
            if (m === 'sum') summarize(); if (m === 'rev') review(); if (m === 'plan') plan(); if (m === 'go') goTo();
            if (m === 'nite') { const n = !root.classList.contains('night'); root.classList.toggle('night', n); set('pdfnight', n); }
            if (m === 'zi' || m === 'zo') { const p = curPage(); zoom = Math.max(0.6, Math.min(3, zoom + (m === 'zi' ? .25 : -.25))); set('pdfzoom', zoom); await layout(p); }
            if (m === 'find') modal(`<h2 style="margin:0 0 8px">Buscar</h2><div class="row"><input id="sq" placeholder="Palabra"><button class="btn" id="sg" style="flex:0 0 auto">Buscar</button></div><div id="sr" class="mute" style="margin-top:10px"></div>`, (bb, cl) => {
              const go = async () => { const q = $('#sq', bb).value.trim().toLowerCase(); if (!q) return; const o = $('#sr', bb); o.textContent = 'Buscando…'; const hits = [];
                for (let i = 1; i <= doc.numPages; i++) if ((await pageText(i)).toLowerCase().includes(q)) hits.push(i);
                o.innerHTML = hits.length ? 'Aparece en: ' + hits.map(h => `<button class="btn alt sm" data-g="${h}" style="margin:3px">${h}</button>`).join('') : 'No aparece (si es escaneado, no tiene texto).';
                o.onclick = ev => { const g = ev.target.closest('[data-g]'); if (g) { pagesEl.children[g.dataset.g - 1].scrollIntoView(); cl(); } }; };
              $('#sg', bb).onclick = go; $('#sq', bb).onkeydown = ev => { if (ev.key === 'Enter') go(); }; setTimeout(() => $('#sq', bb).focus(), 100);
            });
          };
        });
      await layout(it.page || 1);
      stop = () => { alive = false; stopSpeak(); window.removeEventListener('scroll', onScroll); if (observer) observer.disconnect(); doc.destroy(); root.classList.remove('marking', 'night'); };
    };
    const want = get('libopen', null); set('libopen', null);
    want ? openDoc(want) : showLib();
    return () => { if (stop) stop(); };
  }
});
})();
