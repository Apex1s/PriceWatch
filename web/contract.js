'use strict';
// Contract simulator (spec G13). The page lists products and inputs, checks what is typed, and draws.
// Every result comes from the Blood engine (sim/), in contract-worker.js.
const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BINS = 40, MOST = 5;
const FIELDS = ['months', 'volume', 'price', 'other', 'pen', 'rb', 'rs', 'ws', 'wb', 'on', 'floor'];

// What each product is made from. Suggestions only: every input can be changed. `ex` holds example figures, shown only on request:
// amounts per tonne in the order of the inputs, other costs, and a price for products that have no market price.
const CHAINS = [
  { key: 'BR.map-ma', inputs: ['BR.sulphur', 'BR.ammonia'], ex: { use: [0.48, 0.134], other: 250 } },
  { key: 'WB.dap', inputs: ['WB.phosphate-rock', 'BR.sulphur', 'BR.ammonia'], ex: { use: [1.55, 0.41, 0.22], other: 60 } },
  { key: 'WB.tsp', inputs: ['WB.phosphate-rock', 'BR.sulphur'], ex: { use: [1.55, 0.3], other: 90 } },
  { key: 'ES.phosacid-ma', inputs: ['ES.rock-ma'] },
  { key: 'npk', name: 'NPK compound fertilizer', inputs: ['WB.urea', 'WB.dap', 'WB.potassium-chloride'], ex: { use: [0.2, 0.33, 0.25], other: 70, price: 560 } },
  { key: 'WB.urea', inputs: ['WB.natural-gas-us'], ex: { use: [24], other: 130 } },
  { key: 'BR.ammonia', inputs: ['WB.natural-gas-us'], ex: { use: [35], other: 150 } },
  { key: 'feed', name: 'Animal feed', inputs: ['WB.maize', 'WB.soybean-meal'], ex: { use: [0.6, 0.25], other: 60, price: 380 } },
  { key: 'WB.chicken', inputs: ['WB.maize', 'WB.soybean-meal'] },
  { key: 'WB.beef', inputs: ['WB.maize', 'WB.soybean-meal'] },
  { key: 'flour', name: 'Wheat flour', inputs: ['WB.wheat-us-hrw'], ex: { use: [1.33], other: 50, price: 460 } },
  { key: 'WB.soybean-oil', inputs: ['WB.soybeans'] },
  { key: 'WB.soybean-meal', inputs: ['WB.soybeans'] },
  { key: 'WB.aluminum', inputs: ['WB.coal-australian'] },
  { key: 'other', name: 'Another product, not in the list', inputs: [] },
];

