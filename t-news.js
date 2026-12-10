/* Kit — Noticias y tarjeta "Hoy" del inicio */
(() => {
const { $, $$, esc, get, set, toast, seg, tool, money } = K;
const TOP = [['portada', 'Portada'], ['economia', 'Economía'], ['israel', 'Israel'], ['futbol', 'Fútbol'], ['mundo', 'Mundo']];
const ago = ts => { const m = Math.round((Date.now() / 1000 - ts) / 60); return m < 2 ? 'recién' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
async function loadNews(force) {
  const c = get('news', null);
  if (!force && c && Date.now() - c.got < 20 * 60e3) return c;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch('data/news.json', { cache: 'no-cache', signal: ctl.signal }); clearTimeout(t);
    if (!r.ok) throw 0; const j = await r.json(); j.got = Date.now(); set('news', j); return j;
  } catch { return c; }
}
const openItem = it => {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="mbox">${it.i ? `<img src="${esc(it.i)}" alt="" style="width:100%;border-radius:14px;max-height:220px;object-fit:cover;margin-bottom:10px" onerror="this.remove()">` : ''}
    <p class="mute" style="margin:0 0 4px">${esc(it.s)} · ${ago(it.d)}</p><h2 style="font-size:22px;line-height:1.25;margin:0 0 10px">${esc(it.t)}</h2>
    ${it.x ? `<p style="margin:0 0 14px;color:var(--ink2)">${esc(it.x)}</p>` : ''}
    <a class="btn" href="${esc(it.l)}" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none">Leer la nota completa</a>
    <button class="btn alt" data-close style="width:100%;margin-top:8px">Cerrar</button></div>`;
  document.body.appendChild(m); m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); };
};
const row = (it, k) => `<a href="#" data-n="${k}">${it.i ? `<img src="${esc(it.i)}" alt="" loading="lazy" style="width:76px;height:76px;object-fit:cover;border-radius:12px;flex:0 0 auto" onerror="this.remove()">` : ''}<div><b>${esc(it.t)}</b><small>${esc(it.s)} · ${ago(it.d)}</small></div></a>`;

tool({
  id: 'noticias', group: 'Hoy', name: 'Noticias', desc: 'Titulares de economía, Israel, fútbol y más, actualizados cada hora', icon: 'news', color: 'var(--r)', tags: 'noticias titulares diario economia israel futbol mundo',
  render(el) {
    let tab = get('newstab', 'portada'), data = null;
    el.innerHTML = `<div id="tb"></div><div class="card news" id="nl"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div><p class="mute" id="when" style="text-align:center"></p>`;
    const paint = () => {
      const list = data && data.topics && data.topics[tab] || [];
      $('#nl', el).innerHTML = list.length ? list.map((it, k) => row(it, k)).join('') : `<p class="mute" style="margin:6px 0">Todavía no hay noticias guardadas. Se actualizan solas cada hora; abrí esta sección con internet.</p>`;
      $('#nl', el).onclick = e => { const a = e.target.closest('[data-n]'); if (a) { e.preventDefault(); openItem(list[+a.dataset.n]); } };
      $('#when', el).textContent = data && data.at ? `Actualizado ${ago(data.at)}` + (navigator.onLine ? '' : ' · sin internet') : '';
    };
    seg($('#tb', el), TOP, tab, v => { tab = v; set('newstab', v); paint(); });
    loadNews(true).then(d => { if (!el.isConnected) return; data = d; paint(); });
  }
});

K.renderToday = async box => {
  const paint = (rates, news) => {
    if (!box.isConnected) return;
    const R = rates && rates.rates; const pick = [['blue', 'Blue'], ['bolsa', 'MEP'], ['oficial', 'Oficial']].filter(([k]) => R && R[k]);
    const heads = news && news.topics ? (news.topics.portada || []).slice(0, 3) : [];
    if (!pick.length && !heads.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="today">${pick.length ? `<div class="rates">${pick.map(([k, n]) => `<div><span>Dólar ${n}</span><b>${money(+R[k].venta)}</b></div>`).join('')}</div>` : ''}
      ${heads.length ? `<div class="heads" ${pick.length ? '' : 'style="border-top:0;margin-top:0"'}>${heads.map((h, i) => `<a href="#" data-h="${i}">${esc(h.t)}<small>${esc(h.s)} · ${ago(h.d)}</small></a>`).join('')}</div><button class="more" data-t="noticias">Ver todas las noticias</button>` : ''}</div>`;
    box.onclick = e => { const a = e.target.closest('[data-h]'); if (a) { e.preventDefault(); openItem(heads[+a.dataset.h]); } };
  };
  let rates = get('dolar', null), news = get('news', null);
  paint(rates, news);
  if (navigator.onLine) {
    if ((!rates || Date.now() - rates.at > 30 * 60e3) && K.fetchRates) rates = await K.fetchRates().catch(() => rates);
    news = await loadNews(false);
    paint(rates, news);
  }
};
})();
