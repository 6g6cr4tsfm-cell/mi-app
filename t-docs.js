/* Kit — documentos: PDF lector, herramientas PDF, QR, fotos */
(() => {
const { $, $$, esc, get, set, toast, load, copy, save, seg, tool } = K;

/* ---------- IndexedDB mínima para guardar el último PDF ---------- */
const idb = (() => {
  let dbp;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('kit', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const tx = (mode, fn) => db().then(d => new Promise((ok, no) => { const t = d.transaction('f', mode); const r = fn(t.objectStore('f')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }));
  return { get: k => tx('readonly', s => s.get(k)).catch(() => null), set: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => null) };
})();
K.idb = idb;

const pdfjs = async () => { await load('lib/pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js'; return pdfjsLib; };
const pdflib = async () => { await load('lib/pdf-lib.min.js'); return PDFLib; };
const readBuf = f => f.arrayBuffer();
const fileBtn = (label, accept, multiple, cls = '') => `<label class="btn filebtn ${cls}">${esc(label)}<input type="file" accept="${accept}" ${multiple ? 'multiple' : ''}></label>`;
const baseName = n => n.replace(/\.[^.]+$/, '');

/* =================== PDF LECTOR =================== */
tool({
  id: 'pdf', group: 'Documentos', name: 'Leer PDF', desc: 'Sigue donde quedaste, modo noche, buscar', icon: 'pdf', color: 'var(--o)', tags: 'lector libro apunte',
  render(el) {
    el.innerHTML = `
      <div id="pick" class="card">
        ${fileBtn('Abrir PDF', 'application/pdf,.pdf', false)}
        <div id="last" style="margin-top:10px"></div>
      </div>
      <div id="reader" hidden>
        <div class="pdfbar">
          <button class="btn alt sm" id="zo" aria-label="Achicar">−</button>
          <button class="btn alt sm" id="zi" aria-label="Agrandar">+</button>
          <span id="pg">–</span>
          <button class="btn alt sm" id="find" aria-label="Buscar">Buscar</button>
          <button class="btn alt sm" id="nite" aria-label="Modo noche">Noche</button>
        </div>
        <div id="sbox" class="card" hidden>
          <div class="row"><input id="sq" placeholder="Palabra a buscar" enterkeyhint="search"><button class="btn sm" id="sgo" style="flex:0 0 auto">Buscar</button></div>
          <div id="sres" class="mute" style="margin-top:8px"></div>
        </div>
        <div class="pages" id="pages"></div>
        <div class="row" style="margin-top:14px">${fileBtn('Abrir otro PDF', 'application/pdf,.pdf', false, 'alt')}</div>
      </div>`;
    let doc = null, key = '', zoom = get('pdfzoom', 1), observer = null, scrollTimer = null, alive = true;
    const pagesEl = $('#pages', el);
    el.classList.toggle('night', get('pdfnight', false));

    const showLast = async () => {
      const meta = get('pdflast', null); if (!meta) return;
      $('#last', el).innerHTML = `<button class="btn alt" style="width:100%" id="cont">Seguir leyendo: ${esc(meta.name)} (pág. ${meta.page || 1})</button>`;
      $('#cont', el).onclick = async () => { const buf = await idb.get('lastpdf'); if (buf) openBuf(buf, meta.name); else toast('No encontré el archivo, abrilo de nuevo'); };
    };
    showLast();

    const openBuf = async (buf, name) => {
      try {
        toast('Abriendo…');
        const lib = await pdfjs();
        doc = await lib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
        key = 'pdfpos:' + name + ':' + doc.numPages;
        set('pdflast', { name, page: get(key, 1) });
        idb.set('lastpdf', buf);
        $('#pick', el).hidden = true; $('#reader', el).hidden = false;
        await layout(get(key, 1));
      } catch (e) { console.error(e); toast('No pude abrir ese PDF'); }
    };
    $$('input[type=file]', el).forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if (f) openBuf(await readBuf(f), f.name); inp.value = ''; });

    const layout = async startPage => {
      if (observer) observer.disconnect();
      pagesEl.innerHTML = '';
      const p1 = await doc.getPage(1); const v1 = p1.getViewport({ scale: 1 });
      const W = Math.min(pagesEl.clientWidth || 360, 900) * zoom;
      for (let i = 1; i <= doc.numPages; i++) {
        const d = document.createElement('div'); d.className = 'ph'; d.dataset.p = i;
        d.style.width = W + 'px'; d.style.maxWidth = zoom > 1 ? 'none' : '100%'; d.style.aspectRatio = v1.width + '/' + v1.height;
        pagesEl.appendChild(d);
      }
      pagesEl.style.overflowX = zoom > 1 ? 'auto' : ''; pagesEl.style.alignItems = zoom > 1 ? 'flex-start' : 'center';
      observer = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) draw(en.target); }), { rootMargin: '800px 0px' });
      $$('.ph', pagesEl).forEach(d => observer.observe(d));
      const target = pagesEl.children[Math.min(startPage, doc.numPages) - 1];
      if (target) setTimeout(() => target.scrollIntoView(), 50);
      updatePg();
    };
    const draw = async d => {
      if (d.dataset.done) return; d.dataset.done = '1';
      const page = await doc.getPage(+d.dataset.p);
      const w = d.clientWidth || 360; const v = page.getViewport({ scale: 1 });
      const s = (w / v.width) * Math.min(window.devicePixelRatio || 1, 2.5);
      const vp = page.getViewport({ scale: s });
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = w + 'px';
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (!alive) return;
      d.replaceWith(c); c.dataset.p = d.dataset.p; c.className = 'pgc';
    };
    const curPage = () => {
      const kids = [...pagesEl.children]; const mid = window.innerHeight * 0.35;
      for (const k of kids) { const r = k.getBoundingClientRect(); if (r.bottom > mid) return +k.dataset.p; }
      return doc ? doc.numPages : 1;
    };
    const updatePg = () => {
      if (!doc) return; const p = curPage();
      $('#pg', el).textContent = `${p} / ${doc.numPages}`;
      set(key, p); const m = get('pdflast', null); if (m) { m.page = p; set('pdflast', m); }
    };
    const onScroll = () => { clearTimeout(scrollTimer); scrollTimer = setTimeout(updatePg, 120); };
    window.addEventListener('scroll', onScroll, { passive: true });

    $('#pg', el).onclick = () => {
      const box = $('#sbox', el); box.hidden = false;
      $('#sres', el).innerHTML = `Ir a página: <input id="goto" type="number" min="1" max="${doc.numPages}" style="width:100px;display:inline-block;min-height:38px;padding:6px"> <button class="btn sm" id="gogo">Ir</button>`;
      $('#gogo', el).onclick = () => { const n = +$('#goto', el).value; const t = pagesEl.children[n - 1]; if (t) t.scrollIntoView(); };
    };
    const rezoom = async z => { const p = curPage(); zoom = Math.max(0.6, Math.min(3, z)); set('pdfzoom', zoom); await layout(p); };
    $('#zi', el).onclick = () => rezoom(zoom + 0.25);
    $('#zo', el).onclick = () => rezoom(zoom - 0.25);
    $('#nite', el).onclick = () => { const n = !el.classList.contains('night'); el.classList.toggle('night', n); set('pdfnight', n); };
    $('#find', el).onclick = () => { const b = $('#sbox', el); b.hidden = !b.hidden; $('#sres', el).textContent = ''; if (!b.hidden) $('#sq', el).focus(); };
    const doSearch = async () => {
      const q = $('#sq', el).value.trim().toLowerCase(); if (!q || !doc) return;
      const out = $('#sres', el); out.textContent = 'Buscando…'; const hits = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const tc = await (await doc.getPage(i)).getTextContent();
        const txt = tc.items.map(it => it.str).join(' ').toLowerCase();
        if (txt.includes(q)) hits.push(i);
      }
      out.innerHTML = hits.length ? 'Aparece en página: ' + hits.map(h => `<button class="btn alt sm" data-go="${h}" style="margin:3px">${h}</button>`).join('') : 'No aparece (si es un PDF escaneado, no tiene texto para buscar).';
      out.onclick = e => { const b = e.target.closest('[data-go]'); if (b) pagesEl.children[b.dataset.go - 1].scrollIntoView(); };
    };
    $('#sgo', el).onclick = doSearch; $('#sq', el).onkeydown = e => { if (e.key === 'Enter') doSearch(); };
    return () => { alive = false; window.removeEventListener('scroll', onScroll); if (observer) observer.disconnect(); if (doc) doc.destroy(); };
  }
});