const num = (v, d = 0) => (Math.abs(v) < .5 * 10 ** -d ? 0 : v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const pct = v => v > 0 && v < .01 ? 'under 1%' : v > .99 && v < 1 ? 'over 99%' : num(v * 100) + '%';
const signed = (v, text) => (v < 0 ? '−' : '') + unit.cur + text;
const rounded = v => { const x = Math.round(v / step) * step; return signed(x, num(Math.abs(x), places)); };   // simulated: about 1% of the price, nothing finer is meant
const exact = v => { const d = Math.max(places, step < 10 ? 1 : 0); return signed(+v.toFixed(d), num(Math.abs(v), Number.isInteger(v) && step >= 1 ? 0 : d)); };
const total = v => { const a = Math.abs(v), [n, s] = a >= 1e9 ? [1e9, 'bn'] : a >= 1e6 ? [1e6, 'm'] : a >= 1e4 ? [1e3, 'k'] : [1, '']; return signed(v, num(a / n, s ? 1 : 0) + s); };

let series = new Map(), product, inputs = [], unit, step = 10, places = 0;   // the choice, and how its prices are written
let worker, example = false, last = null, ticket = 0, busy = false, waiting = null;
const files = new Map(), records = new Map();

/* ---- Products and inputs ---- */

const chain = key => CHAINS.find(c => c.key === key);
const title = id => { const s = series.get(id); return s ? s.name.replace(/^(World Bank|Eurostat|Comex Stat|INDEC): /, '') : chain(id)?.name || id; };
const brief = id => title(id).replace(/,? (imports|EU imports) .*$/, '');
const measure = id => PW.priceUnit(series.get(id)?.unit);
const month = d => new Date(d + 'T00:00Z').toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const origin = id => { const s = series.get(id); return `${PW.source(id).short}, ${month(s.summary.last.date)}`; };
const latest = id => +(series.get(id).summary.last.value * measure(id).factor).toPrecision(8);
const market = () => series.has(product);
const per = () => unit.each.replace(/^an? /, 'per ');

function options(ids, chosen) {
  return PW.MARKETS.map(([key, label]) => {
    const list = ids.filter(id => (series.get(id).market || 'fertilizers-other') === key).sort((a, b) => title(a).localeCompare(title(b)));
    return list.length ? `<optgroup label="${esc(label)}">${list.map(id => `<option value="${esc(id)}"${id === chosen ? ' selected' : ''}>${esc(title(id))}</option>`).join('')}</optgroup>` : '';
  }).join('');
}

function products() {
  const known = CHAINS.filter(c => series.has(c.key) || c.name), rest = [...series.keys()].filter(id => !known.some(c => c.key === id));
  const group = (label, list) => `<optgroup label="${label}">${list.map(c => `<option value="${esc(c.key)}">${esc(title(c.key))}</option>`).join('')}</optgroup>`;
  $('sell').innerHTML = group('With suggested inputs', known.filter(c => !c.name)) + group('No public price: costs only', known.filter(c => c.name)) + options(rest);
}

/** Inputs must be priced in the product's currency: currencies are never converted. */
const possible = () => [...series.keys()].filter(id => measure(id).cur === unit.cur);

function choose(key, keep = false) {
  product = series.has(key) || chain(key)?.name ? key : CHAINS.find(c => series.has(c.key)).key;
  $('sell').value = product;
  unit = market() ? measure(product) : { cur: '$', per: 't', each: 'a tonne' };
  const c = chain(product), can = new Set(possible());
  inputs = (c?.inputs || []).filter(id => can.has(id)).map(id => ({ id, use: '', price: latest(id) }));
  if (!inputs.length) inputs = [{ id: '', use: '', price: '' }];
  for (const k of ['other', 'price', 'floor', 'now']) $(k).value = '';
  for (const k of ['pen', 'rb', 'rs', 'ws', 'wb', 'on']) $(k).value = 0;
  example = false;
  if (market()) $('p0').value = latest(product);
  scale(market() ? latest(product) : 500);
  for (const el of all('.per')) el.textContent = `${unit.cur}/${unit.per}`;
  for (const el of all('.unit')) el.textContent = unit.per;
  for (const el of all('.cur')) el.textContent = unit.cur;
  for (const el of all('.each')) el.textContent = per();
  $('p0-label').hidden = !market();
  for (const el of all('#terms .market')) el.hidden = !market();
  $('source').textContent = market() ? `${origin(product)}. Type your own if it differs.` : 'No public price exists for this product, so you get your costs and your risk, but no market comparison.';
  $('chain').textContent = c?.inputs.length ? 'Suggested inputs. Change, remove or add any.' : 'Choose what it is made from. If you trade it, choose the product itself, with 1 as the amount.';
  $('fill').hidden = !c?.ex || inputs.length !== c.inputs.length;
  if (!keep) { const u = new URL(location.href); u.searchParams.set('sell', product); history.replaceState(null, '', u); }
  rows();
  ask();
}

/** Rounds to about 1% of a typical price: $10 for $987, $1 for $91, $0.01 for $2.94. */
function scale(price) {
  step = 10 ** (Math.round(Math.log10(price)) - 2);
  places = Math.max(0, -Math.round(Math.log10(step)));
}

function rows() {
  $('inputs').innerHTML = inputs.map((x, i) => {
    const m = x.id ? measure(x.id) : null, name = x.id ? brief(x.id) : `input ${i + 1}`;
    return `<div class="input"><div class="row"><select data-i="${i}" id="in${i}" aria-label="Input ${i + 1}"><option value="">Choose an input…</option>${options(possible(), x.id)}</select><button type="button" data-remove="${i}" aria-label="Remove ${esc(name)}">Remove</button></div>${m ? `
      <label><span>Used for ${esc(unit.each.replace(/^(an?|per) /, '1 '))}</span> <span class="in"><input id="use${i}" data-use="${i}" type="number" inputmode="decimal" min="0" max="1000" step="any" value="${x.use}"><b>${m.per}</b></span></label>
      <label>Price today <span class="in"><input id="start${i}" data-start="${i}" type="number" inputmode="decimal" min="0.0001" max="1000000" step="any" value="${x.price}"><b>${m.cur}/${m.per}</b></span></label>
      <p class="soft">${esc(origin(x.id))}</p>` : ''}</div>`;
  }).join('');
  $('add').hidden = inputs.length >= MOST;
}

/* ---- What is typed ---- */

/** Shows, under the field, what it accepts. */
function flag(el, wrong) {
  const label = el.closest('label'), old = label.nextElementSibling?.classList.contains('err') ? label.nextElementSibling : null;
  el.setAttribute('aria-invalid', String(wrong));
  if (!wrong) { old?.remove(); el.removeAttribute('aria-describedby'); return; }
  if (old) return;
  const p = document.createElement('p'), min = Number(el.min);
  p.className = 'err'; p.id = el.id + '-err';
  p.textContent = el.id === 'months' ? 'Whole months, from 1 to 12.' : min > 0 ? `Above 0, up to ${num(+el.max)}.` : `From 0 to ${num(+el.max)}.`;
  label.after(p);
  el.setAttribute('aria-describedby', p.id);
  el.closest('details')?.setAttribute('open', '');
}

/** One field: its number, NaN if it is empty or wrong. Optional fields count as 0. */
function value(el) {
  const text = el.value.trim(), v = Number(text), empty = text === '' && !el.validity.badInput;
  const good = empty ? 'optional' in el.dataset : !el.validity.badInput && v >= Number(el.min) && v <= Number(el.max) && (el.id !== 'months' || Number.isInteger(v));
  flag(el, !good && !empty);
  return good ? v : NaN;
}

function stop(text) {
  $('headline').textContent = text;
  $('results').hidden = $('print').hidden = true;
  return null;
}

/** Reads the form; returns null, and says why in the heading, while something is missing or wrong. */
function terms() {
  const t = Object.fromEntries(FIELDS.map(k => [k, value($(k))])), chosen = inputs.map((x, i) => ({ ...x, i })).filter(x => x.id);
  t.market = market();
  t.ids = [...(t.market ? [product] : []), ...chosen.map(x => x.id)];
  t.uses = chosen.map(x => value($('use' + x.i)));
  t.starts = [...(t.market ? [value($('p0'))] : []), ...chosen.map(x => value($('start' + x.i)))];
  t.names = t.ids.map(brief);
  for (const el of all('input[type=range]')) el.previousElementSibling.textContent = el.value + '%';
  if (document.querySelector('#terms [aria-invalid=true]')) return stop('One of the numbers needs a correction.');
  if (!chosen.length) return stop('Choose what your product is made from.');
  if ([...t.uses, t.other].some(Number.isNaN)) return stop('Enter your costs to see your lowest safe price.');
  if ([...FIELDS.map(k => t[k]), ...t.starts].some(Number.isNaN)) return stop('One of the prices or terms is empty.');
  if (!t.uses.some(u => u > 0)) return stop('Enter how much of at least one input you use.');
  return t;
}

/* ---- Calculation ---- */

/** One price history, per tonne when the source gives kilograms. */
function file(id) {
  if (!files.has(id)) files.set(id, fetch('/api/series?id=' + encodeURIComponent(id)).then(async r => {
    if (!r.ok) throw new Error('load');
    const s = await r.json(), f = measure(id).factor;
    return { id, name: s.name, unit: s.unit, points: PW.points(s.points).map(p => ({ date: p.date, value: p.value * f })) };
  }).catch(e => { files.delete(id); throw e; }));
  return files.get(id);
}
const packed = list => new TextEncoder().encode(JSON.stringify(list));

/** Months for which every series has a change from the month before. */
function shared(list) {
  const index = d => +d.slice(0, 4) * 12 + +d.slice(5, 7), sets = list.map(s => { const m = new Set(s.points.map(p => index(p.date))); return new Set([...m].filter(x => m.has(x - 1))); });
  return [...sets[0]].filter(m => sets.every(s => s.has(m))).length;
}

function ask() {
  const t = terms();
  $('example').hidden = !example;
  waiting = t;
  document.body.classList.toggle('busy', !!t);
  if (t && !busy) send();
}

async function send() {
  busy = true;
  const t = waiting, mine = ++ticket;
  waiting = null;
  document.body.classList.add('busy');
  try {
    const list = await Promise.all(t.ids.map(file)), n = shared(list);
    if (n < 60) return finish(t, { short: n });
    t.list = list;
    worker.postMessage({ id: mine, deal: { key: t.ids.join('|'), json: packed(list), terms: [t.months, t.volume, t.price, t.other, t.pen, t.rb, t.rs, t.ws, t.wb, t.on, t.floor, t.market ? 1 : 0, ...t.starts, ...t.uses] } });
    current = t;
  } catch { finish(t, { code: -2 }); }
}
let current = null;

function answer({ data }) {
  if (data.name) {   // the record of one series, asked for after the results are on screen
    records.set(data.name, data.code ? null : data.r);
    if (waiting) return send();
    trust();
    return past();
  }
  finish(current, data);
}

function finish(t, data) {
  if (waiting) return send();
  busy = false;
  document.body.classList.remove('busy');
  if (!terms()) return;
  if (data.short !== undefined) return stop(`These prices share only ${data.short} months of history, and 60 are needed. Change one of the inputs.`);
  if (data.code) return stop(data.code === 1 ? 'These terms are outside the limits of the simulator.' : data.code === -2 ? 'A price history could not be loaded. Check your connection and try again.' : 'The calculation could not be completed. Reload the page.');
  last = { ...t, o: data.o };
  show();
  past();
}

/** Asks for the model's record on each price, one at a time, when nothing else is waiting. */
function past() {
  const s = last.list.find(x => !records.has(x.id + '|' + last.months));
  busy = !!s;
  if (s) worker.postMessage({ name: s.id + '|' + last.months, record: { json: packed([s]), months: last.months } });
}

/* ---- Results ---- */

const row = (name, cells) => `<tr><td>${name}</td>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
const margin = v => `<span class="${v < 0 ? 'neg' : ''}">${rounded(v / (last.months * last.volume))}</span>`;

function show() {
  const { o, ...t } = last, priced = t.price > 0;
  scale(t.market ? t.starts[0] : t.price || Math.max(o[0], 1e-6));
  $('results').hidden = $('print').hidden = false;
  for (const el of all('.priced, .market')) el.hidden = (el.classList.contains('priced') && !priced) || (el.classList.contains('market') && !t.market);
  const [cost, safe, seller, buyer] = o, drivers = o.slice(104, 104 + t.uses.length), top = drivers.indexOf(Math.max(...drivers));
  $('headline').textContent = !priced ? `Ask at least ${rounded(safe)} ${unit.each} to lose money in no more than 5% of scenarios.`
    : `At ${exact(t.price)} ${unit.each}, you lose money in ${pct(o[7])} of scenarios${t.market ? `, or ${pct(o[10])} if the buyer leaves when it pays` : ''}.`;
  $('safe').textContent = rounded(safe);
  $('cost').textContent = rounded(cost);
  $('driver').textContent = t.uses.length > 1 ? `${pct(drivers[top])} of its uncertainty comes from ${lower(t.names[top + (t.market ? 1 : 0)])}` : `All its uncertainty comes from ${lower(t.names.at(-1))}`;
  $('gone').textContent = priced ? pct(o[14]) : '–';
  $('gonenote').textContent = priced ? 'Share of scenarios where leaving pays at some point' : 'Enter the price you ask';
  if (t.market) zone(t, seller, buyer, safe);
  if (priced) { types(t, o); chart(o.slice(55, 55 + BINS), o[17], o[18]); if (t.market) game(t, o); }
  trust();
}
const lower = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;

function zone(t, seller, buyer, safe) {
  const none = t.ws === 0 && t.wb === 0, today = t.starts[0], deal = !none && seller <= buyer;
  $('zonetext').textContent = none ? `If neither side minds risk, the only fixed price that suits both is today's: ${exact(today)}. Set how each side sees risk to open up a range.`
    : deal ? `Any fixed price from ${rounded(seller)} to ${rounded(buyer)} suits both sides better than the market price. The middle, ${rounded((seller + buyer) / 2)}, shares the benefit equally.`
      : `No fixed price suits both: you need at least ${rounded(seller)}, and the buyer does better at the market price above ${rounded(buyer)}. Look at the other contract types.`;
  const marks = [['Today', today, 'ink-soft'], ['Safe price', safe, 'flag']];
  if (t.price > 0) marks.push(['You ask', t.price, 'ink']);
  const points = [seller, buyer, ...marks.map(m => m[1])], pad = Math.max(today * .02, (Math.max(...points) - Math.min(...points)) * .12), lo = Math.min(...points) - pad, hi = Math.max(...points) + pad;
  const W = Math.max(300, $('zone').clientWidth), x = v => (v - lo) / (hi - lo) * W, y = 62;
  marks.sort((a, b) => a[1] - b[1]);
  const labels = marks.map(([n, v, c], i) => {
    const up = i % 2 === 0, at = Math.min(W - 48, Math.max(48, x(v)));
    return `<line x1="${x(v)}" x2="${x(v)}" y1="${y - 14}" y2="${y + 14}" stroke="var(--${c})" stroke-width="3"/><text x="${at}" y="${up ? y - 36 : y + 32}" text-anchor="middle">${n}</text><text class="v" x="${at}" y="${up ? y - 20 : y + 48}" text-anchor="middle">${rounded(v)}</text>`;
  }).join('');
  const band = deal ? `<rect x="${x(seller)}" y="${y - 8}" width="${Math.max(2, x(buyer) - x(seller))}" height="16" fill="var(--band-line)"/>` : '';
  $('zone').innerHTML = `<svg viewBox="0 0 ${W} 116" role="img" aria-label="Price line from ${rounded(lo)} to ${rounded(hi)}${band ? `, with the range that suits both sides from ${rounded(seller)} to ${rounded(buyer)}` : ''}"><line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="2"/>${band}${labels}</svg>`;
}

