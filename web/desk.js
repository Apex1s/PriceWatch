'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const signed = (v, d = 2) => !Number.isFinite(v) ? '—' : (v > 0 ? '▲ +' : v < 0 ? '▼ −' : '■ ') + fmt(Math.abs(v), d);
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  const short = s => String(s.name || s.id).replace(/^U\.S\. PPI: |^World Bank: /, '');
  const isWB = s => String(s.id).startsWith('WB.');
  const TABS = [...PW.MARKETS, ['all', 'All']];
  const LABEL = Object.fromEntries(PW.MARKETS);
  // Tab accents: fertilizers and All keep the phosphate ground the desk was designed on.
  const TAB_PALETTE = {'fertilizers-other': PW.palette({name: 'Phosphates'}), licensed: PW.palette({name: 'Phosphates'}), all: PW.palette({name: 'Phosphates'})};
  let state = null, selected = null, lastEvent = 0, polling = false, notice = '', tab = 'fertilizers-other';
  const full = new Map(), pending = new Map();   // full series by id|asof; fetch errors/in-flight by id|asof

  async function api(path, body) {
    const res = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.error || 'Coordinator returned HTTP ' + res.status);
    return data;
  }

  const current = () => state && state.series.find(s => s.id === selected);
  const groupKey = s => (s.market || '') + '|' + (s.section || '');
  const inTab = () => {
    if (!state) return [];
    if (tab !== 'all') return state.series.filter(s => s.market === tab);
    const order = PW.MARKETS.map(m => m[0]);
    return state.series.map((s, i) => [s, i]).sort((a, b) => ((order.indexOf(a[0].market) + 9) % 9 - (order.indexOf(b[0].market) + 9) % 9) || a[1] - b[1]).map(x => x[0]);
  };
  function groups(list) {
    const out = new Map();
    for (const s of list) { const k = groupKey(s); if (!out.has(k)) out.set(k, []); out.get(k).push(s); }
    const markets = PW.MARKETS.map(m => m[0]), first = ['U.S. producer price indexes (BLS)', 'Fertilizers'];
    const rank = g => markets.indexOf(g[0].market) * 10 + (first.includes(g[0].section) ? first.indexOf(g[0].section) : 5);
    return [...out.values()].sort((a, b) => rank(a) - rank(b));  // fertilizers first: the first user is a fertilizer buyer
  }
  const cacheKey = id => id + '|' + (state && state.asof || '');

  function setAccent(el, f) {
    el.style.setProperty('--accent', f.accent);
    el.style.setProperty('--accent-deep', f.deep);
  }

  function renderTabs() {
    $('tabs').innerHTML = TABS.map(([key, label]) => {
      const on = key === tab, n = key === 'all' ? state.series.length : state.series.filter(s => s.market === key).length;
      return `<button type="button" role="tab" id="tab-${key}" aria-selected="${on}" aria-controls="pulse" tabindex="${on ? 0 : -1}" data-tab="${key}">${esc(label)} <small>${n}</small></button>`;
    }).join('');
    $('pulse').setAttribute('aria-labelledby', 'tab-' + tab);
    setAccent(document.documentElement, TAB_PALETTE[tab] || PW.palette({market: tab}));
  }

  function renderEvidence() {
    const list = inTab();
    const ages = list.map(s => s.summary).filter(Boolean).map(x => PW.age(x.last.date));
    const age = ages.length ? PW.ageText(Math.max(...ages)) : 'no data';
    const refreshed = state.asof ? new Date(state.asof).toLocaleString() : 'never';
    const wb = state.series.find(s => isWB(s) && String(s.source_url || '').includes('/doc/'));
    const url = wb ? String(wb.source_url) : '', release = url ? url.slice(url.indexOf('/doc/') + 5, url.indexOf('/doc/') + 17) : '';
    const sources = ['U.S. BLS · Producer Price Index'];
    if (state.series.some(isWB)) sources.push('World Bank · Pink Sheet' + (release ? ` (release ${esc(release)}…)` : ''));
    if (state.series.some(s => s.market === 'licensed')) sources.push('your licensed files (private)');
    const item = (cap, val) => `<span><span class="cap">${cap}</span><b>${val}</b></span>`;
    $('evidence').innerHTML = [
      item('Source', sources.join(' and ')),
      item('Method', '<a href="/methodology">v1.3 · flags at 3× typical % move (60 months)</a>'),
      item('Oldest latest observation', esc(age)),
      item('Last refresh', esc(refreshed) + (state.running ? ' · running…' : '')),
      item('Series', list.length + (tab === 'all' ? '' : ' of ' + state.series.length)),
    ].join('');
  }

  function cardLine(s, sum) {
    if (!sum) return 'No valid dated observations.';
    const parts = [`${signed(sum.change)} vs ${month(sum.prev && sum.prev.date)}`];
    if (s.forecast) parts.push(`next ${fmt(s.forecast.low, 1)}–${fmt(s.forecast.high, 1)}`);
    return parts.join(' · ');
  }

  function card(s) {
    const sum = s.summary, f = PW.palette(s), recent = sum && sum.lastFlag && PW.age(sum.lastFlag.date) <= 12;
    const chip = recent ? `<span class="chip flag">Unusual move ${esc(month(sum.lastFlag.date))}</span>` : '<span class="chip calm">No unusual move in 12 months</span>';
    const old = sum && PW.stale(sum.last.date) ? `<span class="chip stale">Stale · last ${esc(month(sum.last.date))}</span>` : '';
    return `<button class="card" type="button" style="--c:${f.accent}" data-id="${esc(s.id)}" aria-pressed="${s.id === selected}">
        <span class="cap">${esc(f.label)}</span>
        <span class="name">${esc(short(s))}</span>
        <span class="val">${sum ? fmt(sum.last.value, 1) : '—'} <small>${esc(s.unit)} · ${sum ? esc(month(sum.last.date)) : ''}</small></span>
        <span class="line">${cardLine(s, sum)}</span><span class="chips">${chip}${old}</span>
      </button>`;
  }

  function renderPulse() {
    if (!state.series.length) { $('pulse').innerHTML = '<p class="empty">No configured series yet. Run a refresh to load the official data.</p>'; return; }
    const list = inTab();
    if (!list.length) { $('pulse').innerHTML = '<p class="empty">No series in this market yet. Run a refresh to load the official data.</p>'; return; }
    $('pulse').innerHTML = groups(list).map(g => {
      const s0 = g[0], head = (tab === 'all' ? (LABEL[s0.market] || s0.market) + ' · ' : '') + (s0.section || 'Other');
      return `<div class="group"><h3 class="cap">${esc(head)} <span>${g.length}</span></h3><div class="cards">${g.map(card).join('')}</div></div>`;
    }).join('');
  }

  const OUTLOOK_INK = ['var(--o1)', 'var(--o2)', 'var(--o3)', 'var(--o4)'];
  const mno = iso => { const [y, m] = iso.split('-').map(Number); return y * 12 + m - 1; };
  const wno = iso => { const [y, m, d] = iso.split('-').map(Number); return y * 12 + m - 1 + (d - 1) / 31; };
  const mdate = n => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}-01`;
  const MONTHS = {january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12};
  function issue(o) { const m = String(o.source || '').toLowerCase().match(/(january|february|march|april|may|june|july|august|september|october|november|december)[ -](20\d\d)/); return m ? month(`${m[2]}-${String(MONTHS[m[1]]).padStart(2, '0')}-01`) : ''; }
  function chart(s) {
    let p = PW.points(s.points);
    if (p.length < 2) return '<p class="empty">Not enough observations to draw a history.</p>';
    const W = 610, H = 377, L = 55, R = 21, T = 21, B = 34;
    const fc = s.forecast, outs = (s.outlooks || []).filter(o => Array.isArray(o.points) && o.points.length);
    const weeks = Array.isArray(s.weekly) ? s.weekly : [], ranges = Array.isArray(s.range) ? s.range : [];
    const last = mno(p.at(-1).date), fcAt = last + 1;
    // With publisher forecasts, show the last three years and the whole forecast horizon; otherwise the whole history.
    const recent = outs.length || weeks.length || ranges.length;
    const start = recent ? Math.max(mno(p[0].date), last - 36) : mno(p[0].date);
    p = p.filter(q => mno(q.date) >= start);
    const shown = outs.map(o => ({...o, points: o.points.filter(q => mno(q.date) >= start)})).filter(o => o.points.length);
    const end = Math.max(fc ? fcAt : last, ...shown.map(o => mno(o.points.at(-1).date)));
    const wk = weeks.filter(q => wno(q.date) >= start), rg = ranges.filter(q => mno(q.date) >= start);
    const vals = p.map(x => x.value).concat(fc ? [fc.low, fc.high] : [], ...shown.map(o => o.points.map(q => q.value)), wk.map(q => q.value), rg.flatMap(q => [q.low, q.high]));
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.0618 || 1;
    const x = n => L + (n - start) * (W - L - R) / Math.max(1, end - start), y = v => T + (hi + pad - v) * (H - T - B) / (hi - lo + 2 * pad);
    const line = pts => pts.map((q, i) => `${i ? 'L' : 'M'}${x(mno(q.date)).toFixed(1)},${y(q.value).toFixed(1)}`).join('');
    // History: the line breaks at a month with no value; a month with no neighbour on either side is a dot.
    const next = (a, b) => !!a && !!b && mno(b.date) - mno(a.date) === 1;
    const hist = p.map((q, i) => `${next(p[i - 1], q) ? 'L' : 'M'}${x(mno(q.date)).toFixed(1)},${y(q.value).toFixed(1)}`).join('');
    const lone = p.filter((q, i) => !next(p[i - 1], q) && !next(q, p[i + 1])).map(q => `<circle cx="${x(mno(q.date)).toFixed(1)}" cy="${y(q.value).toFixed(1)}" r="2.5" fill="var(--accent-ink)"/>`).join('');
    const idx = new Map(p.map((q, i) => [q.date, i]));
    const grid = [0, 0.382, 0.618, 1].map(t => { const v = lo + t * (hi - lo); return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink-soft)">${fmt(v, 0)}</text>`; }).join('');
    const flags = (s.flags || []).filter(f => idx.has(f.date)).map(f => { const i = idx.get(f.date); return `<circle cx="${x(mno(f.date))}" cy="${y(p[i].value)}" r="5" fill="var(--flag)" stroke="var(--surface)" stroke-width="1.5"><title>${esc(month(f.date))}: ${esc(signed(f.change, 1))} (${esc(signed(f.pct, 1))}%), ${fmt(f.ratio, 1)}× typical ${fmt(f.typical, 1)}%</title></circle>`; }).join('');
    const area = rg.length > 1 ? `<path d="${rg.map((q, i) => `${i ? 'L' : 'M'}${x(mno(q.date)).toFixed(1)},${y(q.high).toFixed(1)}`).join('')}${rg.slice().reverse().map(q => `L${x(mno(q.date)).toFixed(1)},${y(q.low).toFixed(1)}`).join('')}Z" fill="var(--accent)" opacity=".18"><title>Published low–high range by month</title></path>` : '';
    const wline = wk.length > 1 ? `<path d="${wk.map((q, i) => `${i ? 'L' : 'M'}${x(wno(q.date)).toFixed(1)},${y(q.value).toFixed(1)}`).join('')}" fill="none" stroke="var(--accent)" stroke-width="1" opacity=".8"/>` : '';
    const ahead = shown.map((o, k) => { const c = OUTLOOK_INK[k % OUTLOOK_INK.length]; return `<path d="${line(o.points)}" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="6 4"/>` +
      o.points.map(q => `<circle cx="${x(mno(q.date))}" cy="${y(q.value)}" r="2.2" fill="${c}"><title>${esc(o.name)} forecast, ${esc(month(q.date))}: ${fmt(q.value, 1)}</title></circle>`).join(''); }).join('');
    const band = fc ? `<rect x="${x(fcAt) - 8}" y="${y(fc.high)}" width="16" height="${Math.max(2, y(fc.low) - y(fc.high))}" fill="var(--band)" stroke="var(--band-line)"><title>PriceWatch ${esc(fc.target_month)}: ${fmt(fc.low, 1)}–${fmt(fc.high, 1)}</title></rect><circle cx="${x(fcAt)}" cy="${y(fc.prediction)}" r="3.5" fill="var(--band-line)"/><line x1="${x(last)}" x2="${x(fcAt)}" y1="${y(p.at(-1).value)}" y2="${y(fc.prediction)}" stroke="var(--band-line)" stroke-dasharray="3 3"/>` : '';
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} monthly history from ${esc(p[0].date)} to ${esc(p.at(-1).date)}${(s.flags || []).length ? ', with ' + s.flags.length + ' unusual moves marked' : ''}${shown.length ? ', with ' + shown.length + ' publisher forecasts' : ''}">
      ${grid}${area}${wline}<path d="${hist}" fill="none" stroke="var(--accent-ink)" stroke-width="2" stroke-linejoin="round"/>${lone}${ahead}${band}${flags}
      <text x="${L}" y="${H - 8}" font-size="11" fill="var(--ink-soft)">${esc(month(p[0].date))}</text>
      <text x="${x(last)}" y="${H - 8}" font-size="11" fill="var(--ink-soft)" text-anchor="${end - last >= 6 ? 'middle' : 'end'}">${esc(month(p.at(-1).date))}</text>
      ${end - last >= 6 ? `<text x="${x(end)}" y="${H - 8}" font-size="11" fill="var(--ink-soft)" text-anchor="end">${esc(month(mdate(end)))}</text>` : ''}</svg>`;
    if (!shown.length && !wk.length && !rg.length) return svg;
    const key = [`<li><span class="swatch" style="border-color:var(--accent-ink)"></span>${wk.length ? 'Monthly average' : 'Actual'} (${esc(short(s))})</li>`]
      .concat(wk.length ? ['<li><span class="swatch thin" style="border-color:var(--accent)"></span>Weekly assessments</li>'] : [])
      .concat(rg.length ? ['<li><span class="swatch block"></span>Published low–high range</li>'] : [])
      .concat(shown.map((o, k) => `<li><span class="swatch dashed" style="border-color:${OUTLOOK_INK[k % OUTLOOK_INK.length]}"></span>${esc(o.name)} forecast${issue(o) ? ', issued ' + esc(issue(o)) : ''}</li>`))
      .concat(fc ? ['<li><span class="swatch" style="border-color:var(--band-line)"></span>PriceWatch forecast, next month</li>'] : []);
    return svg + `<ul class="chart-key">${key.join('')}</ul><p class="chart-note">Last three years${shown.length ? ' and the forecast horizon. Publisher forecasts are shown as published in the files you hold; none is adjusted, and no newer issue is available' : ''}.</p>`;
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
      const a = w.at(-1), b = w.at(-2);
      out.push(`<dt>Latest week</dt><dd>${esc(day(a.date))}: ${fmt(a.value)} ${esc(s.unit)}${b ? ` (${esc(signed(a.value - b.value))} vs ${esc(day(b.date))})` : ''}${a.low != null ? ` · low–high ${fmt(a.low, 1)}–${fmt(a.high, 1)}` : ''}</dd>`);
      const last4 = w.slice(-4).map(q => q.value);
      out.push(`<dt>Last 4 weeks</dt><dd>${fmt(Math.min(...last4), 1)} – ${fmt(Math.max(...last4), 1)}</dd>`);
    } else if (r.length) {
      const a = r.at(-1);
      out.push(`<dt>Latest low–high</dt><dd>${esc(month(a.date))}: ${fmt(a.low, 1)} – ${fmt(a.high, 1)} ${esc(s.unit)}</dd>`);
    }
    return out.join('');
  }

  function renderDetail() {
    const meta = current();
    if (!meta) { $('chart').innerHTML = ''; $('facts').innerHTML = '<p class="empty">Select a series above.</p>'; return; }
    const f = PW.palette(meta);
    setAccent($('detailSection'), f);
    $('detailCap').textContent = f.label + ' · ' + meta.id;
    $('detailTitle').textContent = short(meta);
    const key = cacheKey(meta.id), s = full.get(key);
    if (!s) {
      const err = pending.get(key);
      if (err && err !== 'loading') {
        $('chart').innerHTML = `<p class="empty">Could not load this series: ${esc(err)}.</p>`;
        $('facts').innerHTML = '<p><button type="button" id="retry">Try again</button></p>';
      } else {
        $('chart').innerHTML = '<p class="empty">Loading the full history…</p>';
        $('facts').innerHTML = '<p class="empty">Loading…</p>';
        load(meta.id);
      }
      return;
    }
    const sum = s.summary || PW.summary(s), fc = s.forecast, link = PW.link(s.source_url);
    $('chart').innerHTML = chart(s);
    const flags = (s.flags || []).slice(-5).reverse().map(x => `<li>${esc(month(x.date))}: ${esc(signed(x.change, 1))} (${esc(signed(x.pct, 1))}%, ${fmt(x.ratio, 1)}× typical ${fmt(x.typical, 1)}%)</li>`).join('');
    const what = isWB(s) ? 'A monthly reference price as the World Bank publishes it, not a quote you can pay today.' : s.market === 'licensed' ? 'A publisher assessment from your licensed files, not a quote you can pay today.' : 'An index level, not a cash price.';
    const outs = (s.outlooks || []).filter(o => Array.isArray(o.points) && o.points.length);
    const outRows = outs.map(o => `<dt>${esc(o.name)}</dt><dd>${esc(month(o.points[0].date))}: ${fmt(o.points[0].value)} → ${esc(month(o.points.at(-1).date))}: ${fmt(o.points.at(-1).value)} ${esc(s.unit)}<br><small>${esc(o.source)}</small></dd>`).join('');
    $('facts').innerHTML = `${s.headline ? `<p class="headline">${esc(s.headline.text)}</p>` : ''}
      <h3>Latest</h3>
      <dl>
        <dt>Value</dt><dd>${sum ? fmt(sum.last.value) + ' ' + esc(s.unit) : '—'}</dd>
        <dt>Observation</dt><dd>${sum ? esc(month(sum.last.date)) + ' · source data ' + esc(PW.ageText(PW.age(sum.last.date))) + (PW.stale(sum.last.date) ? ' · stale' : '') : '—'}</dd>
        <dt>1-month change</dt><dd>${sum ? esc(signed(sum.change)) + ' (' + esc(signed(sum.pct, 1)) + '%)' : '—'}</dd>
        <dt>12-month range</dt><dd>${sum ? fmt(sum.low12, 1) + ' – ' + fmt(sum.high12, 1) : '—'}</dd>${weekFacts(s)}
      </dl>
      <h3>Next month</h3>
      ${fc ? `<dl><dt>${esc(fc.target_month)}</dt><dd>${fmt(fc.prediction)} (range ${fmt(fc.low, 1)}–${fmt(fc.high, 1)})</dd>
        <dt>Model</dt><dd>${esc(fc.model)} · error ${fmt(fc.mae)} vs no-change ${fmt(fc.baseline_mae)} over ${esc(fc.n)} months</dd></dl>`
        : `<p>No forecast: ${esc(s.forecast_note || 'insufficient comparable history')}.</p>`}
      ${outs.length ? `<h3>Publisher forecasts</h3><dl>${outRows}</dl>` : ''}
      <h3>Unusual moves</h3>
      ${flags ? `<ul>${flags}</ul>` : '<p>None flagged.</p>'}
      <h3>What this number is</h3>
      <p>${esc(s.basis)}</p>
      ${(() => { const d = s.descriptors || {}, n = d.commodity ? state.series.filter(x => (x.descriptors || {}).commodity === d.commodity).length : 0, id = PW.identity(d);
        return (id ? `<p class="ident">${esc(id)}</p>` : '') + (n > 1 ? `<p><a href="/commodity?c=${encodeURIComponent(d.commodity)}">All ${n} ${esc(d.commodity_label)} series side by side</a></p>` : ''); })()}
      <p>${what} No cause is attached to any move unless a source states one.</p>
      <p>${link ? `<a href="${esc(link)}" rel="noreferrer" target="_blank">Official source ↗</a> · ` : ''}${esc(s.license)}</p>`;
  }

  function renderMatrix() {
    const sel = current();
    if (!sel) { $('matrix').innerHTML = ''; $('matrixCap').textContent = 'Same section, each in its own unit, never averaged'; return; }
    $('matrixCap').textContent = (sel.section ? sel.section + ' · ' : '') + 'Same section, each in its own unit, never averaged';
    const cols = state.series.filter(s => groupKey(s) === groupKey(sel)).map(s => ({s, sum: s.summary, f: PW.palette(s)}));
    const row = (label, fn) => `<tr><th scope="row">${label}</th>${cols.map(c => `<td>${c.sum ? fn(c) : '—'}</td>`).join('')}</tr>`;
    $('matrix').innerHTML = `<table><thead><tr><th scope="col"><span class="sr">Measure</span></th>${cols.map(c => `<th scope="col" style="--c:${c.f.accent}"${c.s.id === selected ? ' aria-current="true"' : ''}><span></span>${esc(short(c.s))}</th>`).join('')}</tr></thead><tbody>
      ${row('Latest', c => fmt(c.sum.last.value, 1))}
      ${row('Observation month', c => esc(month(c.sum.last.date)) + (PW.stale(c.sum.last.date) ? ' · stale' : ''))}
      ${row('1-month change', c => esc(signed(c.sum.change, 1)))}
      ${row('12-month range', c => fmt(c.sum.low12, 1) + '–' + fmt(c.sum.high12, 1))}
      ${row('Unusual moves (all history)', c => esc(c.sum.flags))}
      ${row('Next-month range', c => c.s.forecast ? fmt(c.s.forecast.low, 1) + '–' + fmt(c.s.forecast.high, 1) : esc(c.s.forecast_note || '—'))}
      ${row('Source data age', c => esc(PW.ageText(PW.age(c.sum.last.date))))}
      ${row('Unit', c => esc(c.s.unit))}
    </tbody></table>`;
  }

  function renderFooter() { $('wbFooter').hidden = !state.series.some(isWB); $('licFooter').hidden = !state.series.some(s => s.market === 'licensed'); }

  function render() {
    if (!state) return;
    const list = inTab();
    if (!selected || !current() || (tab !== 'all' && current().market !== tab)) {
      const first = groups(list)[0];
      selected = first ? first[0].id : (state.series[0] && state.series[0].id);
    }
    $('run').disabled = state.running;
    $('run').textContent = state.running ? 'Refreshing…' : 'Refresh sources';
    renderTabs(); renderEvidence(); renderPulse(); renderDetail(); renderMatrix(); renderFooter();
  }

  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const next = await api('/api/state?after=' + lastEvent);
      if (!Array.isArray(next.series)) throw Error('Invalid state');
      if (next.events.length) lastEvent = next.events.at(-1).id;
      const changed = !state || JSON.stringify([next.series, next.running, next.asof]) !== JSON.stringify([state.series, state.running, state.asof]);
      if (state && next.asof !== state.asof) { full.clear(); pending.clear(); }
      state = next;
      if (notice) $('notice').textContent = notice;
      if (changed) render();
    } catch (e) {
      $('notice').textContent = 'Connection to the local coordinator lost. Last readings are kept on screen.';
    } finally { polling = false; }
  }

  function clearRecords() { $('records').innerHTML = '<span class="empty">Retrieval times, runs and revisions for the selected series.</span>'; }

  function selectTab(key, focus) {
    if (!TABS.some(t => t[0] === key)) return;
    const before = selected;
    tab = key;
    render();
    if (selected !== before) clearRecords();
    if (focus) $('tab-' + key).focus();
  }

  $('tabs').addEventListener('click', e => { const b = e.target.closest('[role="tab"]'); if (b) selectTab(b.dataset.tab, false); });
  $('tabs').addEventListener('keydown', e => {
    const i = TABS.findIndex(t => t[0] === tab);
    const to = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1}[e.key];
    if (to === undefined) return;
    e.preventDefault();
    selectTab(TABS[(to + TABS.length) % TABS.length][0], true);
  });
  $('pulse').addEventListener('click', e => {
    const c = e.target.closest('.card');
    if (!c || c.dataset.id === selected) return;
    selected = c.dataset.id;
    clearRecords();
    render();
  });
  $('facts').addEventListener('click', e => {
    if (!e.target.closest('#retry') || !selected) return;
    pending.delete(cacheKey(selected));
    renderDetail();
  });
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

  notice = $('notice').textContent;
  poll();
  setInterval(poll, 3000);
})();
