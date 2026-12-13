'use strict';
// Brief and guide (screen 4): weekly brief from the light state, full citations from series metadata.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fmt = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d}) : '—';
  const signed = (v, d = 1) => !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d);
  const month = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';
  const go = s => `<a href="/?s=${encodeURIComponent(s.id)}">${esc(short(s))}</a>`;   // opens the series on Prices
  const short = s => String(s.name || s.id).replace(/^U\.S\. PPI: |^World Bank: /, '');
  const NOTES = {
    'U.S. Bureau of Labor Statistics, Producer Price Index': 'Public domain; attribution requested. BLS.gov cannot vouch for data or analyses derived after retrieval: forecasts and flags here are PriceWatch outputs. Monthly, not seasonally adjusted, base 1982 = 100.',
    'World Bank Commodity Price Data (the Pink Sheet)': 'Local, single-user, non-commercial use; written consent from the World Bank is needed before any team, commercial or redistribution use.',
    'Eurostat, Comext (EU trade statistics)': 'EU imports, in euros per tonne. Trade unit values calculated by PriceWatch, not prices published by Eurostat.',
    'Comex Stat, Brazil (foreign trade statistics)': 'Brazilian imports, in US dollars per tonne. Unit values and freight per tonne calculated by PriceWatch, not prices published by the ministry.',
    'INDEC, Argentina (foreign trade statistics)': 'Argentine imports from Morocco, in US dollars per tonne. Unit values and freight per tonne calculated by PriceWatch, not prices published by INDEC.',
    'Licensed file (private)': 'Imported from a file you hold under your own licence. Never fetched, never sent anywhere, never committed. For your own use: do not share.'
  };

  function row(r, s) {
    const f = PW.palette(s);
    return `<tr style="--c:${f.accent}"><th scope="row">${go(s)}</th><td class="u">${esc(r.unit || '')}</td>
      <td>${fmt(r.last.value, 2)}</td><td>${esc(month(r.last.date))}</td><td>${Number.isFinite(r.pct) ? esc(signed(r.pct)) + '%' : '—'}</td>
      <td>${r.flagged ? '<span class="chip flag">Unusual</span>' : ''}${r.stale ? ' <span class="chip stale">' + esc(PW.ageText(r.age)) + '</span>' : ''}</td></tr>`;
  }

  function renderBrief(series) {
    const byId = new Map(series.map(s => [s.id, s])), b = PW.brief(series);
    $('briefDate').textContent = 'Weekly brief · ' + new Date().toISOString().slice(0, 10) + ' · ' + b.count + ' series';
    $('briefGroups').innerHTML = b.groups.length ? b.groups.map(g => `<div class="bgroup"><h3>${esc(g.label)}</h3><div class="matrix"><table>
      <thead><tr><th scope="col">Series</th><th scope="col">Unit</th><th scope="col">Latest</th><th scope="col">Month</th><th scope="col">1-month change</th><th scope="col"><span class="sr">Notes</span></th></tr></thead>
      <tbody>${g.rows.map(r => row(r, byId.get(r.id))).join('')}</tbody></table></div>
      <details class="inwords"><summary>In words</summary><ul class="plain">${g.rows.map(r => { const s = byId.get(r.id); return s.headline ? `<li style="--c:${PW.palette(s).accent}">${esc(s.headline.text)}</li>` : ''; }).join('')}</ul></details></div>`).join('')
      : '<p class="empty">No observations yet. Run a refresh from the operations room.</p>';
    const item = r => { const f = PW.palette(byId.get(r.id)); return `<li style="--c:${f.accent}">${go(byId.get(r.id))} · ${esc(month(r.last.date))}${Number.isFinite(r.pct) ? ' · ' + esc(signed(r.pct)) + '%' : ''}</li>`; };
    $('briefFlagged').innerHTML = b.flagged.length ? b.flagged.map(item).join('') : '<li class="empty">None this month.</li>';
    $('briefStale').innerHTML = b.stale.length ? b.stale.map(r => `<li>${go(byId.get(r.id))} · ${esc(PW.ageText(r.age))}</li>`).join('') : '<li class="empty">None.</li>';
  }

  function renderCitations(series) {
    const rank = p => Object.keys(NOTES).indexOf(p), list = PW.citations(series).sort((a, b) => rank(a.publisher) - rank(b.publisher));
    $('citations').innerHTML = list.length ? list.map(c => {
      const sample = series.find(s => (s.name || s.id) === c.series[0]), f = PW.palette(sample);
      return `<article class="panel" style="--c:${f.accent}"><h3>${esc(c.publisher)}</h3>
        <p>${esc(NOTES[c.publisher] || '')}</p><p><b>Licence:</b> ${esc(c.license)}</p>
        ${c.link ? `<p><b>Retrieved from:</b> <a href="${esc(c.link)}" rel="noreferrer" target="_blank">${esc(new URL(c.link).host)}</a></p>` : ''}
        ${c.underlying.length ? `<p><b>Underlying sources credited:</b> ${esc(c.underlying.join('; '))}</p>` : ''}
        <details><summary>${c.series.length} series</summary><p>${esc(c.series.map(n => n.replace(/^U\.S\. PPI: |^World Bank: /, '')).join(' · '))}</p></details></article>`;
    }).join('') : '<p class="empty">No series loaded yet.</p>';
  }

  async function load() {
    try {
      const res = await fetch('/api/state', {cache: 'no-store'});
      if (!res.ok) throw Error('Coordinator returned HTTP ' + res.status);
      const state = await res.json(), series = state.series || [];
      renderBrief(series); renderCitations(series);
      const day = x => x ? new Date(x + 'T12:00:00').toLocaleDateString(undefined, {day: 'numeric', month: 'long', year: 'numeric'}) : 'not stated by the source';
      $('relRows').innerHTML = (state.releases || []).map(r => `<tr><th scope="row">${esc(r.source)}</th><td>${esc(r.held)}</td><td>${esc(day(r.released))}</td><td>${esc(day(r.next))}<br><small>${esc(r.next_note)} · <a href="${esc(r.calendar)}" rel="noreferrer">calendar</a></small></td></tr>`).join('') || '<tr><td colspan="4" class="empty">No source held yet.</td></tr>';
      $('wbFooter').hidden = !series.some(s => String(s.id).startsWith('WB.'));
      $('licFooter').hidden = !series.some(s => String(s.id).startsWith('LIC.'));
      $('notice').textContent = state.asof ? 'Last refresh ' + new Date(state.asof).toLocaleString() + '. Read-only page.' : 'No refresh recorded yet.';
    } catch (e) {
      $('notice').textContent = 'Local coordinator unavailable: ' + e.message;
      $('briefGroups').innerHTML = '<p class="empty">Brief unavailable while the coordinator is offline.</p>';
    }
  }
  load();
})();