/* =================== HERRAMIENTAS PDF =================== */
tool({
  id: 'pdftools', group: 'Documentos', name: 'Herramientas PDF', desc: 'Unir, fotos a PDF, sacar páginas, firmar', icon: 'pdftools', color: 'var(--o)', tags: 'unir juntar escanear firma firmar paginas',
  render(el) {
    el.innerHTML = `<div id="tabs"></div><div id="body"></div>`;
    const body = $('#body', el);
    const modes = { fotos: fotosPDF, unir: unirPDF, paginas: paginasPDF, firmar: firmarPDF };
    const pick = m => { set('pdftab', m); modes[m](K.fresh(body)); };
    const cur = get('pdftab', 'fotos');
    seg($('#tabs', el), [['fotos', 'Fotos a PDF'], ['unir', 'Unir'], ['paginas', 'Páginas'], ['firmar', 'Firmar']], cur, pick);
    pick(cur);
  }
});

const imgToJpeg = (file, max = 2000, q = 0.85) => new Promise((ok, no) => {
  const img = new Image(); const url = URL.createObjectURL(file);
  img.onload = () => {
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    c.toBlob(b => b ? ok({ blob: b, w: c.width, h: c.height }) : no(new Error('No se pudo convertir')), 'image/jpeg', q);
  };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('Formato de imagen no soportado')); };
  img.src = url;
});
K.imgToJpeg = imgToJpeg;

