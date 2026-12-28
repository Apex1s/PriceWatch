'use strict';
// The page only draws. Every number comes from the Blood engine (sim/browser.blood) in risk.wasm.
const PRICES = 'https://raw.githubusercontent.com/Apex1s/PriceWatch/data/comexstat.json';
const NAMES = ['MAP, from Morocco', 'Sulphur', 'Ammonia'], OUT = 64, BINS = 40, RUNS = 20000;
const $ = id => document.getElementById(id);
const num = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const mln = v => (v < 0 ? '−' : '') + '$' + num(Math.abs(v) / 1e6, 1) + 'm';
const FAIL = { 1: 'These terms are outside the limits of the model.', 2: 'The price file could not be used.', 3: 'The page and the engine do not match.' };
let api, json, at, record;

function engine(name, len, ...before) {
  const code = api[name](...before, at.out, len);
  if (code) throw new Error(FAIL[code] || 'The engine stopped.');
  return Array.from(new Float64Array(api.memory.buffer, at.out, len));
}

function run() {
  const v = id => Number($(id).value), market = $('market').checked;
  for (const el of document.querySelectorAll('input[type=range]')) {
    const n = Number(el.value), d = (el.step.split('.')[1] || '').length;
    el.previousElementSibling.textContent = (el.dataset.unit === '%' && n > 0 ? '+' : '') + num(n, d) + (el.dataset.unit === '%' ? '%' : ' ' + el.dataset.unit);
  }
  $('price').disabled = market;
  const t0 = performance.now();
  let o;
  try {
    new Float64Array(api.memory.buffer, at.terms, 9).set([v('months'), v('tonnes'), market ? 0 : v('price'), v('us'), v('ua'), v('other'), 0, v('ds'), v('da')]);
    o = engine('risk', OUT, at.json, json.length, at.terms, 9, RUNS, 1);
  } catch (e) { $('headline').textContent = e.message; return; }
  const ms = performance.now() - t0;
  const [mean, , , , worst, loss, safe] = o;
  const chance = loss > 0 && loss < .01 ? 'under 1%' : loss > .99 && loss < 1 ? 'over 99%' : num(loss * 100) + '%';
  $('headline').textContent = market ? `At market prices, this contract loses money in ${chance} of scenarios.`
    : `At $${num(v('price'))} a tonne, this contract loses money in ${chance} of scenarios.`;
  $('safe').textContent = '$' + num(safe);
  $('loss').textContent = chance; $('loss').className = loss > .05 ? 'neg' : '';
  $('worst').textContent = mln(worst); $('worst').className = worst < 0 ? 'neg' : '';
  $('average').textContent = `Average of all: ${mln(mean)}`;
  $('speed').textContent = `Recalculated on your device in ${num(ms)} milliseconds. The two end bars gather the few scenarios beyond them.`;
  chart(o.slice(24, 24 + BINS), o[22], o[23]);
  $('prices').innerHTML = NAMES.map((n, i) => {
    const [start, lo, hi] = o.slice(7 + i * 5), [held, tried] = record.slice(i * 2);
    return `<tr><td>${n}</td><td>${num(start)}</td><td>${num(lo)} to ${num(hi)}</td><td>${held} of ${tried} months (${num(held / tried * 100)}%)</td></tr>`;
  }).join('');
}

function chart(bars, lo, hi) {
  const W = Math.max(320, $('chart').clientWidth), H = 220, top = Math.max(...bars), w = W / BINS, x = m => (m - lo) / (hi - lo) * W;
  const rects = bars.map((b, i) => {
    const h = b / top * (H - 45), mid = lo + (i + .5) * (hi - lo) / BINS;
    return `<rect x="${i * w + 1}" y="${H - 25 - h}" width="${Math.max(1, w - 2)}" height="${h}" fill="var(--${mid < 0 ? 'flag' : 'good'})"/>`;
  }).join('');
  const zero = lo < 0 && hi > 0, z = x(0);
  const mark = zero ? `<line x1="${z}" x2="${z}" y1="10" y2="${H - 25}" stroke="var(--ink)"/>` : '';
  const label = zero && z > 80 && z < W - 80 ? `<text x="${z}" y="${H - 6}" text-anchor="middle">break-even</text>` : '';
  $('chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spread of the margin, from ${mln(lo)} to ${mln(hi)}. Losses in red, gains in green.">${rects}${mark}<text x="0" y="${H - 6}">${mln(lo)}</text><text x="${W}" y="${H - 6}" text-anchor="end">${mln(hi)}</text>${label}</svg>`;
}

(async () => {
  try {
    const [wasm, prices] = await Promise.all([fetch('risk.wasm'), fetch(PRICES)]);
    if (!wasm.ok || !prices.ok) throw new Error('The prices could not be loaded. Check your connection and reload.');
    json = new Uint8Array(await prices.arrayBuffer());
    api = (await WebAssembly.instantiate(await wasm.arrayBuffer(), {})).instance.exports;
    api.__wasm_call_ctors?.();
    at = { json: api.blood_alloc(json.length, 16) >>> 0, terms: api.blood_alloc(9 * 8, 16) >>> 0, out: api.blood_alloc(OUT * 8, 16) >>> 0 };
    new Uint8Array(api.memory.buffer, at.json, json.length).set(json);
    record = engine('risk_record', 6, at.json, json.length);
    const map = JSON.parse(new TextDecoder().decode(json)).find(s => s.id === 'BR.map-ma').points.at(-1);
    $('price').value = map.value;
    $('context').textContent = `Moroccan MAP sold at a fixed price, sulphur and ammonia bought at the market. Prices up to ${new Date(map.date + 'T00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}.`;
    let queued = 0;
    const soon = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(run); };
    $('terms').addEventListener('input', soon);
    addEventListener('resize', soon);
    run();
  } catch (e) { $('headline').textContent = e instanceof TypeError ? 'The prices could not be loaded. Check your connection and reload.' : e.message; }
})();