function types(t, o) {
  const list = [[`Fixed at ${exact(t.price)}`, o.slice(8, 11).concat(o[14]), 'A fixed price'], [`${exact(t.price)}, then follows the cost of your inputs`, o.slice(95, 99), 'A price that follows your input costs']];
  if (t.market && t.floor > 0 && o[103] > 0) list.push([`Market price, never below ${exact(t.floor)} nor above ${rounded(o[103])}`, o.slice(99, 103), 'The market price with a floor and a ceiling']);
  $('types').innerHTML = list.map(([n, [avg, bad, loss, gone]]) => row(n, [margin(avg), margin(bad), pct(loss), t.market ? pct(gone) : '–'])).join('');
  const best = list.reduce((a, b) => b[1][2] < a[1][2] ? b : a), tie = list.every(l => pct(l[1][2]) === pct(best[1][2]));
  $('typetext').textContent = (tie ? 'They lose money about equally often.' : `${best[2]} loses money least often: in ${pct(best[1][2])} of scenarios.`)
    + (t.market && t.floor > 0 ? o[103] > 0 ? ` To get a floor of ${exact(t.floor)} for free, you give the buyer a ceiling of ${rounded(o[103])}.` : ` A floor of ${exact(t.floor)} cannot be free: it must be below today's price.` : '');
  $('typenote').textContent = `Margin ${per()}. ` + (t.market ? 'Each row assumes the buyer leaves whenever that pays.' : 'Each row assumes the buyer stays: without a market price, there is no telling when leaving would pay.');
}

