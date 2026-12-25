/* Talks to server.js. It offers the same calls as the online room on claude.ai, so game.js works in both places. */
{
const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');
let uid; try { uid = localStorage.getItem('pdcdive.uid'); if (!uid) localStorage.setItem('pdcdive.uid', uid = rnd(24)); } catch (e) { uid = rnd(24); }
const me = rnd(16), key = rnd(24), get = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw { code: 'http_' + r.status }; return r.json(); };
let ws = null, up = false, state = {}, peers = [], tries = 0, idle = 0, sendT = null; const P = new Set(), C = new Set(), E = new Map();
const tell = ok => { if (up === ok) return; up = ok; C.forEach(f => f(ok)); };
const self = () => ({ peer: me, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: state });
const list = () => [self(), ...peers.filter(p => p.peer !== me).map(p => ({ peer: p.peer, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: p.presence || {} }))];
const fire = () => { const l = list(); P.forEach(f => f({ peers: l, joined: [], left: [], updated: l })); };
const flush = () => { sendT = null; if (up) ws.send(JSON.stringify({ k: 'state', s: state })); };
/* The same link made of plain requests, for networks that block WebSockets: one long response to listen, small posts to talk. */
function plain() {
  const q = `?id=${me}&key=${key}`, stop = new AbortController(); let out = [], busy = false;
  const w = { readyState: 0, close() { if (w.readyState > 1) return; w.readyState = 3; stop.abort(); queueMicrotask(() => w.onclose()); }, send(t) { if (t.startsWith('{"k":"state"')) out = out.filter(x => !x.startsWith('{"k":"state"')); out.push(t); post(); } };
  const post = async () => { if (busy) return; busy = true; while (out.length && w.readyState < 2) { const b = out; out = []; try { const r = await fetch('/api/send' + q, { method: 'POST', body: '[' + b.join() + ']' }); if (!r.ok) throw 0; } catch (e) { w.close(); } } busy = false; };
  (async () => { try { const r = await fetch('/api/stream' + q, { signal: stop.signal, cache: 'no-store' }); if (!r.ok) throw 0; w.readyState = 1; const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const l = buf.split('\n'); buf = l.pop(); l.forEach(x => x.trim() && w.onmessage({ data: x })); } } catch (e) { } w.close(); })();
  return w;
}
let http = false, good = null; try { http = sessionStorage.getItem('pdcdive.http') === '1'; } catch (e) { }
function open() {
  if (ws && ws.readyState < 2) return; let hi = false; const mode = http, w = ws = mode ? plain() : new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + `/live?id=${me}&key=${key}`), late = setTimeout(() => hi || w.close(), mode ? 8000 : 2500);
  w.onmessage = e => { if (w !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.k === 'ping') w.send('{"k":"pong"}'); if (m.k === 'hi') { hi = true; clearTimeout(late); good = mode; try { sessionStorage.setItem('pdcdive.http', mode ? '1' : ''); } catch (x) { } tries = 0; tell(true); if (Object.keys(state).length) flush(); } if (m.k === 'peers') { peers = m.peers; fire(); } if (m.k === 'msg') (E.get(m.topic) || []).forEach(f => f({ topic: m.topic, data: m.data, peer: m.peer, sameTab: m.peer === me, isMe: m.peer === me, kind: 'viewer', guest: false })); if (m.k === 'full') window.dispatchEvent(new Event('pdc-full')); };
  w.onclose = () => { clearTimeout(late); if (w !== ws) return; tell(false); const n = tries++; if (!hi) http = good === null ? !mode : n % 3 === 2 ? !good : good; if (used()) setTimeout(open, !hi && good === null && n < 2 ? 50 : Math.min(8000, 400 * 2 ** n)); };
}
const used = () => P.size || E.size || Object.keys(state).length;
setInterval(() => { idle = used() ? 0 : idle + 1; if (idle > 6 && ws && ws.readyState < 2) ws.close(); }, 10000);
addEventListener('online', () => { if (used()) { tries = 0; open(); } });
const room = {
  connected() { open(); return up; }, peers: list,
  onConnection(f) { C.add(f); open(); queueMicrotask(() => C.has(f) && f(up)); return () => C.delete(f); },
  onPeers(f) { P.add(f); open(); queueMicrotask(() => P.has(f) && fire()); return () => P.delete(f); },
  async presence(patch) { const s = { ...state }; for (const k in patch) if (patch[k] === null) delete s[k]; else s[k] = patch[k]; const t = JSON.stringify(s); if (t.length > 4096) throw { code: 'invalid_argument' }; state = JSON.parse(t); open(); sendT = sendT || setTimeout(flush, 30); fire(); },
  on(t, f) { const a = E.get(t) || E.set(t, new Set()).get(t); a.add(f); open(); return () => { a.delete(f); if (!a.size) E.delete(t); }; },
  async emit(t, d) { if (up) ws.send(JSON.stringify({ k: 'emit', t, d })); }
};
window.PDC_SERVER = {
  room: () => get('/api/hello').then(h => h.app === 'pdc-dive' ? room : null), rooms: () => get('/api/rooms'), hello: () => get('/api/hello'),
  day: n => get(`/api/day?n=${n}&uid=${uid}`), score: (n, name, picks) => get('/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n, uid, name, picks }) })
};
}