function orderList(box, files, render) {
  box.innerHTML = files.length ? files.map((f, i) => `<div class="item"><div>${i + 1}. ${esc(f.name)}</div>
    <button class="btn alt sm" data-up="${i}" aria-label="Subir">↑</button><button class="btn alt sm" data-del="${i}" aria-label="Quitar">✕</button></div>`).join('') : '<p class="empty">Todavía no elegiste nada.</p>';
  box.onclick = e => {
    const u = e.target.closest('[data-up]'), d = e.target.closest('[data-del]');
    if (u && +u.dataset.up > 0) { const i = +u.dataset.up; [files[i - 1], files[i]] = [files[i], files[i - 1]]; render(); }
    if (d) { files.splice(+d.dataset.del, 1); render(); }
  };
}

function fotosPDF(el) {
  el.innerHTML = `<div class="card"><h2>Fotos o escaneos a PDF</h2>
    <p class="mute">Sacá fotos de hojas o elegí de tu galería. Ordenalas y se arma un PDF liviano.</p>
    <div class="row">${fileBtn('Sacar foto', 'image/*', false)}${fileBtn('Elegir de galería', 'image/*', true, 'alt')}</div>
    <div class="list" id="ol" style="margin-top:12px"></div>
    <label><input type="checkbox" id="bw" style="width:auto;min-height:0"> Modo documento (blanco y negro, más nítido)</label>
    <button class="btn" id="go" style="width:100%;margin-top:12px">Crear PDF y compartir</button></div>`;
  const files = [];
  const render = () => orderList($('#ol', el), files, render);
  render();
  $$('input[type=file]', el).forEach(inp => {
    if (inp.closest('label').textContent.includes('Sacar')) inp.setAttribute('capture', 'environment');
    inp.onchange = () => { files.push(...inp.files); inp.value = ''; render(); };
  });
  $('#go', el).onclick = async () => {
    if (!files.length) return toast('Primero agregá fotos');
    const b = $('#go', el); b.disabled = true; b.textContent = 'Armando…';
    try {
      const { PDFDocument } = await pdflib(); const pdf = await PDFDocument.create();
      const bw = $('#bw', el).checked;
      for (const f of files) {
        let { blob, w, h } = await imgToJpeg(f, 1800, 0.8);
        if (bw) blob = await toDocument(blob);
        const img = await pdf.embedJpg(await blob.arrayBuffer());
        const A4w = 595, A4h = 842; const s = Math.min(A4w / w, A4h / h);
        const page = pdf.addPage([A4w, A4h]);
        page.drawImage(img, { x: (A4w - w * s) / 2, y: (A4h - h * s) / 2, width: w * s, height: h * s });
      }
      const bytes = await pdf.save();
      await save(new Blob([bytes], { type: 'application/pdf' }), 'escaneo-' + K.today() + '.pdf');
    } catch (e) { console.error(e); toast('Error: ' + e.message); }
    b.disabled = false; b.textContent = 'Crear PDF y compartir';
  };
}
const toDocument = blob => new Promise(ok => {
  const img = new Image(); const u = URL.createObjectURL(blob);
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d');
    x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); const p = d.data;
    for (let i = 0; i < p.length; i += 4) { let g = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; g = g > 150 ? 255 : g < 90 ? g * 0.6 : g; p[i] = p[i + 1] = p[i + 2] = g; }
    x.putImageData(d, 0, 0); URL.revokeObjectURL(u); c.toBlob(b => ok(b || blob), 'image/jpeg', 0.8);
  };
  img.onerror = () => ok(blob); img.src = u;
});