function game(t, o) {
  const cut = o.slice(19, 19 + t.months), first = cut.findIndex(v => v > 0), today = t.starts[0];
  const penalty = o[16] > t.pen ? `With a penalty of ${num(o[16])}% of the price, leaving would pay in only 5% of scenarios.` : 'With your penalty, leaving pays in 5% of scenarios or fewer.';
  $('gametext').textContent = first < 0 ? 'With these terms, leaving never pays for the buyer.' : `Below the line, leaving is the buyer's best move. Above it, the threat is a bluff. ${penalty}`;
  const W = Math.max(300, $('triggers').clientWidth), H = 230, values = [...cut.filter(v => v > 0), t.price, today], lo = Math.min(...values) * .94, hi = Math.max(...values) * 1.05;
  const x = m => 26 + (t.months === 1 ? .5 : m / (t.months - 1)) * (W - 52), y = v => 12 + (hi - v) / (hi - lo) * (H - 44);
  const pts = cut.map((v, m) => [x(m), y(v), v, m]).filter(p => p[2] > 0), every = W / t.months < 48 ? 2 : 1;
  const area = pts.length ? `<path d="M${pts[0][0]},${H - 32} ${pts.map(p => `L${p[0]},${p[1]}`).join(' ')} L${pts.at(-1)[0]},${H - 32}Z" fill="var(--flag)" opacity=".14"/><polyline points="${pts.map(p => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="var(--flag)" stroke-width="2.5"/>` : '';
  const guide = (v, n) => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--ink-soft)" stroke-dasharray="4 4"/><text x="0" y="${y(v) - 5}">${n} ${exact(v)}</text>`;
  $('triggers').innerHTML = first < 0 ? '' : `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Market price below which leaving pays: ${pts.map(p => `month ${p[3] + 1}, ${rounded(p[2])}`).join('; ')}">${area}${guide(t.price, 'Contract')}${Math.abs(y(today) - y(t.price)) > 16 ? guide(today, 'Market today') : ''}${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--flag)"/>${(t.months - 1 - p[3]) % every ? '' : `<text class="v" x="${p[0]}" y="${p[1] + 19}" text-anchor="middle">${rounded(p[2]).slice(1)}</text>`}`).join('')}${cut.map((_, m) => (t.months - 1 - m) % every ? '' : `<text x="${x(m)}" y="${H - 8}" text-anchor="middle">${m + 1}</text>`).join('')}</svg><p class="soft">Month of the contract; market prices in ${unit.cur}/${unit.per}, for a buyer who only looks at money.</p>`;
  $('stories').innerHTML = [['stays to the end', 5], ['leaves when it pays', 8], ['gets a new fixed price from you at that point', 11]].map(([n, i]) => row(n, [margin(o[i]), margin(o[i + 1]), pct(o[i + 2])])).join('');
  $('month').max = t.months;
  if (Number($('month').value) > t.months) $('month').value = t.months;
  if ($('now').value === '') $('now').value = +(Math.round(today * .85 / step) * step).toFixed(places);
  verdict();
}

/** Tells a real threat from a bluff, for one market price in one month. */
function verdict() {
  if (!last?.o || !(last.price > 0) || !last.market) return;
  const { o, ...t } = last, now = Number($('now').value), m = Number($('month').value) - 1;
  if (!(now > 0) || !Number.isInteger(m) || m < 0 || m >= t.months) { $('verdict').textContent = `Enter a market price and a month from 1 to ${t.months}.`; return; }
  const cut = o[19 + m];
  if (now >= cut) { $('verdict').textContent = `Bluff: leaving now would not be the buyer's best move${cut > 0 ? ` unless the market falls below ${rounded(cut)}` : ''}. Hold your price.`; return; }
  const offer = Math.min(o[31 + m] * now + t.price * t.pen / 100 + t.rb, t.price);
  $('verdict').textContent = `Real threat. A new fixed price of about ${rounded(offer)} would keep the buyer; anything lower gives away money.`;
}

