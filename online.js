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
function open() {
  if (ws && ws.readyState < 2) return; const w = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + `/live?id=${me}&key=${key}`);
  w.addEventListener('message', e => { if (w === ws && e.data === '{"k":"ping"}') w.send('{"k":"pong"}'); }); // heartbeat
  w.onmessage = e => { if (w !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.k === 'hi') { tries = 0; tell(true); if (Object.keys(state).length) flush(); } if (m.k === 'peers') { peers = m.peers; fire(); } if (m.k === 'msg') (E.get(m.topic) || []).forEach(f => f({ topic: m.topic, data: m.data, peer: m.peer, sameTab: m.peer === me, isMe: m.peer === me, kind: 'viewer', guest: false })); if (m.k === 'full') window.dispatchEvent(new Event('pdc-full')); };
  w.onclose = () => { if (w !== ws) return; tell(false); if (used()) setTimeout(open, Math.min(8000, 400 * 2 ** tries++)); };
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
