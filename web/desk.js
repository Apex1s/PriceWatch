'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const signed = (v, d = 2) => !Number.isFinite(v) ? '—' : (v > 0 ? '▲ +' : v < 0 ? '▼ −' : '■ ') + fmt(Math.abs(v), d);
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  let state = null, selected = null, lastEvent = 0, polling = false, notice = '';

  async function api(path, body) {
    const res = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {});
    const data = await res.json();
    if (!res.ok) throw Error(data.error || 'Request failed');
    return data;
  }

  function current() { return state && state.series.find(s => s.id === selected); }

  function applyField(s) {
    const f = PW.palette(s);
    document.documentElement.style.setProperty('--accent', f.accent);
    document.documentElement.style.setProperty('--accent-deep', f.deep);
  }

  function renderEvidence() {
    const ages = state.series.map(s => PW.summary(s)).filter(Boolean).map(x => PW.age(x.last.date));
    const age = ages.length ? PW.ageText(Math.max(...ages)) : 'no data';
    const refreshed = state.asof ? new Date(state.asof).toLocaleString() : 'never';
    const item = (cap, val) => `<span><span class="cap">${cap}</span><b>${val}</b></span>`;
    $('evidence').innerHTML = [
      item('Source', 'U.S. BLS · Producer Price Index'),
      item('Method', '<a href="/methodology">v1.1 · flags at 3× typical move</a>'),
      item('Oldest latest observation', esc(age)),
      item('Last refresh', esc(refreshed) + (state.running ? ' · running…' : '')),
      item('Series', String(state.series.length)),
    ].join('');
  }

  function cardLine(s, sum) {
    if (!sum) return 'No valid dated observations.';
    const parts = [`${signed(sum.change)} vs ${month(sum.prev && sum.prev.date)}`];
    if (s.forecast) parts.push(`next ${fmt(s.forecast.low, 1)}–${fmt(s.forecast.high, 1)}`);
    return parts.join(' · ');
  }

  function renderPulse() {
    if (!state.series.length) { $('pulse').innerHTML = '<p class="empty">No configured series yet. Run a refresh to load the official data.</p>'; return; }
    $('pulse').innerHTML = state.series.map(s => {
      const sum = PW.summary(s), f = PW.palette(s), recent = sum && sum.lastFlag && PW.age(sum.lastFlag.date) <= 12;
      const chip = recent ? `<span class="chip flag">Unusual move ${month(sum.lastFlag.date)}</span>` : '<span class="chip calm">No unusual move in 12 months</span>';
      return `<button class="card" type="button" style="--c:${f.accent}" data-id="${esc(s.id)}" aria-pressed="${s.id === selected}">
        <span class="cap">${esc(f.label)}</span>
        <span class="name">${esc(s.name.replace(/^U\.S\. PPI: /, ''))}</span>
        <span class="val">${sum ? fmt(sum.last.value, 1) : '—'} <small>${esc(s.unit)} · ${sum ? month(sum.last.date) : ''}</small></span>
        <span class="line">${cardLine(s, sum)}</span>${chip}
      </button>`;
    }).join('');
  }

  function chart(s) {
    const p = PW.points(s.points);
    if (p.length < 2) return '<p class="empty">Not enough observations to draw a history.</p>';
    const W = 610, H = 377, L = 55, R = 21, T = 21, B = 34;
    const fc = s.forecast, vals = p.map(x => x.value).concat(fc ? [fc.low, fc.high] : []);
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.0618 || 1;
    const n = p.length + (fc ? 1 : 0);
    const x = i => L + i * (W - L - R) / (n - 1), y = v => T + (hi + pad - v) * (H - T - B) / (hi - lo + 2 * pad);
    const idx = new Map(p.map((q, i) => [q.date, i]));
    const path = p.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(q.value).toFixed(1)}`).join('');
    const grid = [0, 0.382, 0.618, 1].map(t => { const v = lo + t * (hi - lo); return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#D8CDB8"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#6B5A4A">${fmt(v, 0)}</text>`; }).join('');
    const flags = (s.flags || []).filter(f => idx.has(f.date)).map(f => { const i = idx.get(f.date); return `<circle cx="${x(i)}" cy="${y(p[i].value)}" r="5" fill="#B5523B" stroke="#FBF8F1" stroke-width="1.5"><title>${esc(month(f.date))}: ${esc(signed(f.change, 1))}, ${fmt(f.ratio, 1)}× typical (${fmt(f.typical, 1)})</title></circle>`; }).join('');
    const band = fc ? `<rect x="${x(n - 1) - 8}" y="${y(fc.high)}" width="16" height="${Math.max(2, y(fc.low) - y(fc.high))}" fill="rgba(107,142,78,.25)" stroke="#6B8E4E"><title>${esc(fc.target_month)}: ${fmt(fc.low, 1)}–${fmt(fc.high, 1)}</title></rect><circle cx="${x(n - 1)}" cy="${y(fc.prediction)}" r="3.5" fill="#6B8E4E"/><line x1="${x(p.length - 1)}" x2="${x(n - 1)}" y1="${y(p.at(-1).value)}" y2="${y(fc.prediction)}" stroke="#6B8E4E" stroke-dasharray="3 3"/>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.name)} monthly history from ${esc(p[0].date)} to ${esc(p.at(-1).date)}${(s.flags || []).length ? ', with ' + s.flags.length + ' unusual moves marked' : ''}">
      ${grid}<path d="${path}" fill="none" stroke="var(--accent-deep)" stroke-width="2" stroke-linejoin="round"/>${band}${flags}
      <text x="${L}" y="${H - 8}" font-size="11" fill="#6B5A4A">${esc(month(p[0].date))}</text>
      <text x="${x(p.length - 1)}" y="${H - 8}" font-size="11" fill="#6B5A4A" text-anchor="end">${esc(month(p.at(-1).date))}</text></svg>`;
  }

  function renderDetail() {
    const s = current();
    if (!s) { $('chart').innerHTML = ''; $('facts').innerHTML = '<p class="empty">Select a series above.</p>'; return; }
    applyField(s);
    const sum = PW.summary(s), f = PW.palette(s), fc = s.forecast, link = PW.link(s.source_url);
    $('detailCap').textContent = f.label + ' · ' + s.id;
    $('detailTitle').textContent = s.name.replace(/^U\.S\. PPI: /, '');
    $('chart').innerHTML = chart(s);
    const flags = (s.flags || []).slice(-5).reverse().map(x => `<li>${esc(month(x.date))}: ${esc(signed(x.change, 1))} (${fmt(x.ratio, 1)}× typical ${fmt(x.typical, 1)})</li>`).join('');
    $('facts').innerHTML = `
      <h3>Latest</h3>
      <dl>
        <dt>Value</dt><dd>${sum ? fmt(sum.last.value) + ' ' + esc(s.unit) : '—'}</dd>
        <dt>Observation</dt><dd>${sum ? esc(month(sum.last.date)) + ' · source data ' + esc(PW.ageText(PW.age(sum.last.date))) : '—'}</dd>
        <dt>1-month change</dt><dd>${sum ? esc(signed(sum.change)) + ' (' + esc(signed(sum.pct, 1)) + '%)' : '—'}</dd>
        <dt>12-month range</dt><dd>${sum ? fmt(sum.low12, 1) + ' – ' + fmt(sum.high12, 1) : '—'}</dd>
      </dl>
      <h3>Next month</h3>
      ${fc ? `<dl><dt>${esc(fc.target_month)}</dt><dd>${fmt(fc.prediction)} (range ${fmt(fc.low, 1)}–${fmt(fc.high, 1)})</dd>
        <dt>Model</dt><dd>${esc(fc.model)} · error ${fmt(fc.mae)} vs no-change ${fmt(fc.baseline_mae)} over ${fc.n} months</dd></dl>`
        : `<p>No forecast: ${esc(s.forecast_note || 'insufficient comparable history')}.</p>`}
      <h3>Unusual moves</h3>
      ${flags ? `<ul>${flags}</ul>` : '<p>None flagged.</p>'}
      <h3>What this number is</h3>
      <p>${esc(s.basis)}</p>
      <p>An index level, not a cash price. No cause is attached to any move unless a source states one.</p>
      <p>${link ? `<a href="${esc(link)}" rel="noreferrer" target="_blank">Official source ↗</a> · ` : ''}${esc(s.license)}</p>`;
  }

  function renderMatrix() {
    if (!state.series.length) { $('matrix').innerHTML = ''; return; }
    const cols = state.series.map(s => ({s, sum: PW.summary(s), f: PW.palette(s)}));
    const row = (label, fn) => `<tr><th scope="row">${label}</th>${cols.map(c => `<td>${c.sum ? fn(c) : '—'}</td>`).join('')}</tr>`;
    $('matrix').innerHTML = `<table><thead><tr><th scope="col"><span class="sr">Measure</span></th>${cols.map(c => `<th scope="col" style="--c:${c.f.accent}"><span></span>${esc(c.s.name.replace(/^U\.S\. PPI: /, ''))}</th>`).join('')}</tr></thead><tbody>
      ${row('Latest', c => fmt(c.sum.last.value, 1))}
      ${row('Observation month', c => esc(month(c.sum.last.date)))}
      ${row('1-month change', c => esc(signed(c.sum.change, 1)))}
      ${row('12-month range', c => fmt(c.sum.low12, 1) + '–' + fmt(c.sum.high12, 1))}
      ${row('Unusual moves (all history)', c => String(c.sum.flags))}
      ${row('Next-month range', c => c.s.forecast ? fmt(c.s.forecast.low, 1) + '–' + fmt(c.s.forecast.high, 1) : esc(c.s.forecast_note || '—'))}
      ${row('Source data age', c => esc(PW.ageText(PW.age(c.sum.last.date))))}
      ${row('Unit', c => esc(c.s.unit))}
    </tbody></table>`;
  }

  function render() {
    if (!state) return;
    if (!selected || !current()) selected = state.series[0] && state.series[0].id;
    $('run').disabled = state.running;
    $('run').textContent = state.running ? 'Refreshing…' : 'Refresh sources';
    renderEvidence(); renderPulse(); renderDetail(); renderMatrix();
  }

  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const next = await api('/api/state?after=' + lastEvent);
      if (!Array.isArray(next.series)) throw Error('Invalid state');
      if (next.events.length) lastEvent = next.events.at(-1).id;
      const changed = !state || JSON.stringify([next.series, next.running, next.asof]) !== JSON.stringify([state.series, state.running, state.asof]);
      state = next;
      if (notice) $('notice').textContent = notice;
      if (changed) render();
    } catch (e) {
      $('notice').textContent = 'Connection to the local coordinator lost. Last readings are kept on screen.';
    } finally { polling = false; }
  }

  $('pulse').addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    selected = card.dataset.id;
    $('records').innerHTML = '<span class="empty">Retrieval times, runs and revisions for the selected series.</span>';
    render();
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
