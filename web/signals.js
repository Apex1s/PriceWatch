'use strict';
// Signals (PW4): local thresholds, alert inbox and the evidence-only assistant.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const signed = (v, d = 2) => !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d);
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  const short = s => s.name.replace(/^U\.S\. PPI: /, '');
  let state = null, selected = null, lastEvent = 0, polling = false, online = false, saving = false, asking = false, askedFor = null;

  async function api(path, body) {
    const res = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.error || 'Coordinator returned HTTP ' + res.status);
    return data;
  }

  const current = () => state && state.series.find(s => s.id === selected);
  const ruleFor = id => state.rules.find(r => r.series_id === id);

  function applyField(s) {
    const f = PW.palette(s);
    document.documentElement.style.setProperty('--accent', f.accent);
    document.documentElement.style.setProperty('--accent-deep', f.deep);
  }

  function renderGlance() {
    if (!state.series.length) { $('glance').innerHTML = '<p class="empty">No configured series yet. Run a refresh from the operations room.</p>'; return; }
    const rows = state.series.map(s => {
      const sig = PW.signal(s, ruleFor(s.id)), f = PW.palette(s);
      const last = state.alerts.find(a => a.series_id === s.id);
      return `<tr data-id="${esc(s.id)}" aria-selected="${s.id === selected}" style="--c:${f.accent}">
        <th scope="row"><button type="button" data-id="${esc(s.id)}">${esc(short(s))}</button></th>
        <td>${sig.last ? fmt(sig.last.value, 1) + ' · ' + esc(month(sig.last.date)) : '—'}</td>
        <td>${sig.level === null ? '<span class="empty">none</span>' : fmt(sig.level, 1)}</td>
        <td>${sig.gap === null ? '—' : esc(signed(sig.gap, 1))}</td>
        <td><span class="state ${sig.state}">${{above: 'At or above', below: 'Below', none: 'No level'}[sig.state]}</span></td>
        <td>${last ? esc(new Date(last.ts).toLocaleDateString()) : '—'}</td>
      </tr>`;
    }).join('');
    $('glance').innerHTML = `<table><thead><tr><th scope="col">Series</th><th scope="col">Latest observation</th><th scope="col">Your level</th><th scope="col">Latest − level</th><th scope="col">State</th><th scope="col">Last alert</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function renderRule() {
    const s = current();
    const disabled = !s || !online || saving;
    for (const el of $('ruleForm').elements) el.disabled = disabled;
    if (!s) { $('ruleFacts').innerHTML = '<p class="empty">Select a series in the table above.</p>'; return; }
    applyField(s);
    const sig = PW.signal(s, ruleFor(s.id));
    $('ruleCap').textContent = PW.palette(s).label + ' · ' + s.id;
    $('ruleTitle').textContent = short(s);
    $('unit').textContent = '(' + s.unit + ')';
    $('ruleFacts').innerHTML = `<dl>
      <dt>Latest observation</dt><dd>${sig.last ? fmt(sig.last.value) + ' ' + esc(s.unit) + ' · ' + esc(month(sig.last.date)) + ' · source data ' + esc(PW.ageText(PW.age(sig.last.date))) : '—'}</dd>
      <dt>Saved level</dt><dd>${sig.level === null ? 'None saved for this series' : fmt(sig.level) + ' ' + esc(s.unit)}</dd>
      <dt>State</dt><dd>${sig.state === 'none' ? 'No alert can fire until a level is saved.' : sig.state === 'above' ? 'Latest is at or above your level (' + esc(signed(sig.gap)) + ').' : 'Latest is below your level (' + esc(signed(sig.gap)) + ').'}</dd>
    </dl>`;
  }

  function renderAlerts() {
    const names = Object.fromEntries(state.series.map(s => [s.id, s]));
    $('alerts').innerHTML = state.alerts.length ? state.alerts.map(a => {
      const s = names[a.series_id], f = s ? PW.palette(s) : null;
      return `<li style="${f ? '--c:' + f.accent : ''}"><time datetime="${esc(a.ts)}">${esc(new Date(a.ts).toLocaleString())}</time><span><b>${esc(s ? short(s) : a.series_id)}</b> · ${esc(a.message)}${s ? ' ' + esc(s.unit) : ''}</span></li>`;
    }).join('') : '<li class="empty">No alerts recorded yet.</li>';
  }

  function renderAsk() {
    const s = current(), disabled = !s || !online || asking;
    for (const el of $('askForm').elements) el.disabled = disabled;
    for (const b of $('suggest').children) b.disabled = disabled;
    if (askedFor && askedFor !== selected) { $('answer').innerHTML = ''; askedFor = null; }
  }

  function render() {
    if (!state) return;
    if (!selected || !current()) selected = state.series[0] && state.series[0].id;
    renderGlance(); renderRule(); renderAlerts(); renderAsk();
  }

  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const next = await api('/api/state?after=' + lastEvent);
      if (!Array.isArray(next.series) || !Array.isArray(next.rules) || !Array.isArray(next.alerts)) throw Error('Invalid state');
      if (next.events.length) lastEvent = next.events.at(-1).id;
      const changed = !state || !online || JSON.stringify([next.series, next.rules, next.alerts]) !== JSON.stringify([state.series, state.rules, state.alerts]);
      state = next; online = true;
      $('notice').textContent = state.running ? 'A refresh is running; levels are checked again when it finishes.' : 'Connected. Thresholds are checked after every refresh.';
      if (changed) render();
    } catch {
      if (online || !state) $('notice').textContent = 'Connection to the local coordinator lost. Saving and asking are paused.';
      online = false; render();
    } finally { polling = false; }
  }

  $('glance').addEventListener('click', e => {
    const row = e.target.closest('tr[data-id]');
    if (!row || row.dataset.id === selected) return;
    selected = row.dataset.id; $('ruleMsg').textContent = ''; $('level').value = '';
    render();
  });

  $('ruleForm').addEventListener('submit', async e => {
    e.preventDefault();
    const s = current(), level = $('level').valueAsNumber;
    if (!s) return;
    if (!Number.isFinite(level) || level <= 0) { $('ruleMsg').textContent = 'Enter a positive number in ' + s.unit + '.'; return; }
    saving = true; renderRule(); $('ruleMsg').textContent = 'Saving…';
    try {
      await api('/api/rules', {series_id: s.id, level});
      await poll();
      const saved = ruleFor(s.id);
      $('ruleMsg').textContent = saved && saved.level === level ? `Saved: ${fmt(level)} ${s.unit}. ${PW.signal(s, saved).state === 'above' ? 'The latest observation is already at or above it, so an alert is recorded.' : 'No alert yet: the latest observation is below it.'}` : 'Sent; waiting for the coordinator to confirm.';
      $('level').value = '';
    } catch (err) { $('ruleMsg').textContent = 'Not saved: ' + err.message; }
    finally { saving = false; render(); }
  });

  async function ask(q) {
    const s = current();
    if (!s || !q.trim()) return;
    asking = true; renderAsk();
    $('answer').innerHTML = '<p class="q">Looking in local evidence…</p>';
    try {
      const r = await api('/api/ask', {series_id: s.id, question: q.trim()});
      const link = PW.link(r.source_url);
      $('answer').innerHTML = `<p class="q">${esc(short(s))} · “${esc(q.trim())}”</p><blockquote>${esc(r.answer || 'No answer supplied.')}</blockquote>${link ? `<p class="hint"><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Official source ↗</a></p>` : ''}`;
      askedFor = s.id;
    } catch (err) { $('answer').innerHTML = `<p class="q">${esc(err.message)}</p>`; askedFor = s.id; }
    finally { asking = false; renderAsk(); }
  }
  $('askForm').addEventListener('submit', e => { e.preventDefault(); ask($('question').value); });
  $('suggest').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('question').value = b.textContent; ask(b.textContent); } });

  poll();
  setInterval(poll, 3000);
})();
