/* Unpacks the page from the zip into ./public, then adds the fonts and the live-room script. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const PUB = path.join(__dirname, 'public'), WANT = ['index.html', 'style.css', 'bank.js', 'ocean.js', 'notes.js', 'game.js'];
const zip = fs.readFileSync(path.join(__dirname, fs.readdirSync(__dirname).find(f => f.endsWith('.zip'))));
fs.mkdirSync(path.join(PUB, 'fonts'), { recursive: true });
const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), page = {};
for (let i = 0, p = zip.readUInt32LE(end + 16); i < zip.readUInt16LE(end + 10); i++) {
  const n = zip.readUInt16LE(p + 28), name = zip.toString('utf8', p + 46, p + 46 + n), size = zip.readUInt32LE(p + 20), at = zip.readUInt32LE(p + 42);
  const from = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28), body = zip.subarray(from, from + size);
  if (WANT.includes(name)) page[name] = (zip.readUInt16LE(p + 10) ? zlib.inflateRawSync(body) : body).toString('utf8');
  p += 46 + n + zip.readUInt16LE(p + 30) + zip.readUInt16LE(p + 32);
}
for (const f of WANT) if (!page[f]) throw new Error('The zip has no ' + f);
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let css = '';
for (const [family, dir, weights] of [['Jersey 20', 'jersey-20', [400]], ['Atkinson Hyperlegible', 'atkinson-hyperlegible', [400, 700]], ['JetBrains Mono', 'jetbrains-mono', [400, 700]]]) for (const w of weights) {
  fs.copyFileSync(path.join(__dirname, 'node_modules/@fontsource', dir, 'files', `${dir}-latin-${w}-normal.woff2`), path.join(PUB, 'fonts', `${dir}-${w}.woff2`));
  css += `@font-face{font-family:'${family}';font-weight:${w};font-display:swap;src:url(fonts/${dir}-${w}.woff2) format('woff2')}\n`;
}
page['style.css'] = css + page['style.css'] + read('plus.css');
page['bank.js'] += '\n' + read('bank-plus.js');
/* game.js keeps its old screens under a new name, and game-plus.js puts new ones in front of them */
const swap = (a, b) => { if (page['game.js'].split(a).length !== 2) throw new Error('game.js changed near: ' + a); page['game.js'] = page['game.js'].replace(a, () => b); };
for (const f of ['show', 'dock', 'results', 'reveal', 'stats', 'buddies', 'partyScreen', 'partyDraw']) swap(`function ${f}(`, `function ${f}0(`);
for (const f of ['submit', 'unlock', 'botAnswer', 'partySubmit']) swap(`function ${f}(`, `function old_${f}(`);
swap("typo: 'ask'", "typo: 'auto'");
page['game.js'] = page['game.js'].replace(/(#|id="|for=")p([HD])\b/g, '$1pt$2'); // the notes already use pH and pD
swap("if (P.bot <= 0) botAnswer(p);", "botType(p); if (P.bot <= 0) botAnswer(p);");
swap("net.peers = vs;", "net.peers = vs; queueMicrotask(() => PT?.net === net && netSeen(vs));");
swap("h: null, g: null, a: null }); }", "h: null, g: null, a: null, ty: null, em: null }); }");
swap("const mx = Math.max(1, ...x.hist), low", "dayIn(x); const mx = Math.max(1, ...x.hist), low");
swap("applySet(); heroText(); setInterval(", read('game-plus.js') + "\napplySet(); heroText(); setInterval(");
page['index.html'] = page['index.html'].replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>\n/, '').replace(/<meta name="claude:search"[^>]*>\n/, '<meta name="description" content="PDC notes and a rare-answer game: HDFS, MapReduce, GPU and CUDA.">\n').replace(/\s*<claude-share[^>]*><\/claude-share>/, '').replace('<script src="game.js">', '<script src="online.js"></script>\n<script src="game.js">');
require('./full-notes.js')(page, PUB);
const dats = fs.readdirSync(__dirname).filter(f => /^slide-pictures.*\.dat$/.test(f)).sort((a, b) => fs.statSync(path.join(__dirname, b)).size - fs.statSync(path.join(__dirname, a)).size); // the biggest one is the newest
if (dats[0] && dats[0] !== 'slide-pictures.dat') fs.copyFileSync(path.join(__dirname, dats[0]), path.join(__dirname, 'slide-pictures.dat'));
require('./diagrams.js')(PUB);
require('./slides.js')(PUB);
fs.appendFileSync(path.join(PUB, 'full.js'), read('ink.js'));
for (const f of WANT) fs.writeFileSync(path.join(PUB, f), page[f]);
fs.copyFileSync(path.join(__dirname, 'online.js'), path.join(PUB, 'online.js'));
fs.writeFileSync(path.join(PUB, '_headers'), "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'\n");
console.log('Page is ready in ./public');
