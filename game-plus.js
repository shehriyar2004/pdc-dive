/* Added to game.js by build.js: live typing, reactions, spelling repair, score graph, badges and more motion.
   The old show, dock, results, reveal, stats, buddies, partyScreen and partyDraw are kept under names that end in 0. */
S.hon = S.hon || []; if (!S.v2) { S.v2 = 1; S.set.typo = 'auto'; save(); }
RATE.splice(0, RATE.length, [0, 'Halka'], [130, 'Theek'], [230, 'Tite bs'], [340, 'Tite bht'], [460, 'Zabardast'], [580, 'Papa level']);
const still = () => S.set.low || matchMedia('(prefers-reduced-motion:reduce)').matches;
const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, m10 = s => num(s * 10) + ' m';
function countUp(e, to, f, ms = 900) { if (!e) return; if (still()) return void (e.textContent = f(to)); const t0 = performance.now(), go = t => { if (!e.isConnected) return; const k = Math.min(1, (t - t0) / ms); e.textContent = f(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }
function shout(t, tier) { if (still()) return; const e = document.createElement('div'); e.className = 'shout tc' + tier; e.setAttribute('aria-hidden', 'true'); e.textContent = t; root.append(e); setTimeout(() => e.remove(), 1300); if (tier >= 85) { stage.classList.add('quake'); setTimeout(() => stage.classList.remove('quake'), 600); } }

/* ---------- every screen ---------- */
function show(html, o = {}) {
  show0(html, o); clearInterval(G.live); const q = $('#qq'), inp = $('#ai');
  if (q) q.innerHTML = q.textContent.split(' ').map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join(' ');
  if (inp) inp.addEventListener('input', () => { bubbles(inp); });
}
function bubbles(inp) { const r = inp.getBoundingClientRect(), b = root.getBoundingClientRect(); oc.burst('#e9fcff', 4, Math.min(r.right - 20, r.left + 24 + inp.value.length * 10) / b.width, (r.top - 6) / b.height); }

/* ---------- menu: a line of live news ---------- */
const TIPS = ['Rare answers come from the paper, not the slide title.', 'A warp is always 32 threads.', 'The NameNode never calls a DataNode. It answers heartbeats.', 'Map output stays on the local disk.', 'Exam trick: write the rule, then one example.', 'A heartbeat comes every 3 seconds.'];
let news = {}; async function getNews() { if (!SRV) return; try { const [h, d] = await Promise.all([SRV.hello(), SRV.day(today())]); news = { on: h.online, n: d.players, avg: dayAvg(d), top: d.top[0] }; } catch (e) { } }
const dayAvg = d => !d.players ? 0 : d.avg ?? avgOf(d.hist.flatMap((c, i) => Array(c).fill(i * 70 + 35)));
function lines() { const h = S.hist.map(x => x.s), a = []; if (news.on > 1) a.push(`<b>${news.on}</b> people are online now.`); if (news.n) a.push(`<b>${news.n}</b> ${news.n === 1 ? 'diver has' : 'divers have'} finished today. Average: <b>${m10(news.avg)}</b>.`); if (news.top) a.push(`Today's deepest: <b>${esc(news.top.name)}</b>, ${m10(news.top.s)}.`); if (h.length) a.push(`Your average is <b>${m10(avgOf(h))}</b>. Your best is <b>${m10(Math.max(...h))}</b>.`); if (streak()) a.push(`Your streak: <b>${streak()}</b>. Keep it alive.`); return a.concat(shuffle(TIPS, Math.random).slice(0, 2)); }
function dock() {
  dock0(); const h2 = $('h2', stage); h2.insertAdjacentHTML('afterend', '<div class="live" aria-hidden="true"><i></i><span></span></div>'); const e = $('.live span', stage); let k = 0;
  const step = () => { const l = lines(); e.innerHTML = l[k++ % l.length]; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }; step(); getNews().then(() => { if (e.isConnected) { k = 0; step(); } }); G.live = setInterval(() => { if (!e.isConnected) return clearInterval(G.live); if (k % 6 === 5) getNews(); step(); }, 4200);
}

/* ---------- answers: repair spelling, then ask only when it is not clear ---------- */
function submit(raw) {
  const q = G.q; if (!q || q.done || q.pre > 0 || q.judge) return; const c = Match.check(q.p, raw), mode = S.set.typo; G.fix = '';
  if (c.kind === 'empty') return; if (c.kind === 'hit') return done(c.a, raw);
  if (c.kind === 'trap') return say(`<span><b>${esc(c.a.label)}?</b> ${esc(c.a.why)}</span>`, true);
  if ((c.kind === 'typo' || c.kind === 'near') && mode !== 'off') { if ((c.kind === 'typo' && mode === 'auto') || q.guess === c.a) { G.fix = raw; return done(c.a, raw); } q.guess = c.a; snd.click(); return say(`<span>Did you mean <b>${esc(c.a.label)}</b>? Press Enter again for yes.</span><button class="btn sm go" data-do="yes">Yes, dive</button><button class="btn sm" data-do="nope">No</button>`); }
  say(`<span>No ping back. Try again.</span>${claudeSample && !q.asked && raw.trim().length > 2 ? '<button class="btn sm" data-do="judge">Ask Claude to judge it</button>' : ''}`, true);
}
function reveal(e, p, T, cells) {
  reveal0(e, p, T, cells); const box = $('.rev', stage), r = S.run; if (G.fix && e.t) $('.ans', box).insertAdjacentHTML('afterend', `<p class="autofix">Auto-corrected from "${esc(G.fix.slice(0, 40))}"</p>`); G.fix = '';
  if (!e.t) return; let c = 0; for (let i = r.res.length; i-- && r.res[i].t >= 60;) c++; if (c > 1) $('.hd', box).insertAdjacentHTML('afterend', `<p class="combo">${c} rare answers in a row!</p>`);
  const pts = $('.pts', box), rest = pts.textContent.replace(/^\d+/, ''); countUp(pts, e.t, v => Math.round(v) + rest, 700); if (e.t >= 60) shout(T.name + '!', e.t);
}

/* ---------- the score graph ---------- */
let graphMode = 'all', everyDay = null;
async function getEvery() { if (!SRV || everyDay) return; try { const r = await fetch('/api/avg'); if (r.ok) everyDay = Object.fromEntries((await r.json()).map(([n, c, a]) => [n, { c, a }])); } catch (e) { } }
function graph(box) {
  const all = S.hist, h = all.filter(x => graphMode === 'all' || (graphMode === 'daily') === (x.m === 'daily')).slice(-40); if (!box?.isConnected) return;
  const tab = [['all', 'All dives'], ['daily', 'Daily'], ['other', 'Unlimited']].map(([k, t]) => `<button class="gchip ${graphMode === k ? 'on' : ''}" data-gm="${k}" aria-pressed="${graphMode === k}">${t}</button>`).join('');
  if (!h.length) { box.innerHTML = `<div class="gchips">${tab}</div><p>${all.length ? 'No dives of this kind yet.' : 'Finish one dive and your graph starts here.'}</p>`; return wire(); }
  const W = Math.max(270, box.clientWidth), H = 250, L = 46, R = 14, Tp = 16, B = 26, X = i => h.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (h.length - 1), Y = s => Tp + (700 - s) / 700 * (H - Tp - B), run = h.map((_, i) => avgOf(h.slice(0, i + 1).map(x => x.s))), avg = run[run.length - 1], path = a => 'M' + a.map((v, i) => X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L');
  const cls = h.map((x, i) => x.m === 'daily' && everyDay?.[x.n]?.c > 1 ? [X(i), Y(everyDay[x.n].a), everyDay[x.n].a] : null), has = cls.some(Boolean), last = h[h.length - 1].s, d = Math.round((last - avg) * 10);
  box.innerHTML = `<div class="gchips">${tab}</div><svg class="graph" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Score of your last ${h.length} dives. Average ${m10(avg)}.">${[0, 175, 350, 525, 700].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${L - 7}" y="${Y(v) + 5}" text-anchor="end">${v / 100 * 1 ? (v / 100).toFixed(2).replace(/\.?0+$/, '') + 'k' : '0'}</text>`).join('')}
  <path d="${path(h.map(x => x.s))}L${X(h.length - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z" class="ga"/><path d="${path(h.map(x => x.s))}" class="g1" pathLength="1"/><path d="${path(run)}" class="g2" pathLength="1"/>${cls.filter(Boolean).map(c => `<rect x="${c[0] - 5}" y="${c[1] - 5}" width="10" height="10" class="g3" transform="rotate(45 ${c[0]} ${c[1]})"/>`).join('')}
  ${h.map((x, i) => `<rect x="${X(i) - 5}" y="${Y(x.s) - 5}" width="10" height="10" class="gd ${i === h.length - 1 ? 'now' : ''}" style="--i:${i}"/>`).join('')}<line class="gc" y1="${Tp}" y2="${H - B}" x1="-9" x2="-9"/><text x="${L}" y="${H - 5}">oldest</text><text x="${W - R}" y="${H - 5}" text-anchor="end">newest</text></svg>
  <div class="key"><span class="k1">Each dive</span><span class="k2">Your average so far</span>${has ? '<span class="k3">Everyone that day</span>' : ''}</div><p class="gt" aria-live="polite"></p>`;
  const tip = $('.gt', box), base = `Average <b>${m10(avg)}</b> over ${h.length} ${h.length === 1 ? 'dive' : 'dives'}. ${h.length < 2 ? '' : d > 5 ? `Your last dive was <b>${num(d)} m deeper</b> than that.` : d < -5 ? `Your last dive was ${num(-d)} m above that.` : 'Your last dive was right on it.'}`; tip.innerHTML = base;
  const svg = $('svg', box), cur = $('.gc', box), at = e => { const x = e.clientX - svg.getBoundingClientRect().left; let i = 0; h.forEach((_, k) => { if (Math.abs(X(k) - x) < Math.abs(X(i) - x)) i = k; }); cur.setAttribute('x1', X(i)); cur.setAttribute('x2', X(i)); const v = h[i]; tip.innerHTML = `${v.m === 'daily' || v.m === 'arch' ? 'Dive #' + v.n : 'Unlimited'}, ${new Date(v.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: <b>${m10(v.s)}</b>, ${rating(v.s)}. Average then ${m10(run[i])}.${cls[i] ? ` Everyone: ${m10(cls[i][2])}.` : ''}`; };
  svg.addEventListener('pointermove', at); svg.addEventListener('pointerdown', at); svg.addEventListener('pointerleave', () => { cur.setAttribute('x1', -9); cur.setAttribute('x2', -9); tip.innerHTML = base; }); wire();
  function wire() { $$('[data-gm]', box).forEach(b => b.onclick = () => { graphMode = b.dataset.gm; snd.click(); graph(box); }); }
}
function putGraph(before, title) { before.insertAdjacentHTML('beforebegin', `<h3>${title}</h3><div class="gbox"></div>`); const b = before.previousElementSibling; graph(b); getEvery().then(() => everyDay && graph(b)); }
function stats() { stats0(); $$('.stat b', stage).forEach(b => { const n = +b.textContent.replace(/[^\d]/g, ''), m = / m$/.test(b.textContent) ? ' m' : ''; countUp(b, n, v => num(v) + m); }); putGraph($('.stat', stage).nextElementSibling, 'Average score'); const h = $$('h3', stage).find(x => /^Last \d+ dives/.test(x.textContent)); if (h) { h.nextElementSibling.remove(); h.remove(); } $('.panel', stage).insertAdjacentHTML('beforeend', honours()); Stage.scan(stage); }

/* ---------- results ---------- */
function results(rec, r, isNew) {
  results0(rec, r, isNew); const s = rec.s, o = S.hist.map(x => x.s), prev = isNew && r.mode !== 'pack' ? o.slice(0, -1) : o, a = avgOf(prev); countUp($('.res .m', stage), s * 10, v => num(v) + ' m', 1500);
  const d = s - a, chip = (t, v, c = '') => `<div class="${c}"><span>${t}</span><b>${v}</b></div>`; $('.prof', stage).insertAdjacentHTML('afterend', `<div class="cmp">${chip('Average per question', Math.round(avgOf(rec.res.map(x => x.t))) + ' points')}${prev.length ? chip('Your average', m10(a)) + chip('Against it', (d >= 0 ? '+' : '−') + m10(Math.abs(d)), d >= 0 ? 'up' : 'down') : ''}<div id="cAvg" hidden></div></div>`);
  if (r.mode !== 'pack') { const h = $$('h3', stage).find(x => x.textContent === 'Against your earlier dives'); if (h) putGraph(h, 'Average score'); if (isNew) { shout(rating(s) + '!', s >= 460 ? 100 : s >= 340 ? 60 : 30); if (s >= 340) [.2, .5, .8].forEach((x, i) => setTimeout(() => G.open && oc.burst(['#ffd257', '#6be8c5', '#ff7a59'][i], 60, x, .3), i * 260)); } }
}
function dayIn(x) { // called with the server's numbers for this dive
  const e = $('#cAvg'), a = dayAvg(x); if (e && x.players) { e.hidden = false; e.innerHTML = `<span>Everyone's average</span><b>${m10(a)}</b>`; }
  if (x.counts && x.players > 1) $$('.rows details', stage).forEach(d => { const p = byId(d.dataset.p), c = x.counts[d.dataset.p]; if (!p || !c || p.fn) return; const v = Object.entries(c).reduce((s, [l, k]) => s + (p.a.find(q => q.label === l)?.t || 0) * k, 0) / x.players; $('.t span', d).insertAdjacentHTML('beforeend', `<br>Everyone's average: ${Math.round(v)} points`); });
}

/* ---------- badges ---------- */
const HON = [['First splash', 'Finish a dive.', () => S.hist.length > 0], ['Regular', 'Finish 10 dives.', () => S.hist.length >= 10], ['Deep habit', 'Finish 50 dives.', () => S.hist.length >= 50], ['Three days', 'Reach a 3-day streak.', () => bestStreak() >= 3], ['Full week', 'Reach a 7-day streak.', () => bestStreak() >= 7], ['Whole month', 'Reach a 30-day streak.', () => bestStreak() >= 30], ['Tite', 'Give 10 Tite bht answers.', () => (S.tiers[60] || 0) >= 10], ['Paper reader', 'Give 10 Zabardast answers.', () => (S.tiers[85] || 0) >= 10], ['Papa', 'Give one Papa level answer.', () => (S.tiers[100] || 0) >= 1], ['Asli papa', 'Give 10 Papa level answers.', () => (S.tiers[100] || 0) >= 10], ['Clean run', 'Answer all seven in a daily dive.', () => Object.values(S.daily).some(d => d.res?.length === 7 && d.res.every(x => x.t))], ['No Halka', 'Finish a daily dive with 30 points or more each time.', () => Object.values(S.daily).some(d => d.res?.length === 7 && d.res.every(x => x.t >= 30))], ['4,000 m', 'Score 400 in one dive.', () => S.hist.some(h => h.s >= 400)], ['6,000 m', 'Score 600 in one dive.', () => S.hist.some(h => h.s >= 600)], ['Puffer tamer', 'Win a puffer party.', () => S.party >= 1], ['All topics', 'Play every topic.', () => ['hdfs', 'mr', 'gpu', 'cuda', 'mix'].every(k => S.topics[k])]];
const honours = () => { newHon(); return `<h3>Badges, ${S.hon.length} of ${HON.length}</h3><div class="hon">${HON.map(([n, d]) => `<div class="${S.hon.includes(n) ? 'on' : ''}"><b>${n}</b><span>${d}</span></div>`).join('')}</div>`; };
function newHon() { const g = HON.filter(h => !S.hon.includes(h[0]) && h[2]()).map(h => h[0]); if (g.length) { S.hon.push(...g); save(); } return g; }
function unlock() { const b = BUD.filter(b => !S.own.includes(b[0]) && b[3]()); b.forEach(x => S.own.push(x[0])); const t = [...b.map(x => 'New buddy: ' + x[1]), ...newHon().map(x => 'New badge: ' + x)]; if (t.length) { toast(t.slice(0, 3).join(' · ')); snd.win(); } }
function buddies() { buddies0(); $('.panel', stage).insertAdjacentHTML('beforeend', honours()); }

/* ---------- puffer party: live typing and reactions ---------- */
const RX = [['🔥', 'Zabardast!'], ['👑', 'Papa!'], ['👏', 'Tite bht!'], ['😂', 'Haha!'], ['😱', 'Oye!']];
function partyScreen() {
  partyScreen0(); $('#pm').insertAdjacentHTML('beforebegin', `<div class="rx" role="group" aria-label="Send a reaction">${RX.map(([e, t], i) => `<button data-rx="${i}" aria-label="${t}">${e}</button>`).join('')}</div>`);
  $('#pi').addEventListener('input', e => { if (!PT || !myTurn()) return; PT.guess = null; bubbles(e.target); tySend(e.target.value); }); $$('[data-rx]', stage).forEach(b => b.onclick = () => { const P = PT; if (!P?.st || performance.now() - (P.rxAt || -999) < 600) return; P.rxAt = performance.now(); const i = P.st.pl.findIndex(p => P.net ? p.id === P.net.me : p.k === 'me'); react(+b.dataset.rx, i); P.net?.room.presence({ em: { k: +b.dataset.rx, id: P.emN = (P.emN || 0) + 1 } }).catch(() => { }); if (!$('#pi').disabled) $('#pi').focus({ preventScroll: true }); });
}
function floatAt(i, html, cls = '') { const c = $$('#ring .pl')[i], r = $('#ring'); if (!r) return; const e = document.createElement('div'); e.className = 'fl ' + cls; e.innerHTML = html; e.style.left = c ? c.style.left : '50%'; e.style.top = c ? c.style.top : '50%'; r.append(e); setTimeout(() => e.remove(), 1700); }
const react = (k, i) => { if (RX[k]) { floatAt(i, `<b>${RX[k][0]}</b>${RX[k][1]}`); snd.click(); } };
/* what the player on turn has typed so far: shown on the card, and in the box of everybody who waits */
function showTy(t, bad) { const P = PT; if (!P?.st) return; P.ty = { n: P.st.n, t }; const c = $('#ring .pl.on'); if (!c) return; let e = $('.ty', c); if (!e) { e = document.createElement('em'); e.className = 'ty'; c.append(e); } e.textContent = t.slice(-16); e.classList.toggle('has', !!t); if (!myTurn()) { const i = $('#pi'); if (i) i.value = t; if (t && t !== P.tyOld) tone(700 + Math.random() * 120, .025, { v: .018 }); } P.tyOld = t; if (bad) { c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); } }
function tySend(t, bad) { const P = PT; if (!P?.st) return; showTy(t, false); if (!P.net) return; P.tyX = (P.tyX || 0) + (bad ? 1 : 0); P.tyW = { n: P.st.n, t: t.slice(0, 60), x: P.tyX }; if (P.tyT) return; const go = () => { P.tyT = 0; if (PT !== P || !P.tyW) return; P.net.room.presence({ ty: P.tyW }).catch(() => { }); P.tyW = null; P.tyT = setTimeout(go, 220); }; go(); }
function netSeen(vs) { const P = PT; if (!P?.st) return; P.seenE = P.seenE || {}; for (const v of vs) { if (v.sameTab) continue; const q = v.presence || {}, i = P.st.pl.findIndex(p => p.id === v.peer), id = +q.em?.id || 0; if (P.seenE[v.peer] === undefined) P.seenE[v.peer] = 0; if (id > P.seenE[v.peer]) { P.seenE[v.peer] = id; react(+q.em.k, i); } const y = q.ty; if (y && i === P.st.turn && P.st.ph === 'play' && y.n === P.st.n) { const x = +y.x || 0, bad = P.xs?.[v.peer] !== undefined && x > P.xs[v.peer]; (P.xs = P.xs || {})[v.peer] = x; const t = String(y.t || '').slice(0, 60); if (bad || P.ty?.n !== y.n || P.ty.t !== t) showTy(t, bad); } } }
function partyDraw() {
  partyDraw0(); const P = PT; if (!P?.st || !$('#ring')) return; const s = P.st, p = byId(s.pid); if (!myTurn()) $('#pi').value = P.ty?.n === s.n ? P.ty.t : ''; if (P.ty?.n === s.n && P.ty.t) showTy(P.ty.t);
  const k = s.pid + s.used.length; if (P.uK !== undefined && P.uK !== k && P.uP === s.pid && s.used.length > P.uL) { const a = p.a[s.used[s.used.length - 1]]; if (a) { floatAt(P.uT, `${tierOf(a.t).name}<b>+${a.t}</b>`, 'pt tc' + a.t); if (a.t >= 85) shout(tierOf(a.t).name + '!', a.t); } } P.uK = k; P.uP = s.pid; P.uL = s.used.length; P.uT = s.turn;
}
function partySubmit(raw) {
  if (!PT || !myTurn()) return; const s = PT.st, p = byId(s.pid), c = Match.check(p, raw), bad = t => { $('#pm').innerHTML = `<span>${t}</span>`; $('#pf').classList.remove('no'); void $('#pf').offsetWidth; $('#pf').classList.add('no'); snd.no(); $('#pi').select(); tySend(raw, true); };
  if (c.kind === 'empty') return; if (c.kind === 'trap') return bad(`<b>${esc(c.a.label)}?</b> ${esc(c.a.why)}`); if (c.kind === 'miss' || (S.set.typo === 'off' && c.kind !== 'hit')) return bad('No ping back. Try again.');
  const i = p.a.indexOf(c.a); if (s.used.includes(i)) return bad(`<b>${esc(c.a.label)}</b> was already said.`); if (c.kind === 'near' && PT.guess !== c.a) { PT.guess = c.a; $('#pm').innerHTML = `<span>Did you mean <b>${esc(c.a.label)}</b>? Press Enter again for yes.</span>`; return snd.click(); }
  if (c.kind !== 'hit') toast('Auto-corrected to ' + c.a.label); PT.guess = null; $('#pi').value = ''; if (PT.host) accept(i); else { PT.net.room.presence({ a: { n: s.n, i } }).catch(() => { }); $('#pm').innerHTML = '<span>Sent.</span>'; }
}
function botType(b) {
  const P = PT, s = P.st; if (P.plan?.n !== s.n) { const p = byId(s.pid), free = p.a.map((a, i) => i).filter(i => !s.used.includes(i)), w = free.map(i => 1 / (p.a[i].t ** (1.5 - b.sk * .7))); let r = Math.random() * w.reduce((a, c) => a + c, 0), k = 0; while (k < w.length - 1 && (r -= w[k]) > 0) k++; const stuck = Math.random() < .24 / b.sk; P.plan = { n: s.n, i: stuck ? -1 : free[k], t: stuck ? ['ummm', 'yaar…', 'wait wait', 'hdf… no'][Math.floor(Math.random() * 4)] : p.a[free[k]].label.slice(0, 40) }; }
  const T = Math.min(1.5, .35 + P.plan.t.length * .07), t = P.plan.t.slice(0, Math.max(0, Math.ceil((1 - P.bot / T) * P.plan.t.length))); if (P.bot < T && t !== P.ty?.t) showTy(t);
}
function botAnswer(b) { const P = PT, i = P.plan?.i; P.plan = null; if (i === undefined || i < 0) { P.bot = 1.8 + Math.random() * 1.6; P.st.msg = `${b.name} is stuck.`; showTy('', true); return push(); } accept(i); if (Math.random() < .16 && PT) react([3, 4][Math.floor(Math.random() * 2)], Math.floor(Math.random() * PT.st.pl.length)); }

/* ---------- the notes page: reading bar, sections that slide in, live line ---------- */
{ const bar = document.createElement('div'); bar.id = 'read'; $('#top').append(bar); const f = () => bar.style.transform = `scaleX(${Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`; addEventListener('scroll', f, { passive: true }); f();
  if (!still() && 'IntersectionObserver' in window) { const io = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }); $$('#surface article').forEach(a => { if (a.getBoundingClientRect().top > innerHeight) { a.classList.add('wait'); io.observe(a); } }); }
  if (SRV) getNews().then(() => { const e = $('#heroLine'); if (e && news.n) e.insertAdjacentHTML('afterend', `<p class="tiny" id="heroLive">${news.n} ${news.n === 1 ? 'diver' : 'divers'} today, average ${m10(news.avg)}.</p>`); }); }
