'use strict';
// Signals (PW4): local thresholds, alert inbox and the evidence-only assistant.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const signed = (v, d = 2) => !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d);
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  const short = s => String(s.name || s.id).replace(/^U\.S\. PPI: |^World Bank: /, '');
  const TABS = [...PW.MARKETS, ['all', 'All']];
  const TAB_PALETTE = {'fertilizers-other': PW.palette({name: 'Phosphates'}), licensed: PW.palette({name: 'Phosphates'}), all: PW.palette({name: 'Phosphates'})};
  let tab = 'fertilizers-other';
  let state = null, selected = null, lastEvent = 0, polling = false, online = false, saving = false, asking = false, askedFor = null;

  async function api(path, body) {
    const res = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.error || 'Coordinator returned HTTP ' + res.status);
    return data;
  }

  const current = () => state && state.series.find(s => s.id === selected);
  const ruleFor = id => state.rules.find(r => r.series_id === id);

  const inTab = () => {
    if (!state) return [];
    if (tab !== 'all') return state.series.filter(s => s.market === tab);
    const order = PW.MARKETS.map(m => m[0]), rank = s => { const i = order.indexOf(s.market); return i < 0 ? order.length : i; };
    return state.series.map((s, i) => [s, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
  };

  function setAccent(el, f) {
    el.style.setProperty('--accent', f.accent);
    el.style.setProperty('--accent-deep', f.deep);
  }
  const applyField = s => setAccent($('ruleSection'), PW.palette(s));

  function renderTabs() {
    $('tabs').innerHTML = TABS.map(([key, label]) => {
      const on = key === tab, n = key === 'all' ? state.series.length : state.series.filter(s => s.market === key).length;
      return `<button type="button" role="tab" id="tab-${key}" aria-selected="${on}" aria-controls="glance" tabindex="${on ? 0 : -1}" data-tab="${key}">${esc(label)} <small>${n}</small></button>`;
    }).join('');
    $('glance').setAttribute('aria-labelledby', 'tab-' + tab);
    setAccent(document.documentElement, TAB_PALETTE[tab] || PW.palette({market: tab}));
  }

  function renderGlance() {
    if (!state.series.length) { $('glance').innerHTML = '<p class="empty">No configured series yet. Run a refresh from the operations room.</p>'; return; }
    const list = inTab();
    if (!list.length) { $('glance').innerHTML = '<p class="empty">No series in this market yet.</p>'; return; }
    const rows = list.map(s => {
      const sig = PW.signal(s, ruleFor(s.id)), f = PW.palette(s);
      const last = state.alerts.find(a => a.series_id === s.id);
      return `<tr data-id="${esc(s.id)}" aria-selected="${s.id === selected}" style="--c:${f.accent}">
        <th scope="row"><button type="button" data-id="${esc(s.id)}">${esc(short(s))}</button></th>
        <td class="sec">${esc(s.section || '—')}</td>
        <td>${sig.last ? fmt(sig.last.value, 1) + ' · ' + esc(month(sig.last.date)) : '—'}</td>
        <td>${sig.level === null ? '<span class="empty">none</span>' : (sig.direction === 'below' ? '≤ ' : '≥ ') + fmt(sig.level, 1)}</td>
        <td>${sig.gap === null ? '—' : esc(signed(sig.gap, 1))}</td>
        <td><span class="state ${sig.state}">${{above: 'At or above', below: 'Below', none: 'No level'}[sig.state]}</span></td>
        <td>${last ? esc(new Date(last.ts).toLocaleDateString()) : '—'}</td>
      </tr>`;
    }).join('');
    $('glance').innerHTML = `<table><thead><tr><th scope="col">Series</th><th scope="col">Section</th><th scope="col">Latest observation</th><th scope="col">Your level</th><th scope="col">Latest − level</th><th scope="col">State</th><th scope="col">Last alert</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function renderRule() {
    const s = current();
    const disabled = !s || !online || saving;
    for (const el of $('ruleForm').elements) el.disabled = disabled;
    $('delRule').hidden = !s || !ruleFor(s.id);
    if (!s) { $('ruleFacts').innerHTML = '<p class="empty">Select a series in the table above.</p>'; return; }
    applyField(s);
    const sig = PW.signal(s, ruleFor(s.id));
    $('ruleCap').textContent = PW.palette(s).label + ' · ' + s.id;
    $('ruleTitle').textContent = short(s);
    $('unit').textContent = '(' + s.unit + ')';
    $('ruleFacts').innerHTML = `<dl>
      <dt>Latest observation</dt><dd>${sig.last ? fmt(sig.last.value) + ' ' + esc(s.unit) + ' · ' + esc(month(sig.last.date)) + ' · source data ' + esc(PW.ageText(PW.age(sig.last.date))) : '—'}</dd>
      <dt>Saved level</dt><dd>${sig.level === null ? 'None saved for this series' : 'Alert at or ' + sig.direction + ' ' + fmt(sig.level) + ' ' + esc(s.unit) + (sig.hit ? ' · reached' : ' · not reached')}</dd>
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
    if (!selected || !current() || (tab !== 'all' && current().market !== tab)) { const first = inTab()[0] || state.series[0]; selected = first && first.id; }
    renderTabs(); renderGlance(); renderRule(); renderAlerts(); renderAsk();
    $('wbFooter').hidden = !state.series.some(x => String(x.id).startsWith('WB.'));
    $('licFooter').hidden = !state.series.some(x => x.market === 'licensed');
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

  function selectTab(key, focus) {
    if (!TABS.some(t => t[0] === key) || !state) return;
    const before = selected;
    tab = key; render();
    if (selected !== before) { $('ruleMsg').textContent = ''; $('level').value = ''; }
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

  $('ruleForm').addEventListener('submit', async e => {
    e.preventDefault();
    const s = current(), level = $('level').valueAsNumber, direction = $('dir').value;
    if (!s) return;
    if (!Number.isFinite(level) || level <= 0) { $('ruleMsg').textContent = 'Enter a positive number in ' + s.unit + '.'; return; }
    saving = true; renderRule(); $('ruleMsg').textContent = 'Saving…';
    try {
      await api('/api/rules', {series_id: s.id, level, direction});
      await poll();
      const saved = ruleFor(s.id);
      $('ruleMsg').textContent = saved && saved.level === level ? `Saved: ${fmt(level)} ${s.unit}. ${PW.signal(s, saved).hit ? 'The latest observation already reaches it, so an alert is recorded.' : 'No alert yet: the latest observation has not reached it.'}` : 'Sent; waiting for the coordinator to confirm.';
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

  $('delRule').addEventListener('click', async () => {
    const s = current();
    if (!s || !ruleFor(s.id)) return;
    saving = true; renderRule(); $('ruleMsg').textContent = 'Deleting…';
    try {
      await api('/api/rules/delete', {series_id: s.id});
      await poll();
      $('ruleMsg').textContent = ruleFor(s.id) ? 'Sent; waiting for the coordinator to confirm.' : 'Level deleted. Alerts already recorded stay in the inbox.';
    } catch (err) { $('ruleMsg').textContent = 'Not deleted: ' + err.message; }
    finally { saving = false; render(); }
  });
})();