function unirPDF(el) {
  el.innerHTML = `<div class="card"><h2>Unir PDFs</h2>
    ${fileBtn('Agregar PDFs', 'application/pdf,.pdf', true)}
    <div class="list" id="ol" style="margin-top:12px"></div>
    <button class="btn" id="go" style="width:100%;margin-top:12px">Unir y compartir</button></div>`;
  const files = []; const render = () => orderList($('#ol', el), files, render); render();
  $('input[type=file]', el).onchange = e => { files.push(...e.target.files); e.target.value = ''; render(); };
  $('#go', el).onclick = async () => {
    if (files.length < 2) return toast('Elegí al menos 2 PDFs');
    const b = $('#go', el); b.disabled = true; b.textContent = 'Uniendo…';
    try {
      const { PDFDocument } = await pdflib(); const out = await PDFDocument.create();
      for (const f of files) { const src = await PDFDocument.load(await readBuf(f), { ignoreEncryption: true }); (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p)); }
      await save(new Blob([await out.save()], { type: 'application/pdf' }), 'unido-' + K.today() + '.pdf');
    } catch (e) { console.error(e); toast('Error: ' + e.message); }
    b.disabled = false; b.textContent = 'Unir y compartir';
  };
}

const parseRange = (s, n) => {
  const out = [];
  s.split(/[,\s]+/).filter(Boolean).forEach(part => {
    const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) return;
    let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a, b] = [b, a];
    for (let i = a; i <= b; i++) if (i >= 1 && i <= n && !out.includes(i)) out.push(i);
  });
  return out;
};
function paginasPDF(el) {
  el.innerHTML = `<div class="card"><h2>Sacar o quedarte con páginas</h2>
    ${fileBtn('Elegir PDF', 'application/pdf,.pdf', false)}
    <p class="mute" id="info" style="margin-top:8px"></p>
    <label for="rg">Páginas (ej: 1-3, 5, 8)</label><input id="rg" inputmode="numeric" placeholder="1-3, 5">
    <div class="row" style="margin-top:12px"><button class="btn" id="keep">Quedarme con esas</button><button class="btn alt" id="drop">Borrar esas</button></div></div>`;
  let file = null, n = 0;
  $('input[type=file]', el).onchange = async e => {
    file = e.target.files[0]; if (!file) return;
    try { const { PDFDocument } = await pdflib(); const d = await PDFDocument.load(await readBuf(file), { ignoreEncryption: true }); n = d.getPageCount(); $('#info', el).textContent = `${file.name}: ${n} páginas`; }
    catch { toast('No pude leer ese PDF'); file = null; }
  };
  const run = async keep => {
    if (!file) return toast('Primero elegí un PDF');
    const sel = parseRange($('#rg', el).value, n); if (!sel.length) return toast('Escribí qué páginas');
    const idx = keep ? sel : Array.from({ length: n }, (_, i) => i + 1).filter(i => !sel.includes(i));
    if (!idx.length) return toast('No quedaría ninguna página');
    const { PDFDocument } = await pdflib(); const src = await PDFDocument.load(await readBuf(file), { ignoreEncryption: true }); const out = await PDFDocument.create();
    (await out.copyPages(src, idx.map(i => i - 1))).forEach(p => out.addPage(p));
    await save(new Blob([await out.save()], { type: 'application/pdf' }), baseName(file.name) + '-editado.pdf');
  };
  $('#keep', el).onclick = () => run(true); $('#drop', el).onclick = () => run(false);
}

