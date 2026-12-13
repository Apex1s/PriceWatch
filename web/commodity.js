'use strict';
// Commodity view (G7 I2): every series of one commodity as separate lines, one chart per unit, with an Info legend.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 1) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  const mno = iso => { const [y, m] = iso.split('-').map(Number); return y * 12 + m - 1; };
  const mdate = n => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}-01`;
  const INK = ['var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)', 'var(--l5)', 'var(--l6)'];
  const DASH = ['', '7 4', '2 3', '10 3 2 3', '4 4', '1 2'];
  const ns = v => v ? esc(v) : '<span class="ns">not stated</span>';
  // G7 I5: span in months (0 = all) and frequency (m, q, y), kept in the address so a view can be bookmarked.
  const qs = new URLSearchParams(location.search);
  const opt = {span: ['12', '36', '60', '120', '0'].includes(qs.get('span')) ? Number(qs.get('span')) : 60, freq: ['m', 'q', 'y'].includes(qs.get('f')) ? qs.get('f') : 'm'};
  const STEP = {m: 1, q: 3, y: 12}, FREQ = {m: 'monthly', q: 'quarterly averages', y: 'yearly averages'};
  const drawn = [];
  let current = null, fullData = null;

  function chart(group, full) {
    const step = STEP[opt.freq];
    const lines = group.series.map((s, i) => ({s, i, p: PW.resample((full.get(s.id) || {}).points, opt.freq)})).filter(l => l.p.length);
    if (!lines.length) { drawn.push(null); return '<p class="empty">No observations to draw at this frequency.</p>'; }
    const end = Math.max(...lines.map(l => mno(l.p.at(-1).date)));
    const start = opt.span ? end - opt.span + 1 : Math.min(...lines.map(l => mno(l.p[0].date)));
    const cut = lines.map(l => ({...l, p: l.p.filter(q => mno(q.date) >= start)})).filter(l => l.p.length);
    drawn.push({label: group.label, unit: group.unit, lines: cut});
    if (!cut.length) return '<p class="empty">No observations in this time span.</p>';
    const vals = cut.flatMap(l => l.p.map(q => q.value)), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.0618 || 1;
    const W = 610, H = 377, L = 55, R = 21, T = 21, B = 34;
    const x = n => L + (n - start) * (W - L - R) / Math.max(1, end - start), y = v => T + (hi + pad - v) * (H - T - B) / (hi - lo + 2 * pad);
    const grid = [0, 0.382, 0.618, 1].map(t => { const v = lo + t * (hi - lo); return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink-soft)">${fmt(v, v >= 100 ? 0 : 1)}</text>`; }).join('');
    const paths = cut.map(l => {
      const d = l.p.map((q, k) => `${k && mno(q.date) - mno(l.p[k - 1].date) === step ? 'L' : 'M'}${x(mno(q.date)).toFixed(1)},${y(q.value).toFixed(1)}`).join('');
      const apart = (a, b) => !a || !b || mno(b.date) - mno(a.date) !== step;  // no neighbour on either side: a dot, or the value would not show
      const one = l.p.filter((q, k) => apart(l.p[k - 1], q) && apart(q, l.p[k + 1])).map(q => `<circle cx="${x(mno(q.date)).toFixed(1)}" cy="${y(q.value).toFixed(1)}" r="3" fill="${INK[l.i % 6]}"/>`).join('');
      return `<path d="${d}" fill="none" stroke="${INK[l.i % 6]}" stroke-width="2" stroke-dasharray="${DASH[l.i % 6]}" stroke-linejoin="round"><title>${esc(l.s.name)}</title></path>${one}`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(group.label)}: ${cut.length} series from ${esc(month(mdate(start)))} to ${esc(month(mdate(end)))}, drawn separately">
      ${grid}${paths}<text x="${L}" y="${H - 8}" font-size="11" fill="var(--ink-soft)">${esc(month(mdate(start)))}</text>
      <text x="${W - R}" y="${H - 8}" font-size="11" fill="var(--ink-soft)" text-anchor="end">${esc(month(mdate(end)))}</text></svg>`;
  }

  function legend(group) {
    return `<div class="matrix"><table class="legend"><caption class="sr">Info: what each line is</caption>
      <thead><tr><th scope="col">Line</th><th scope="col">Where</th><th scope="col">Terms</th><th scope="col">Side</th><th scope="col">Price type</th><th scope="col">Spec</th><th scope="col">Produced by</th><th scope="col">Unit</th><th scope="col">Latest</th></tr></thead>
      <tbody>${group.series.map((s, i) => { const d = s.descriptors || {}, last = s.summary && s.summary.last;
        return `<tr><th scope="row"><span class="sw" style="border-color:${INK[i % 6]};border-top-style:${DASH[i % 6] ? 'dashed' : 'solid'}"></span> ${esc(s.name)}</th>
          <td>${ns(d.route || d.location)}</td><td>${ns(d.incoterm)}</td><td>${ns(d.market_side)}</td><td>${ns(d.price_type)}</td><td>${ns(d.spec)}</td><td>${ns(d.approach)}</td>
          <td>${ns(s.unit)}</td><td class="v">${last ? fmt(last.value, 1) + ' · ' + esc(month(last.date)) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
  }

  async function show(c) {
    $('cap').textContent = `Commodity view · ${c.series.length} series · ${c.publishers.join(', ')}`;
    $('title').textContent = c.label; document.title = 'PriceWatch · ' + c.label;
    $('lede').textContent = 'Every series of this commodity, as separate lines. Each keeps its own place, terms and source; none is averaged with another. Quarterly and yearly values average one series\' own months, and a period is drawn only when all its months are published.';
    current = c;
    fullData = fullData || new Map(await Promise.all(c.series.map(async s => {
      const r = await fetch('/api/series?id=' + encodeURIComponent(s.id), {cache: 'no-store'});
      return [s.id, r.ok ? await r.json() : {}];
    })));
    const full = fullData; drawn.length = 0;
    const sel = (id, label, pairs, value) => `<label>${label} <select id="${id}">${pairs.map(([v, t]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
    $('view').innerHTML = `<form class="settings" id="settings">${sel('span', 'Time span', [[12, '1 year'], [36, '3 years'], [60, '5 years'], [120, '10 years'], [0, 'All']], opt.span)}${sel('freq', 'Frequency', [['m', 'Monthly'], ['q', 'Quarterly'], ['y', 'Yearly']], opt.freq)}</form>` + PW.unitGroups(c.series).map((g, gi) => {
      const grp = {label: c.label, unit: g.label, series: g.series};
      return `<section class="unitchart"><h2>${esc(g.label)}</h2>${chart(grp, full)}<p class="exports"><button type="button" data-csv="${gi}">Download CSV</button> <button type="button" data-png="${gi}">Download PNG</button></p>${legend(grp)}</section>`;
    }).join('') + `<p><a href="/catalog?q=${encodeURIComponent(c.label)}">${esc(c.label)} in the catalog</a> · <a href="/commodity">All commodities</a></p>`;
  }

  const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const fileName = (d, ext) => `pricewatch-${current.key}-${String(d.unit).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${opt.freq}.${ext}`;

  function exportCsv(d) {
    const dates = [...new Set(d.lines.flatMap(l => l.p.map(q => q.date)))].sort();
    const by = d.lines.map(l => new Map(l.p.map(q => [q.date, q.value])));
    const rows = [['date', ...d.lines.map(l => `${l.s.name} (${l.s.unit})`)], ...dates.map(t => [t, ...by.map(m => m.has(t) ? +m.get(t).toFixed(4) : '')])];
    rows.push([], [`Values: ${FREQ[opt.freq]}; empty cell = no published value. Sources: ${[...new Set(d.lines.map(l => l.s.source_url))].join(' ')}`]);
    save(new Blob([PW.csv(rows)], {type: 'text/csv;charset=utf-8'}), fileName(d, 'csv'));
  }

  function exportPng(svg, d) {
    const css = getComputedStyle(svg);
    const text = new XMLSerializer().serializeToString(svg).replace(/var\((--[\w-]+)\)/g, (_, v) => css.getPropertyValue(v).trim() || '#555');
    const W = 1220, H = 754, img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H + 40;
      const g = cv.getContext('2d'); g.fillStyle = getComputedStyle(document.body).backgroundColor || '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, W, H); g.fillStyle = css.getPropertyValue('--ink-soft').trim() || '#555'; g.font = '20px sans-serif';
      g.fillText(`PriceWatch · ${d.label} · ${d.unit} · ${FREQ[opt.freq]} · ${d.lines.map(l => l.s.name).join(' | ')}`.slice(0, 120), 20, H + 28);
      cv.toBlob(b => save(b, fileName(d, 'png')), 'image/png');
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text.includes('xmlns=') ? text : text.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
  }

  $('view').addEventListener('change', e => {
    if (!current || !['span', 'freq'].includes(e.target.id)) return;
    opt[e.target.id] = e.target.id === 'span' ? Number(e.target.value) : e.target.value;
    const u = new URL(location.href); u.searchParams.set('span', opt.span); u.searchParams.set('f', opt.freq); history.replaceState(null, '', u);
    show(current);
  });
  $('view').addEventListener('click', e => {
    const b = e.target.closest('button[data-csv],button[data-png]'); if (!b) return;
    const gi = Number(b.dataset.csv ?? b.dataset.png), d = drawn[gi]; if (!d || !d.lines.length) return;
    if (b.dataset.csv !== undefined) exportCsv(d); else exportPng(b.closest('section').querySelector('svg'), d);
  });

  function index(list) {
    $('view').innerHTML = `<div class="cards">${list.map(c => { const f = PW.palette(c.series[0]);
      return `<a href="/commodity?c=${encodeURIComponent(c.key)}" style="--c:${f.accent}"><b>${esc(c.label)}</b><span>${c.series.length} series · ${esc(c.publishers.join(', '))}</span></a>`; }).join('')}</div>`;
  }

  (async () => {
    try {
      const res = await fetch('/api/state', {cache: 'no-store'});
      if (!res.ok) throw Error('Coordinator returned HTTP ' + res.status);
      const state = await res.json(), list = PW.commodities(state.series || []), key = new URLSearchParams(location.search).get('c');
      $('notice').textContent = state.asof ? 'Last refresh ' + new Date(state.asof).toLocaleString() + '. Read-only page.' : 'No refresh recorded yet.';
      const c = key && list.find(x => x.key === key);
      if (key && !c) { $('view').innerHTML = '<p class="empty">No series for this commodity. <a href="/commodity">All commodities</a></p>'; return; }
      if (c) await show(c); else index(list);
    } catch (e) {
      $('notice').textContent = 'Local coordinator unavailable: ' + e.message;
    }
  })();
})();
