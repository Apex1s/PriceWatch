'use strict';
// Contract simulator (spec G13). The page checks what is typed and draws. Every result comes from the Blood engine (sim/), in contract-worker.js.
const IDS = ['BR.map-ma', 'BR.sulphur', 'BR.ammonia'], NAMES = ['MAP, from Morocco', 'Sulphur', 'Ammonia'], BINS = 40;
const EXAMPLE = { us: 0.48, ua: 0.134, other: 250, price: 1100, pen: 10, rs: 20, ws: 25, wb: 50, on: 30, floor: 850 }, COSTS = ['us', 'ua', 'other'];
const ORDER = ['months', 'tonnes', 'price', 'p0', 'p1', 'p2', 'us', 'ua', 'other', 'pen', 'rb', 'rs', 'ws', 'wb', 'on', 'floor'];
const $ = id => document.getElementById(id);
const num = (v, d = 0) => (Math.abs(v) < .5 * 10 ** -d ? 0 : v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const usd = v => (v <= -.5 ? '−$' : '$') + num(Math.abs(v));
const near = v => usd(Math.round(v / 10) * 10);   // limits are simulated: nothing finer than $10 is meant
const mln = v => (v < 0 ? '−$' : '$') + num(Math.abs(v) / 1e6, 1) + 'm';
const pct = v => v > 0 && v < .01 ? 'under 1%' : v > .99 && v < 1 ? 'over 99%' : num(v * 100) + '%';
let worker, example = false, last, id = 0, busy = false, waiting = null;

/** Shows, under the field, what it accepts. */
function flag(el, wrong) {
  const label = el.closest('label'), old = label.nextElementSibling?.classList.contains('err') ? label.nextElementSibling : null;
  el.setAttribute('aria-invalid', String(wrong));
  if (!wrong) { old?.remove(); el.removeAttribute('aria-describedby'); return; }
  if (old) return;
  const p = document.createElement('p');
  p.className = 'err'; p.id = el.id + '-err';
  p.textContent = el.id === 'months' ? 'Whole months, from 1 to 12.' : `From ${num(+el.min)} to ${num(+el.max)}.`;
  label.after(p);
  el.setAttribute('aria-describedby', p.id);
  el.closest('details')?.setAttribute('open', '');
}

/** Reads the form. Marks each field that is out of bounds, and returns null if one is, or if a cost is missing. */
function terms() {
  const t = {};
  let ok = true;
  for (const k of ORDER) {
    const el = $(k), text = el.value.trim(), v = Number(text), empty = text === '' && !el.validity.badInput;
    const good = empty ? 'optional' in el.dataset : !el.validity.badInput && v >= Number(el.min) && v <= Number(el.max) && (k !== 'months' || Number.isInteger(v));
    flag(el, !good && !empty);
    ok &&= good;
    t[k] = v;
  }
  for (const el of document.querySelectorAll('input[type=range]')) el.previousElementSibling.textContent = el.value + '%';
  if (ok) return t;
  const bad = document.querySelector('[aria-invalid=true]');
  $('headline').textContent = bad ? 'One of the numbers needs a correction.' : COSTS.some(k => $(k).value === '') ? 'Enter your costs to see your lowest safe price.' : 'One of the prices or terms is empty.';
  $('results').hidden = $('print').hidden = true;
  return null;
}

function ask() {
  const t = terms();
  $('example').hidden = !example;
  waiting = t;
  if (t && !busy) send();
}

function send() {
  busy = true;
  last = waiting;
  waiting = null;
  document.body.classList.add('busy');
  worker.postMessage({ id: ++id, terms: ORDER.map(k => last[k]) });
}

function answer({ data }) {
  busy = false;
  if (waiting) return send();
  document.body.classList.remove('busy');
  if (!terms()) return;
  if (data.code) {
    $('headline').textContent = data.code === 1 ? 'These terms are outside the limits of the simulator.' : 'The calculation could not be completed. Reload the page.';
    $('results').hidden = $('print').hidden = true;
    return;
  }
  last.o = data.o;
  last.record = data.record;
  show();
}

function show() {
  const { o, record, ...t } = last, volume = t.months * t.tonnes, priced = t.price > 0;
  $('results').hidden = $('print').hidden = false;
  for (const el of document.querySelectorAll('.priced')) el.hidden = !priced;
  const [cost, safe, seller, buyer] = o;
  $('headline').textContent = priced ? `At ${usd(t.price)} a tonne, you lose money in ${pct(o[7])} of scenarios, or ${pct(o[10])} if the buyer leaves when it pays.`
    : `Ask at least ${near(safe)} a tonne to lose money in no more than 5% of scenarios.`;
  $('safe').textContent = near(safe);
  $('cost').textContent = near(cost);
  $('driver').textContent = t.us + t.ua > 0 ? `${pct(o[98])} of its uncertainty comes from sulphur` : 'No sulphur or ammonia in this cost';
  $('gone').textContent = priced ? pct(o[14]) : '–';
  $('gonenote').textContent = priced ? 'Share of scenarios where leaving pays at some point' : 'Enter the price you ask';
  zone(t, seller, buyer, safe);
  if (priced) { types(t, o, volume); game(t, o, volume); chart(o.slice(49, 49 + BINS), o[17], o[18]); }
  trust(t, o, record);
}

function zone(t, seller, buyer, safe) {
  const none = t.ws === 0 && t.wb === 0;
  $('zonetext').textContent = none ? `If neither side minds risk, the only fixed price that suits both is today's: ${usd(t.p0)}. Set how each side sees risk to open up a range.`
    : seller <= buyer ? `Any fixed price from ${near(seller)} to ${near(buyer)} suits both sides better than the market price. The middle, ${near((seller + buyer) / 2)}, shares the benefit equally.`
      : `No fixed price suits both: you need at least ${near(seller)}, and the buyer does better at the market price above ${near(buyer)}. Look at the other contract types.`;
  const marks = [['Today', t.p0, 'ink-soft'], ['Safe price', safe, 'flag']];
  if (t.price > 0) marks.push(['You ask', t.price, 'ink']);
  const all = [seller, buyer, ...marks.map(m => m[1])], pad = Math.max(20, (Math.max(...all) - Math.min(...all)) * .12), lo = Math.min(...all) - pad, hi = Math.max(...all) + pad;
  const W = Math.max(300, $('zone').clientWidth), x = v => (v - lo) / (hi - lo) * W, y = 62;
  marks.sort((a, b) => a[1] - b[1]);
  const labels = marks.map(([n, v, c], i) => {
    const up = i % 2 === 0, at = Math.min(W - 48, Math.max(48, x(v)));
    return `<line x1="${x(v)}" x2="${x(v)}" y1="${y - 14}" y2="${y + 14}" stroke="var(--${c})" stroke-width="3"/><text x="${at}" y="${up ? y - 36 : y + 32}" text-anchor="middle">${n}</text><text class="v" x="${at}" y="${up ? y - 20 : y + 48}" text-anchor="middle">${near(v)}</text>`;
  }).join('');
  const deal = !none && seller <= buyer ? `<rect x="${x(seller)}" y="${y - 8}" width="${Math.max(2, x(buyer) - x(seller))}" height="16" fill="var(--band-line)"/>` : '';
  $('zone').innerHTML = `<svg viewBox="0 0 ${W} 116" role="img" aria-label="Price line from ${usd(lo)} to ${usd(hi)}${deal ? `, with the range that suits both sides from ${near(seller)} to ${near(buyer)}` : ''}"><line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="2"/>${deal}${labels}</svg>`;
}

const row = (name, cells) => `<tr><td>${name}</td>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
const money = (v, volume) => `<span class="${v < 0 ? 'neg' : ''}">${usd(v / volume)}</span>`;

function types(t, o, volume) {
  const list = [[`Fixed at ${usd(t.price)}`, o.slice(8, 11).concat(o[14]), 'A fixed price'], [`${usd(t.price)}, then follows your sulphur and ammonia costs`, o.slice(89, 93), 'A price that follows your input costs']];
  if (t.floor > 0 && o[97] > 0) list.push([`Market price, never below ${usd(t.floor)} nor above ${near(o[97])}`, o.slice(93, 97), 'The market price with a floor and a ceiling']);
  $('types').innerHTML = list.map(([n, [avg, bad, loss, gone]]) => row(n, [money(avg, volume), money(bad, volume), pct(loss), pct(gone)])).join('');
  const best = list.reduce((a, b) => b[1][2] < a[1][2] ? b : a), tie = list.every(l => pct(l[1][2]) === pct(best[1][2]));
  $('typetext').textContent = (tie ? 'All of them lose money about equally often.' : `${best[2]} loses money least often: in ${pct(best[1][2])} of scenarios.`)
    + (t.floor > 0 ? o[97] > 0 ? ` To get a floor of ${usd(t.floor)} for free, you give the buyer a ceiling of ${near(o[97])}.` : ` A floor of ${usd(t.floor)} cannot be free: it must be below today's price.` : '');
}

