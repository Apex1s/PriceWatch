'use strict';
// Operations room (PW3): station states come only from reported events (start, handoff, done, error).
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const NS = 'http://www.w3.org/2000/svg', Y = 288;
  const STATIONS = [
    {id: 'control', name: 'Control', job: 'Coordinates each run', place: 'Dispatch office · Khouribga', x: 89},
    {id: 'scout', name: 'Scout', job: 'Collects BLS, World Bank and your licensed files', place: 'Open pit · Khouribga', x: 262},
    {id: 'audit', name: 'Audit', job: 'Checks dates, basis and values', place: 'Washing plant · Khouribga', x: 440},
    {id: 'analyst', name: 'Analyst', job: 'Runs walk-forward forecasts', place: 'Processing complex · Jorf Lasfar', x: 655},
    {id: 'signal', name: 'Signal', job: 'Checks local thresholds', place: 'Ship loader · Jorf Lasfar harbour', x: 850},
  ];
  const IDS = STATIONS.map(s => s.id), byId = Object.fromEntries(STATIONS.map(s => [s.id, s]));
  const LABEL = {unknown: 'Not connected', idle: 'Idle', start: 'Working', handoff: 'Handing off', done: 'Done', error: 'Error'};
  const GLYPH = {unknown: '?', idle: '', start: '', handoff: '→', done: '✓', error: '!'};
  const STATUS = new Set(['start', 'handoff', 'done', 'error']);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let replay = null; // {run, plan, at, playing, last, state} while a past run is replayed
  let events = [], running = false, online = false, received = false, cursor = null, polling = false, busy = false, selected = '', queue = [], moving = false, message = '';

  const when = ts => { const d = new Date(ts); return Number.isFinite(d.getTime()) ? d.toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit', second: '2-digit'}) : esc(ts); };
  const day = ts => { const d = new Date(ts); return Number.isFinite(d.getTime()) ? d.toLocaleString() : esc(ts); };
  function svg(tag, attrs, parent) { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); parent.append(n); return n; }

  async function api(path, body) {
    const res = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.error || 'Coordinator returned HTTP ' + res.status);
    return data;
  }

  // Stations on the scene and in the roster, built once.
  STATIONS.forEach(s => {
    const g = svg('g', {class: 'st unknown', transform: `translate(${s.x} ${Y})`, tabindex: '0', role: 'button', 'aria-pressed': 'false'}, $('stations'));
    svg('circle', {class: 'sel', r: '27'}, g); svg('circle', {class: 'halo', r: '13'}, g); svg('circle', {class: 'dot', r: '13'}, g);
    svg('text', {class: 'glyph', y: '5'}, g); svg('text', {class: 'name', y: '42'}, g).textContent = s.name; svg('text', {class: 'stat', y: '58'}, g); svg('text', {class: 'msg', y: '75'}, g);
    g.addEventListener('click', () => select(s.id));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(s.id); } });
    s.node = g;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'crew unknown'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => select(s.id)); $('roster').append(b); s.card = b;
  });

  function select(id) { selected = selected === id ? '' : id; render(); }

  function statuses() { return replay ? replay.state.states : Object.fromEntries(IDS.map(id => [id, PW.worker(events, id, running, online)])); }

  function renderStations(st) {
    for (const s of STATIONS) {
      const k = st[s.id], g = s.node, pressed = String(selected === s.id);
      g.setAttribute('class', 'st ' + k); g.setAttribute('aria-pressed', pressed);
      g.setAttribute('aria-label', `${s.name} station, ${LABEL[k]}. Show its events.`);
      g.querySelector('.glyph').textContent = GLYPH[k]; g.querySelector('.stat').textContent = LABEL[k].toUpperCase();
      const src = replay ? replay.state.shown : events, last = src.findLast(e => e.agent === s.id);
      const run = src.at(-1)?.run, now = last && last.run === run && k !== 'idle' && k !== 'unknown' ? last.message : '';
      g.querySelector('.msg').textContent = now.length > 26 ? now.slice(0, 25) + '…' : now;
      g.querySelector('.msg').setAttribute('aria-hidden', 'true');
      s.card.className = 'crew ' + k; s.card.setAttribute('aria-pressed', pressed);
      const view = `<i class="k ${k}" aria-hidden="true"></i><span><b>${s.name}</b><small>${s.place}</small></span><span class="chip">${LABEL[k]}</span><span class="last">${s.job}. ${last ? `Last reported: ${esc(last.status)} · ${esc(last.message)} · ${when(last.ts)}` : 'No event reported yet.'}</span>`;
      if (s.card._view !== view) { s.card.innerHTML = view; s.card._view = view; }
    }
  }

  function renderLog() {
    const rows = events.filter(e => !selected || e.agent === selected).slice(-89).reverse();
    $('logCap').textContent = selected ? byId[selected].name + ' station only' : 'All stations · newest first';
    $('all').hidden = !selected;
    const view = rows.length ? rows.map(e => `<li class="${STATUS.has(e.status) ? e.status : ''}"><span><time datetime="${esc(e.ts)}">${when(e.ts)}</time><span class="run" title="Run identifier">${esc(e.run)}</span></span><span class="who">${esc(byId[e.agent]?.name || e.agent)}</span><span class="what"><b>${esc(e.status)}</b>${esc(e.message)}</span></li>`).join('')
      : `<li class="empty">${received ? (selected ? 'No events reported for this station.' : 'No runs recorded yet. Refresh sources to start one.') : online ? 'Loading events…' : 'Connect to the local coordinator to see reported events.'}</li>`;
    if ($('log')._view !== view) { $('log').innerHTML = view; $('log')._view = view; }
  }

  function renderStrip(st) {
    const last = events.at(-1), run = last && last.run, mine = run ? events.filter(e => e.run === run) : [];
    const end = mine.findLast(e => e.agent === 'control' && (e.status === 'done' || e.status === 'error'));
    const item = (cap, val) => `<span><span class="cap">${cap}</span><b>${val}</b></span>`;
    $('strip').innerHTML = [
      item('Coordinator', online ? 'Connected · loopback' : received ? 'Unreachable · showing last report' : 'Connecting…'),
      item('Pipeline', running ? 'Run in progress' + (mine.length ? ' · ' + secs(Date.now() - new Date(mine[0].ts).getTime()) : '') : 'Standing by'),
      item('Last run', run ? esc(run) : 'none yet'),
      item('Outcome', !run ? '—' : running ? 'running…' : end ? (end.status === 'error' ? 'stopped with an error' : 'completed') + ' · ' + day(end.ts) : 'no closing event'),
      item('Events held', String(events.length)),
    ].join('');
    let text;
    if (replay) text = `Replaying run ${replay.run} from its reported events${replay.state.done ? ' · finished' : ''}. Back to live returns to the live view.`;
    else if (message) text = message;
    else if (!received) text = online ? 'Loading events…' : 'Coordinator unavailable. Start PriceWatch and keep this page open.';
    else if (!run) text = 'No runs recorded yet. Every station is idle.';
    else if (running) { const busyNow = STATIONS.filter(s => st[s.id] === 'start').map(s => s.name); text = `Run ${run} in progress${busyNow.length ? ': ' + busyNow.join(', ') + ' working.' : '.'}`; }
    else { const failed = STATIONS.filter(s => st[s.id] === 'error').map(s => s.name); text = failed.length ? `Run ${run} stopped with an error at ${failed.join(' and ')}. The error stays on the station until the next run; details are in the local server log.` : `All stations idle. Run ${run} ${end ? 'completed' : 'ended'}.`; }
    $('notice').textContent = text;
  }

  const secs = ms => { const t = Math.max(0, Math.round(ms / 1000)); return t < 60 ? t + ' s' : Math.floor(t / 60) + ' min ' + String(t % 60).padStart(2, '0') + ' s'; };
  // Stage by stage for the latest run: each station's time from its first start to its last report. Reported events only.
  function renderStages(st) {
    const run = events.at(-1)?.run, mine = run ? events.filter(e => e.run === run) : [];
    if (!mine.length) { $('stages').innerHTML = '<p class="empty">No run recorded yet.</p>'; $('stagesCap').textContent = 'Latest run'; return; }
    const t = e => new Date(e.ts).getTime(), t0 = t(mine[0]), tEnd = running ? Date.now() : t(mine.at(-1)), total = Math.max(1, tEnd - t0);
    $('stagesCap').textContent = `Run ${run} · ${running ? 'running for ' : 'took '}${secs(tEnd - t0)}`;
    const rows = STATIONS.map(s => {
      const own = mine.filter(e => e.agent === s.id);
      const k = st[s.id], first = own.find(e => e.status === 'start');
      if (!first) return `<li class="${k}"><span class="who">${s.name}</span><span class="bar"></span><span class="dur">—</span><span class="what">Not reached in this run.</span></li>`;
      const lastE = own.at(-1), cls = own.some(e => e.status === 'error') ? 'error' : k === 'start' && running ? 'start' : 'done', stop = k === 'start' && running ? Date.now() : t(lastE);
      const left = (t(first) - t0) / total * 100, width = Math.max(0.8, (stop - t(first)) / total * 100);
      const notes = own.filter(e => e.status === 'done' || e.status === 'error').map(e => esc(e.message)).slice(-3).join(' · ');
      return `<li class="${cls}"><span class="who">${s.name}</span><span class="bar"><i style="left:${left.toFixed(2)}%;width:${Math.min(width, 100 - left).toFixed(2)}%"></i></span><span class="dur">${secs(stop - t(first))}</span><span class="what">${notes || esc(lastE.message)}</span></li>`;
    });
    const view = `<ol>${rows.join('')}</ol>`;
    if ($('stages')._view !== view) { $('stages').innerHTML = view; $('stages')._view = view; }
  }

  // Run history: one stacked bar per run in the events held, split by the time each station took. Reported timestamps only.
  const INK = {scout: '#C9A66B', audit: '#8A6A3B', analyst: '#6E8FA3', signal: '#7F8C3A'};
  function renderHistory() {
    const runs = [...new Set(events.map(e => e.run))].slice(-21);
    if (!runs.length) { $('history').innerHTML = '<p class="empty">No runs recorded yet.</p>'; return; }
    const t = e => new Date(e.ts).getTime();
    const data = runs.map(run => {
      const mine = events.filter(e => e.run === run), parts = {};
      for (const id of Object.keys(INK)) { const own = mine.filter(e => e.agent === id), a = own.find(e => e.status === 'start'); if (a) parts[id] = Math.max(0, t(own.at(-1)) - t(a)) / 1000; }
      const end = mine.findLast(e => e.agent === 'control' && (e.status === 'done' || e.status === 'error'));
      return {run, parts, total: (t(mine.at(-1)) - t(mine[0])) / 1000, ok: end ? end.status === 'done' && !mine.some(e => e.status === 'error') : null, failed: mine.some(e => e.status === 'error'), at: mine[0].ts};
    });
    const oneDay = new Set(data.map(d => new Date(d.at).toDateString())).size === 1;
    const W = 610, H = 233, L = 42, R = 8, T = 13, B = 34, max = Math.max(1, ...data.map(d => d.total)) * 1.1, bw = (W - L - R) / data.length;
    const y = v => T + (H - T - B) * (1 - v / max), ticks = [0, max / 2.2, max / 1.1].map(v => Math.round(v));
    const bars = data.map((d, i) => {
      let base = 0;
      const segs = Object.keys(INK).filter(id => d.parts[id]).map(id => { const h = d.parts[id], r = `<rect x="${(L + i * bw + bw * .19).toFixed(1)}" width="${(bw * .62).toFixed(1)}" y="${y(base + h).toFixed(1)}" height="${Math.max(.5, y(base) - y(base + h)).toFixed(1)}" fill="${INK[id]}"><title>${esc(d.run)} · ${byId[id].name}: ${secs(h * 1000)}</title></rect>`; base += h; return r; }).join('');
      const mark = d.failed ? `<circle cx="${(L + i * bw + bw / 2).toFixed(1)}" cy="${(y(d.total) - 8).toFixed(1)}" r="4" fill="var(--flag)"><title>${esc(d.run)} stopped with an error</title></circle>` : '';
      return segs + mark + `<text x="${(L + i * bw + bw / 2).toFixed(1)}" y="${H - 18}" font-size="10" text-anchor="middle" fill="var(--ink-soft)">${esc(oneDay ? new Date(d.at).toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'}) : new Date(d.at).toLocaleDateString(undefined, {day: 'numeric', month: 'short'}))}</text>`;
    }).join('');
    const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="var(--ink-soft)">${v} s</text>`).join('');
    const ok = data.filter(d => d.ok).length, bad = data.filter(d => d.failed).length, avg = data.reduce((a, d) => a + d.total, 0) / data.length;
    const view = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Duration of the last ${data.length} runs, split by station">${grid}${bars}</svg>
      <ul class="chart-key">${Object.keys(INK).map(id => `<li><span class="swatch block" style="background:${INK[id]};opacity:1"></span>${byId[id].name}</li>`).join('')}<li><span class="dotk"></span>Stopped with an error</li></ul>
      <p class="chart-note">${data.length} runs in the events held · ${ok} completed · ${bad} with an error · average ${secs(avg * 1000)}.</p>`;
    if ($('history')._view !== view) { $('history').innerHTML = view; $('history')._view = view; }
  }

  // ---- Run replay: a past run's reported events, re-played on the scene with their flows. ----
  const PACE = {step: ['step', 1], real: ['real', 1], real4: ['real', 4]};
  const clockText = ms => { const t = Math.max(0, ms) / 1000; return t < 60 ? t.toFixed(1) + ' s' : Math.floor(t / 60) + ' min ' + (t % 60).toFixed(0).padStart(2, '0') + ' s'; };
  function runs() { const seen = []; for (const e of events) if (!seen.includes(e.run)) seen.push(e.run); return seen.reverse(); }
  function renderRunPicker() {
    const list = runs(), sel = $('replayRun'), keep = sel.value;
    const view = list.map(r => { const first = events.find(e => e.run === r), bad = events.some(e => e.run === r && e.status === 'error'); return `<option value="${esc(r)}">${esc(day(first.ts))} · ${esc(r)}${bad ? ' · error' : ''}</option>`; }).join('');
    if (sel._view !== view) { sel.innerHTML = view; sel._view = view; if (list.includes(keep)) sel.value = keep; }
    sel.disabled = !!replay; $('replayPace').disabled = !!replay && replay.playing;
    $('replayPlay').disabled = !list.length || running;
    $('replayPlay').textContent = replay && replay.playing ? 'Pause' : replay && !replay.state.done ? 'Resume' : 'Play';
    $('replayRestart').disabled = !replay; $('replayLive').disabled = !replay;
  }
  function flowLayer(state) {
    const g = $('flows'); g.textContent = '';
    if (!state) return;
    state.flows.forEach((f, i) => {
      const a = byId[f.from].x, b = byId[f.to].x, past = i < state.flows.length - 1 || state.done ? ' past' : '';
      svg('path', {class: 'flow' + past, d: `M${a} ${Y}H${b}`}, g);
      svg('text', {class: 'cargo' + past, x: (a + b) / 2, y: Y - 17}, g).textContent = f.cargo;
    });
  }
  function travel(f, ms) {
    if (reduced.matches || document.hidden) return;
    const a = byId[f.from].x, b = byId[f.to].x, p = svg('circle', {class: 'pellet', r: '7', cy: Y, cx: a}, $('flows').parentNode), t0 = performance.now(), D = Math.max(377, Math.min(987, ms));
    $('flows').parentNode.insertBefore(p, $('stations'));
    (function step(t) { const k = Math.min(1, (t - t0) / D), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; p.setAttribute('cx', a + (b - a) * e); if (k < 1 && replay) requestAnimationFrame(step); else p.remove(); })(t0);
  }
  function renderReplay() {
    $('replayMark').setAttribute('visibility', replay ? 'visible' : 'hidden');
    flowLayer(replay && replay.state);
    if (!replay) { $('replayBar').style.width = '0'; $('ticker').innerHTML = ''; return; }
    const s = replay.state, n = s.shown.length, total = replay.plan.length;
    $('replayText').textContent = `REPLAY · ${replay.run} · ${clockText(s.clock)} / ${clockText(s.total)}`;
    $('replayBar').style.width = (total ? n / total * 100 : 0) + '%';
    const errs = s.shown.filter(e => e.status === 'error').length;
    $('replayClock').textContent = `Run clock ${clockText(s.clock)} of ${clockText(s.total)} · event ${n} of ${total} · ${s.flows.length} handoff${s.flows.length === 1 ? '' : 's'}${errs ? ' · ' + errs + ' error' + (errs > 1 ? 's' : '') : ''}${s.done ? ' · replay finished' : replay.playing ? '' : ' · paused'}`;
    const view = s.shown.slice().reverse().map((e, i) => `<li class="${STATUS.has(e.status) ? e.status : ''}"><time>+${clockText(replay.plan[n - 1 - i].clock)}</time><b>${esc(byId[e.agent]?.name || e.agent)}</b><span>${esc(e.status)} · ${esc(e.message)}</span></li>`).join('');
    if ($('ticker')._view !== view) { $('ticker').innerHTML = view; $('ticker')._view = view; }
  }
  function tick(now) {
    if (!replay || !replay.playing) return;
    replay.at += now - replay.last; replay.last = now;
    const before = replay.state.shown.length, state = PW.replayState(replay.plan, replay.at, IDS);
    if (state.shown.length !== before) {
      const fresh = state.flows.slice(replay.state.flows.length);
      replay.state = state;
      fresh.forEach(f => { const i = replay.plan.findIndex(p => p.event.status === 'handoff' && p.event.agent === f.from && p.at <= replay.at), next = replay.plan[Math.min(replay.plan.length - 1, i + 1)]; travel(f, next ? next.at - replay.plan[i].at : 987); });
      if (state.done) replay.playing = false;
      render();
    }
    if (replay.playing) requestAnimationFrame(tick);
  }
  function startReplay() {
    const run = $('replayRun').value, [mode, speed] = PACE[$('replayPace').value] || PACE.step, plan = PW.replayPlan(events, run, mode, speed);
    if (!plan.length) return;
    replay = {run, plan, at: -1, playing: true, last: performance.now(), state: PW.replayState(plan, -1, IDS)};
    message = ''; render(); requestAnimationFrame(tick);
  }
  function stopReplay(note) { replay = null; message = note || ''; render(); if (note) setTimeout(() => { if (message === note) { message = ''; render(); } }, 6765); }
  $('replayPlay').addEventListener('click', () => {
    if (!replay || replay.state.done) return startReplay();
    replay.playing = !replay.playing; replay.last = performance.now(); render(); if (replay.playing) requestAnimationFrame(tick);
  });
  $('replayRestart').addEventListener('click', startReplay);
  $('replayLive').addEventListener('click', () => stopReplay());

  function render() {
    const st = statuses();
    renderRunPicker(); renderReplay();
    renderHistory();
    renderStations(st); renderLog(); renderStrip(st); renderStages(st);
    $('run').disabled = !online || running || busy;
    $('run').textContent = busy ? 'Requesting…' : running ? 'Run in progress…' : 'Refresh sources';
  }

  // A granule travels the lane only for a handoff the coordinator reported, from its station to the named next station.
  function animate() {
    if (moving || !queue.length) return;
    const e = queue.shift(), from = byId[e.agent], to = byId[PW.target(e, IDS)];
    if (!from || !to || reduced.matches || document.hidden) return animate();
    moving = true;
    const g = $('granule'), t0 = performance.now(), D = 987;
    g.setAttribute('visibility', 'visible');
    (function step(t) {
      const k = Math.min(1, (t - t0) / D), ease = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      g.setAttribute('cx', from.x + (to.x - from.x) * ease);
      if (k < 1) requestAnimationFrame(step); else { g.setAttribute('visibility', 'hidden'); moving = false; animate(); }
    })(t0);
  }

  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const n = await api('/api/state' + (cursor === null ? '' : '?after=' + cursor));
      if (!Array.isArray(n.events) || typeof n.running !== 'boolean') throw Error('Invalid state');
      const fresh = cursor === null ? [] : n.events.filter(e => e.status === 'handoff');
      events = PW.merge(events, n.events, 500);
      cursor = events.reduce((m, e) => Math.max(m, Number(e.id) || 0), cursor || 0);
      running = n.running; online = received = true;
      if (running && replay) stopReplay('Replay stopped: a live run started. Live always wins.');
      if (fresh.length && !replay) { queue = queue.concat(fresh).slice(-5); animate(); }
    } catch { online = false; }
    finally { polling = false; render(); }
  }

  $('run').addEventListener('click', async () => {
    busy = true; message = ''; render();
    try { await api('/api/run', {}); message = 'Refresh requested. Stations change only when the coordinator reports events.'; }
    catch (e) { message = 'Refresh request failed: ' + e.message; }
    finally { busy = false; await poll(); setTimeout(() => { message = ''; render(); }, 6765); }
  });
  $('all').addEventListener('click', () => { selected = ''; render(); });

  render();
  (async function loop() { await poll(); setTimeout(loop, running && online ? 987 : 2584); })();
})();
