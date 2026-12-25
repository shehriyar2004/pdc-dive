/* PDC Dive on Cloudflare Workers. The page in ./public is served by Cloudflare itself.
   One Durable Object holds the live rooms (memory) and the daily leaderboard (its own small database). */
import { DurableObject } from 'cloudflare:workers';
import bank from './public/bank.js';
const { BANK, dailySeven } = bank, BY = new Map(BANK.map(p => [p.id, p])), MAXP = 600, ROOM = 8, GRACE = 8000;
const DAY0 = Date.UTC(2026, 11, 1) / 864e5, today = () => Math.floor((Date.now() + 5 * 36e5) / 864e5) - DAY0 + 1; // a new dive at midnight in Karachi
const clean = (s, n) => String(s ?? '').normalize('NFC').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
const json = (code, o) => Response.json(o, { status: code, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const channel = s => /^[A-Z]{4}$/.test(s.rm) ? 'room ' + s.rm : s.chk ? 'check' : '';
const send = (ws, text) => { try { ws.send(text); } catch (e) { } };
function points(id, label) { const p = BY.get(id); if (!label) return [0, '']; if (p.fn) { const r = p.fn(String(label)); return r && !r.no ? [r.t, String(r.label)] : [0, '']; } const a = p.a.find(a => a.label === label); return a ? [a.t, a.label] : [0, '']; }

export default { fetch(req, env) { const p = new URL(req.url).pathname; return p === '/live' || p.startsWith('/api/') ? env.DIVE.get(env.DIVE.idFromName('dive')).fetch(req) : new Response('Not found', { status: 404 }); } };

export class Dive extends DurableObject {
  peers = new Map(); dirty = new Set(); flushT = null; beatT = null; days = new Map(); hits = new Map(); hitsAt = 0;
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS scores (n INTEGER, uid TEXT, name TEXT, s INTEGER, k TEXT, at INTEGER, PRIMARY KEY (n, uid)) WITHOUT ROWID'); }

  /* ---------- leaderboard ---------- */
  day(n) { let d = this.days.get(n); if (!d) { d = new Map(); for (const r of this.sql.exec('SELECT * FROM scores WHERE n = ?', n)) d.set(r.uid, { ...r, k: JSON.parse(r.k) }); if (this.days.size > 8) this.days.clear(); this.days.set(n, d); } return d; }
  dayInfo(n, uid) {
    const all = [...this.day(n).values()].sort((a, b) => b.s - a.s || a.at - b.at), hist = Array(10).fill(0); all.forEach(r => hist[Math.min(9, Math.floor(r.s / 70))]++);
    const mine = all.findIndex(r => r.uid === uid), out = { n, players: all.length, hist, rank: mine + 1, avg: all.length ? all.reduce((s, r) => s + r.s, 0) / all.length : 0, top: all.slice(0, 20).map(r => ({ name: r.name, s: r.s, me: r.uid === uid })) };
    if (mine >= 0) { out.counts = {}; dailySeven(n).forEach((id, i) => { const c = out.counts[id] = {}; all.forEach(r => { const l = r.k[i]; c[l] = (c[l] || 0) + 1; }); }); } // answers are only shown to people who have played
    return out;
  }
  addScore(b) {
    const n = Math.floor(+b.n), uid = String(b.uid || ''), name = clean(b.name, 20); if (!/^[a-z0-9]{16,40}$/.test(uid)) return [400, 'bad id']; if (!(Math.abs(n - today()) <= 1) || n < 1) return [400, 'that dive is closed']; if (!Array.isArray(b.picks) || b.picks.length !== 7) return [400, 'seven answers are needed'];
    const day = this.day(n), old = day.get(uid);
    if (!old) { if (day.size >= 5000) return [503, 'the board is full']; let s = 0; const k = dailySeven(n).map((id, i) => { const [t, l] = points(id, b.picks[i]); s += t; return l; }), r = { n, uid, name: name || 'Diver', s, k, at: Date.now() }; this.sql.exec('INSERT INTO scores VALUES (?, ?, ?, ?, ?, ?)', n, uid, r.name, s, JSON.stringify(k), r.at); day.set(uid, r); if (day.size === 1) this.sql.exec('DELETE FROM scores WHERE n < ?', today() - 120); }
    else if (name && old.name !== name) { this.sql.exec('UPDATE scores SET name = ? WHERE n = ? AND uid = ?', name, n, uid); old.name = name; }
    return [200, this.dayInfo(n, uid)];
  }

  /* ---------- requests ---------- */
  busy(req) { const now = Date.now(), ip = req.headers.get('CF-Connecting-IP') || ''; if (now - this.hitsAt > 60000) { this.hits.clear(); this.hitsAt = now; } const c = (this.hits.get(ip) || 0) + 1; this.hits.set(ip, c); return c > 600; }
  async fetch(req) {
    const u = new URL(req.url), at = req.method + ' ' + u.pathname; if (at === 'POST /api/send') return this.inbox(req, u); if (this.busy(req)) return json(429, { error: 'too many requests, wait a minute' });
    if (u.pathname === '/live') return this.live(req, u);
    if (at === 'GET /api/stream') return this.stream(u);
    if (at === 'GET /api/hello') return json(200, { ok: 1, app: 'pdc-dive', day: today(), online: [...this.peers.values()].filter(p => p.ws).length });
    if (at === 'GET /api/avg') { if (!this.avgs || Date.now() - this.avgs.at > 60000) this.avgs = { at: Date.now(), l: [...this.sql.exec('SELECT n, COUNT(*) AS c, AVG(s) AS a FROM scores WHERE n > ? GROUP BY n', today() - 60)].map(r => [r.n, r.c, Math.round(r.a)]) }; return json(200, this.avgs.l); }
    if (at === 'GET /api/rooms') return json(200, this.openRooms());
    if (at === 'GET /api/day') { const n = Math.floor(+u.searchParams.get('n')); return n >= 1 && n <= today() + 1 ? json(200, this.dayInfo(n, u.searchParams.get('uid') || '')) : json(400, { error: 'no such dive' }); }
    if (at === 'POST /api/score') { if (+req.headers.get('Content-Length') > 4000) return json(413, { error: 'too large' }); const b = await req.text(); if (b.length > 4000) return json(413, { error: 'too large' }); let o; try { o = JSON.parse(b); } catch (e) { } if (!o || typeof o !== 'object') return json(400, { error: 'not JSON' }); const [c, r] = this.addScore(o); return json(c, c === 200 ? r : { error: r }); }
    return json(404, { error: 'not found' });
  }

  /* ---------- live rooms: a page sees only the peers in its own channel, and nothing here is saved ---------- */
  members(ch) { return [...this.peers.values()].filter(p => p.ch === ch); }
  openRooms() { const o = {}; for (const p of this.peers.values()) if (p.ch.startsWith('room ')) { const r = o[p.ch] || (o[p.ch] = { code: p.ch.slice(5), n: 0 }); r.n++; if (p.state.h && p.state.pub && !p.state.g) r.host = clean(p.state.n, 16) || 'Diver'; } return Object.values(o).filter(r => r.host && r.n < ROOM).slice(0, 20); }
  touch(ch) { if (!ch) return; this.dirty.add(ch); this.flushT ??= setTimeout(() => { this.flushT = null; for (const c of this.dirty) { const m = this.members(c), msg = JSON.stringify({ k: 'peers', peers: m.map(p => ({ peer: p.id, presence: p.state })) }); m.forEach(p => p.ws && send(p.ws, msg)); } this.dirty.clear(); }, 35); }
  setState(p, s) { const ch = channel(s), old = p.ch; if (ch !== old && ch.startsWith('room ') && this.members(ch).length >= ROOM) return send(p.ws, '{"k":"full"}'); p.state = s; p.ch = ch; if (old !== ch) { this.touch(old); if (!ch) send(p.ws, '{"k":"peers","peers":[]}'); } this.touch(ch); }
  lost(p, ws) { if (p.ws !== ws) return; p.ws = null; p.gone = setTimeout(() => { if (this.peers.get(p.id) === p) { this.peers.delete(p.id); this.touch(p.ch); } }, GRACE); }
  /* heartbeats, like a DataNode: a ping every 10 seconds, and 25 seconds of silence means dead */
  beat() { this.beatT ??= setInterval(() => { if (!this.peers.size) { clearInterval(this.beatT); this.beatT = null; return; } for (const p of this.peers.values()) if (p.ws) { const ws = p.ws; if (Date.now() - p.alive > 25000) { this.lost(p, ws); try { ws.close(1001, 'silent'); } catch (e) { } } else send(ws, '{"k":"ping"}'); } }, 10000); }
  /* A page joins with a WebSocket, or, on networks that block those, with a long response (/api/stream) plus small posts (/api/send). */
  seat(u) {
    const id = u.searchParams.get('id') || '', secret = u.searchParams.get('key') || ''; if (!/^[a-z0-9]{12,24}$/.test(id) || !/^[a-z0-9]{16,40}$/.test(secret)) return json(400, { error: 'bad request' });
    let p = this.peers.get(id); if (p && p.secret !== secret) return json(403, { error: 'forbidden' }); if (!p && this.peers.size >= MAXP) return json(503, { error: 'the server is full' });
    if (!p) this.peers.set(id, p = { id, secret, ws: null, state: {}, ch: '', tokens: 80, at: Date.now() }); return p;
  }
  attach(p, ws) { clearTimeout(p.gone); const old = p.ws; p.ws = ws; try { old && old.close(1000, 'replaced'); } catch (e) { } p.alive = Date.now(); send(ws, JSON.stringify({ k: 'hi', peer: p.id })); this.touch(p.ch); this.beat(); }
  take(p, m) {
    const now = p.alive = Date.now(); p.tokens = Math.min(80, p.tokens + (now - p.at) * .05); p.at = now; if (p.tokens < 1 || !m || typeof m !== 'object') return; p.tokens--;
    if (m.k === 'state' && m.s && typeof m.s === 'object' && !Array.isArray(m.s)) this.setState(p, m.s); else if (m.k === 'emit' && /^[a-z][a-z0-9_.-]{0,47}$/.test(m.t)) { const msg = JSON.stringify({ k: 'msg', topic: m.t, data: m.d, peer: p.id }); (p.ch ? this.members(p.ch) : [p]).forEach(q => q.ws && send(q.ws, msg)); }
  }
  live(req, u) {
    if (req.headers.get('Upgrade') !== 'websocket') return json(400, { error: 'bad request' }); const p = this.seat(u); if (p instanceof Response) return p;
    const [client, ws] = Object.values(new WebSocketPair()); ws.accept(); this.attach(p, ws);
    ws.addEventListener('message', e => { if (p.ws !== ws) return; if (typeof e.data !== 'string' || e.data.length > 8192) return ws.close(1009, 'too large'); let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.take(p, m); });
    ws.addEventListener('close', () => { this.lost(p, ws); try { ws.close(); } catch (e) { } }); ws.addEventListener('error', () => this.lost(p, ws));
    return new Response(null, { status: 101, webSocket: client });
  }
  stream(u) {
    const p = this.seat(u); if (p instanceof Response) return p; const enc = new TextEncoder(); let c;
    const ws = { send: t => { if (c.desiredSize < -500) return ws.close(); c.enqueue(enc.encode(t + '\n')); }, close: () => { this.lost(p, ws); try { c.close(); } catch (e) { } } };
    const body = new ReadableStream({ start: x => { c = x; }, cancel: () => this.lost(p, ws) }); ws.send(' '.repeat(2048)); this.attach(p, ws); // the spaces push the first line through proxies that wait for data
    return new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Content-Type-Options': 'nosniff' } });
  }
  async inbox(req, u) {
    const p = this.peers.get(u.searchParams.get('id')); if (!p || !p.ws || p.secret !== u.searchParams.get('key')) return json(410, { error: 'join again' });
    const t = await req.text(); if (t.length > 32768) return json(413, { error: 'too large' }); let l; try { l = JSON.parse(t); } catch (e) { } if (!Array.isArray(l)) return json(400, { error: 'not JSON' }); l.slice(0, 40).forEach(m => this.take(p, m)); return new Response(null, { status: 204 });
  }
}
