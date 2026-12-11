'use strict';
// G7 I7: the methodology as questions and answers. The text comes unchanged from /methodology.txt;
// only the questions and the summary boxes are added here.
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  // Matched on the start of each section heading, in reading order.
  const QA = [
    ['What the number means', 'What does a number in PriceWatch mean?', "The publisher's own observation, in its stated unit and basis. No conversion, and no proprietary quotes from traders."],
    ['What changed and why', 'How is a change measured, and does PriceWatch say why?', 'The difference between the last two observations on the same basis. No cause is ever given, and nothing is filled, averaged or trimmed.'],
    ['Unusual moves, v1.2', 'When is a month flagged as unusual?', "When its percentage change is more than 3 times the series' typical monthly percentage change over the 60 earlier months. A flag labels a value; it never removes or adjusts it."],
    ['Monthly sentence', 'What does the monthly sentence say?', "The direction of the latest month, its size against the series' own typical move, and the change year on year. Never a cause, never a comparison with another series."],
    ['Audit and revisions', 'What is kept when a value is revised?', 'Every vintage, with the local first-seen time, run ID and a hash of the input. Nothing is overwritten.'],
    ['Governance', 'What is PriceWatch not for?', 'It is a local research tool: not for contract settlement, and it makes no IOSCO compliance claim.'],
    ['Method changes', 'How has the method changed?', 'v1.1 added unusual-move flags, v1.2 moved them to percentage changes over 60 months, v1.3 added the monthly sentence. Observations were never changed.'],
    ['Unusual moves, v1.1', 'What was the earlier flag rule?', 'The v1.1 rule, replaced on 2026-12-08: it measured moves in price units over all history and flagged too many recent months on long series.'],
  ];

  // Sections: a heading is a non-empty line that follows a blank line (or the title line).
  function sections(text) {
    const lines = text.replace(/\r/g, '').split('\n'), out = [];
    let cur = null;
    lines.slice(1).forEach((line, i, all) => {
      if (line.trim() && (i === 0 || !all[i - 1].trim())) { cur = {head: line.trim(), body: []}; out.push(cur); }
      else if (cur && line.trim()) cur.body.push(line);
    });
    return {title: lines[0], list: out};
  }

  const body = lines => {
    const html = []; let table = [];
    const flush = () => { if (table.length) { html.push(`<pre>${esc(table.join('\n'))}</pre>`); table = []; } };
    for (const l of lines) { if (/^\s{2,}/.test(l)) table.push(l.trim()); else { flush(); html.push(`<p>${esc(l)}</p>`); } }
    flush();
    return html.join('');
  };

  (async () => {
    try {
      const res = await fetch('/methodology.txt', {cache: 'no-store'});
      if (!res.ok) throw Error('HTTP ' + res.status);
      const {title, list} = sections(await res.text());
      $('version').textContent = (title.split('|').pop() || 'Methodology').trim();
      const rank = s => { const k = QA.findIndex(q => s.head.startsWith(q[0])); return k < 0 ? QA.length : k; };
      const items = list.map(s => ({s, q: QA.find(q => s.head.startsWith(q[0]))})).sort((a, b) => rank(a.s) - rank(b.s));
      $('toc').innerHTML = items.map((it, i) => `<a href="#q${i + 1}">${esc(it.q ? it.q[1] : it.s.head)}</a>`).join('');
      $('qa').innerHTML = items.map((it, i) => `<section id="q${i + 1}" aria-labelledby="q${i + 1}t">
        <div class="head"><div><p class="cap">${esc(it.s.head)}</p><h2 id="q${i + 1}t">${esc(it.q ? it.q[1] : it.s.head)}</h2></div></div>
        ${it.q ? `<aside class="summary"><b>In short</b><p>${esc(it.q[2])}</p></aside>` : ''}
        <div class="full">${body(it.s.body)}</div></section>`).join('');
    } catch (e) {
      $('qa').innerHTML = `<p class="empty">Methodology unavailable: ${esc(e.message)}. <a href="/methodology.txt">Plain text</a>.</p>`;
    }
  })();
})();
