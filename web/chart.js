'use strict';
// Shared price chart: dated time axis, round price axis, and a pointer that reads out the month and value. Used by the desk and the compare page.
const PWChart = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const mno = iso => { const [y, m] = iso.split('-').map(Number); return y * 12 + m - 1; };
  const wno = iso => mno(iso) + (Number(iso.split('-')[2]) - 1) / 31;
  const mdate = n => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}-01`;
  const month = n => new Date(mdate(n) + 'T00:00:00Z').toLocaleDateString(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'});
  const num = v => v.toLocaleString(undefined, {maximumFractionDigits: 2});
  const observers = new WeakMap(), views = new WeakMap();

  // o: {start, end, step, label, lines:[{name, unit, points, ink, dash}], flags, fc, area, weekly, outlooks}
  function draw(el, o) {
    views.set(el, o);
    if (!observers.has(el)) {
      let seen = el.clientWidth;
      const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - seen) > 2) { seen = el.clientWidth; if (views.get(el)) paint(el, views.get(el)); } });
      ro.observe(el); observers.set(el, ro);
    }
    paint(el, o);
  }
  function clear(el, html) { views.delete(el); el.innerHTML = html || ''; }

  function paint(el, o) {
    const step = o.step || 1, fc = o.fc, area = o.area || [], weekly = o.weekly || [], outs = o.outlooks || [], {start, end} = o;
    const W = Math.max(300, Math.round(el.clientWidth || 610)), H = Math.round(Math.max(250, Math.min(W / 1.618, 400)));
    const vals = o.lines.flatMap(l => l.points.map(q => q.value)).concat(fc ? [fc.low, fc.high] : [], weekly.map(q => q.value), area.flatMap(q => [q.low, q.high]), outs.flatMap(s => s.points.map(q => q.value)));
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.0618 || Math.abs(hi) * 0.05 || 1;
    const yt = PW.niceTicks(lo - pad, hi + pad, 6), digits = yt.length > 1 ? Math.max(0, -Math.floor(Math.log10(yt[1] - yt[0]) + 1e-9)) : 1;
    const tick = v => v.toLocaleString(undefined, {minimumFractionDigits: digits, maximumFractionDigits: digits});
    const L = 16 + Math.max(...yt.map(v => tick(v).length), 3) * 7, R = 24, T = 16, B = 34;
    const x = n => L + (n - start) * (W - L - R) / Math.max(1, end - start), y = v => T + (hi + pad - v) * (H - T - B) / (hi - lo + 2 * pad);
    const path = (pts, joined) => pts.map((q, i) => `${i && joined(pts[i - 1], q) ? 'L' : 'M'}${x(mno(q.date)).toFixed(1)},${y(q.value).toFixed(1)}`).join('');
    const next = (a, b) => !!a && !!b && mno(b.date) - mno(a.date) === step;
    const grid = yt.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--ink-soft)">${tick(v)}</text>`).join('');
    const axis = PW.monthTicks(start, end, Math.max(2, Math.floor((W - L - R) / 84)), Math.max(2, Math.floor((W - L - R) / 48))).map(t => {
      const px = x(t.n), anchor = px > W - R - 24 ? 'end' : px < L + 4 ? 'start' : 'middle';
      return `<line x1="${px}" x2="${px}" y1="${T}" y2="${H - B + 5}" stroke="var(--line)" stroke-opacity=".6"/><text x="${px}" y="${H - 11}" text-anchor="${anchor}" font-size="12" fill="var(--ink-soft)">${t.year ? Math.floor(t.n / 12) : esc(month(t.n))}</text>`;
    }).join('') + `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" stroke="var(--ink-soft)" stroke-opacity=".5"/>`;
    const band = area.length > 1 ? `<path d="${area.map((q, i) => `${i ? 'L' : 'M'}${x(mno(q.date)).toFixed(1)},${y(q.high).toFixed(1)}`).join('')}${area.slice().reverse().map(q => `L${x(mno(q.date)).toFixed(1)},${y(q.low).toFixed(1)}`).join('')}Z" fill="var(--accent)" opacity=".18"/>` : '';
    const weeks = weekly.length > 1 ? `<path d="${weekly.map((q, i) => `${i ? 'L' : 'M'}${x(wno(q.date)).toFixed(1)},${y(q.value).toFixed(1)}`).join('')}" fill="none" stroke="var(--accent)" stroke-width="1" opacity=".8"/>` : '';
    const ahead = outs.map(s => `<path d="${path(s.points, () => true)}" fill="none" stroke="${s.ink}" stroke-width="1.6" stroke-dasharray="6 4"/>` + s.points.map(q => `<circle cx="${x(mno(q.date))}" cy="${y(q.value)}" r="2.2" fill="${s.ink}"/>`).join('')).join('');
    // A line breaks at a month with no value; a month with no neighbour on either side is a dot.
    const lines = o.lines.map(l => `<path d="${path(l.points, next)}" fill="none" stroke="${l.ink}" stroke-width="2" stroke-dasharray="${l.dash || ''}" stroke-linejoin="round"/>` +
      l.points.filter((q, i) => !next(l.points[i - 1], q) && !next(q, l.points[i + 1])).map(q => `<circle cx="${x(mno(q.date)).toFixed(1)}" cy="${y(q.value).toFixed(1)}" r="3" fill="${l.ink}"/>`).join('')).join('');
    const at = o.lines.map(l => new Map(l.points.map((q, i) => [mno(q.date), {v: q.value, prev: l.points[i - 1]}])));
    const flags = new Map((o.flags || []).map(f => [mno(f.date), f]).filter(([n]) => at[0] && at[0].has(n)));
    const marks = [...flags].map(([n]) => `<circle cx="${x(n)}" cy="${y(at[0].get(n).v)}" r="4.5" fill="var(--flag)" stroke="var(--surface)" stroke-width="1.5"/>`).join('');
    const ahead1 = fc ? `<rect x="${x(fc.at) - 8}" y="${y(fc.high)}" width="16" height="${Math.max(2, y(fc.low) - y(fc.high))}" fill="var(--band)" stroke="var(--band-line)"/><circle cx="${x(fc.at)}" cy="${y(fc.prediction)}" r="3.5" fill="var(--band-line)"/>` : '';
    el.innerHTML = `<div class="plot" tabindex="0" role="group" aria-label="${esc(o.label)}. Use the left and right arrow keys to read each month.">
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${grid}${axis}${band}${weeks}${lines}${ahead}${ahead1}${marks}<g class="cross" visibility="hidden"></g></svg>
      <div class="tip" role="status" hidden></div></div>`;

    const plot = el.firstElementChild, svg = plot.querySelector('svg'), cross = svg.querySelector('.cross'), tip = plot.querySelector('.tip');
    const months = step === 1 ? null : [...new Set(at.flatMap(m => [...m.keys()]))].sort((a, b) => a - b);
    const lastMonth = Math.max(...at.flatMap(m => [...m.keys()]));
    let shown = null;
    function snap(n) { n = Math.max(start, Math.min(end, Math.round(n))); return months ? months.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a, months[0]) : n; }
    function show(n, py) {
      shown = n;
      const px = x(n), hits = o.lines.map((l, i) => ({l, q: at[i].get(n)})).filter(h => h.q), isFc = fc && n === fc.at;
      const near = hits.length ? hits.reduce((a, b) => py !== undefined && Math.abs(y(b.q.v) - py) < Math.abs(y(a.q.v) - py) ? b : a) : null;
      const yv = near ? near.q.v : isFc ? fc.prediction : null, label = step === 12 ? String(Math.floor(n / 12)) : step === 3 ? `Q${Math.floor(n % 12 / 3) + 1} ${Math.floor(n / 12)}` : month(n);
      const tag = (cx, cy, w, t) => `<rect x="${cx - w / 2}" y="${cy - 10}" width="${w}" height="20" rx="3" fill="var(--ink)"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--surface)">${esc(t)}</text>`;
      const w = label.length * 7 + 14;
      cross.innerHTML = `<line x1="${px}" x2="${px}" y1="${T}" y2="${H - B}" stroke="var(--ink)" stroke-dasharray="3 3"/>` +
        (yv === null ? '' : `<line x1="${L}" x2="${px}" y1="${y(yv)}" y2="${y(yv)}" stroke="var(--ink)" stroke-dasharray="3 3"/>` + tag(L / 2, y(yv), L - 2, tick(yv))) +
        hits.map(h => `<circle cx="${px}" cy="${y(h.q.v)}" r="4.5" fill="${h.l.ink}" stroke="var(--surface)" stroke-width="2"/>`).join('') +
        tag(Math.max(w / 2, Math.min(W - w / 2, px)), H - 14, w, label);
      cross.setAttribute('visibility', 'visible');
      const row = (ink, name, v, sub) => `<li>${ink ? `<i style="background:${ink}"></i>` : ''}<span>${esc(name)}</span><b>${esc(v)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</li>`;
      const f = flags.get(n);
      tip.innerHTML = `<p>${esc(label)}${step > 1 ? ' average' : ''}</p><ul>` + hits.map(({l, q}) => {
        const p = q.prev && n - mno(q.prev.date) === step ? (q.v / q.prev.value - 1) * 100 : null;
        return row(o.lines.length > 1 ? l.ink : '', o.lines.length > 1 ? l.name : 'Value', `${num(q.v)} ${l.unit || ''}`, p === null ? '' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toLocaleString(undefined, {minimumFractionDigits: 1, maximumFractionDigits: 1})}% vs previous ${step === 12 ? 'year' : step === 3 ? 'quarter' : 'month'}`);
      }).join('') + (isFc ? row('var(--band-line)', 'PriceWatch forecast', num(fc.prediction), `range ${num(fc.low)} – ${num(fc.high)}`) : '') +
        outs.map(s => { const q = s.points.find(z => mno(z.date) === n); return q ? row(s.ink, s.name + ' forecast', num(q.value)) : ''; }).join('') +
        (f ? row('var(--flag)', 'Unusual move', `${f.ratio.toLocaleString(undefined, {maximumFractionDigits: 1})}× typical`) : '') + '</ul>' + (!hits.length && !isFc && !outs.length ? '<p class="none">No value published</p>' : '');
      tip.hidden = false;
      const scale = svg.getBoundingClientRect().width / W || 1, tw = tip.offsetWidth, left = px * scale + 14 + tw > plot.clientWidth ? px * scale - tw - 14 : px * scale + 14;
      tip.style.left = Math.max(0, left) + 'px'; tip.style.top = T + 'px';
    }
    function hide() { shown = null; cross.setAttribute('visibility', 'hidden'); tip.hidden = true; }
    const read = e => { const r = svg.getBoundingClientRect(), k = W / r.width; show(snap(start + ((e.clientX - r.left) * k - L) / (W - L - R) * (end - start)), (e.clientY - r.top) * k); };
    svg.addEventListener('pointermove', read); svg.addEventListener('pointerdown', read);
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
    plot.addEventListener('blur', hide);
    plot.addEventListener('keydown', e => {
      if (e.key === 'Escape') return hide();
      const d = {ArrowRight: 1, ArrowLeft: -1}[e.key];
      if (!d && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      if (e.key === 'Home') return show(snap(start)); if (e.key === 'End') return show(snap(lastMonth));
      if (shown === null) return show(snap(lastMonth));
      show(months ? months[Math.max(0, Math.min(months.length - 1, months.indexOf(shown) + d))] : snap(shown + d));
    });
  }

  function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
  function saveCsv(lines, note, name) {
    const dates = [...new Set(lines.flatMap(l => l.points.map(q => q.date)))].sort(), by = lines.map(l => new Map(l.points.map(q => [q.date, q.value])));
    const rows = [['date', ...lines.map(l => `${l.name} (${l.unit})`)], ...dates.map(t => [t, ...by.map(m => m.has(t) ? +m.get(t).toFixed(4) : '')]), [], [note]];
    save(new Blob([PW.csv(rows)], {type: 'text/csv;charset=utf-8'}), name);
  }
  function savePng(el, caption, name) {
    const live = el.querySelector('svg'); if (!live) return;
    const svg = live.cloneNode(true), css = getComputedStyle(live), {width: W, height: H} = live.viewBox.baseVal;
    svg.querySelector('.cross').remove(); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const text = new XMLSerializer().serializeToString(svg).replace(/var\((--[\w-]+)\)/g, (_, v) => css.getPropertyValue(v).trim().replace(/"/g, "'") || '#555');
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2 + 48;
      const g = cv.getContext('2d'); g.fillStyle = css.getPropertyValue('--surface').trim() || '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, W * 2, H * 2); g.fillStyle = css.getPropertyValue('--ink-soft').trim() || '#555'; g.font = '20px sans-serif';
      g.fillText(caption, 20, H * 2 + 30, W * 2 - 40); cv.toBlob(b => save(b, name), 'image/png');
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  }
  return {draw, clear, mno, mdate, saveCsv, savePng};
})();
