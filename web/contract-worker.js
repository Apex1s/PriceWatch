'use strict';
// Runs the Blood engine (sim/browser.blood) away from the page (spec G13), so that typing never freezes.
const TERMS = 16, OUT = 99, RUNS = 20000;
let api, len, at;
const read = n => Array.from(new Float64Array(api.memory.buffer, at.out, n));

onmessage = async ({ data }) => {
  try {
    if (data.json) {
      const wasm = await fetch('contract.wasm', { cache: 'no-cache' });
      if (!wasm.ok) throw new Error('load');
      api = (await WebAssembly.instantiate(await wasm.arrayBuffer(), {})).instance.exports;
      api.__wasm_call_ctors?.();
      len = data.json.length;
      at = { json: api.blood_alloc(len, 16) >>> 0, terms: api.blood_alloc(TERMS * 8, 16) >>> 0, out: api.blood_alloc(OUT * 8, 16) >>> 0 };
      new Uint8Array(api.memory.buffer, at.json, len).set(data.json);
      return postMessage({ ready: true });
    }
    new Float64Array(api.memory.buffer, at.terms, TERMS).set(data.terms);
    let code = api.deal(at.json, len, at.terms, TERMS, RUNS, 1, at.out, OUT);
    const o = read(OUT);
    code ||= api.deal_record(at.json, len, data.terms[0], at.out, 9);
    postMessage({ id: data.id, code, o, record: read(9) });
  } catch (e) { postMessage({ id: data.id, code: -1 }); }
};
