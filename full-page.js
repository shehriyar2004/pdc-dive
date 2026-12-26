/* ---------- the full notes page: contents, search, ticks, copy, print ---------- */
$$('.stack').forEach(t => { const h = [...t.rows[0].cells].map(c => c.textContent); [...t.tBodies[0].rows].forEach(r => [...r.cells].forEach((c, i) => c.dataset.l = i ? h[i] : (h[0] || ''))); });
$$('[data-lab]').forEach(el => LAB[el.dataset.lab](el)); Stage.scan();
const KEY = 'pdc-notes-done', secs = $$('.f-sec'), items = new Map($$('#fList li a').map(a => [a.hash.slice(1), a])), bands = $$('.band'), tops = $$('#top nav a');
let done = new Set(); try { done = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { }
const ticks = () => {
  secs.forEach(s => { const on = done.has(s.id), b = $('.f-tick', s); b.textContent = on ? 'Done' : 'Mark as done'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); items.get(s.id).classList.toggle('ok', on); });
  const n = secs.filter(s => done.has(s.id)).length; $('#fDone').innerHTML = `<b>${n} of ${secs.length}</b> sections done<i style="--w:${n / secs.length * 100}%"></i>`;
};
ticks();
const toc = $('#fToc'), openBtn = $('#fOpen'), menu = on => { toc.classList.toggle('open', on); openBtn.setAttribute('aria-expanded', on); };
openBtn.onclick = () => menu(!toc.classList.contains('open'));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && toc.classList.contains('open')) { menu(false); openBtn.focus(); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tick]'), c = e.target.closest('[data-copy]');
  if (t) { const id = t.dataset.tick; done.has(id) ? done.delete(id) : done.add(id); try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch { } ticks(); }
  if (c) navigator.clipboard?.writeText(c.nextElementSibling.textContent).then(() => { c.textContent = 'Copied'; setTimeout(() => c.textContent = 'Copy', 1500); });
  if (e.target.closest('#fToc a')) menu(false);
});
/* search every section and show the sentence around the word */
const text = secs.map(s => { const k = s.cloneNode(true); $$('.lab, .f-tick, [data-copy], h3, .f-src', k).forEach(x => x.remove()); return [s.id, $('h3', s).textContent, [...k.querySelectorAll('p, li, td, th, pre, summary, .f-box b')].map(x => x.textContent).join(' ').replace(/\s+/g, ' ')]; });
$('#fQ').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase(), box = $('#fHits'); box.hidden = q.length < 2; $('#fList').hidden = q.length >= 2; if (q.length < 2) return;
  const hit = text.map(([id, h, t]) => [id, h, t, h.toLowerCase().includes(q), t.toLowerCase().indexOf(q)]).filter(x => x[3] || x[4] >= 0).sort((a, b) => b[3] - a[3]);
  box.innerHTML = `<p>${hit.length ? `${hit.length} section${hit.length > 1 ? 's' : ''}` : 'Nothing found. Try a shorter word.'}</p>` + hit.map(([id, h, t, , i]) => `<a href="#${id}"><b>${esc(h)}</b>${i < 0 ? '' : `<span>${esc((i > 40 ? '...' : '') + t.slice(Math.max(0, i - 40), i))}<mark>${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length, i + 70))}...</span>`}</a>`).join('');
});
$('#fPrint').onclick = () => print();
let shut = []; addEventListener('beforeprint', () => { shut = $$('details:not([open])'); shut.forEach(d => d.open = true); }); addEventListener('afterprint', () => shut.forEach(d => d.open = false));
let tick = 0, cur = null;
const spy = () => {
  tick = 0; const y = 130; let now = null; for (const s of secs) if (s.getBoundingClientRect().top <= y) now = s.id; let b = null; for (const s of bands) if (s.getBoundingClientRect().top <= y) b = s.id;
  tops.forEach(a => a.classList.toggle('on', a.hash === '#' + b));
  $('#read').style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`;
  if (now === cur) return; items.get(cur)?.classList.remove('on'); cur = now; const a = items.get(cur); if (!a) return; a.classList.add('on');
  if (!$('#fList').hidden) toc.scrollTop = a.offsetTop - toc.clientHeight / 2;
};
addEventListener('scroll', () => { tick ||= requestAnimationFrame(spy); }, { passive: true }); spy();
