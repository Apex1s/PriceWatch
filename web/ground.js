'use strict';
// Ground switch (specs/design.md "Dark ground"): Parchment or Loam, remembered in this browser only. Runs before first paint.
(() => {
  const KEY = 'pw.ground', root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  const apply = g => {
    root.dataset.ground = g;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = g === 'dark' ? '#1C1611' : '#2A211A';
  };
  apply(saved === 'dark' ? 'dark' : 'light');
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.getElementById('ground');
    if (!b) return;
    apply(root.dataset.ground);
    const sync = () => b.setAttribute('aria-pressed', String(root.dataset.ground === 'dark'));
    sync();
    b.addEventListener('click', () => {
      const g = root.dataset.ground === 'dark' ? 'light' : 'dark';
      apply(g); sync();
      try { localStorage.setItem(KEY, g); } catch {}
    });
  });
})();
