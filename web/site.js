'use strict';
// Public edition only (spec G12): answers the pages' /api calls from daily JSON files, and keeps alert levels in this browser. The local app never loads this file.
(() => {
  const real = window.fetch.bind(window), KEY = 'pw.levels', MAX_AGE = 15 * 60 * 1000;
  let state = null, read = 0, pending = null;
  const answer = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}});
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.rules) && Array.isArray(v.alerts)) return v; } catch {} return {rules: [], alerts: []}; };
  const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { throw Error('This browser does not allow saving levels'); } };

  async function data() {   // the pages ask every 3 seconds; the file is read again at most every 15 minutes
    if (state && Date.now() - read < MAX_AGE) return state;
    pending = pending || again('data/state.json').then(async r => { if (!r.ok) throw Error('HTTP ' + r.status); state = await r.json(); read = Date.now(); note(state); return state; }).finally(() => { pending = null; });
    try { return await pending; } catch (e) { if (state) { read = Date.now(); return state; } throw e; }
  }

  // Same rule as the local app: one alert when the latest value reaches the level, and another only after it has moved back and crossed again.
  function check(v, series) {
    let changed = false;
    for (const r of v.rules) {
      const s = series.find(x => x.id === r.series_id), last = s && s.summary && s.summary.last; if (!last) continue;
      const hit = r.direction === 'below' ? last.value <= r.level : last.value >= r.level;
      if (hit && !r.active) { v.alerts.unshift({id: Date.now(), series_id: r.series_id, level: r.level, ts: new Date().toISOString(), message: `${last.date}: ${+last.value.toPrecision(6)} at or ${r.direction} ${r.level}`}); v.alerts.length = Math.min(v.alerts.length, 150); }
      if (hit !== !!r.active) { r.active = hit; changed = true; }
    }
    if (changed) save(v);
    return v;
  }

  function note(s) {
    const days = Math.floor((Date.now() - Date.parse(s.asof)) / 864e5), late = (s.late || []).map(x => `${x.source} (values from ${new Date(x.since).toLocaleDateString()})`), text = [];
    if (days > 3) text.push(`This site has not been updated for ${days} days.`);
    if (late.length) text.push('Could not be refreshed today: ' + late.join(', ') + '.');
    const put = () => { let el = document.getElementById('late'); if (!text.length) { if (el) el.remove(); return; } if (!el) { el = document.createElement('p'); el.id = 'late'; el.className = 'late wrap'; el.setAttribute('role', 'status'); document.querySelector('main').before(el); } el.textContent = text.join(' '); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
  }

  // The host can refuse a file for a moment while a new version goes out. Without one of its scripts a page stays empty, so load it again, twice at most.
  const TRIES = 'pw.reloads', tries = () => { try { return Number(sessionStorage.getItem(TRIES)) || 0; } catch { return 9; } };
  let broken = false;
  window.addEventListener('error', e => {
    if (broken || !e.target || !/^(SCRIPT|LINK)$/.test(e.target.tagName || '')) return;
    broken = true; const n = tries();
    if (n < 2) { try { sessionStorage.setItem(TRIES, n + 1); } catch { return; } setTimeout(() => location.reload(), 1500 * (n + 1)); return; }
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('notice'); if (el) el.textContent = 'Part of the page could not be loaded. Please reload it in a minute.'; });
  }, true);
  window.addEventListener('load', () => { if (!broken) try { sessionStorage.removeItem(TRIES); } catch {} });
  const again = async url => { const r = await real(url, {cache: 'no-cache'}); if (r.status < 500) return r; await new Promise(ok => setTimeout(ok, 1500)); return real(url, {cache: 'no-cache'}); };

  window.fetch = async (input, init) => {
    const url = String(input); if (!url.startsWith('/')) return real(input, init);
    const [path, query] = url.split('?'), body = init && init.body ? JSON.parse(init.body) : null;
    if (path === '/api/state') { const s = await data(); return answer({...s, ...check(load(), s.series)}); }
    if (path === '/api/series') { const s = await data(); return again('data/series/' + encodeURIComponent(new URLSearchParams(query).get('id')) + '.json?v=' + encodeURIComponent(s.asof)); }
    if (path === '/api/rules') {
      const s = await data(), v = load(), direction = body.direction === 'below' ? 'below' : 'above', old = v.rules.find(r => r.series_id === body.series_id);
      if (!s.series.some(x => x.id === body.series_id) || !(Number.isFinite(body.level) && body.level > 0)) return answer({error: 'Invalid request values'}, 400);
      if (!old || old.level !== body.level || old.direction !== direction) { v.rules = v.rules.filter(r => r !== old).concat({series_id: body.series_id, level: body.level, direction, active: false}); save(v); check(v, s.series); }
      return answer({saved: true});
    }
    if (path === '/api/rules/delete') { const v = load(); v.rules = v.rules.filter(r => r.series_id !== body.series_id); save(v); return answer({deleted: true}); }
    if (path.startsWith('/api/')) return answer({error: 'Not available on the public site'}, 404);
    return real('.' + url, init);
  };
})();
