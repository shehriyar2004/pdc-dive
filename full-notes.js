/* Turns notes-1..4 (.md) into one reading page, public/notes.html, and stops the build if a slide has no notes. */
'use strict';
const fs = require('fs'), path = require('path');
const DECK = { H: ['HDFS slides (Weeks 12-13)', 44], M: ['MapReduce slides (Weeks 13-14)', 16], G: ['GPU slides (Week 14)', 51], C: ['CUDA slides (Week 15)', 35] };
const OTHER = { N: 'Notebook: CUDA_code.ipynb', P: 'From the MapReduce paper', X: '' };
const LABEL = { exam: 'Write this in the exam', warn: 'Be careful', paper: 'Extra from the paper', note: 'Note' };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ink = s => s.split('`').map((t, i) => i % 2 ? `<code>${esc(t)}</code>` : esc(t)).join('\0').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(|])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/\0/g, '');
const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => ink(c.trim()));
function blocks(src) {
  const L = src.split('\n'), out = []; let i = 0;
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) { const b = []; for (i++; !L[i].startsWith('```'); i++) b.push(L[i]); i++; out.push(`<div class="f-code"><button class="btn sm" data-copy>Copy</button><pre tabindex="0">${esc(b.join('\n')).replace(/\/\/ .*/g, '<em>$&</em>')}</pre></div>`); continue; }
    if (l.startsWith('|')) { const r = []; while (L[i]?.startsWith('|')) r.push(L[i++]); const h = cells(r[0]); out.push(`<div class="f-tab" tabindex="0"><table class="k${Math.min(5, h.length)}"><thead><tr>${h.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${r.slice(2).map(x => `<tr>${cells(x).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue; }
    if (m = l.match(/^>(\w+) (.*)/)) { i++; const [q, a] = m[2].split(' | '); out.push(m[1] === 'ask' ? `<div class="f-box ask"><b>${ink(q)}</b><p>${ink(a)}</p></div>` : `<div class="f-box ${m[1]}"><b>${LABEL[m[1]]}</b><p>${ink(m[2])}</p></div>`); continue; }
    if (m = l.match(/^@lab (\w+)/)) { i++; out.push(`<div class="lab" data-lab="${m[1]}"></div>`); continue; }
    if (l.startsWith('@')) { i++; out.push(l.trim()); continue; }
    if (m = l.match(/^(- |\d+\. )/)) { const o = m[1] !== '- ', re = o ? /^\d+\. / : /^- /, b = []; while (L[i] && re.test(L[i])) b.push(`<li>${ink(L[i++].replace(re, ''))}</li>`); out.push(o ? `<ol>${b.join('')}</ol>` : `<ul>${b.join('')}</ul>`); continue; }
    const b = []; while (L[i]?.trim() && !/^([|>@]|```|- |\d+\. )/.test(L[i])) b.push(L[i++]); out.push(`<p>${ink(b.join(' '))}</p>`);
  }
  return out.join('\n');
}
module.exports = (page, PUB) => {
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const chaps = [], where = {}; let ch, no = 0;
  for (const f of fs.readdirSync(__dirname).filter(f => /^notes-\d.*\.md$/.test(f)).sort()) for (const part of read(f).replace(/\r/g, '').split(/^(?=##? )/m)) {
    const at = part.indexOf('\n'), head = part.slice(0, at), body = part.slice(at + 1);
    if (head.startsWith('# ')) { const [title, sub, art, sea] = head.slice(2).split(' | '); chaps.push(ch = { title, sub, art, sea, secs: [] }); continue; }
    if (!head.startsWith('## ')) continue;
    const [id, title, from] = head.slice(3).split(' | '), tags = [];
    for (const t of from.trim().split(' ')) {
      const D = DECK[t[0]]; if (!D) { if (OTHER[t]) tags.push(OTHER[t]); continue; }
      for (const r of t.slice(1).split(',')) { const [a, b = a] = r.split('-').map(Number); for (let n = a; n <= b; n++) (where[t[0]] ??= {})[n] ??= id; }
      tags.push(`${D[0]}: ${t.slice(1).replace(/,/g, ', ').replace(/-/g, ' to ')}`);
    }
    ch.secs.push({ id, title, tags, body: blocks(body), n: ++no });
  }
  const miss = Object.entries(DECK).flatMap(([k, [, n]]) => Array.from({ length: n }, (_, i) => i + 1).filter(i => !where[k]?.[i]).map(i => k + i));
  if (miss.length) throw new Error('These slides have no notes: ' + miss.join(' '));
  const map = Object.entries(DECK).map(([k, [name, n]]) => `<h4>${name}</h4><p class="f-map">${Array.from({ length: n }, (_, i) => `<a href="#${where[k][i + 1]}">${i + 1}</a>`).join('')}</p>`).join('');
  const slug = c => 'ch-' + c.title.split(' ')[0].toLowerCase();
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Full notes - PDC Dive</title>
<meta name="description" content="Detailed PDC notes for every slide: HDFS, MapReduce, GPU and CUDA.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="full.css">
</head>
<body class="f-page">
<header id="top">
  <a class="logo" href="./"><canvas data-s="sub"></canvas><b>PDC Dive</b></a>
  <button class="btn f-open" id="fOpen" aria-expanded="false" aria-controls="fToc">Contents</button>
  <nav class="scroll" aria-label="Chapters">${chaps.map(c => `<a href="#${slug(c)}">${c.title.split(' ')[0]}</a>`).join('')}</nav>
  <a class="btn go" href="./#play">Play</a>
  <i id="read"></i>
</header>
<div class="f-grid">
<aside id="fToc" aria-label="Contents">
  <label for="fQ">Search the notes</label><input id="fQ" type="search" placeholder="heartbeat, warp, ceil" autocomplete="off">
  <div id="fHits" aria-live="polite" hidden></div>
  <div id="fList"><p id="fDone"></p>${chaps.map(c => `<h2><a href="#${slug(c)}">${c.title}</a></h2><ol>${c.secs.map(s => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ol>`).join('')}</div>
</aside>
<main>
<section class="f-hero"><div class="wrap"><h1>Full notes</h1><p>Everything from your 146 slides, the speaker notes and the CUDA notebook, in simple English. The small line under each heading tells you which slides it comes from.</p><div class="row"><button class="btn big go" id="fPrint">Print or save as PDF</button><a class="btn big" href="#e-map">Find a slide</a></div></div></section>
${chaps.map(c => `<section class="band sea${c.sea}" id="${slug(c)}"><div class="wrap">
<div class="chap"><canvas data-s="${c.art}"></canvas><div><h2>${c.title}</h2><p>${c.sub}</p></div></div>
${c.secs.map(s => `<article class="wide f-sec" id="${s.id}"><h3>${esc(s.title)}</h3>${s.tags.length ? `<p class="f-src">${s.tags.join('<br>')}</p>` : ''}
${s.body.replace(/^@map$/m, () => map).replace(/^@qa$/m, '<div id="qa"></div>')}
<button class="btn sm f-tick" data-tick="${s.id}" aria-pressed="false">Mark as done</button></article>`).join('\n')}
</div></section>`).join('\n')}
</main></div>
<script src="ocean.js"></script>
<script src="full.js"></script>
</body>
</html>
`;
  const cut = page['notes.js'].indexOf('/* ---------- start everything'); if (cut < 0) throw new Error('notes.js changed');
  fs.writeFileSync(path.join(PUB, 'notes.html'), html);
  fs.writeFileSync(path.join(PUB, 'full.js'), page['notes.js'].slice(0, cut) + read('full-page.js') + '\n}\n');
  fs.copyFileSync(path.join(__dirname, 'full.css'), path.join(PUB, 'full.css'));
  /* links from the first page */
  const link = (a, b) => { if (!page['index.html'].includes(a)) throw new Error('index.html changed near: ' + a); page['index.html'] = page['index.html'].replace(a, () => b); };
  link('<nav class="scroll" aria-label="Notes">', '<nav class="scroll" aria-label="Notes"><a href="notes.html">Full notes</a>');
  link('<a class="btn big" href="#hdfs">Read the notes</a>', '<a class="btn big" href="notes.html">Read the full notes</a>');
  for (const c of chaps) { const old = page['index.html'], id = { HDFS: 'hdfs', MapReduce: 'mapreduce', GPU: 'gpu', CUDA: 'cuda', Exam: 'exam' }[c.title.split(' ')[0]]; page['index.html'] = old.replace(new RegExp(`(id="${id}"[\\s\\S]*?<h2>[^<]*</h2><p>[\\s\\S]*?</p>)`), (m) => `${m}<p><a href="notes.html#${slug(c)}">${id === 'exam' ? 'All questions and the slide list' : `Read all ${c.secs.length} detailed sections`}</a></p>`); if (old === page['index.html']) throw new Error('No chapter ' + id); }
  console.log(`Full notes: ${no} sections, all ${Object.values(DECK).reduce((a, d) => a + d[1], 0)} slides covered`);
};
