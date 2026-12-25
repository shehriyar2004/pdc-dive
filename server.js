/* PDC Dive server. Plain Node.js 18 or newer, no packages to install.
   - serves the page from ./public
   - live rooms over WebSocket at /live
   - daily leaderboard and answer counts, kept in data.json
   Settings (environment): PORT (default 3000), DATA_DIR (default: this folder) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), os = require('os');
const { BANK, dailySeven } = require('./public/bank.js');
const PORT = +process.env.PORT || 3000, PUB = path.join(__dirname, 'public'), DATA = path.join(process.env.DATA_DIR || __dirname, 'data.json');
const DAY0 = Date.UTC(2026, 11, 1) / 864e5, today = () => Math.floor((Date.now() + 5 * 36e5) / 864e5) - DAY0 + 1; // a new dive at midnight in Karachi
const clean = (s, n) => String(s ?? '').normalize('NFC').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);

/* ---------- files: only what is in ./public can be served ---------- */
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const FILES = new Map();
(function scan(dir, base) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name), u = base + '/' + e.name; if (e.isDirectory()) scan(p, u); else if (TYPE[path.extname(e.name)]) { const body = fs.readFileSync(p), type = TYPE[path.extname(e.name)]; FILES.set(u, { body, type, gz: /woff2/.test(type) ? null : zlib.gzipSync(body), tag: '"' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 16) + '"' }); } } })(PUB, '');
FILES.set('/', FILES.get('/index.html'));
const SAFE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'" };

/* ---------- saved results ---------- */
let DB = { days: {} }; try { const d = JSON.parse(fs.readFileSync(DATA, 'utf8')); if (d && d.days) DB = d; } catch (e) { }
let saveT = null; const saveNow = () => { saveT = null; try { fs.writeFileSync(DATA + '.tmp', JSON.stringify(DB)); fs.renameSync(DATA + '.tmp', DATA); } catch (e) { console.error('could not save results:', e.message); } }, save = () => { saveT = saveT || setTimeout(saveNow, 800); };
const BY = new Map(BANK.map(p => [p.id, p]));
function points(id, label) { const p = BY.get(id); if (!label) return [0, '']; if (p.fn) { const r = p.fn(String(label)); return r && !r.no ? [r.t, String(r.label)] : [0, '']; } const a = p.a.find(a => a.label === label); return a ? [a.t, a.label] : [0, '']; }
function dayInfo(n, uid) {
  const all = Object.entries(DB.days[n] || {}).map(([k, v]) => ({ me: k === uid, name: v.name, s: v.s, at: v.at, k: v.k })).sort((a, b) => b.s - a.s || a.at - b.at), hist = Array(10).fill(0); all.forEach(r => hist[Math.min(9, Math.floor(r.s / 70))]++);
  const mine = all.findIndex(r => r.me), out = { n, players: all.length, hist, rank: mine + 1, top: all.slice(0, 20).map(({ name, s, me }) => ({ name, s, me })) };
  if (mine >= 0) { out.counts = {}; dailySeven(n).forEach((id, i) => { const c = out.counts[id] = {}; all.forEach(r => { const l = r.k[i]; c[l] = (c[l] || 0) + 1; }); }); } // answers are only shown to people who have played
  return out;
}
function addScore(b) {
  const n = Math.floor(+b.n), uid = String(b.uid || ''); if (!/^[a-z0-9]{16,40}$/.test(uid)) return [400, 'bad id']; if (!(Math.abs(n - today()) <= 1) || n < 1) return [400, 'that dive is closed']; if (!Array.isArray(b.picks) || b.picks.length !== 7) return [400, 'seven answers are needed'];
  const day = DB.days[n] || (DB.days[n] = {}); if (!day[uid]) { if (Object.keys(day).length >= 5000) return [503, 'the board is full']; let s = 0; const k = dailySeven(n).map((id, i) => { const [t, l] = points(id, b.picks[i]); s += t; return l; }); day[uid] = { name: clean(b.name, 20) || 'Diver', s, k, at: Date.now() }; for (const d of Object.keys(DB.days)) if (+d < today() - 120) delete DB.days[d]; save(); }
  else if (clean(b.name, 20) && day[uid].name !== clean(b.name, 20)) { day[uid].name = clean(b.name, 20); save(); }
  return [200, dayInfo(n, uid)];
}

