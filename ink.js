/* ---------- writing tools on the full notes: pen, highlighter, text, arrow, box, eraser. Saved in this browser only. ---------- */
{
const all = (s, e = document) => [...e.querySelectorAll(s)], one = (s, e = document) => e.querySelector(s), NS = 'http://www.w3.org/2000/svg', KEY = 'pdc-ink:';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.ink{position:relative;height:0;z-index:6;pointer-events:none}.ink svg{position:absolute;left:0;top:0;width:100%;aspect-ratio:1;overflow:visible}
.ink path{fill:none;stroke-linecap:round;stroke-linejoin:round}.ink .h{opacity:.42;stroke-linecap:butt}
.ink p{position:absolute;margin-bottom:0;margin-right:0;padding:8px 12px;min-width:44px;width:max-content;color:#06283a;background:var(--n);white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.35;pointer-events:auto;box-shadow:3px 3px 0 #06283a55;outline-offset:2px}.ink p:focus{outline:3px solid #06283a;box-shadow:0 0 0 3px #fff}
.ink-off .ink{display:none}
#inkPad{position:fixed;inset:56px 0 0;z-index:15;touch-action:none;display:none}#inkPad.on{display:block;cursor:crosshair}#inkPad.t{cursor:text}#inkPad.e{cursor:cell}
#inkBar{position:fixed;z-index:18;bottom:12px;left:300px;right:0;margin-inline:auto;width:max-content;background:#0a2c46;color:#eaf8ff;box-shadow:0 0 0 4px #06283a,0 0 0 6px #6fa9cf;padding:5px 10px 7px;max-width:calc(100vw - 340px)}#inkBar[hidden]{display:none}
#inkBar div{display:flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap}#inkBar div[hidden]{display:none}#inkBar div+div{margin-top:3px}
#inkBar button{background:none;border:0;color:inherit;font:400 18px/1 var(--pix);min-height:44px;padding:4px 9px;cursor:pointer}#inkBar button:hover{background:#123d5e}#inkBar button:focus-visible{outline:3px solid #ffd257}
#inkBar .tl{display:grid;justify-items:center;gap:4px;padding:5px 8px 6px;min-width:52px}#inkBar .tl svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2}#inkBar [aria-pressed=true]{background:#ffd257;color:#06283a}
#inkBar .co{width:38px;padding:0;display:grid;place-items:center}#inkBar .co i{width:24px;height:24px;border:2px solid #eaf8ff}#inkBar .co[aria-pressed=true]{background:none}#inkBar .co[aria-pressed=true] i{outline:3px solid #ffd257;outline-offset:2px}
#inkBar .sz{width:40px;padding:0;display:grid;place-items:center}#inkBar .sz i{background:currentColor;border-radius:50%}
#inkBar p{margin:2px 0 0;text-align:center;font-size:15px;line-height:1.35;color:#a9d0e6}#top .wr[aria-expanded=true]{--b:#ffd257;--s:#c99b1d}
@media(max-width:940px){#inkBar{left:0;bottom:0;width:auto;max-width:none;padding:6px 6px max(6px,env(safe-area-inset-bottom))}.f-page #top{gap:6px}.f-page #top .btn{padding-inline:12px;margin-inline:3px}}
@media(max-width:620px){#inkBar div{flex-wrap:nowrap;justify-content:flex-start;gap:0}#inkBar .tl{flex:1;min-width:0;padding-inline:1px;font-size:16px}#inkBar .set{overflow-x:auto}#inkBar .set>*{flex:none}#inkBar [data-x=undo]{order:-2}#inkBar [data-x=redo]{order:-1}#inkBar .co,#inkBar .sz{width:36px}}
main{overflow-x:clip}body.inking main{padding-bottom:150px}
@media print{#inkBar,#inkPad,.ink.no{display:none!important}.ink{break-after:avoid}.ink p{font-size:9pt!important}.f-fig{max-width:163mm!important}}` }));

const TOOLS = { r: ['Read', 'M5 3l12 9-6 1 4 7-3 1-3-7-4 4z'], p: ['Pen', 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4'], h: ['Marker', 'M6 14l8-10 6 5-8 9H8zM3 21h12'], t: ['Text', 'M5 7V4h14v3M12 4v16M9 20h6'], a: ['Arrow', 'M4 20L19 5M10 5h9v9'], b: ['Box', 'M4 5h16v14H4z'], e: ['Eraser', 'M4 15L14 4l6 6-9 10H8zM9 9l6 7'] };
const COLOR = { ink: 'var(--ink)', red: '#ff4229', blue: '#2f7bff', green: '#12b886', yellow: '#ffd21f', pink: '#ff5fb0' }, NAME = { ink: 'Text colour', red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow', pink: 'Pink' };
const PAPER = { ink: '#ffffff', red: '#ffc2b8', blue: '#bcd6ff', green: '#a9efd6', yellow: '#ffe88a', pink: '#ffcbe6' }, SIZE = [2.5, 5, 9], FONT = [15, 18, 24];
const secs = all('.f-sec'), data = {}, touch = matchMedia('(pointer:coarse)').matches;
const mine = { h: 'yellow', t: 'yellow' }, fresh = new Set(), hue = () => mine[tool] || 'red'; /* each tool remembers its own colour */
let tool = 'r', size = 1, undo = [], redo = [], cur = null, editing = null, pen = false, since = 0, left = 0;

/* Every part of a section has a name, so the writing stays with its own paragraph or picture when the notes change. */
const parts = new Map(secs.map(s => { const used = {}; return [s, [...s.children].map(el => { const im = one('img', el); let k = el.dataset.lab ? 'lab ' + el.dataset.lab : im ? im.getAttribute('src') : el.tagName + ' ' + el.textContent.replace(/\s+/g, ' ').slice(0, 40); used[k] = (used[k] || 0) + 1; if (used[k] > 1) k += ' #' + used[k]; return [k, el]; })]; }));
const spot = (sec, k) => { const [key, el] = parts.get(sec).find(p => p[0] === k) || parts.get(sec)[0]; let a = el.previousElementSibling; if (!a?.matches('.ink')) { a = document.createElement('div'); a.className = 'ink' + (el.matches('.lab,.f-tick') ? ' no' : ''); a.append(document.createElementNS(NS, 'svg')); a.firstChild.setAttribute('viewBox', '0 0 1000 1000'); a.firstChild.setAttribute('aria-hidden', 'true'); el.before(a); } return a; };
/* Sizes are kept as thousandths of the text width, so they follow the width of the page. */
const local = (a, x, y) => { const r = a.getBoundingClientRect(), k = 1000 / r.width; return [Math.round((x - r.left) * k), Math.round((y - r.top) * k)]; };
const shape = i => { const d = i.d; if (i.t === 'b') return `M${d[0]} ${d[1]}H${d[2]}V${d[3]}H${d[0]}Z`;
  if (i.t === 'a') { const g = Math.atan2(d[3] - d[1], d[2] - d[0]), l = 12 + i.w * 2.6, q = s => `L${(d[2] - l * Math.cos(g + s)).toFixed(1)} ${(d[3] - l * Math.sin(g + s)).toFixed(1)}`; return `M${d[0]} ${d[1]}L${d[2]} ${d[3]}${q(.5)}M${d[2]} ${d[3]}${q(-.5)}`; }
  if (d.length < 5) return `M${d[0]} ${d[1]}L${d[2] ?? d[0]} ${(d[3] ?? d[1]) + (d.length < 4 ? .1 : 0)}`;
  let s = `M${d[0]} ${d[1]}`; for (let n = 2; n < d.length - 2; n += 2) s += `Q${d[n]} ${d[n + 1]} ${(d[n] + d[n + 2]) / 2} ${(d[n + 1] + d[n + 3]) / 2}`; return s + `L${d[d.length - 2]} ${d[d.length - 1]}`; };
const paint = (sec, i) => { const a = spot(sec, i.k); let el;
  if (i.t === 'n') { el = document.createElement('p'); el.textContent = i.s; el.style.cssText = `--n:${PAPER[i.c]};left:${i.d[0] / 10}%;margin-top:${i.d[1] / 10}%;max-width:min(340px,${100 - i.d[0] / 10}%);font-size:${FONT[i.w]}px`; el.contentEditable = 'true'; el.spellcheck = false; el.setAttribute('role', 'textbox'); el.setAttribute('aria-label', 'My note'); a.append(el); el.onfocus = () => edit(sec, i, el); el.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') el.blur(); }; el.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }; }
  else { el = document.createElementNS(NS, 'path'); el.setAttribute('d', shape(i)); el.setAttribute('stroke-width', i.w); el.style.stroke = COLOR[i.c]; if (i.t === 'h') el.setAttribute('class', 'h'); a.firstChild.append(el); }
  el.item = i; return el; };
const draw = sec => { all('.ink', sec).forEach(a => a.remove()); (data[sec.id] || []).forEach(i => paint(sec, i)); };
const say = t => { one('p', bar).textContent = t; };
const keep = sec => { try { const l = data[sec.id] || []; l.length ? localStorage.setItem(KEY + sec.id, JSON.stringify(l)) : localStorage.removeItem(KEY + sec.id); return true; } catch { say('This browser could not save the writing. Its storage is full or turned off.'); return false; } };
const change = (sec, f) => { const was = JSON.stringify(data[sec.id] || []); f(); const now = JSON.stringify(data[sec.id] || []); if (was === now) return; undo.push([sec, was, now]); if (undo.length > 200) undo.shift(); redo = []; if (keep(sec)) say(SAVED); marks(); };
const step = (from, to, n) => { const s = from.pop(); if (!s) return; data[s[0].id] = JSON.parse(s[n]); to.push(s); draw(s[0]); keep(s[0]); marks(); const r = s[0].getBoundingClientRect(); if (r.bottom < 60 || r.top > innerHeight) s[0].scrollIntoView(); };
const SAVED = `Saved in this ${touch ? 'phone or tablet' : 'browser'}.`, HINT = { r: 'Scroll and read. Your writing stays on the page.', p: 'Write anywhere on the notes.', h: 'Drag over a line to mark it.', t: 'Tap a place and type. Drag a note to move it.', a: 'Drag to draw an arrow.', b: 'Drag to draw a box around something.', e: 'Tap or drag over writing to remove it.' };

/* toolbar */
const bar = document.createElement('section'), pad = document.createElement('div'); bar.id = 'inkBar'; pad.id = 'inkPad'; bar.hidden = true; bar.setAttribute('aria-label', 'Writing tools');
const btn = (cls, attr, label, inner) => `<button type="button" class="${cls}" ${attr} aria-label="${label}" title="${label}">${inner}</button>`;
bar.innerHTML = `<div class="tls">${Object.entries(TOOLS).map(([k, [n, d]]) => btn('tl', `data-t="${k}"`, n, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${n}`)).join('')}</div>
<div class="set">${Object.keys(COLOR).map(c => btn('co', `data-c="${c}"`, NAME[c], `<i style="background:${c === 'ink' ? 'linear-gradient(135deg,#06283a 50%,#fff 50%)' : COLOR[c]}"></i>`)).join('')}${[6, 11, 18].map((s, i) => btn('sz', `data-s="${i}"`, ['Thin', 'Medium', 'Thick'][i], `<i style="width:${s}px;height:${s}px"></i>`)).join('')}${btn('', 'data-x="undo"', 'Undo', 'Undo')}${btn('', 'data-x="redo"', 'Redo', 'Redo')}${btn('', 'data-x="hide"', 'Hide writing', 'Hide')}${btn('', 'data-x="clear"', 'Clear writing', 'Clear')}${btn('', 'data-x="close"', 'Close writing tools', 'Close')}</div>
<div class="ask" hidden>${btn('', 'data-x="one"', 'Clear this section', 'Clear this section')}${btn('', 'data-x="every"', 'Clear all writing', 'Clear all')}${btn('', 'data-x="no"', 'Cancel', 'Cancel')}</div><p aria-live="polite"></p>`;
document.body.append(pad, bar);
const open = Object.assign(document.createElement('button'), { className: 'btn wr', type: 'button', textContent: 'Write' }); open.setAttribute('aria-expanded', 'false'); open.setAttribute('aria-controls', 'inkBar'); one('#top .go').before(open);
const marks = () => { all('[data-t]', bar).forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tool)); all('[data-c]', bar).forEach(b => b.setAttribute('aria-pressed', b.dataset.c === hue())); all('[data-s]', bar).forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === size)); one('[data-x=undo]', bar).disabled = !undo.length; one('[data-x=redo]', bar).disabled = !redo.length; all('[data-x=undo],[data-x=redo]', bar).forEach(b => b.style.opacity = b.disabled ? .4 : 1); };
const place = () => { pad.style.left = Math.max(0, one('main').getBoundingClientRect().left) + 'px'; };
const pick = t => { tool = t; pad.className = (t === 'r' ? '' : 'on ') + t; if (t !== 'r') { hide(false); place(); } say(HINT[t] + (touch && t !== 'r' ? ' Use two fingers to scroll.' : '')); marks(); };
const hide = on => { document.body.classList.toggle('ink-off', on); const b = one('[data-x=hide]', bar); b.textContent = on ? 'Show' : 'Hide'; b.setAttribute('aria-label', on ? 'Show writing' : 'Hide writing'); };
const show = on => { bar.hidden = !on; document.body.classList.toggle('inking', on); open.setAttribute('aria-expanded', on); pick(on ? 'p' : 'r'); };
const ask = on => { one('.ask', bar).hidden = !on; one('.set', bar).hidden = on; };
const here = () => secs.filter(s => s.getBoundingClientRect().top < innerHeight / 2).pop() || secs[0];
open.onclick = () => show(bar.hidden);
bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; const { t, c, s, x } = b.dataset;
  if (t) pick(t); if (c) { if (tool === 'r' || tool === 'e') pick('p'); mine[tool] = c; marks(); } if (s) { size = +s; marks(); }
  if (x === 'undo') step(undo, redo, 1); if (x === 'redo') step(redo, undo, 2); if (x === 'close') { show(false); open.focus(); } if (x === 'clear') { ask(true); say(`This section: ${one('h3', here()).textContent}`); } if (x === 'no') { ask(false); say(''); }
  if (x === 'hide') { const on = !document.body.classList.contains('ink-off'); if (on) pick('r'); hide(on); }
  if (x === 'one' || x === 'every') { (x === 'one' ? [here()] : secs).forEach(s => change(s, () => { data[s.id] = []; draw(s); })); ask(false); say('Cleared. Press Undo to get it back.'); } };

/* text notes */
function edit(sec, i, el) { if (editing) return; editing = el; since = Date.now(); pad.style.pointerEvents = 'none';
  el.onblur = () => { el.onblur = null; editing = null; left = Date.now(); setTimeout(() => pad.style.pointerEvents = '', 60); const t = el.innerText.trim();
    change(sec, () => { const l = data[sec.id] ??= []; if (!t) data[sec.id] = l.filter(z => z !== i); else { i.s = t; if (fresh.delete(i)) l.push(i); } }); if (!t) el.remove(); }; }
document.addEventListener('click', e => { if (bar.contains(e.target) || open.contains(e.target)) return; const now = Date.now(); if (editing ? !editing.contains(e.target) : tool !== 'r' && now - left < 350) { e.preventDefault(); e.stopPropagation(); if (editing && now - since > 400) editing.blur(); } }, true);

/* drawing */
const at = (x, y) => { const sec = secs.find(s => { const r = s.getBoundingClientRect(); return y >= r.top && y <= r.bottom; }); if (!sec) return; let k = parts.get(sec)[0][0]; for (const [n, el] of parts.get(sec)) { const r = el.getBoundingClientRect(); if (r.height && r.top <= y + 4) k = n; } return [sec, k]; };
const noteAt = (x, y) => all('.ink p').reverse().find(n => { const r = n.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
const rub = (x, y) => { for (const el of all('.ink path, .ink p')) { const r = el.getBoundingClientRect(), m = 12; if (x < r.left - m || x > r.right + m || y < r.top - m || y > r.bottom + m) continue; const i = el.item; let hit = i.t === 'n';
    if (!hit) { const w = el.closest('.ink').getBoundingClientRect(), k = 1000 / w.width, px = (x - w.left) * k, py = (y - w.top) * k, d = i.t === 'b' ? [i.d[0], i.d[1], i.d[2], i.d[1], i.d[2], i.d[3], i.d[0], i.d[3], i.d[0], i.d[1]] : i.d, lim = (m * k) + i.w / 2; for (let n = 0; n < d.length && !hit; n += 2) { const [a, b] = [d[n], d[n + 1]], [c, e] = n + 2 < d.length ? [d[n + 2], d[n + 3]] : [a, b], L = (c - a) ** 2 + (e - b) ** 2, t = L ? Math.max(0, Math.min(1, ((px - a) * (c - a) + (py - b) * (e - b)) / L)) : 0; hit = Math.hypot(px - a - t * (c - a), py - b - t * (e - b)) < lim; } }
    if (hit) { const sec = el.closest('.f-sec'); if (!cur.was.has(sec)) cur.was.set(sec, JSON.stringify(data[sec.id])); data[sec.id] = data[sec.id].filter(z => z !== i); el.remove(); } } };
const fingers = new Map();
const rubbed = c => { c.was.forEach((was, sec) => { undo.push([sec, was, JSON.stringify(data[sec.id])]); redo = []; if (keep(sec)) say(SAVED); }); marks(); };
const drop = () => { const c = cur; if (!c?.touch) return; cur = null; if (c.was) rubbed(c); else if (c.move) draw(c.sec); else c.el?.remove(); };
pad.onpointerdown = e => { if (e.button) return; e.preventDefault(); const finger = e.pointerType === 'touch'; if (e.pointerType === 'pen') pen = true; if (finger) { fingers.set(e.pointerId, e.clientY); if (fingers.size > 1 || pen) { drop(); return; } } else if (cur) return;
  try { pad.setPointerCapture(e.pointerId); } catch { } const x = e.clientX, y = e.clientY;
  if (tool === 'e') { cur = { id: e.pointerId, touch: finger, was: new Map() }; rub(x, y); return; }
  if (tool === 't') { const n = noteAt(x, y); if (n) { cur = { id: e.pointerId, touch: finger, el: n, move: true, x, y, i: n.item, sec: n.closest('.f-sec'), d: [...n.item.d], a: n.parentNode }; return; } cur = { id: e.pointerId, touch: finger, x, y, tap: true }; return; }
  const p = at(x, y); if (!p) return; const a = spot(...p), k = 1000 / a.getBoundingClientRect().width, c = local(a, x, y), i = { k: p[1], t: tool, c: hue(), w: Math.round((tool === 'h' ? SIZE[size] * 4 : SIZE[size]) * k * 10) / 10, d: tool === 'a' || tool === 'b' ? [...c, ...c] : c };
  cur = { id: e.pointerId, touch: finger, sec: p[0], a, i, el: paint(p[0], i) }; };
pad.onpointermove = e => { if (fingers.has(e.pointerId)) { const was = fingers.get(e.pointerId); fingers.set(e.pointerId, e.clientY); if (fingers.size > 1 || pen) { scrollBy({ top: (was - e.clientY) / fingers.size, behavior: 'instant' }); return; } }
  if (!cur || cur.id !== e.pointerId) return; const evs = e.getCoalescedEvents?.() || []; const list = evs.length ? evs : [e];
  if (tool === 'e') { list.forEach(v => rub(v.clientX, v.clientY)); return; }
  if (cur.move) { if (!cur.far && Math.hypot(e.clientX - cur.x, e.clientY - cur.y) < 6) return; cur.far = true; const k = 1000 / cur.a.getBoundingClientRect().width; cur.to = [Math.round(Math.max(0, Math.min(1000 - 90 * k, cur.d[0] + (e.clientX - cur.x) * k))), Math.round(cur.d[1] + (e.clientY - cur.y) * k)]; cur.el.style.left = cur.to[0] / 10 + '%'; cur.el.style.marginTop = cur.to[1] / 10 + '%'; return; }
  if (!cur.i) return; const { i, a, el } = cur;
  for (const v of list) { const [x, y] = local(a, v.clientX, v.clientY); if (i.t === 'a' || i.t === 'b') { i.d[2] = x; i.d[3] = y; } else { const n = i.d.length; if (Math.hypot(x - i.d[n - 2], y - i.d[n - 1]) >= 2) i.d.push(x, y); } }
  cur.raf ||= requestAnimationFrame(() => { if (cur) cur.raf = 0; el.setAttribute('d', shape(i)); }); };
const up = e => { fingers.delete(e.pointerId); if (!cur || cur.id !== e.pointerId) return; const c = cur; cur = null; if (c.was) return rubbed(c); if (e.type === 'pointercancel') { if (c.move) draw(c.sec); else c.el?.remove(); return; }
  if (c.move) { if (c.to) { change(c.sec, () => { c.i.d = c.to; }); draw(c.sec); } else c.el.focus(); return; }
  if (c.tap) { const p = at(e.clientX, e.clientY); if (!p) return; const a = spot(...p), k = 1000 / a.getBoundingClientRect().width, d = local(a, e.clientX, e.clientY - 18), i = { k: p[1], t: 'n', c: hue(), w: size, d: [Math.round(Math.max(0, Math.min(d[0], 1000 - 120 * k))), d[1]], s: '' }; fresh.add(i); paint(p[0], i).focus(); return; }
  const i = c.i, d = i.d, n = d.length; if ((i.t === 'a' || i.t === 'b') && Math.hypot(d[2] - d[0], d[3] - d[1]) < 8) { c.el.remove(); return; }
  if (i.t === 'h' && n > 3) { const ys = d.filter((_, q) => q % 2), lo = Math.min(...ys), hi = Math.max(...ys); if (hi - lo < i.w * 1.2 && Math.abs(d[n - 2] - d[0]) > (hi - lo) * 2) { const y = Math.round((lo + hi) / 2); i.d = [d[0], y, d[n - 2], y]; } } /* an almost flat mark becomes straight */
  c.el.setAttribute('d', shape(i)); change(c.sec, () => { (data[c.sec.id] ??= []).push(i); }); };
pad.onpointerup = up; pad.onpointercancel = up;
addEventListener('resize', place);
document.addEventListener('keydown', e => { if (bar.hidden || e.target.closest('input,textarea,[contenteditable=true]')) return; const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? step(redo, undo, 2) : step(undo, redo, 1); } else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); step(redo, undo, 2); } else if (k === 'escape') tool === 'r' ? show(false) : pick('r'); });
for (const s of secs) { try { const v = JSON.parse(localStorage.getItem(KEY + s.id)); if (Array.isArray(v) && v.length) { data[s.id] = v.filter(i => i && Array.isArray(i.d) && COLOR[i.c]); draw(s); } } catch { } }
marks();
}
