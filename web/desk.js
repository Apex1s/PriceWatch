'use strict';
// Prices (home): pick a series on the left, read it on the right. The picker, chart and figures stay in one view.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const signed = (v, d = 2) => !Number.isFinite(v) ? '—' : (v > 0 ? '▲ +' : v < 0 ? '▼ −' : '■ ') + fmt(Math.abs(v), d);
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  const short = s => String(s.name || s.id).replace(/^(U\.S\. PPI|World Bank|Eurostat|Comex Stat|INDEC): /, '');
  const band = (lo, hi) => { const d = hi < 10 ? 2 : hi < 1000 ? 1 : 0; return `${fmt(lo, d)} – ${fmt(hi, d)}`; };
  const isWB = s => String(s.id).startsWith('WB.');
  const SPANS = [[12, '1 year'], [36, '3 years'], [60, '5 years'], [120, '10 years'], [0, 'All']];
  const OUTLOOK_INK = ['var(--o1)', 'var(--o2)', 'var(--o3)', 'var(--o4)'];
  const mno = PWChart.mno;
  const params = new URLSearchParams(location.search);
  let state = null, selected = params.get('s'), lastEvent = 0, polling = false, loaded = null, lost = false;
  let span = SPANS.some(([n]) => String(n) === params.get('span')) ? Number(params.get('span')) : 60;
  const full = new Map(), pending = new Map();   // full series by id|asof; fetch errors/in-flight by id|asof

  async function api(path, body) {
    const res = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.error || 'Coordinator returned HTTP ' + res.status);
    return data;
  }

  const current = () => state && state.series.find(s => s.id === selected);
  const cacheKey = id => id + '|' + (state && state.asof || '');
  const siblings = s => { const c = (s.descriptors || {}).commodity; return c ? state.series.filter(x => (x.descriptors || {}).commodity === c) : [s]; };

  // The address keeps the series and time span, so a view can be bookmarked and the Back button works.
  function address(push) {
    const u = new URL(location.href); u.searchParams.set('s', selected); u.searchParams.set('span', span);
    history[push ? 'pushState' : 'replaceState'](null, '', u);
  }
  function select(id, push = true) {
    if (!state.series.some(s => s.id === id)) return;
    selected = id; clearRecords(); if (push) address(true); render();
    if ($('detailSection').getBoundingClientRect().top < 0) window.scrollTo({top: 0});
  }
  const picker = PWPicker.mount($('picker'), {onSelect: id => select(id)});

  function renderStatus() {
    $('run').disabled = state.running; $('run').textContent = state.running ? 'Refreshing…' : 'Refresh sources';
    const ages = state.series.map(s => s.summary).filter(Boolean).map(x => PW.age(x.last.date));
    const wb = state.series.find(s => isWB(s) && String(s.source_url || '').includes('/doc/'));
    const url = wb ? String(wb.source_url) : '', release = url ? url.slice(url.indexOf('/doc/') + 5, url.indexOf('/doc/') + 17) : '';
    const sources = PW.SOURCES.filter(x => state.series.some(s => String(s.id).startsWith(x.prefix))).map(x => esc(x.short) + (x.prefix === 'WB.' && release ? ` (release ${esc(release)}…)` : ''));
    const item = (cap, val) => `<p><span class="cap">${cap}</span><br>${val}</p>`;
    $('notice').textContent = (state.running ? 'Refreshing now · ' : '') + (state.asof ? 'Updated ' + new Date(state.asof).toLocaleString(undefined, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : 'No refresh yet') + ` · ${sources.length} ${sources.length === 1 ? 'source' : 'sources'} · ${state.series.length} series`;
    $('evidence').innerHTML = [item('Sources', sources.join(', ') || 'none yet'), item('Method', '<a href="/methodology">v1.3 · flags at 3× typical % move (60 months)</a>'),
      item('Oldest latest value', esc(ages.length ? PW.ageText(Math.max(...ages)) : 'no data')),
      '<p>Reference series are context for a negotiation, not a price you can pay today. Each keeps its published unit and terms; nothing is converted or averaged.</p>'].join('');
  }

  function renderChart(s) {
    const all = PW.points(s.points), box = $('chart');
    if (!all.length) { PWChart.clear(box, '<p class="empty">No observations to draw.</p>'); return; }
    const fc = s.forecast, first = mno(all[0].date), last = mno(all.at(-1).date), start = span ? Math.max(first, last - span + 1) : first;
    const inSpan = rows => (Array.isArray(rows) ? rows : []).filter(q => mno(q.date) >= start);
    const outs = (s.outlooks || []).filter(o => Array.isArray(o.points) && o.points.length).map((o, k) => ({name: o.name, ink: OUTLOOK_INK[k % 4], points: inSpan(o.points)})).filter(o => o.points.length);
    const weekly = inSpan(s.weekly), area = inSpan(s.range), flags = inSpan(s.flags);
    PWChart.draw(box, {label: `${short(s)}, monthly, ${month(all[0].date)} to ${month(all.at(-1).date)}`, start, end: Math.max(fc ? last + 1 : last, start + 2, ...outs.map(o => mno(o.points.at(-1).date))),
      lines: [{name: short(s), unit: s.unit, points: inSpan(all), ink: 'var(--accent-ink)'}], flags, weekly, area, outlooks: outs, fc: fc ? {at: last + 1, prediction: fc.prediction, low: fc.low, high: fc.high} : null});
    const key = (style, text) => `<span><i style="${style}"></i>${esc(text)}</span>`;
    $('legend').innerHTML = [key('background:var(--accent-ink)', weekly.length ? 'Monthly average' : 'Monthly value')]
      .concat(all.some((q, i) => i && mno(q.date) >= start && mno(q.date) - mno(all[i - 1].date) > 1) ? ['<span>Breaks and single dots: no value published in between</span>'] : [])
      .concat(flags.length ? [key('background:var(--flag);border-radius:50%', 'Unusual move: over 3× the typical monthly % move')] : [])
      .concat(fc ? [key('background:var(--band);border:1px solid var(--band-line)', 'Forecast range, next month')] : [])
      .concat(weekly.length ? [key('background:var(--accent)', 'Weekly assessments')] : [])
      .concat(area.length ? [key('background:var(--accent);opacity:.3', 'Published low–high range')] : [])
      .concat(outs.map(o => key(`background:${o.ink}`, o.name + ' forecast, as published'))).join('') + '<span class="how">Point at the chart to read any month</span>';
  }

  async function load(id) {
    const key = cacheKey(id);
    if (full.has(key) || pending.has(key)) return;
    pending.set(key, 'loading');
    try {
      const s = await api('/api/series?id=' + encodeURIComponent(id));
      if (!s || s.id !== id || !Array.isArray(s.points)) throw Error('Invalid series');
      full.set(key, s); pending.delete(key);
    } catch (e) { pending.set(key, e.message || 'Request failed'); }
    if (id === selected) renderDetail();
  }

  function weekFacts(s) {
    const w = Array.isArray(s.weekly) ? s.weekly : [], r = Array.isArray(s.range) ? s.range : [], out = [];
    const day = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
    if (w.length) {
      const a = w.at(-1), b = w.at(-2), last4 = w.slice(-4).map(q => q.value);
      out.push(`<dt>Latest week</dt><dd>${esc(day(a.date))}: ${fmt(a.value)} ${esc(s.unit)}${b ? ` (${esc(signed(a.value - b.value))} vs ${esc(day(b.date))})` : ''}${a.low != null ? ` · low–high ${fmt(a.low, 1)}–${fmt(a.high, 1)}` : ''}</dd>`);
      out.push(`<dt>Last 4 weeks</dt><dd>${fmt(Math.min(...last4), 1)} – ${fmt(Math.max(...last4), 1)}</dd>`);
    } else if (r.length) {
      const a = r.at(-1);
      out.push(`<dt>Latest low–high</dt><dd>${esc(month(a.date))}: ${fmt(a.low, 1)} – ${fmt(a.high, 1)} ${esc(s.unit)}</dd>`);
    }
    return out.length ? `<dl>${out.join('')}</dl>` : '';
  }

  function renderKpis(s) {
    const sum = s.summary, fc = s.forecast, yoy = s.headline && s.headline.yoy_pct, size = s.headline && s.headline.size;
    if (!sum) { $('kpis').innerHTML = ''; return; }
    const tile = (cap, val, sub) => `<div><dt>${cap}</dt><dd>${val}</dd><dd class="sub">${sub}</dd></div>`;
    $('kpis').innerHTML = tile('Latest', `${fmt(sum.last.value, 1)} <small>${esc(s.unit)}</small>`, esc(month(sum.last.date)) + (PW.stale(sum.last.date) ? ' · <b>' + esc(PW.ageText(PW.age(sum.last.date))) + '</b>' : '')) +
      tile(sum.prev ? 'Since ' + esc(month(sum.prev.date)) : 'Last change', esc(signed(sum.pct, 1)) + (sum.prev ? '%' : ''), esc(signed(sum.change, 1)) + (size ? ` · <b${size === 'unusual' ? ' class="hot"' : ''}>${esc(size)} move</b>` : '')) +
      tile('Year on year', Number.isFinite(yoy) ? esc(signed(yoy, 1)) + '%' : '—', Number.isFinite(yoy) ? 'against the same month' : 'no value a year earlier') +
      tile('12-month range', band(sum.low12, sum.high12), `${sum.months12} of 12 months published`) +
      tile('Next month', fc ? band(fc.low, fc.high) : '—', fc ? 'forecast range' : 'no forecast yet');
  }

  function renderDetail() {
    const meta = current();
    if (!meta) {
      for (const id of ['kpis', 'actions', 'spans', 'legend', 'facts']) $(id).innerHTML = '';
      PWChart.clear($('chart'), '<p class="empty">No series yet. Use “Refresh sources” to load the official data.</p>'); return;
    }
    const f = PW.palette(meta), d = meta.descriptors || {}, same = siblings(meta), root = document.documentElement;
    root.style.setProperty('--accent', f.accent); root.style.setProperty('--accent-deep', f.deep);
    $('detailCap').textContent = [d.commodity_label, PW.source(meta.id).short, d.price_type].filter(Boolean).join(' · ');
    $('detailTitle').textContent = short(meta); document.title = 'PriceWatch · ' + short(meta);
    $('actions').innerHTML = (same.length > 1 ? `<a class="btn" href="/commodity?c=${encodeURIComponent(d.commodity)}">Compare ${same.length} ${esc(d.commodity_label)} series</a>` : '') +
      `<a class="btn" href="/signals?s=${encodeURIComponent(meta.id)}">Set an alert</a>${PW.usable(meta) ? `<a class="btn" href="/contract?sell=${encodeURIComponent(meta.id)}">Test a contract</a>` : ''}<button type="button" data-get="csv">CSV</button><button type="button" data-get="png">PNG</button>`;
    renderKpis(meta);
    $('spans').innerHTML = SPANS.map(([n, l]) => `<button type="button" data-span="${n}" aria-pressed="${n === span}">${l}</button>`).join('');
    const key = cacheKey(meta.id), s = full.get(key); loaded = s || null;
    if (!s) {
      const err = pending.get(key); $('legend').innerHTML = '';
      if (err && err !== 'loading') { PWChart.clear($('chart'), `<p class="empty">Could not load this series: ${esc(err)}.</p>`); $('facts').innerHTML = '<p><button type="button" id="retry">Try again</button></p>'; }
      else { PWChart.clear($('chart'), '<p class="empty loading">Loading the history…</p>'); $('facts').innerHTML = ''; load(meta.id); }
      return;
    }
    renderChart(s);
    const fc = s.forecast, link = PW.link(s.source_url);
    const flags = (s.flags || []).slice(-5).reverse().map(x => `<li>${esc(month(x.date))}: ${esc(signed(x.pct, 1))}%, ${fmt(x.ratio, 1)}× typical</li>`).join('');
    const outs = (s.outlooks || []).filter(o => Array.isArray(o.points) && o.points.length);
    $('facts').innerHTML = `<div class="panel"><h3>In words</h3>${s.headline ? `<p>${esc(s.headline.text)}</p>` : ''}${weekFacts(s)}<h3>Latest unusual moves</h3>${flags ? `<ul>${flags}</ul>` : '<p>None flagged.</p>'}</div>
      <div class="panel"><h3>Next month</h3>${fc ? `<p><b>${fmt(fc.prediction, 1)} ${esc(s.unit)}</b> for ${esc(month(fc.target_month + '-01'))}, range ${fmt(fc.low, 1)} – ${fmt(fc.high, 1)}.</p>
        <p>Model: ${esc(fc.model === 'persistence' ? 'no change' : fc.model)}. Average error over ${esc(fc.n)} test months: ${fmt(fc.mae)}${fc.model === 'persistence' ? '' : `, against ${fmt(fc.baseline_mae)} for assuming no change`}.</p>` : `<p>No forecast: ${esc(s.forecast_note || 'insufficient comparable history')}.</p>`}
        ${outs.length ? `<h3>Publisher forecasts</h3><dl>${outs.map(o => `<dt>${esc(o.name)}</dt><dd>${esc(month(o.points[0].date))}: ${fmt(o.points[0].value)} → ${esc(month(o.points.at(-1).date))}: ${fmt(o.points.at(-1).value)} ${esc(s.unit)}<br><small>${esc(o.source)}</small></dd>`).join('')}</dl>` : ''}</div>
      <div class="panel"><h3>What this number is</h3><p>${PW.source(s.id).what} No cause is attached to any move.</p><details><summary>Full definition and licence</summary><p>${esc(s.basis)}</p><p>${esc(s.license)}</p></details>
        ${link ? `<p><a href="${esc(link)}" rel="noreferrer" target="_blank">Official source ↗</a></p>` : ''}</div>`;
  }

  function renderMatrix() {
    const sel = current(); if (!sel) { $('matrix').innerHTML = ''; return; }
    const same = siblings(sel), many = same.length > 1, com = (sel.descriptors || {}).commodity;
    const rows = many ? same : state.series.filter(s => s.market === sel.market && s.section === sel.section);
    $('matrixTitle').textContent = many ? `Every ${sel.descriptors.commodity_label} series` : sel.section || 'Same section';
    $('matrix').innerHTML = `<table class="rows"><thead><tr>${['Series', 'Latest', 'Unit', 'Month', 'Last change', 'Year on year', '12-month range', 'Next month'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(s => {
      const m = s.summary, y = s.headline && s.headline.yoy_pct, v = PW.variant(s, many ? com : null); if (!m) return '';
      return `<tr style="--c:${PW.palette(s).accent}"${s.id === selected ? ' aria-current="true"' : ''}><th scope="row"><button type="button" data-id="${esc(s.id)}">${esc(v.label)}</button><small>${esc(v.source)}</small></th><td>${fmt(m.last.value, 1)}</td><td>${esc(s.unit)}</td><td>${esc(month(m.last.date))}</td>
        <td>${esc(signed(m.pct, 1))}${m.prev ? '%' : ''}</td><td>${Number.isFinite(y) ? esc(signed(y, 1)) + '%' : '—'}</td><td>${band(m.low12, m.high12)}</td><td>${s.forecast ? band(s.forecast.low, s.forecast.high) : '—'}</td></tr>`;
    }).join('')}</tbody></table>`;
  }

  function render() {
    if (!state) return;
    if (!current()) { const g = PW.pickerGroups(state.series)[0]; selected = g ? g.series[0].id : null; }
    $('wbFooter').hidden = !state.series.some(isWB); $('licFooter').hidden = !state.series.some(s => s.market === 'licensed');
    picker.update(state.series, selected); renderStatus(); renderDetail(); renderMatrix();
  }

  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const next = await api('/api/state?after=' + lastEvent);
      if (!Array.isArray(next.series)) throw Error('Invalid state');
      if (next.events.length) lastEvent = next.events.at(-1).id;
      const data = !state || JSON.stringify([next.series, next.asof]) !== JSON.stringify([state.series, state.asof]), status = lost || (state && next.running !== state.running);
      if (state && next.asof !== state.asof) { full.clear(); pending.clear(); }
      state = next; lost = false;
      if (data) render(); else if (status) renderStatus();
    } catch (e) {
      lost = true; $('notice').textContent = 'Connection to the local coordinator lost. Last readings are kept on screen.';
    } finally { polling = false; }
  }

  function clearRecords() { $('records').innerHTML = '<span class="empty">Retrieval times, runs and revisions for the selected series.</span>'; }

  $('spans').addEventListener('click', e => {
    const b = e.target.closest('button[data-span]'); if (!b) return;
    span = Number(b.dataset.span); address(false);
    for (const x of $('spans').children) x.setAttribute('aria-pressed', String(x === b));
    if (loaded) renderChart(loaded);
  });
  $('actions').addEventListener('click', e => {
    const b = e.target.closest('button[data-get]'); if (!b || !loaded) return;
    const s = loaded, file = `pricewatch-${s.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (b.dataset.get === 'csv') PWChart.saveCsv([{name: s.name, unit: s.unit, points: PW.points(s.points)}], `Monthly values, full history; a missing month has no published value. ${s.license} ${s.source_url}`, file + '.csv');
    else PWChart.savePng($('chart'), `PriceWatch · ${s.name} · ${s.unit} · Source: ${PW.source(s.id).full}`, file + '.png');
  });
  $('matrix').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) { select(b.dataset.id); window.scrollTo({top: 0}); } });
  $('facts').addEventListener('click', e => { if (!e.target.closest('#retry') || !selected) return; pending.delete(cacheKey(selected)); renderDetail(); });
  window.addEventListener('popstate', () => { const s = new URLSearchParams(location.search).get('s') || 'none'; if (state) { selected = s; clearRecords(); render(); } });
  $('run').addEventListener('click', async () => {
    try { await api('/api/run', {}); } catch (e) { $('notice').textContent = e.message; }
    poll();
  });
  $('audit').addEventListener('click', async () => {
    if (!selected) return;
    try {
      const {rows} = await api('/api/audit?id=' + encodeURIComponent(selected));
      $('records').innerHTML = rows.length ? rows.slice(0, 89).map(r => `${esc(r.date)}  ${fmt(r.value, 3).padStart(10)}  seen ${esc(r.seen)}  run ${esc(r.run)}`).join('<br>') : '<span class="empty">No audit records for this series.</span>';
    } catch (e) { $('records').textContent = e.message; }
  });

  poll();
  setInterval(poll, 3000);
})();
