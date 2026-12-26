/* Puts the pictures of all slides of a section under its heading, with a viewer. Needs the s-... pictures in slide-pictures.dat. */
'use strict';
const fs = require('fs'), path = require('path');
const NAME = { h: 'HDFS', m: 'MapReduce', g: 'GPU', c: 'CUDA' }, DECK = { 'HDFS slides': 'h', 'MapReduce slides': 'm', 'GPU slides': 'g', 'CUDA slides': 'c' };
/* Week 15 repeats these Week 14 slides */
const same = { c17: 'g43', c21: 'g34', c22: 'g35' }; for (let i = 23; i < 36; i++) same['c' + i] = 'g' + (i < 28 ? i + 15 : i + 16);
const CSS = `
/* added by slides.js */
.f-sl{margin:0 0 22px}.f-sl h4{margin:0 0 10px;font-size:24px}.f-sl div{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.f-sl button{background:var(--con);border:0;padding:6px 6px 0;color:var(--conink);text-align:left;transition:transform .12s steps(3)}.f-sl button:hover{transform:translateY(-3px)}.f-sl img{display:block;width:100%;height:auto;background:#fff}.f-sl span{display:block;font-size:15px;line-height:1.3;padding:7px 4px}
#fView{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;padding:0;background:#04182a;color:#fff}#fView[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}#fView p{margin:0;padding:12px 16px;font:400 22px/1.2 var(--pix)}#fView figure{margin:0;display:grid;place-items:center;overflow:auto}#fView img{max-width:100%;max-height:100%;width:auto;height:auto;background:#fff}#fView nav{display:flex;justify-content:center;gap:10px;padding:10px}
@media(max-width:620px){.f-sl div{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}}
@media print{.f-sl div{display:block;columns:2;column-gap:5mm}.f-sl button{background:none;border:1px solid #999;padding:0;margin:0 0 4mm;width:100%;break-inside:avoid;display:block;color:#000}.f-sl span{font-size:8.5pt;padding:1mm 2mm}#fView{display:none!important}}
`;
const JS = `
/* ---------- slide viewer ---------- */
{ const all = [...document.querySelectorAll('.f-sl button')], v = document.createElement('dialog'); let at = 0;
  v.id = 'fView'; v.setAttribute('aria-label', 'Slide'); v.innerHTML = '<p></p><figure><img alt=""></figure><nav><button class="btn" data-v="-1">Back</button><button class="btn go" data-v="0">Close</button><button class="btn" data-v="1">Next slide</button></nav>'; document.body.append(v);
  const show = i => { at = (i + all.length) % all.length; const m = all[at].querySelector('img'), g = v.querySelector('img'); g.src = m.src; g.alt = m.alt; v.querySelector('p').textContent = all[at].textContent; };
  all.forEach((b, i) => b.onclick = () => { show(i); v.showModal(); });
  v.onclick = e => { const d = e.target.dataset.v; if (d === '0') v.close(); else if (d) show(at + +d); };
  v.onkeydown = e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); }; }
`;
module.exports = PUB => {
  const dat = path.join(__dirname, 'slide-pictures.dat'); if (!fs.existsSync(dat)) return;
  const all = fs.readFileSync(dat), pic = JSON.parse(all.toString('utf8', 0, all.indexOf(10))), file = path.join(PUB, 'notes.html'); if (!pic['s-h01']) return;
  const seen = new Set(), html = fs.readFileSync(file, 'utf8').replace(/<p class="f-src">(.*?)<\/p>/g, (line, t) => {
    const ids = t.split('<br>').flatMap(s => { const d = DECK[s.split(' (')[0]]; return !d ? [] : s.slice(s.lastIndexOf(':') + 1).split(',').flatMap(r => { const [a, b = a] = r.split(' to ').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => d + String(a + i).padStart(2, '0')); }); });
    ids.forEach(i => seen.add(i)); const main = [...new Set(ids.map(i => same[i] || i))]; if (!main.length) return line;
    const n = i => `${NAME[i[0]]} slide ${+i.slice(1)}`;
    return line + `\n<div class="f-sl"><h4>${main.length > 1 ? 'The slides' : 'The slide'}</h4><div>${main.map(i => { const twin = ids.filter(x => same[x] === i).map(n), k = 's-' + i, cap = n(i) + (twin.length ? ` (same as ${twin.join(', ')})` : ''); return `<button type="button"><img src="slides/${k}.webp" width="${pic[k][0]}" height="${pic[k][1]}" alt="${n(i)}" loading="lazy"><span>${cap}</span></button>`; }).join('')}</div></div>`;
  });
  if (seen.size !== 146) throw new Error('Only ' + seen.size + ' slides are shown');
  fs.writeFileSync(file, html); fs.appendFileSync(path.join(PUB, 'full.css'), CSS); fs.appendFileSync(path.join(PUB, 'full.js'), JS);
  console.log(`All ${seen.size} slides are in the notes`);
};