function game(t, o, volume) {
  const cut = o.slice(19, 19 + t.months), first = cut.findIndex(v => v > 0);
  const penalty = o[16] > t.pen ? `With a penalty of ${num(o[16])}% of the price, leaving would pay in only 5% of scenarios.` : 'With your penalty, leaving pays in 5% of scenarios or fewer.';
  $('gametext').textContent = first < 0 ? 'With these terms, leaving never pays for the buyer.' : `Below the line, leaving is the buyer's best move. Above it, the threat is a bluff. ${penalty}`;
  const W = Math.max(300, $('triggers').clientWidth), H = 230, all = [...cut.filter(v => v > 0), t.price, t.p0], lo = Math.min(...all) * .94, hi = Math.max(...all) * 1.05;
  const x = m => 26 + (t.months === 1 ? .5 : m / (t.months - 1)) * (W - 52), y = v => 12 + (hi - v) / (hi - lo) * (H - 44);
  const pts = cut.map((v, m) => [x(m), y(v), v, m]).filter(p => p[2] > 0), every = W / t.months < 48 ? 2 : 1;
  const area = pts.length ? `<path d="M${pts[0][0]},${H - 32} ${pts.map(p => `L${p[0]},${p[1]}`).join(' ')} L${pts.at(-1)[0]},${H - 32}Z" fill="var(--flag)" opacity=".14"/><polyline points="${pts.map(p => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="var(--flag)" stroke-width="2.5"/>` : '';
  const guide = (v, n) => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--ink-soft)" stroke-dasharray="4 4"/><text x="0" y="${y(v) - 5}">${n} ${usd(v)}</text>`;
  $('triggers').innerHTML = first < 0 ? '' : `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Market price below which leaving pays: ${pts.map(p => `month ${p[3] + 1}, ${near(p[2])}`).join('; ')}">${area}${guide(t.price, 'Contract')}${Math.abs(y(t.p0) - y(t.price)) > 16 ? guide(t.p0, 'Market today') : ''}${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--flag)"/>${(t.months - 1 - p[3]) % every ? '' : `<text class="v" x="${p[0]}" y="${p[1] + 19}" text-anchor="middle">${near(p[2]).slice(1)}</text>`}`).join('')}${cut.map((_, m) => (t.months - 1 - m) % every ? '' : `<text x="${x(m)}" y="${H - 8}" text-anchor="middle">${m + 1}</text>`).join('')}</svg><p class="soft">Month of the contract; prices in dollars a tonne, for a buyer who only looks at money.</p>`;
  $('stories').innerHTML = [['stays to the end', 5], ['leaves when it pays', 8], ['gets a new fixed price from you at that point', 11]].map(([n, i]) => row(n, [money(o[i], volume), money(o[i + 1], volume), pct(o[i + 2])])).join('');
  $('month').max = t.months;
  if (Number($('month').value) > t.months) $('month').value = t.months;
  if ($('now').value === '') $('now').value = Math.round(t.p0 * .85);
  verdict();
}

/** Tells a real threat from a bluff, for one market price in one month. */
function verdict() {
  if (!last?.o || !(last.price > 0)) return;
  const { o, ...t } = last, now = Number($('now').value), m = Number($('month').value) - 1;
  if (!(now > 0) || !Number.isInteger(m) || m < 0 || m >= t.months) { $('verdict').textContent = `Enter a market price and a month from 1 to ${t.months}.`; return; }
  const cut = o[19 + m];
  if (now >= cut) { $('verdict').textContent = `Bluff: leaving now would not be the buyer's best move${cut > 0 ? ` unless the market falls below ${near(cut)}` : ''}. Hold your price.`; return; }
  const offer = Math.min(o[31 + m] * now + t.price * t.pen / 100 + t.rb, t.price);
  $('verdict').textContent = `Real threat. A new fixed price of about ${near(offer)} would keep the buyer; anything lower gives away money.`;
}

