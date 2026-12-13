'use strict';
// Commodity view (G7 I2): every series of one commodity as separate lines, one chart per unit, with an Info legend.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 1) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  const {mno} = PWChart;
  const INK = ['var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)', 'var(--l5)', 'var(--l6)'];
  const DASH = ['', '7 4', '2 3', '10 3 2 3', '4 4', '1 2'];
  const ns = v => v ? esc(v) : '<span class="ns">not stated</span>';
  // G7 I5: span in months (0 = all) and frequency (m, q, y), kept in the address so a view can be bookmarked.
  const qs = new URLSearchParams(location.search);
  const opt = {span: ['12', '36', '60', '120', '0'].includes(qs.get('span')) ? Number(qs.get('span')) : 60, freq: ['m', 'q', 'y'].includes(qs.get('f')) ? qs.get('f') : 'm'};
  const STEP = {m: 1, q: 3, y: 12}, FREQ = {m: 'monthly', q: 'quarterly averages', y: 'yearly averages'};
  const drawn = [];
  let current = null, fullData = null, list = [];
  const cache = new Map();

  function chart(group, full) {
    const step = STEP[opt.freq];
    const lines = group.series.map((s, i) => ({s, i, p: PW.resample((full.get(s.id) || {}).points, opt.freq)})).filter(l => l.p.length);
    if (!lines.length) { drawn.push(null); return '<p class="empty">No observations to draw at this frequency.</p>'; }
    const end = Math.max(...lines.map(l => mno(l.p.at(-1).date)));
    const start = opt.span ? end - opt.span + 1 : Math.min(...lines.map(l => mno(l.p[0].date)));
    const cut = lines.map(l => ({...l, p: l.p.filter(q => mno(q.date) >= start)})).filter(l => l.p.length);
    drawn.push({label: group.label, unit: group.unit, lines: cut});
    if (!cut.length) return '<p class="empty">No observations in this time span.</p>';
    return '<div class="panel chart"><div class="draw"></div><div class="legend">' + cut.map(l => { const v = PW.variant(l.s, current.key);
      return `<span><svg width="34" height="10" aria-hidden="true"><line x1="0" x2="34" y1="5" y2="5" stroke="${INK[l.i % 6]}" stroke-width="2.5" stroke-dasharray="${DASH[l.i % 6]}"/></svg><a href="/?s=${encodeURIComponent(l.s.id)}">${esc(v.label)}</a> ${esc(v.source)}</span>`; }).join('') + (cut.some(l => l.p.some((q, k) => k && mno(q.date) - mno(l.p[k - 1].date) > step)) ? '<span>Breaks and single dots: no value published in between</span>' : '') + '<span class="how">Point at the chart to read any month</span></div></div>';
  }
  // Lines are drawn after the panels are in the page, so each chart takes its real width.
  function paint() {
    [...$('view').querySelectorAll('.unitchart')].forEach((sec, gi) => {
      const d = drawn[gi], box = sec.querySelector('.draw'); if (!d || !box) return;
      const end = Math.max(...d.lines.map(l => mno(l.p.at(-1).date))), first = Math.min(...d.lines.map(l => mno(l.p[0].date)));
      PWChart.draw(box, {label: `${d.label}, ${d.unit}: ${d.lines.length} series, ${FREQ[opt.freq]}`, start: Math.max(first, opt.span ? end - opt.span + 1 : first), end, step: STEP[opt.freq],
        lines: d.lines.map(l => { const v = PW.variant(l.s, current.key); return {name: `${v.label} · ${v.source}`, unit: l.s.unit, points: l.p, ink: INK[l.i % 6], dash: DASH[l.i % 6]}; })});
    });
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
    $('cap').textContent = `Compare · ${c.series.length} series · ${c.publishers.join(', ')}`;
    $('title').textContent = c.label; document.title = 'PriceWatch · ' + c.label;
    $('lede').textContent = 'Every series of this commodity, as separate lines. Each keeps its own place, terms and source; none is averaged with another. Quarterly and yearly values average one series\' own months, and a period is drawn only when all its months are published.';
    current = c;
    renderBar();
    fullData = new Map(await Promise.all(c.series.map(async s => {
      if (!cache.has(s.id)) { const r = await fetch('/api/series?id=' + encodeURIComponent(s.id), {cache: 'no-store'}); if (!r.ok) return [s.id, {}]; cache.set(s.id, await r.json()); }
      return [s.id, cache.get(s.id)];
    })));
    if (current !== c) return;   // another commodity was chosen while this one loaded
    const full = fullData; drawn.length = 0;
    $('view').innerHTML = PW.unitGroups(c.series).map((g, gi) => {
      const grp = {label: c.label, unit: g.label, series: g.series};
      return `<section class="unitchart"><div class="head"><h2>${esc(g.label)}</h2><p class="exports"><button type="button" data-csv="${gi}">CSV</button> <button type="button" data-png="${gi}">PNG</button></p></div>${chart(grp, full)}<details class="more" open><summary>What each line is</summary>${legend(grp)}</details></section>`;
    }).join('') + `<p><a href="/catalog?q=${encodeURIComponent(c.label)}">${esc(c.label)} in the full list</a></p>`;
    paint();
  }

  function renderBar() {
    const buttons = (id, label, pairs, value) => `<div class="spans" role="group" aria-label="${label}">${pairs.map(([v, t]) => `<button type="button" data-${id}="${v}" aria-pressed="${String(v) === String(value)}">${t}</button>`).join('')}</div>`;
    const groups = PW.MARKETS.map(([k, l]) => [l, list.filter(c => (c.series[0].market || 'fertilizers-other') === k)]).filter(([, cs]) => cs.length);
    $('bar').innerHTML = `<label>Commodity <select id="pick">${groups.map(([l, cs]) => `<optgroup label="${esc(l)}">${cs.map(c => `<option value="${esc(c.key)}"${c === current ? ' selected' : ''}>${esc(c.label)} (${c.series.length})</option>`).join('')}</optgroup>`).join('')}</select></label>` +
      buttons('span', 'Time span', [[12, '1 year'], [36, '3 years'], [60, '5 years'], [120, '10 years'], [0, 'All']], opt.span) + buttons('freq', 'Frequency', [['m', 'Monthly'], ['q', 'Quarterly'], ['y', 'Yearly']], opt.freq);
  }

  const fileName = (d, ext) => `pricewatch-${current.key}-${String(d.unit).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${opt.freq}.${ext}`;

  const exportCsv = d => PWChart.saveCsv(d.lines.map(l => ({name: l.s.name, unit: l.s.unit, points: l.p})), `Values: ${FREQ[opt.freq]}; empty cell = no published value. Sources: ${[...new Set(d.lines.map(l => l.s.source_url))].join(' ')}`, fileName(d, 'csv'));
  const exportPng = (box, d) => PWChart.savePng(box, `PriceWatch · ${d.label} · ${d.unit} · ${FREQ[opt.freq]} · ${d.lines.map(l => l.s.name).join(' | ')}`, fileName(d, 'png'));

  function address(push) {
    const u = new URL(location.href); u.searchParams.set('c', current.key); u.searchParams.set('span', opt.span); u.searchParams.set('f', opt.freq);
    history[push ? 'pushState' : 'replaceState'](null, '', u);
  }
  const go = (c, push) => { current = c; if (push) address(true); return show(c).catch(e => { $('notice').textContent = 'Could not load this commodity: ' + e.message; }); };
  $('bar').addEventListener('change', e => { const c = e.target.id === 'pick' && list.find(x => x.key === e.target.value); if (c) go(c, true).then(() => $('pick').focus()); });
  $('bar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !current) return;
    const key = b.dataset.span !== undefined ? 'span' : 'freq', val = b.dataset[key]; opt[key] = key === 'span' ? Number(val) : val;
    address(false); show(current).then(() => $('bar').querySelector(`[data-${key}="${val}"]`).focus({preventScroll: true}));
  });
  window.addEventListener('popstate', () => { const c = list.find(x => x.key === new URLSearchParams(location.search).get('c')) || list[0]; if (c) go(c, false); });
  $('view').addEventListener('click', e => {
    const b = e.target.closest('button[data-csv],button[data-png]'); if (!b) return;
    const gi = Number(b.dataset.csv ?? b.dataset.png), d = drawn[gi]; if (!d || !d.lines.length) return;
    if (b.dataset.csv !== undefined) exportCsv(d); else exportPng(b.closest('section').querySelector('.draw'), d);
  });

  (async () => {
    try {
      const res = await fetch('/api/state', {cache: 'no-store'});
      if (!res.ok) throw Error('Coordinator returned HTTP ' + res.status);
      const state = await res.json(), key = new URLSearchParams(location.search).get('c'), order = PW.pickerGroups(state.series || []).map(g => g.commodity);
      const at = c => { const i = order.indexOf(c.key); return i < 0 ? 999 : i; };
      list = PW.commodities(state.series || []).sort((a, b) => at(a) - at(b));
      $('notice').textContent = state.asof ? 'Last refresh ' + new Date(state.asof).toLocaleString() + '. Read-only page.' : 'No refresh recorded yet.';
      const c = key ? list.find(x => x.key === key) : list[0];
      if (!c) { if (list.length) renderBar(); $('view').innerHTML = `<p class="empty">${key ? 'No series for this commodity. Choose another above.' : 'No series yet. Run a refresh from Prices.'}</p>`; return; }
      current = c; await show(c);
    } catch (e) {
      $('notice').textContent = 'Local coordinator unavailable: ' + e.message;
    }
  })();
})();
