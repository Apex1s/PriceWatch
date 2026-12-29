'use strict';
// Runs the Blood engine (sim/browser.blood) away from the page (spec G13), so that typing never freezes.
const OUT = 109, RUNS = 20000;
let api = null, held = { key: null, at: 0, size: 0 };

async function engine() {
  const wasm = await fetch('contract.wasm', { cache: 'no-cache' });
  if (!wasm.ok) throw new Error('load');
  api = (await WebAssembly.instantiate(await wasm.arrayBuffer(), {})).instance.exports;
  api.__wasm_call_ctors?.();
}

function put(size, write) {
  const at = api.blood_alloc(size, 16) >>> 0;
  if (!at) throw new Error('memory');
  write(at);
  return at;
}
const bytes = data => put(data.length, at => new Uint8Array(api.memory.buffer, at, data.length).set(data));
const numbers = list => put(list.length * 8, at => new Float64Array(api.memory.buffer, at, list.length).set(list));
const blank = n => numbers(new Array(n).fill(0));
const read = (at, n) => Array.from(new Float64Array(api.memory.buffer, at, n));

function deal({ key, json, terms }) {
  if (held.key !== key) {
    if (held.at) api.blood_free(held.at, held.size);
    held = { key: null, at: 0, size: 0 };
    held = { at: bytes(json), size: json.length, key };
  }
  const t = numbers(terms), out = blank(OUT);
  const code = api.deal(held.at, held.size, t, terms.length, RUNS, 1, out, OUT), o = read(out, OUT);
  api.blood_free(t, terms.length * 8);
  api.blood_free(out, OUT * 8);
  return { code, o };
}

function record({ json, months }) {
  const at = bytes(json), out = blank(3);
  const code = api.deal_record(at, json.length, months, out, 3), r = read(out, 3);
  api.blood_free(at, json.length);
  api.blood_free(out, 24);
  return { code, r };
}

onmessage = async ({ data }) => {
  try {
    if (data.start) { await engine(); return postMessage({ ready: true }); }
    postMessage({ id: data.id, name: data.name, ...(data.record ? record(data.record) : deal(data.deal)) });
  } catch { postMessage({ id: data.id, name: data.name, code: -1 }); }
};
