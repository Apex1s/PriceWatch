'use strict';
// Series picker shared by the desk and the alerts page. Beside the content on a wide screen; a bar fixed to the top, with a drop-down list, on a narrow one.
const PWPicker = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = v => v.toLocaleString(undefined, {maximumFractionDigits: v >= 1000 ? 0 : v >= 10 ? 1 : 2});
  function mount(root, {onSelect, badge = () => ''}) {
    root.innerHTML = `<div class="pick-bar"><input id="pick-q" type="search" role="combobox" aria-expanded="false" aria-controls="pick-list" aria-autocomplete="list" aria-label="Find a commodity, place or source" placeholder="Find: DAP, Morocco, freight…" autocomplete="off">
      <select id="pick-m" aria-label="Market"></select><button type="button" id="pick-open" aria-expanded="false" aria-controls="pick-list">Browse</button></div>
      <div id="pick-list" role="listbox" aria-label="Series"></div>`;
    const q = root.querySelector('#pick-q'), m = root.querySelector('#pick-m'), list = root.querySelector('#pick-list'), btn = root.querySelector('#pick-open');
    let series = [], selected = null, active = null, order = [];
    const open = on => { root.classList.toggle('open', on); q.setAttribute('aria-expanded', String(on)); btn.setAttribute('aria-expanded', String(on)); btn.textContent = on ? 'Close' : 'Browse'; };
    const el = id => list.querySelector(`[data-id="${CSS.escape(id)}"]`);
    function mark(id, scroll) {
      active = id;
      for (const o of list.querySelectorAll('[role="option"]')) o.classList.toggle('active', o.dataset.id === id);
      const o = id && el(id); if (o) { q.setAttribute('aria-activedescendant', o.id); if (scroll) reveal(o); } else q.removeAttribute('aria-activedescendant');
    }
    function reveal(o) { const a = o.getBoundingClientRect(), b = list.getBoundingClientRect(); if (a.top < b.top + 34) list.scrollTop += a.top - b.top - 34; else if (a.bottom > b.bottom) list.scrollTop += a.bottom - b.bottom + 8; }
    const centre = o => { const a = o.getBoundingClientRect(), b = list.getBoundingClientRect(); list.scrollTop += a.top - b.top - b.height * 0.382; };
    function render() {
      const top = list.scrollTop, groups = PW.pickerGroups(series.filter(s => (m.value === 'all' || (s.market || 'fertilizers-other') === m.value) && PW.matches(PW.catalogRow(s), q.value)));
      order = groups.flatMap(g => g.series.map(s => s.id));
      list.innerHTML = order.length ? groups.map(g => `<div role="group" aria-label="${esc(g.label)}"><p class="pick-h">${esc(g.label)}${g.series.length > 1 ? ` <span>${g.series.length}</span>` : ''}</p>${g.series.map(s => {
        const sum = s.summary, f = PW.palette(s), hot = sum && sum.lastFlag && sum.lastFlag.date === sum.last.date, v = PW.variant(s, g.commodity);
        return `<div role="option" id="opt-${esc(s.id).replace(/[^\w-]/g, '_')}" data-id="${esc(s.id)}" aria-selected="${s.id === selected}" style="--c:${f.accent}"><span class="n">${esc(v.label)}${hot ? ' <i class="hot" title="Unusual move in the latest month">unusual</i>' : ''}${badge(s)}</span><span class="v">${sum ? fmt(sum.last.value) : '—'}</span>
          <span class="s">${esc(v.source)}</span><span class="p">${sum && Number.isFinite(sum.pct) ? (sum.pct > 0 ? '▲ ' : sum.pct < 0 ? '▼ ' : '') + Math.abs(sum.pct).toLocaleString(undefined, {minimumFractionDigits: 1, maximumFractionDigits: 1}) + '%' : ''}</span></div>`; }).join('')}</div>`).join('') : `<p class="empty">Nothing matches “${esc(q.value)}”. <button type="button" id="pick-clear">Show all</button></p>`;
      list.scrollTop = top; if (active && order.includes(active)) mark(active); else active = null;
    }
    function choose(id) { open(false); if (btn.offsetParent && q.value) { q.value = ''; render(); } q.blur(); if (id && id !== selected) onSelect(id); }
    q.addEventListener('input', () => { open(true); list.scrollTop = 0; render(); mark(order[0] || null); });
    q.addEventListener('focus', () => open(true));
    q.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (q.value) { q.value = ''; render(); } else { open(false); q.blur(); } return; }
      if (e.key === 'Enter') { e.preventDefault(); choose(active || order[0]); return; }
      const d = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (!d || !order.length) return;
      e.preventDefault(); open(true);
      const i = order.indexOf(active || selected); mark(order[Math.max(0, Math.min(order.length - 1, i + d))], true);
    });
    m.addEventListener('change', () => { open(true); list.scrollTop = 0; render(); });
    btn.addEventListener('click', () => { const on = !root.classList.contains('open'); open(on); if (on && selected && el(selected)) centre(el(selected)); });
    list.addEventListener('mousedown', e => { if (e.target.closest('[role="option"]')) e.preventDefault(); });
    list.addEventListener('click', e => { if (e.target.id === 'pick-clear') { q.value = ''; m.value = 'all'; render(); return; } const o = e.target.closest('[role="option"]'); if (o) { mark(o.dataset.id); choose(o.dataset.id); } });
    document.addEventListener('click', e => { if (!root.contains(e.target)) open(false); });
    document.addEventListener('keydown', e => { if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); q.focus(); q.select(); } });
    return {
      update(next, id) {
        const first = !series.length, moved = id !== selected; series = next; selected = id;
        const keep = m.value || 'all', n = k => series.filter(s => (s.market || 'fertilizers-other') === k).length;
        m.innerHTML = `<option value="all">All markets (${series.length})</option>` + PW.MARKETS.filter(([k]) => n(k)).map(([k, l]) => `<option value="${k}">${esc(l)} (${n(k)})</option>`).join('');
        m.value = [...m.options].some(o => o.value === keep) ? keep : 'all';
        if (moved) active = id; render(); if (first && el(id)) centre(el(id));
      }
    };
  }
  return {mount};
})();