function sigPad(canvas) {
  const x = canvas.getContext('2d'); let drawing = false, has = false;
  const fit = () => { const r = canvas.getBoundingClientRect(); const d = window.devicePixelRatio || 1; canvas.width = r.width * d; canvas.height = r.height * d; x.scale(d, d); x.lineWidth = 2.6; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#0b1f5c'; };
  fit();
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.onpointerdown = e => { drawing = true; has = true; canvas.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo(...pos(e)); };
  canvas.onpointermove = e => { if (!drawing) return; x.lineTo(...pos(e)); x.stroke(); };
  canvas.onpointerup = canvas.onpointercancel = () => { drawing = false; };
  return { clear: () => { x.clearRect(0, 0, canvas.width, canvas.height); has = false; }, has: () => has,
    png: () => { // recorta al trazo
      const d = x.getImageData(0, 0, canvas.width, canvas.height).data; let a = canvas.width, b = canvas.height, c2 = 0, d2 = 0;
      for (let yy = 0; yy < canvas.height; yy++) for (let xx = 0; xx < canvas.width; xx++) if (d[(yy * canvas.width + xx) * 4 + 3] > 10) { if (xx < a) a = xx; if (yy < b) b = yy; if (xx > c2) c2 = xx; if (yy > d2) d2 = yy; }
      if (c2 <= a) return null; const o = document.createElement('canvas'); o.width = c2 - a + 8; o.height = d2 - b + 8;
      o.getContext('2d').drawImage(canvas, a - 4, b - 4, o.width, o.height, 0, 0, o.width, o.height); return o;
    } };
}

function firmarPDF(el) {
  el.innerHTML = `<div class="card"><h2>1. Tu firma</h2>
    <canvas id="sig" style="width:100%;height:160px;background:#fff;border-radius:12px;touch-action:none"></canvas>
    <div class="row" style="margin-top:8px"><button class="btn alt sm" id="clr">Borrar</button><button class="btn alt sm" id="keepsig">Guardar firma para la próxima</button></div>
    <p class="mute" id="saved"></p></div>
    <div class="card"><h2>2. El PDF</h2>${fileBtn('Elegir PDF', 'application/pdf,.pdf', false)}
    <div class="row" style="margin-top:10px"><label style="flex:0 0 auto;margin:0">Página</label><input id="pn" type="number" min="1" value="1" style="max-width:90px"><span class="mute" id="pt"></span></div>
    <p class="mute">Tocá en la hoja donde va la firma.</p>
    <div id="prev" style="position:relative;touch-action:manipulation"></div>
    <label for="sz">Tamaño de la firma</label><input id="sz" type="range" min="10" max="60" value="28">
    <button class="btn" id="go" style="width:100%;margin-top:12px">Firmar y compartir</button></div>`;
  const pad = sigPad($('#sig', el));
  let savedSig = get('firma', null);
  const showSaved = () => { $('#saved', el).innerHTML = savedSig ? 'Tenés una firma guardada. <button class="btn alt sm" id="use">Usar la guardada</button>' : ''; const u = $('#use', el); if (u) u.onclick = () => { usingSaved = true; toast('Uso la firma guardada'); place(); }; };
  let usingSaved = false; showSaved();
  $('#clr', el).onclick = () => { pad.clear(); usingSaved = false; };
  $('#keepsig', el).onclick = () => { const c = pad.png(); if (!c) return toast('Primero firmá'); savedSig = c.toDataURL('image/png'); set('firma', savedSig); toast('Firma guardada'); showSaved(); };
  let file = null, pdoc = null, pos = null, vpW = 0, vpH = 0;
  const sigURL = () => { if (usingSaved && savedSig) return savedSig; const c = pad.png(); return c ? c.toDataURL('image/png') : null; };
  const place = () => {
    const prev = $('#prev', el); $('.sigmark', prev)?.remove(); if (!pos) return;
    const u = sigURL(); if (!u) return;
    const im = document.createElement('img'); im.src = u; im.className = 'sigmark';
    const w = prev.clientWidth * ($('#sz', el).value / 100);
    im.style.cssText = `position:absolute;left:${pos[0] * prev.clientWidth - w / 2}px;top:${pos[1] * prev.clientHeight}px;width:${w}px;transform:translateY(-50%);pointer-events:none;outline:1px dashed #60a5fa`;
    prev.appendChild(im);
  };
  const renderPage = async () => {
    if (!pdoc) return; const n = Math.max(1, Math.min(pdoc.numPages, +$('#pn', el).value || 1)); $('#pn', el).value = n;
    $('#pt', el).textContent = 'de ' + pdoc.numPages;
    const page = await pdoc.getPage(n); const prev = $('#prev', el); const W = prev.clientWidth || 340;
    const v = page.getViewport({ scale: 1 }); vpW = v.width; vpH = v.height;
    const vp = page.getViewport({ scale: (W / v.width) * 2 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = '100%'; c.style.display = 'block'; c.style.borderRadius = '6px';
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    prev.innerHTML = ''; prev.appendChild(c); pos = null;
  };
  $('input[type=file]', el).onchange = async e => {
    file = e.target.files[0]; if (!file) return;
    try { const lib = await pdfjs(); pdoc = await lib.getDocument({ data: new Uint8Array(await readBuf(file)) }).promise; $('#pn', el).value = pdoc.numPages; await renderPage(); }
    catch (er) { console.error(er); toast('No pude abrir ese PDF'); }
  };
  $('#pn', el).onchange = renderPage;
  $('#prev', el).onclick = e => { const r = e.currentTarget.getBoundingClientRect(); pos = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; place(); };
  $('#sz', el).oninput = place;
  $('#go', el).onclick = async () => {
    const u = sigURL(); if (!u) return toast('Primero firmá arriba'); if (!file) return toast('Elegí el PDF'); if (!pos) return toast('Tocá en la hoja dónde va la firma');
    try {
      const { PDFDocument } = await pdflib(); const d = await PDFDocument.load(await readBuf(file), { ignoreEncryption: true });
      const png = await d.embedPng(await (await fetch(u)).arrayBuffer());
      const page = d.getPage(+$('#pn', el).value - 1); const { width, height } = page.getSize();
      const w = width * ($('#sz', el).value / 100), h = w * png.height / png.width;
      page.drawImage(png, { x: pos[0] * width - w / 2, y: height - pos[1] * height - h / 2, width: w, height: h });
      await save(new Blob([await d.save()], { type: 'application/pdf' }), baseName(file.name) + '-firmado.pdf');
    } catch (e) { console.error(e); toast('Error: ' + e.message); }
  };
}

/* =================== QR =================== */
tool({
  id: 'qr', group: 'Documentos', name: 'QR', desc: 'Crear (link, WiFi, WhatsApp) y leer', icon: 'qr', color: 'var(--b)', tags: 'codigo escanear wifi',
  render(el) {
    el.innerHTML = `<div id="tabs"></div><div id="body"></div>`;
    const body = $('#body', el); let stop = null;
    const pick = m => { if (stop) { stop(); stop = null; } set('qrtab', m); stop = (m === 'leer' ? qrRead : qrMake)(K.fresh(body)) || null; };
    const cur = get('qrtab', 'leer');
    seg($('#tabs', el), [['leer', 'Leer QR'], ['crear', 'Crear QR']], cur, pick); pick(cur);
    return () => { if (stop) stop(); };
  }
});
function qrMake(el) {
  el.innerHTML = `<div id="kind"></div><div class="card" id="form"></div>
    <div class="card" id="outc" hidden><div class="qrbox"><img id="qimg" alt="Código QR"></div>
    <div class="row" style="margin-top:12px"><button class="btn" id="sv">Guardar / compartir</button><button class="btn alt" id="cp">Copiar contenido</button></div></div>`;
  const forms = {
    texto: `<label for="t">Link o texto</label><textarea id="t" placeholder="https://… o cualquier texto"></textarea>`,
    wifi: `<label for="s">Nombre de la red (WiFi)</label><input id="s"><label for="p">Contraseña</label><input id="p"><p class="mute">Al escanearlo, el otro celular se conecta solo.</p>`,
    wa: `<label for="n">Número con código de área (ej: 11 2345 6789)</label><input id="n" inputmode="tel"><label for="m">Mensaje (opcional)</label><input id="m">`
  };
  let kind = get('qrkind', 'texto'), content = '';
  const build = () => {
    const v = id => ($('#' + id, el)?.value || '').trim();
    if (kind === 'texto') content = v('t');
    if (kind === 'wifi') content = v('s') ? `WIFI:T:WPA;S:${v('s').replace(/([\\;,:"])/g, '\\$1')};P:${v('p').replace(/([\\;,:"])/g, '\\$1')};;` : '';
    if (kind === 'wa') { const n = K.waNumber(v('n')); content = n ? `https://wa.me/${n}${v('m') ? '?text=' + encodeURIComponent(v('m')) : ''}` : ''; }
    if (!content) { $('#outc', el).hidden = true; return; }
    try {
      const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(content))); q.make();
      $('#qimg', el).src = q.createDataURL(10, 4); $('#outc', el).hidden = false;
    } catch { toast('Texto demasiado largo para un QR'); }
  };
  const setKind = k => { kind = k; set('qrkind', k); $('#form', el).innerHTML = forms[k]; $('#form', el).oninput = build; build(); };
  load('lib/qrcode.js').then(() => { seg($('#kind', el), [['texto', 'Link / texto'], ['wifi', 'WiFi'], ['wa', 'WhatsApp']], kind, setKind); setKind(kind); });
  $('#sv', el).onclick = async () => { const b = await (await fetch($('#qimg', el).src)).blob(); save(b, 'qr.png'); };
  $('#cp', el).onclick = () => copy(content);
}
function qrRead(el) {
  el.innerHTML = `<div class="card"><button class="btn" id="cam" style="width:100%">Escanear con la cámara</button>
    <video id="vid" playsinline muted style="width:100%;border-radius:12px;margin-top:10px;background:#000" hidden></video>
    <div class="row" style="margin-top:10px">${fileBtn('Leer desde una foto o captura', 'image/*', false, 'alt')}</div></div>
    <div class="card" id="res" hidden><h2>Resultado</h2><p id="rt" style="overflow-wrap:anywhere;font-size:17px"></p>
    <div class="row"><button class="btn alt" id="rc">Copiar</button><a class="btn" id="ro" style="text-align:center;text-decoration:none" target="_blank" rel="noopener" hidden>Abrir</a></div></div>`;
  let stream = null, raf = 0;
  const show = txt => {
    vibrate(60); $('#res', el).hidden = false; $('#rt', el).textContent = txt;
    const isUrl = /^https?:\/\//i.test(txt); const o = $('#ro', el); o.hidden = !isUrl; if (isUrl) o.href = txt;
    $('#rc', el).onclick = () => copy(txt);
    const hist = get('qrhist', []); if (hist[0] !== txt) { hist.unshift(txt); set('qrhist', hist.slice(0, 20)); }
  };
  const vibrate = K.vibrate;
  const stopCam = () => { cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; const v = $('#vid', el); if (v) v.hidden = true; const b = $('#cam', el); if (b) b.textContent = 'Escanear con la cámara'; };
  $('#cam', el).onclick = async () => {
    if (stream) return stopCam();
    try {
      await load('lib/jsQR.js');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const v = $('#vid', el); v.srcObject = stream; v.hidden = false; await v.play(); $('#cam', el).textContent = 'Parar cámara';
      const c = document.createElement('canvas'); const x = c.getContext('2d', { willReadFrequently: true });
      const tick = () => {
        if (!stream) return;
        if (v.readyState === v.HAVE_ENOUGH_DATA) {
          const s = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * s; c.height = v.videoHeight * s;
          x.drawImage(v, 0, 0, c.width, c.height);
          const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
          if (r && r.data) { show(r.data); stopCam(); return; }
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) { stopCam(); toast('No pude usar la cámara. Probá con una foto.'); }
  };
  $('input[type=file]', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return; e.target.value = '';
    await load('lib/jsQR.js');
    const img = new Image(); img.onload = () => {
      for (const max of [1200, 800, 1800]) {
        const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
        if (r && r.data) { URL.revokeObjectURL(img.src); return show(r.data); }
      }
      URL.revokeObjectURL(img.src); toast('No encontré un QR en esa imagen');
    };
    img.src = URL.createObjectURL(f);
  };
  return stopCam;
}

/* =================== FOTOS =================== */
tool({
  id: 'fotos', group: 'Documentos', name: 'Fotos', desc: 'Achicar, pasar a JPG, sacar ubicación', icon: 'photo', color: 'var(--p)', tags: 'imagen comprimir heic jpg reducir',
  render(el) {
    el.innerHTML = `<div class="card"><h2>Achicar fotos para mandar</h2>
      <p class="mute">Las pasa a JPG, les baja el peso y les borra los datos ocultos (ubicación, modelo del celular).</p>
      ${fileBtn('Elegir fotos', 'image/*', true)}
      <label for="q">Calidad</label><div id="qs"></div>
      <div class="list" id="out" style="margin-top:12px"></div>
      <button class="btn" id="all" style="width:100%;margin-top:12px" hidden>Compartir todas</button></div>`;
    const levels = { chica: [1280, 0.7], media: [2000, 0.8], alta: [3000, 0.9] };
    let lvl = get('fotolvl', 'media'), results = [];
    seg($('#qs', el), [['chica', 'Chica (WhatsApp)'], ['media', 'Media'], ['alta', 'Alta']], lvl, v => { lvl = v; set('fotolvl', v); });
    const kb = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
    $('input[type=file]', el).onchange = async e => {
      const files = [...e.target.files]; e.target.value = ''; results = []; const out = $('#out', el); out.innerHTML = '<p class="mute">Procesando…</p>';
      for (const f of files) {
        try { const [m, q] = levels[lvl]; const r = await imgToJpeg(f, m, q); results.push({ name: baseName(f.name) + '.jpg', blob: r.blob, before: f.size }); }
        catch { results.push({ name: f.name, err: true }); }
      }
      out.innerHTML = results.map((r, i) => r.err ? `<div class="item"><div>${esc(r.name)}: no se pudo</div></div>` :
        `<div class="item"><div>${esc(r.name)}<br><span class="mute">${kb(r.before)} → <b>${kb(r.blob.size)}</b></span></div><button class="btn sm" data-i="${i}">Guardar</button></div>`).join('');
      out.onclick = ev => { const b = ev.target.closest('[data-i]'); if (b) { const r = results[b.dataset.i]; save(r.blob, r.name); } };
      $('#all', el).hidden = results.filter(r => !r.err).length < 2;
    };
    $('#all', el).onclick = async () => {
      const files = results.filter(r => !r.err).map(r => new File([r.blob], r.name, { type: 'image/jpeg' }));
      if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files }); } catch {} }
      else for (const r of results) if (!r.err) await save(r.blob, r.name);
    };
  }
});
})();
