'use strict';
// Series catalog (G7 I4): one row per series with its descriptors; search and market filter. Read-only.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : null;
  const cell = v => v ? esc(v) : '<span class="ns">not stated</span>';
  let rows = [], series = new Map(), counts = new Map(), market = 'all';

  function render() {
    const q = $('q').value, shown = rows.filter(r => (market === 'all' || r.market === market) && PW.matches(r, q));
    $('rows').innerHTML = shown.length ? shown.map(r => {
      const f = PW.palette(series.get(r.id)), many = (counts.get(r.commodity) || 0) > 1;
      const com = r.commodity ? (many ? `<a href="/commodity?c=${encodeURIComponent(r.commodity)}">${esc(r.commodity_label)}</a>` : esc(r.commodity_label)) : cell(null);
      return `<tr style="--c:${f.accent}"><th scope="row"><a href="/?s=${encodeURIComponent(r.id)}">${esc(r.name)}</a></th><td>${com}</td><td>${cell(r.where)}</td><td>${cell(r.incoterm)}</td><td>${cell(r.side)}</td>
        <td>${cell(r.type)}</td><td>${cell(r.spec)}</td><td class="u">${cell(r.unit)}</td><td>${cell(r.approach)}</td><td>${cell(month(r.latest))}</td></tr>`;
    }).join('') : '<tr><td colspan="10" class="empty">No series match.</td></tr>';
    $('count').textContent = `${shown.length} of ${rows.length} series`;
  }

  function tabs() {
    const present = new Set(rows.map(r => r.market));
    const list = [['all', 'All']].concat(PW.MARKETS.filter(([k]) => present.has(k)));
    $('markets').innerHTML = list.map(([k, label]) => `<button type="button" data-m="${esc(k)}" aria-pressed="${k === market}">${esc(label)}</button>`).join('');
  }

  $('markets').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; market = b.dataset.m; tabs(); render(); });
  $('q').addEventListener('input', render);

  (async () => {
    try {
      const res = await fetch('/api/state', {cache: 'no-store'});
      if (!res.ok) throw Error('Coordinator returned HTTP ' + res.status);
      const state = await res.json(), list = state.series || [];
      series = new Map(list.map(s => [s.id, s]));
      rows = list.map(PW.catalogRow).sort((a, b) => String(a.commodity_label).localeCompare(String(b.commodity_label)) || a.name.localeCompare(b.name));
      counts = new Map(PW.commodities(list).map(c => [c.key, c.series.length]));
      const q = new URLSearchParams(location.search).get('q'); if (q) $('q').value = q;
      tabs(); render();
      $('notice').textContent = state.asof ? 'Last refresh ' + new Date(state.asof).toLocaleString() + '. Read-only page.' : 'No refresh recorded yet.';
    } catch (e) {
      $('notice').textContent = 'Local coordinator unavailable: ' + e.message;
      $('rows').innerHTML = '<tr><td colspan="10" class="empty">Catalog unavailable while the coordinator is offline.</td></tr>';
    }
  })();
})();
