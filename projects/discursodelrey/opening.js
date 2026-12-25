// The front page opens with every sentence in one grey block that parts into the messages, and lands on the drawing that is already there.
// Then the reader chooses: explore, or go on with the animation. Once per visit; any other button or a tap on the block skips it.
import { t } from './i18n.js?v=0.16.0';

const HOLD = 800, OPEN = 2200, KEY = 'discursodelrey-opened';
const clamp = x => Math.max(0, Math.min(1, x)), ease = x => x * x * (3 - 2 * x), still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let night = null, city = null, canvas = null, card = null, frame = 0, guard = 0, onGo = null;

const fresh = () => { try { return !sessionStorage.getItem(KEY); } catch { return false; } };
const remember = () => { try { sessionStorage.setItem(KEY, '1'); } catch {} };
export const due = () => fresh() && !/[?&](light|year|page|view|q)=/.test(location.search);

const rgb = (value, near) => { const i = document.createElement('i'); i.style.color = value; near.append(i); const out = getComputedStyle(i).color.match(/[\d.]+/g).slice(0, 3).map(Number); i.remove(); return out; };
function pieces() {
  const o = city.getBoundingClientRect(), groups = [...city.querySelectorAll('[data-g]')].map(g => ({ color: rgb(getComputedStyle(g).getPropertyValue('--k'), night), list: [...g.querySelectorAll('.win')].map(r => { const b = r.getBoundingClientRect(); return [b.left - o.left, b.top - o.top, b.width, b.height]; }) }));
  const n = groups.reduce((s, g) => s + g.list.length, 0), deep = Math.ceil(n / groups.length), lying = groups[0].list.length > 1 && groups[0].list[1][0] > groups[0].list[0][0] + .1;   // a phone: a row per message
  const square = lying ? 0 : Math.min(city.clientHeight - 30, city.clientWidth * .6), cell = square / deep, wide = square / groups.length, left = (city.clientWidth - square) / 2;      // a square on a wide screen, so that it does not tell yet that it is a line of years
  const floor = Math.max(...groups.flatMap(g => g.list.map(r => r[1] + r[3]))); let k = 0;
  return groups.flatMap((g, i) => g.list.map(to => {
    const q = Math.floor(k / deep), r = k % deep, last = Math.min(deep, n - q * deep), [x, y, w, h] = groups[q].list[0]; k++;
    return { to, from: lying ? [x + r * w, y, w, h] : [left + q * wide, floor - (last - r) * cell, wide, cell], color: g.color, late: i / (groups.length - 1) };
  }));
}
export function open(section, go) {
  night = section.querySelector('.night'); city = section.querySelector('#city'); onGo = go; remember();
  if (still() || !city.querySelector('.win')) return choose();
  const W = city.clientWidth, H = city.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), all = pieces(), grey = rgb('var(--n-soft)', night);
  canvas = document.createElement('canvas'); canvas.className = 'opening-block'; canvas.width = W * dpr; canvas.height = H * dpr; canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { left: `${city.offsetLeft}px`, top: `${city.offsetTop}px`, width: `${W}px`, height: `${H}px` });
  canvas.addEventListener('click', choose); night.append(canvas); night.classList.add('opening');
  const pen = canvas.getContext('2d'); pen.scale(dpr, dpr); let t0 = 0;
  const draw = now => {
    if (!canvas?.isConnected) return; t0 ||= now; const f = clamp((now - t0 - HOLD) / OPEN); pen.clearRect(0, 0, W, H);
    for (const p of all) {
      const go = ease(clamp(f * 1.5 - p.late * .5)), [x, y, w, h] = p.from.map((v, i) => v + (p.to[i] - v) * go);
      pen.fillStyle = `rgb(${grey.map((v, i) => Math.round(v + (p.color[i] - v) * go)).join(',')})`; pen.fillRect(x, y, Math.max(.4, w - Math.min(.9, w * .16)), Math.max(.4, h - Math.min(.9, h * .16)));
    }
    if (f < 1) frame = requestAnimationFrame(draw); else choose();
  };
  frame = requestAnimationFrame(draw);
  guard = setInterval(() => { if (!document.hidden) choose(); }, HOLD + OPEN + 1500);      // if the frames do not come, the choice does
}
// The drawing takes the place of the block at once, without fading in from nothing.
function uncover() { const svg = city?.querySelector('svg'); if (!night?.classList.contains('opening')) return; if (svg) svg.style.transition = 'none'; night.classList.remove('opening'); if (svg) { svg.getBoundingClientRect(); getComputedStyle(svg).opacity; svg.style.transition = ''; } }
function choose() {
  cancelAnimationFrame(frame); clearInterval(guard); canvas?.remove(); canvas = null; if (card) return;
  uncover(); night.classList.add('choosing');
  card = document.createElement('div'); card.className = 'choose'; card.setAttribute('role', 'group'); card.setAttribute('aria-label', t('How do you want to go on?'));
  card.innerHTML = `<p>${t('How do you want to go on?')}</p><button type="button" data-choose="explore">${t('Explore on my own')}</button><button type="button" data-choose="go">▶ ${t('Go on with the animation')}</button>`;
  card.addEventListener('click', e => { const b = e.target.closest('[data-choose]'); if (!b) return; e.stopPropagation(); const go = b.dataset.choose === 'go'; close(); if (go) onGo(); });
  night.append(card); seat();
}
// Over the part of the drawing that is on the screen.
export function seat() {
  if (!card) return; const view = night.closest('.view').getBoundingClientRect(), c = city.getBoundingClientRect(), tall = card.offsetHeight, foot = Math.min(c.bottom, view.bottom) - c.top;
  card.style.top = `${city.offsetTop + Math.min((foot - tall) / 2, foot - tall - 10)}px`;
}
// The drawing has been made again (another size): the block no longer fits, the choice does.
export function redrawn() { if (canvas) choose(); else seat(); }
export function close() { cancelAnimationFrame(frame); clearInterval(guard); canvas?.remove(); card?.remove(); canvas = card = null; uncover(); night?.classList.remove('choosing'); }
// Whoever goes straight to another button or to the search box has already chosen.
export const elsewhere = e => { if ((canvas || card) && !e.target.closest?.('.choose, .opening-block')) close(); };