function chart(bars, lo, hi) {
  if (!(hi > lo)) { $('chart').innerHTML = `<p>The margin is the same in every scenario: ${mln(lo)}.</p>`; return; }
  const W = Math.max(300, $('chart').clientWidth), H = 210, top = Math.max(...bars), w = W / BINS, z = -lo / (hi - lo) * W;
  const rects = bars.map((b, i) => {
    const h = b / top * (H - 45), mid = lo + (i + .5) * (hi - lo) / BINS;
    return `<rect x="${i * w + 1}" y="${H - 25 - h}" width="${Math.max(1, w - 2)}" height="${h}" fill="var(--${mid < 0 ? 'flag' : 'band-line'})"/>`;
  }).join('');
  const zero = lo < 0 && hi > 0;
  $('chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spread of the total margin, from ${mln(lo)} to ${mln(hi)}. Losses in red, gains in green.">${rects}${zero ? `<line x1="${z}" x2="${z}" y1="10" y2="${H - 25}" stroke="var(--ink)"/>` : ''}<text x="0" y="${H - 6}">${mln(lo)}</text><text x="${W}" y="${H - 6}" text-anchor="end">${mln(hi)}</text>${zero && z > 90 && z < W - 90 ? `<text x="${z}" y="${H - 6}" text-anchor="middle">break-even</text>` : ''}</svg>`;
}

function trust(t, o, record) {
  const rate = i => record[i * 3] / record[i * 3 + 2], held = record[0] + record[3] + record[6], tried = record[2] + record[5] + record[8];
  $('trust').textContent = `The bands below should hold 90% of cases. Replaying the past on these three prices, using only what was known at the time, they held ${pct(held / tried)}.`
    + (held / tried < .88 ? ' So the risk can be larger than shown: keep a safety margin.' : '');
  $('prices').innerHTML = NAMES.map((n, i) => row(n, [usd(t['p' + i]), `${near(o[43 + i * 2])} to ${near(o[44 + i * 2])}`, `${record[i * 3]} of ${record[i * 3 + 2]} (${pct(rate(i))})`])).join('');
}

/** The three histories, cut at the last month that all of them have. */
async function histories() {
  const all = await Promise.all(IDS.map(async id => {
    const r = await fetch('/api/series?id=' + encodeURIComponent(id));
    if (!r.ok) throw new Error(r.status === 404 ? 'missing' : 'load');
    return r.json();
  }));
  const dates = all.map(s => new Set(s.points.map(p => p.date))), end = all[0].points.map(p => p.date).filter(d => dates.every(x => x.has(d))).sort().at(-1);
  if (!end) throw new Error('missing');
  return { end, series: all.map(s => ({ id: s.id, name: s.name, unit: s.unit, points: s.points.filter(p => p.date <= end).map(p => ({ date: p.date, value: p.value })) })) };
}

(async () => {
  try {
    const { end, series } = await histories();
    series.forEach((s, i) => { $('p' + i).value = s.points.at(-1).value; });
    const when = new Date(end + 'T00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    $('source').textContent = `Average import prices in Brazil, ${when}. Type your own if they differ.`;
    worker = new Worker('contract-worker.js');
    await new Promise((ok, no) => { worker.onmessage = e => e.data.ready ? ok() : no(new Error('load')); worker.onerror = no; worker.postMessage({ json: new TextEncoder().encode(JSON.stringify(series)) }); });
    worker.onmessage = answer;
    worker.onerror = () => answer({ data: { code: -1 } });
  } catch (e) {
    $('headline').textContent = e?.message === 'missing' ? 'The simulator needs the MAP, sulphur and ammonia prices, and they are not here yet.' : 'The simulator could not be loaded. Check your connection and reload.';
    return;
  }
  if (innerWidth <= 860) for (const d of document.querySelectorAll('#terms details')) d.open = false;
  addEventListener('beforeprint', () => { for (const d of document.querySelectorAll('#terms details')) d.open = true; });
  $('terms').addEventListener('input', e => { if (COSTS.includes(e.target.id)) example = false; ask(); });
  $('check').addEventListener('input', verdict);
  for (const f of ['terms', 'check']) $(f).addEventListener('submit', e => e.preventDefault());
  $('fill').addEventListener('click', () => { for (const [k, v] of Object.entries(EXAMPLE)) $(k).value = v; example = true; ask(); });
  $('print').addEventListener('click', () => print());
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; if (last?.o && !$('results').hidden) show(); } });
  ask();
})();