function chart(bars, lo, hi) {
  if (!(hi > lo)) { $('chart').innerHTML = `<p>The margin is the same in every scenario: ${total(lo)}.</p>`; return; }
  const W = Math.max(300, $('chart').clientWidth), H = 210, top = Math.max(...bars), w = W / BINS, z = -lo / (hi - lo) * W;
  const rects = bars.map((b, i) => {
    const h = b / top * (H - 45), mid = lo + (i + .5) * (hi - lo) / BINS;
    return `<rect x="${i * w + 1}" y="${H - 25 - h}" width="${Math.max(1, w - 2)}" height="${h}" fill="var(--${mid < 0 ? 'flag' : 'band-line'})"/>`;
  }).join('');
  const zero = lo < 0 && hi > 0;
  $('chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spread of the total margin, from ${total(lo)} to ${total(hi)}. Losses in red, gains in green.">${rects}${zero ? `<line x1="${z}" x2="${z}" y1="10" y2="${H - 25}" stroke="var(--ink)"/>` : ''}<text x="0" y="${H - 6}">${total(lo)}</text><text x="${W}" y="${H - 6}" text-anchor="end">${total(hi)}</text>${zero && z > 90 && z < W - 90 ? `<text x="${z}" y="${H - 6}" text-anchor="middle">break-even</text>` : ''}</svg>`;
}

/** The model's own record, and prices whose history hides risk. */
function trust() {
  const { o, ...t } = last, got = t.list.map(s => records.get(s.id + '|' + t.months)), done = got.every(r => r !== undefined), good = got.filter(r => r && r[2]);
  const held = good.reduce((a, r) => a + r[0], 0), tried = good.reduce((a, r) => a + r[2], 0);
  $('trust').textContent = !done ? 'Replaying the past on these prices…' : !tried ? 'These prices are too recent to replay the past on them: treat the results as rough.'
    : `The bands below should hold 90% of cases. Replaying the past on these prices, using only what was known at the time, they held ${pct(held / tried)}.` + (held / tried < .88 ? ' So the risk can be larger than shown: keep a safety margin.' : '');
  $('prices').innerHTML = t.list.map((s, i) => {
    const m = measure(s.id), r = got[i], write = v => { const d = Math.max(0, 2 - Math.round(Math.log10(t.starts[i]))), k = 10 ** (Math.round(Math.log10(t.starts[i])) - 2); return m.cur + num(Math.round(v / k) * k, d); };
    return row(`${esc(t.names[i])}, ${m.cur}/${m.per}`, [m.cur + num(t.starts[i], t.starts[i] < 100 ? 2 : 0), `${write(o[43 + i * 2])} to ${write(o[44 + i * 2])}`, r === undefined ? '…' : r && r[2] ? `${r[0]} of ${r[2]} (${pct(r[0] / r[2])})` : 'too recent']);
  }).join('');
  const still = t.list.map((s, i) => { const p = s.points.slice(-138); return [t.names[i], p.filter((x, k) => k && x.value === p[k - 1].value).length / (p.length - 1)]; }).filter(x => x[1] > .4);
  $('sticky').hidden = !still.length;
  $('sticky').textContent = still.map(([n, share]) => `${n}: this published price stayed the same in ${pct(share)} of months, like a contract price. What you really pay may move more.`).join(' ');
}

/* ---- Start ---- */

(async () => {
  try {
    const r = await fetch('/api/state');
    if (!r.ok) throw new Error('load');
    series = new Map((await r.json()).series.filter(s => PW.usable(s)).map(s => [s.id, s]));
    if (!CHAINS.some(c => series.has(c.key))) throw new Error('missing');
    worker = new Worker('contract-worker.js');
    await new Promise((ok, no) => { worker.onmessage = e => e.data.ready ? ok() : no(new Error('load')); worker.onerror = no; worker.postMessage({ start: true }); });
    worker.onmessage = answer;
    worker.onerror = () => finish(current || {}, { code: -1 });
  } catch (e) {
    $('headline').textContent = e?.message === 'missing' ? 'The simulator needs the official prices, and they are not here yet.' : 'The simulator could not be loaded. Check your connection and reload.';
    return;
  }
  products();
  if (innerWidth <= 860) for (const d of all('#terms details')) d.open = false;
  choose(new URLSearchParams(location.search).get('sell') || CHAINS[0].key, true);
  $('sell').addEventListener('change', () => choose($('sell').value));
  $('terms').addEventListener('input', e => {
    const { use, start } = e.target.dataset;
    if (use !== undefined) inputs[use].use = e.target.value;
    if (start !== undefined) inputs[start].price = e.target.value;
    if (use !== undefined || e.target.id === 'other') example = false;
    if (e.target.tagName !== 'SELECT') ask();
  });
  $('inputs').addEventListener('change', e => {
    const i = e.target.dataset.i;
    if (i === undefined) return;
    const id = e.target.value;
    inputs[i] = { id, use: '', price: id ? latest(id) : '' };
    example = false;
    rows(); ask();
    $(id ? 'use' + i : 'in' + i).focus();
  });
  $('inputs').addEventListener('click', e => {
    const i = e.target.dataset.remove;
    if (i === undefined) return;
    inputs.splice(i, 1);
    example = false;
    rows(); ask();
    $('add').focus();
  });
  $('add').addEventListener('click', () => { inputs.push({ id: '', use: '', price: '' }); rows(); ask(); $('in' + (inputs.length - 1)).focus(); });
  $('fill').addEventListener('click', () => {
    const { ex, inputs: ids } = chain(product), nice = v => +(Math.round(v / step) * step).toFixed(places);
    inputs = ids.map((id, i) => ({ id, use: ex.use[i], price: latest(id) }));
    rows();
    $('other').value = ex.other;
    $('price').value = ex.price || nice(latest(product) * 1.115);
    if (market()) for (const [k, v] of Object.entries({ pen: 10, rs: nice(latest(product) * .02), ws: 25, wb: 50, on: 30, floor: nice(latest(product) * .86) })) $(k).value = v;
    example = true;
    ask();
  });
  $('check').addEventListener('input', verdict);
  for (const f of ['terms', 'check']) $(f).addEventListener('submit', e => e.preventDefault());
  $('print').addEventListener('click', () => print());
  addEventListener('beforeprint', () => { for (const d of all('#terms details')) d.open = true; });
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; if (last?.o && !$('results').hidden) show(); } });
})();