/* ---------- plain requests ---------- */
const hits = new Map(); setInterval(() => hits.clear(), 60000).unref();
const busy = (req, max) => { const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), c = (hits.get(ip) || 0) + 1; hits.set(ip, c); return c > max; };
const json = (res, code, o) => { const s = JSON.stringify(o); res.writeHead(code, { ...SAFE, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(s) }); res.end(s); };
const server = http.createServer((req, res) => {
  let u; try { u = new URL(req.url, 'http://x'); } catch (e) { return json(res, 400, { error: 'bad address' }); }
  if (u.pathname.startsWith('/api/')) {
    if (busy(req, 600)) return json(res, 429, { error: 'too many requests, wait a minute' });
    if (u.pathname === '/api/hello' && req.method === 'GET') return json(res, 200, { ok: 1, app: 'pdc-dive', day: today(), online: [...PEERS.values()].filter(p => p.sock).length });
    if (u.pathname === '/api/rooms' && req.method === 'GET') return json(res, 200, openRooms());
    if (u.pathname === '/api/day' && req.method === 'GET') { const n = Math.floor(+u.searchParams.get('n')); return n >= 1 && n <= today() + 1 ? json(res, 200, dayInfo(n, u.searchParams.get('uid') || '')) : json(res, 400, { error: 'no such dive' }); }
    if (u.pathname === '/api/score' && req.method === 'POST') { let b = '', big = false; req.on('data', d => { b += d; if (b.length > 4000 && !big) { big = true; json(res, 413, { error: 'too large' }); req.destroy(); } }); req.on('end', () => { if (big) return; let o; try { o = JSON.parse(b); } catch (e) { } if (!o || typeof o !== 'object') return json(res, 400, { error: 'not JSON' }); const [c, r] = addScore(o); json(res, c, c === 200 ? r : { error: r }); }); return; }
    return json(res, 404, { error: 'not found' });
  }
  const f = FILES.get(u.pathname); if (!f || !/^(GET|HEAD)$/.test(req.method)) { res.writeHead(404, { ...SAFE, 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  const h = { ...SAFE, 'Content-Type': f.type, ETag: f.tag, 'Cache-Control': f.type === 'font/woff2' ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding' }; if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, h); return res.end(); }
  const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = gz ? f.gz : f.body; if (gz) h['Content-Encoding'] = 'gzip'; h['Content-Length'] = body.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
});

/* ---------- live rooms ----------
   Each open page is one peer with a small "presence" object. A page sees only the peers in its own
   channel: the same room code, or the connection check. Nothing here is saved. */
const PEERS = new Map(), MAXP = 600, ROOM = 8, GRACE = 8000, dirty = new Set(); let flushT = null;
const channel = s => /^[A-Z]{4}$/.test(s.rm) ? 'room ' + s.rm : s.chk ? 'check' : '';
const members = ch => [...PEERS.values()].filter(p => p.ch === ch);
const openRooms = () => { const o = {}; for (const p of PEERS.values()) if (p.ch.startsWith('room ')) { const r = o[p.ch] || (o[p.ch] = { code: p.ch.slice(5), n: 0 }); r.n++; if (p.state.h && p.state.pub && !p.state.g) r.host = clean(p.state.n, 16) || 'Diver'; } return Object.values(o).filter(r => r.host && r.n < ROOM).slice(0, 20); };
const touch = ch => { if (!ch) return; dirty.add(ch); flushT = flushT || setTimeout(() => { flushT = null; for (const c of dirty) { const m = members(c), msg = JSON.stringify({ k: 'peers', peers: m.map(p => ({ peer: p.id, presence: p.state })) }); m.forEach(p => p.sock && send(p.sock, msg)); } dirty.clear(); }, 35); };
function setState(p, s) { const ch = channel(s); if (ch !== p.ch && ch.startsWith('room ') && members(ch).length >= ROOM) { send(p.sock, '{"k":"full"}'); return; } const old = p.ch; p.state = s; p.ch = ch; if (old !== ch) { touch(old); if (!ch) send(p.sock, '{"k":"peers","peers":[]}'); } touch(ch); }
function drop(p) { if (PEERS.get(p.id) === p) { PEERS.delete(p.id); touch(p.ch); } }

function send(sock, text) { if (!sock || sock.destroyed) return; if (sock.writableLength > 1e6) return sock.destroy(); const b = Buffer.from(text), n = b.length, h = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : (() => { const x = Buffer.alloc(10); x[0] = 0x81; x[1] = 127; x.writeBigUInt64BE(BigInt(n), 2); return x; })(); sock.write(Buffer.concat([h, b])); }
const control = (sock, op, data = Buffer.alloc(0)) => { if (!sock.destroyed) sock.write(Buffer.concat([Buffer.from([0x80 | op, data.length]), data])); };
const closeWs = (sock, code) => { control(sock, 8, Buffer.from([code >> 8, code & 255])); sock.end(); };

server.on('upgrade', (req, sock, head) => {
  sock.on('error', () => sock.destroy()); const u = new URL(req.url, 'http://x'), key = req.headers['sec-websocket-key'], id = u.searchParams.get('id') || '', secret = u.searchParams.get('key') || '';
  const no = c => { sock.write(`HTTP/1.1 ${c}\r\nConnection: close\r\n\r\n`); sock.destroy(); };
  if (u.pathname !== '/live' || !key || !/^[a-z0-9]{12,24}$/.test(id) || !/^[a-z0-9]{16,40}$/.test(secret)) return no('400 Bad Request');
  let p = PEERS.get(id); if (p && p.secret !== secret) return no('403 Forbidden'); if (!p && PEERS.size >= MAXP) return no('503 Service Unavailable');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); sock.setNoDelay(true); sock.setTimeout(0);
  if (p) { clearTimeout(p.gone); if (p.sock) p.sock.destroy(); p.sock = sock; } else { p = { id, secret, sock, state: {}, ch: '' }; PEERS.set(id, p); } sock.alive = Date.now(); send(sock, JSON.stringify({ k: 'hi', peer: id })); touch(p.ch);
  let buf = head && head.length ? Buffer.from(head) : Buffer.alloc(0), parts = [], size = 0, tokens = 80, at = Date.now();
  const text = s => {
    const now = Date.now(); tokens = Math.min(80, tokens + (now - at) * .05); at = now; if (tokens < 1) return; tokens--; let m; try { m = JSON.parse(s); } catch (e) { return; } if (!m || typeof m !== 'object' || PEERS.get(id) !== p) return;
    if (m.k === 'state' && m.s && typeof m.s === 'object' && !Array.isArray(m.s)) setState(p, m.s); else if (m.k === 'emit' && /^[a-z][a-z0-9_.-]{0,47}$/.test(m.t)) { const msg = JSON.stringify({ k: 'msg', topic: m.t, data: m.d, peer: id }); (p.ch ? members(p.ch) : [p]).forEach(q => q.sock && send(q.sock, msg)); }
  };
  const read = () => {
    for (;;) {
      if (buf.length < 2) return; const fin = buf[0] & 128, op = buf[0] & 15, masked = buf[1] & 128; let n = buf[1] & 127, o = 2; if (!masked) return closeWs(sock, 1002);
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) return closeWs(sock, 1009); if (n > 8192 || size + n > 8192) return closeWs(sock, 1009); if (buf.length < o + 4 + n) return;
      const mask = buf.subarray(o, o + 4), d = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) d[i] ^= mask[i & 3]; buf = buf.subarray(o + 4 + n); sock.alive = Date.now();
      if (op === 8) return closeWs(sock, 1000); if (op === 9) { control(sock, 10, d.subarray(0, 125)); continue; } if (op === 10) continue; if (op !== 0 && op !== 1) return closeWs(sock, 1003);
      parts.push(d); size += n; if (fin) { const s = Buffer.concat(parts).toString(); parts = []; size = 0; text(s); }
    }
  };
  sock.on('data', d => { buf = buf.length ? Buffer.concat([buf, d]) : d; read(); });
  sock.on('close', () => { if (p.sock !== sock) return; p.sock = null; p.gone = setTimeout(() => drop(p), GRACE); }); if (buf.length) read();
});
/* heartbeats, like a DataNode: a ping every 10 seconds, and 25 seconds of silence means dead */
setInterval(() => { for (const p of PEERS.values()) if (p.sock) { if (Date.now() - p.sock.alive > 25000) p.sock.destroy(); else control(p.sock, 9); } }, 10000).unref();

server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Close the other window, or set another PORT.` : e.message); process.exit(1); });
server.listen(PORT, () => {
  console.log('\n  PDC Dive is running.\n\n  On this computer:   http://localhost:' + PORT);
  for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) console.log('  On the same Wi-Fi:  http://' + a.address + ':' + PORT); console.log('\n  Keep this window open. Press Ctrl+C to stop.\n');
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { if (saveT) saveNow(); process.exit(0); });
