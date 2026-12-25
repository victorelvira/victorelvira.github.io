// The front page opens with every sentence in one still block, and nothing moves until the reader says so: explore, or see it step by step.
// Whoever explores sees the block take the colours of the kings, part into messages and land on the drawing that is already there. Once per visit.
import { t } from './i18n.js?v=0.17.0';

const LAST = 3200, KEY = 'discursodelrey-opened';
const clamp = x => Math.max(0, Math.min(1, x)), ease = x => x * x * (3 - 2 * x), still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let night = null, city = null, canvas = null, card = null, all = null, frame = 0, guard = 0, running = false, onGo = null;

const fresh = () => { try { return !sessionStorage.getItem(KEY); } catch { return false; } };
const remember = () => { try { sessionStorage.setItem(KEY, '1'); } catch {} };
export const due = () => fresh() && !/[?&](light|year|page|view|q)=/.test(location.search);

// Where one message ends and the next begins inside a block that runs line after line. `place(line, n)` gives the box of a piece; `lying`: the lines are rows.
export function cuts(pen, starts, deep, place, lying) {
  pen.beginPath();
  for (const k of starts) {
    if (!k) continue; const q = Math.floor(k / deep), r = k % deep, [x, y, w, h] = place(q, r), [x0, y0] = place(q, 0), [x1, y1] = place(q, deep);
    if (lying) { pen.moveTo(x1, y); pen.lineTo(x, y); if (r) { pen.lineTo(x, y + h); pen.lineTo(x0, y + h); } }
    else { pen.moveTo(x, y1); pen.lineTo(x, y); if (r) { pen.lineTo(x + w, y); pen.lineTo(x + w, y0); } }
  }
  pen.stroke();
}
const rgb = (value, near) => { const i = document.createElement('i'); i.style.color = value; near.append(i); const out = getComputedStyle(i).color.match(/[\d.]+/g).slice(0, 3).map(Number); i.remove(); return out; };
const blend = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
function measure() {
  const o = city.getBoundingClientRect(), groups = [...city.querySelectorAll('[data-g]')].map(g => ({ color: rgb(getComputedStyle(g).getPropertyValue('--k'), night), list: [...g.querySelectorAll('.win')].map(r => { const b = r.getBoundingClientRect(); return [b.left - o.left, b.top - o.top, b.width, b.height]; }) }));
  const n = groups.reduce((s, g) => s + g.list.length, 0), deep = Math.ceil(n / groups.length), lying = groups[0].list.length > 1 && groups[0].list[1][0] > groups[0].list[0][0] + .1;   // a phone: a row per message
  const W = city.clientWidth, H = city.clientHeight, side = lying ? 0 : Math.min(H - 24, W * .5), left = Math.min(W * .64 - side / 2, W - side - 10), top = (H - side) / 2, cell = side / deep, wide = side / groups.length;      // a square on a wide screen, so that it does not tell yet that it is a line of years
  const place = lying ? (q, r) => { const [x, y, w, h] = groups[Math.min(q, groups.length - 1)].list[0]; return [x + r * w, y, w, h]; } : (q, r) => [left + q * wide, top + r * cell, wide, cell], starts = []; let k = 0;
  const pieces = groups.flatMap((g, i) => { starts.push(k); return g.list.map(to => ({ to, from: place(Math.floor(k / deep), k++ % deep), color: g.color, odd: i % 2, late: i / (groups.length - 1) })); });
  return { W, H, left, side, lying, deep, place, starts, pieces, grey: rgb('var(--n-soft)', night), back: rgb('var(--night)', night) };
}
function paint(f) {
  const { W, H, pieces, grey, back } = all, pen = canvas.getContext('2d'), apart = clamp((f - .3) / .1) * (1 - clamp((f - .6) / .05)), grain = 1 - apart * .85; pen.clearRect(0, 0, W, H);
  for (const p of pieces) {
    const go = ease(clamp((f - .6) / .4 * 1.5 - p.late * .5)), [x, y, w, h] = blend(p.from, p.to, go), tone = blend(blend(grey, p.color, clamp(f / .24 * 1.5 - p.late * .5)), back, p.odd * .3 * apart);
    pen.fillStyle = `rgb(${tone.map(Math.round).join(',')})`; pen.fillRect(x, y, Math.max(.4, w - Math.min(.9, w * .16) * grain), Math.max(.4, h - Math.min(.9, h * .16) * grain));
  }
  if (apart > 0) { const [, , w, h] = all.place(0, 0); pen.strokeStyle = `rgba(${back.join(',')},${apart})`; pen.lineWidth = Math.max(1.4, Math.min(3, Math.min(w, h) * .35)); cuts(pen, all.starts, all.deep, all.place, all.lying); }
}
function lay() {
  all = measure(); const dpr = Math.min(2, devicePixelRatio || 1); canvas.width = all.W * dpr; canvas.height = all.H * dpr; canvas.getContext('2d').scale(dpr, dpr);
  Object.assign(canvas.style, { left: `${city.offsetLeft}px`, top: `${city.offsetTop}px`, width: `${all.W}px`, height: `${all.H}px` }); paint(0);
}
export function open(section, go) {
  night = section.querySelector('.night'); city = section.querySelector('#city'); onGo = go; if (!city.querySelector('.win')) return; remember(); running = false;
  if (!still()) {
    canvas = document.createElement('canvas'); canvas.className = 'opening-block'; canvas.setAttribute('aria-hidden', 'true'); canvas.addEventListener('click', run);
    night.append(canvas); night.classList.add('opening'); lay();
  } else night.classList.add('choosing');
  card = document.createElement('div'); card.className = 'choose'; card.setAttribute('role', 'group'); card.setAttribute('aria-label', t('How do you want to go on?'));
  card.innerHTML = `<p>${city.querySelectorAll('.win').length} ${t('sentences')}</p><span>${canvas ? `${t('Each piece is a sentence.')} ` : ''}${t('How do you want to go on?')}</span><button type="button" data-choose="explore">${t('Explore on my own')}</button><button type="button" data-choose="go">${t('See the animation step by step')}</button>`;
  card.addEventListener('click', e => { const b = e.target.closest('[data-choose]'); if (!b) return; e.stopPropagation(); if (b.dataset.choose === 'go') { close(); onGo(); } else if (canvas) run(); else close(); });
  night.append(card); seat();
}
// Only when the reader asks for it: the colours, then the cuts, then every message to its place.
function run() {
  if (running) return; running = true; card?.remove(); card = null; let t0 = 0;
  const step = now => { if (!canvas?.isConnected) return; t0 ||= now; const f = clamp((now - t0) / LAST); paint(f); if (f < 1) frame = requestAnimationFrame(step); else close(); };
  frame = requestAnimationFrame(step); guard = setInterval(() => { if (!document.hidden) close(); }, LAST + 1500);      // if the frames do not come, the drawing does
}
// Beside the square on a wide screen; on a phone, over the lower part of what is on the screen.
function seat() {
  if (!card) return; const view = night.closest('.view').getBoundingClientRect(), c = city.getBoundingClientRect(), tall = card.offsetHeight, foot = Math.min(c.bottom, view.bottom) - c.top, beside = canvas && !all.lying;
  card.classList.toggle('beside', !!beside); card.style.left = beside ? `${city.offsetLeft + Math.max(0, (all.left - card.offsetWidth) / 2)}px` : '';
  card.style.top = `${city.offsetTop + (beside ? (all.H - card.offsetHeight) / 2 : foot - tall - 10)}px`;
}
// The drawing has been made again (another size).
export function redrawn() { if (running) close(); else { if (canvas) lay(); seat(); } }
// The drawing takes the place of the block at once, without fading in from nothing.
function uncover() { const svg = city?.querySelector('svg'); if (!night?.classList.contains('opening')) return; if (svg) svg.style.transition = 'none'; night.classList.remove('opening'); if (svg) { svg.getBoundingClientRect(); getComputedStyle(svg).opacity; svg.style.transition = ''; } }
export function close() { cancelAnimationFrame(frame); clearInterval(guard); canvas?.remove(); card?.remove(); canvas = card = null; running = false; uncover(); night?.classList.remove('choosing'); }
// Whoever goes straight to another button or to the search box has already chosen.
export const elsewhere = e => { if ((canvas || card) && !e.target.closest?.('.choose, .opening-block')) close(); };
