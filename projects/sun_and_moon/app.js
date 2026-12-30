// Sun and Moon: state, the panorama, the map, the year, the inverse search and the address bar.
import './tips.js?v=0.12.0';
import { track } from './counts.js?v=0.12.0';
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.12.0';
import { phase, mod, RAD } from './astro.mjs?v=0.12.0';
import { MIN, angleDiff, skyline, facing, skyAt, search, spans, inSpan, spread } from './events.mjs?v=0.12.0';
import { zoneAt, known, deviceZone } from './zone.mjs?v=0.12.0';
import { openHouse, redrawHouse } from './house.js?v=0.12.0';
import { direction, compass, follow, quarter } from './tilt.mjs?v=0.12.0';
import { focal, project, unproject, level, pinch, snap, candidates } from './camera.mjs?v=0.12.0';
import { paint, names } from './scene.mjs?v=0.12.0';
import { horizon, mosaic, destination, towards, angleTo, mx, my, invLat } from './terrain.js?v=0.12.0';

const DATA_V = '0.12.0', BUILD_AT = '2026-12-30 15:48';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

// Names of places are data: the same in every language.
const PLACES = [
  { name: 'Laredo', lat: 43.4145, lon: -3.4235, tz: 'Europe/Madrid' },
  { name: 'Santander, La Magdalena', lat: 43.4690, lon: -3.7660, tz: 'Europe/Madrid' },
  { name: 'San Vicente de la Barquera', lat: 43.3890, lon: -4.3900, tz: 'Europe/Madrid' },
  { name: 'Vigo, Samil (Illas Cíes)', lat: 42.2100, lon: -8.7765, tz: 'Europe/Madrid' }];
const SEA = '#2f86b8', LAND = '#c8641b', SUN = '#f2a900', MOON = '#8f9fe0', TARGET = '#d0217a', INK = '#241a12';
const REACH = 150000, NEAR = 40;      // metres: how far the terrain is read, and from where

const $ = id => document.getElementById(id);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
const S = { ...PLACES[0], eyes: 2, date: '', minute: 0, az: 270, fov: 100, alt: 9, H: null, sky: null, ev: null, year: null, all: null,
  target: null, body: 'sun', margin: 1, full: false, side: 'set', tap: 'point', base: 'streets', light: 'auto', near: false, last: 1439, cmp: null };

/* ---------- local time, numbers and names ---------- */
const clocks = {};
function parts(ms) {
  const f = clocks[S.tz] ||= new Intl.DateTimeFormat('en-CA', { timeZone: S.tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const o = {}; for (const p of f.formatToParts(ms)) o[p.type] = p.value; return o;
}
const offset = ms => { const o = parts(ms); return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - Math.floor(ms / 1000) * 1000; };
function dayStart(date) { const g = Date.parse(date + 'T00:00Z'); return g - offset(g - offset(g)); }
const addDays = (date, n) => new Date(Date.parse(date + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
const hhmm = ms => { const o = parts(ms + 30000); return `${o.hour}:${o.minute}`; };
const dateOf = ms => { const o = parts(ms); return `${o.year}-${o.month}-${o.day}`; };
const today = () => dateOf(Date.now());
const human = (date, options) => new Date(date + 'T00:00Z').toLocaleDateString(lang, { timeZone: 'UTC', day: 'numeric', month: 'short', ...options });
const num = (x, digits = 1) => x.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const km = d => d < 1000 ? `${Math.round(d / 10) * 10} m` : `${num(d / 1000, d < 1e4 ? 1 : 0)} km`;
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const point = az => { const p = POINTS[Math.round(az / 22.5) % 16]; return lang === 'es' ? p.replaceAll('W', 'O') : p; };
const now = () => S.d0 + S.minute * MIN;

/* ---------- the day ---------- */
const EDGE = 360;                     // minutes of the day before and of the next that the slider shows
function track24(body, a, b) { const r = []; for (let x = a; x <= b; x += 4 * MIN) { const p = S.sky.pos(body, x); r.push([p.az, p.app, x]); } return r; }
function computeDay() {
  S.d0 = dayStart(S.date); S.d1 = dayStart(addDays(S.date, 1));
  S.last = Math.round((S.d1 - S.d0) / MIN) - 1; S.minute = Math.max(0, Math.min(S.minute, S.last)); $('time').min = -EDGE; $('time').max = S.last + EDGE;   // the slider reaches into both neighbours
  for (const [id, n] of [['day-before', -1], ['day-after', 1]]) $(id).textContent = n < 0 ? '‹ ' + human(addDays(S.date, n)) : human(addDays(S.date, n)) + ' ›';
  $('day-now').textContent = human(S.date, { weekday: 'long' });
  S.sky = skyAt(S.lat, S.lon, S.H);
  const y = S.date.slice(0, 4), solstice = d => { const x = dayStart(y + d); return track24('sun', x, x + 864e5); };
  S.paths = { sun: track24('sun', S.d0, S.d1), moon: track24('moon', S.d0, S.d1), more: ['sun', 'moon'].flatMap(b => [track24(b, S.d0 - EDGE * MIN, S.d0), track24(b, S.d1, S.d1 + EDGE * MIN)]), solstices: [solstice('-06-21'), solstice('-12-21')] };
  S.ev = S.H ? { sun: S.sky.day('sun', S.d0, S.d1, MIN), moon: S.sky.day('moon', S.d0, S.d1, MIN) } : null;
  computeCompare(); drawCards(); draw();
}

// What stands above the map changes height with every new point: whoever is looking at the map must not see it jump.
function still(paint) {
  const top = () => $('map').getBoundingClientRect().top, seen = $('pano').getBoundingClientRect().bottom < 0, before = top();
  paint(); if (seen) scrollBy(0, top() - before);
}
const drawCards = () => still(drawCardsNow), drawSearch = () => still(drawSearchNow);

/* ---------- the four cards ---------- */
function card(title, x, flat, none) {
  if (!x) return `<div class="card"><h3>${title}</h3><b>·</b><p>${none}</p></div>`;
  const diff = flat ? Math.round((x.t - flat) / MIN) : 0;
  const where = x.sea ? t('Over the open <strong>sea</strong>, no land in front.') : fill(t('Behind the <strong>terrain</strong>: land {d} away, {h} m high.'), { d: km(x.d), h: Math.round(x.height) });
  const gap = { n: Math.abs(diff), at: flat ? hhmm(flat) : '' };
  const versus = !flat ? '' : diff === 0 ? t('Same time as with a flat horizon.') : diff < 0 ? fill(t('{n} min before a flat horizon ({at}).'), gap) : fill(t('{n} min after a flat horizon ({at}).'), gap);
  return `<div class="card"><h3>${title}</h3><b>${hhmm(x.t)}</b><p>${fill(t('Bearing {az}° ({p}), {alt}° high.'), { az: num(x.az), p: point(x.az), alt: num(x.alt) })}</p><p>${where}</p><p>${versus}</p></div>`;
}
const MOONS = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
function drawCardsNow() {
  showRelief();
  if (!S.ev) { $('cards').innerHTML = ''; return; }
  const { sun, moon } = S.ev, f = phase(S.d0 + 432e5);
  const name = f.frac < .03 ? t('new') : f.frac > .97 ? t('full') : f.elong < 180 ? t('waxing') : t('waning');
  $('cards').innerHTML = card(t('Sunrise'), sun.rise, sun.riseFlat, t('It does not appear today.')) + card(t('Sunset'), sun.set, sun.setFlat, t('It does not hide today.'))
    + card(`${MOONS[(Math.round(f.elong / 45) % 8 * (S.lat < 0 ? -1 : 1) + 8) % 8]} ${t('Moonrise')} · ${name}, ${Math.round(f.frac * 100)} %`, moon.rise, moon.riseFlat, t('It does not appear today.')) + card(t('Moonset'), moon.set, moon.setFlat, t('It does not hide today.'));
  const between = sun.others.map(x => fill(x.rises ? t('back at {at}') : t('hidden at {at}'), { at: hhmm(x.t) }));
  if (between.length) $('cards').insertAdjacentHTML('beforeend', `<div class="card"><h3>${t('The sun, in between')}</h3><p>${t('The terrain covers it for a while:')} ${between.join(', ')}.</p></div>`);
}

/* ---------- canvases ---------- */
const FONT = 'Inter, system-ui, sans-serif';
function prepare(id) {
  const c = $(id), r = window.devicePixelRatio || 1, W = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(W * r) || c.height !== Math.round(h * r)) { c.width = Math.round(W * r); c.height = Math.round(h * r); }
  const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, h); return [g, W, h];
}
// Sun altitude, colour at the top of the sky, colour at the horizon.
const SKY = [[-18, [9, 13, 32], [16, 22, 46]], [-9, [18, 28, 66], [52, 62, 104]], [-4, [40, 62, 118], [188, 132, 118]], [0, [84, 122, 176], [246, 176, 108]], [7, [98, 154, 212], [222, 226, 222]], [20, [84, 150, 218], [196, 222, 240]]];
function skyColours(a) {
  let i = 0; while (i < SKY.length - 2 && a > SKY[i + 1][0]) i++;
  const p = SKY[i], q = SKY[i + 1], u = Math.max(0, Math.min(1, (a - p[0]) / (q[0] - p[0])));
  return [1, 2].map(k => `rgb(${p[k].map((v, j) => Math.round(v + (q[k][j] - v) * u))})`);
}
const lens = (W, h) => { const ppd = W / S.fov; return { ppd, X: az => W / 2 + angleDiff(az, S.az) * ppd, Y: a => h / 2 - (a - S.alt) * ppd, at(az, alt) { return [this.X(az), this.Y(alt)]; } }; };
function line(g, W, v, pts) {
  g.beginPath(); let last = null;
  for (const p of pts) { const q = v.at(p[0], p[1]); if (!q) { last = null; continue; } const [x, y] = q; if (last === null || Math.abs(x - last) > W * .7) g.moveTo(x, y); else g.lineTo(x, y); last = x; }
}
function outline(g, W, h, v, H = S.H) {
  g.beginPath(); g.moveTo(-2, h + 2);
  for (let x = -2; x <= W + 2; x++) g.lineTo(x, v.Y(skyline(H, S.az + (x - W / 2) / v.ppd)));
  g.lineTo(W + 2, h + 2); g.closePath();
}
function drawMoon(g, x, y, r, ms, p) {
  const s = S.sky.pos('sun', ms), f = phase(ms), da = (s.az - p.az) * RAD, a1 = p.alt * RAD, a2 = s.alt * RAD;
  const turn = Math.atan2(-(Math.sin(a2) * Math.cos(a1) - Math.cos(a2) * Math.sin(a1) * Math.cos(da)), Math.cos(a2) * Math.sin(da));
  g.save(); g.translate(x, y); g.rotate(turn);
  g.fillStyle = '#20263a'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.fillStyle = '#fbf8ea'; g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  g.ellipse(0, 0, r * Math.abs(2 * f.frac - 1), r, 0, Math.PI / 2, 1.5 * Math.PI, f.frac < .5); g.fill();
  g.beginPath(); g.arc(0, 0, r + 1.5, 0, 7); g.lineWidth = 1.5; g.strokeStyle = '#eef0fb'; g.stroke(); g.beginPath(); g.arc(0, 0, r + 2.8, 0, 7); g.lineWidth = 1; g.strokeStyle = 'rgba(20,26,50,.55)'; g.stroke();   // the ring shows a new moon too
  g.restore();
}
// Larger than they are, or they would be dots: the centre is exact, and the white core of the sun is its real size.
const ICON = 14;
function drawSun(g, x, y, r) {
  const R = Math.max(ICON, r); g.save(); g.translate(x, y); g.lineCap = 'round';
  for (const [w, c] of [[4.5, 'rgba(110,60,0,.45)'], [2.5, '#ffc61a']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (let a = 0; a < 8; a++) { const q = a * Math.PI / 4; g.moveTo(Math.cos(q) * (R + 4), Math.sin(q) * (R + 4)); g.lineTo(Math.cos(q) * (R + 9), Math.sin(q) * (R + 9)); } g.stroke(); }
  g.fillStyle = '#ffd338'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#b86e00'; g.stroke();
  g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
}
// The skyline where the sun, or the moon if it is the one searched, rises and sets through the year.
function drawSpans(g, W, v) {
  const s = S.all?.spans[S.body]; if (!s) return; g.save(); g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = S.body === 'moon' ? MOON : SUN; g.globalAlpha = .85; g.beginPath();
  let on = false; for (let x = 0; x <= W; x += 2) { const az = mod(S.az + (x - W / 2) / v.ppd, 360), y = v.Y(skyline(S.H, az)) + 2; if (inSpan(s.rise, az) || inSpan(s.set, az)) { on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } else on = false; }
  g.stroke(); g.restore();
}
// Houses and trees close by: what they cover, not what they look like.
function drawThings(g, W, v) {
  const H = S.H; g.beginPath();
  for (let x = 0; x < W; x++) { const i = Math.round(mod(S.az + (x - W / 2) / v.ppd, 360) / 360 * H.N) % H.N; if (H.wall[i] > -90) { const y = v.Y(H.wall[i]); g.rect(x, y, 1.02, v.Y(H.foot[i]) - y); } }
  g.fillStyle = 'rgba(58,62,78,.72)'; g.fill();
}
// Names stand over the skyline, the ones that matter most first; one that does not fit is left out.
function drawNames(g, W, v) {
  const boxes = [], most = Math.max(4, W / 95); g.font = `600 12px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round';
  for (const n of S.H.names || []) {
    if (boxes.length >= most) break;
    const x = v.X(n.az), foot = v.Y(n.alt); if (x < 0 || x > W || foot < 40) continue;
    const text = n.tags['name:' + lang] || n.tags.name, half = g.measureText(text).width / 2 + 5; if (x - half < 0 || x + half > W) continue;
    let roof = foot; for (let k = -half; k <= half; k += 6) roof = Math.min(roof, v.Y(skyline(S.H, S.az + (x + k - W / 2) / v.ppd)));
    let y = null; for (let k = 0; k < 3 && y === null; k++) { const b = roof - 20 - k * 17; if (b < 16) break; if (!boxes.some(o => Math.abs(o.x - x) < o.half + half && Math.abs(o.y - b) < 16) && !boxes.some(o => Math.abs(o.x - x) < half && o.y < b)) y = b; }
    if (y === null) continue; boxes.push({ x, y, half, text });
    g.lineWidth = 3; g.strokeStyle = 'rgba(15,22,30,.45)'; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x, foot); g.stroke(); g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, foot, 2.5, 0, 7); g.fill();
  }
  g.lineWidth = 3.5; g.strokeStyle = 'rgba(15,22,30,.85)'; for (const o of boxes) { g.strokeText(o.text, o.x, o.y); g.fillText(o.text, o.x, o.y); }
  g.font = `11px ${FONT}`;
}
// The drawn panorama: sky, land from the aerial photos, and the lines over both.
function drawScene(g, W, h, v, { s, light, paths, bodies }) {
  paths(); g.font = `11px ${FONT}`; g.textAlign = 'center';
  if (!S.cmp) for (const [body, colour] of [['sun', SUN], ['moon', MOON]]) for (let x = S.d0; x < S.d1; x += 60 * MIN) {
    const p = S.sky.pos(body, x), px = v.X(p.az), py = v.Y(p.app); if (px < 0 || px > W || (S.H && p.app < skyline(S.H, p.az))) continue;
    g.fillStyle = colour; g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill(); g.fillStyle = light > -4 ? INK : '#e8ecf5'; g.fillText(parts(x).hour + 'h', px, py - 7);
  }
  const xs = v.X(s.az), ys = v.Y(s.app), rs = Math.max(ICON, s.r * v.ppd);
  if (!S.cmp && s.app > -3 && light > -4) { const glow = g.createRadialGradient(xs, ys, rs, xs, ys, rs * 7 + 25); glow.addColorStop(0, 'rgba(255,236,170,.85)'); glow.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, h); }
  bodies();
  if (S.H) {
    const H = S.H, w = 360 * v.ppd, x0 = W / 2 - mod(S.az, 360) * v.ppd;
    g.save(); outline(g, W, h, v, H.open); g.fillStyle = `rgb(${H.near})`; g.fill(); g.clip();
    for (const k of [-1, 0, 1]) g.drawImage(H.tex, x0 + k * w - v.ppd * .025, v.Y(H.topEdge), w, (H.topEdge - H.bottom) * v.ppd);
    g.fillStyle = `rgba(8,12,30,${Math.max(0, Math.min(.78, (6 - light) / 18))})`; g.fillRect(0, 0, W, h);
    g.globalAlpha = .28; paths(); g.globalAlpha = .45; bodies(); g.restore();   // under the ground, faint: where they are now
    if (S.near) drawThings(g, W, v);
    outline(g, W, h, v, H.open); g.strokeStyle = 'rgba(15,22,30,.55)'; g.lineWidth = 1; g.stroke();
    if (!S.cmp) { drawSpans(g, W, v); drawNames(g, W, v); }
    if (!S.cmp) for (const [body, colour] of [['sun', SUN], ['moon', MOON]]) for (const side of ['rise', 'set']) {
      const x = S.ev?.[body][side]; if (!x) continue; const px = v.X(x.az), py = v.Y(skyline(H, x.az)); if (px < 0 || px > W) continue;
      g.fillStyle = colour; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(px, py); g.lineTo(px - 6, py + 11); g.lineTo(px + 6, py + 11); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.fillText(hhmm(x.t), px, py + 24);
    }
    if (S.target) {
      const x = v.X(S.target.az), y = v.Y(skyline(H, S.target.az)), half = S.margin * v.ppd;
      g.fillStyle = 'rgba(208,33,122,.16)'; g.fillRect(x - half, 0, 2 * half, h); g.strokeStyle = TARGET; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke();
      g.fillStyle = TARGET; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke();
    }
  }
  g.fillStyle = 'rgba(15,22,30,.6)'; g.fillRect(0, h - 20, W, 20); g.fillStyle = '#fff';
  const step = [1, 2, 5, 10, 15, 30, 45].find(p => p * v.ppd > 46) || 90;
  for (let a = Math.ceil((S.az - S.fov / 2) / step) * step; a < S.az + S.fov / 2; a += step) { const b = mod(a, 360); g.fillText(b % 22.5 === 0 ? `${point(b)} ${b}°` : b + '°', W / 2 + (a - S.az) * v.ppd, h - 6); }
}
/* Over the camera: the lines alone, in the perspective of its lens. The canvas is turned so the horizon is level. */
const sight = () => { const e = $('eye'), c = $('pano'); return { az: S.az, alt: S.alt, f: focal(c.clientWidth, c.clientHeight, e.videoWidth, e.videoHeight, S.lens) }; };
function tag(g, text, x, y, colour = '#fff') { g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(15,22,30,.85)'; g.strokeText(text, x, y); g.fillStyle = colour; g.fillText(text, x, y); }
function drawOver(g, W, h, v, paths, bodies) {
  const R = Math.hypot(W, h) / 2, inside = p => p && Math.abs(p[0]) < R && Math.abs(p[1]) < R, H = S.H, edge = [];
  if (H) for (let a = -80; a <= 80; a += .2) { const p = v.at(S.az + a, skyline(H, S.az + a)); if (p) edge.push(p); }
  const trace = () => { g.beginPath(); edge.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
  const ground = () => { trace(); if (edge.length) { g.lineTo(edge.at(-1)[0], 1e5); g.lineTo(edge[0][0], 1e5); g.closePath(); } };
  g.save(); g.beginPath();
  if (edge.length) { ground(); g.rect(-1e5, -1e5, 2e5, 2e5); g.clip('evenodd'); }
  paths();
  if (!S.cmp) { g.font = `600 12px ${FONT}`; g.textAlign = 'center'; for (const [body, colour] of [['sun', SUN], ['moon', '#c3ccff']]) for (let x = S.d0; x < S.d1; x += 60 * MIN) {
    const p = S.sky.pos(body, x), q = v.at(p.az, p.app); if (!inside(q)) continue;
    g.fillStyle = colour; g.beginPath(); g.arc(...q, 3.5, 0, 7); g.fill(); tag(g, parts(x).hour + 'h', q[0], q[1] - 9, colour);
  } }
  bodies(); g.restore(); if (!edge.length) return;
  g.save(); ground(); g.clip(); g.globalAlpha = .3; paths(); g.globalAlpha = .5; bodies(); g.restore();
  g.lineJoin = 'round'; trace(); g.lineWidth = 4.5; g.strokeStyle = 'rgba(15,22,30,.5)'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  g.font = `600 12px ${FONT}`; g.textAlign = 'center'; const boxes = [];
  const free = (x, y, half) => !boxes.some(o => Math.abs(o.x - x) < o.half + half && Math.abs(o.y - y) < 16);
  if (!S.cmp) for (const [body, colour] of [['sun', SUN], ['moon', '#c3ccff']]) for (const side of ['rise', 'set']) {
    const x = S.ev?.[body][side], q = x && v.at(x.az, skyline(H, x.az)); if (!inside(q)) continue;
    g.fillStyle = colour; g.beginPath(); g.moveTo(...q); g.lineTo(q[0] - 7, q[1] + 12); g.lineTo(q[0] + 7, q[1] + 12); g.closePath(); g.fill(); tag(g, hhmm(x.t), q[0], q[1] + 27);
  }
  if (S.target) { const q = v.at(S.target.az, skyline(H, S.target.az)); if (inside(q)) { g.beginPath(); g.arc(...q, 6, 0, 7); g.fillStyle = TARGET; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); } }
  for (const n of H.names || []) {
    if (boxes.length >= Math.max(4, W / 80)) break; const foot = v.at(n.az, n.alt), top = v.at(n.az, skyline(H, n.az)); if (!inside(foot) || !top) continue;
    const text = n.tags['name:' + lang] || n.tags.name, half = g.measureText(text).width / 2 + 5, y = [22, 39, 56].map(k => top[1] - k).find(y => free(foot[0], y, half)); if (y === undefined) continue;
    boxes.push({ x: foot[0], y, half }); g.beginPath(); g.moveTo(foot[0], y + 4); g.lineTo(...foot); g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke(); tag(g, text, foot[0], y);
  }
  for (let a = Math.ceil((S.az - 80) / 10) * 10; a < S.az + 80; a += 10) { const q = v.at(a, 0), b = mod(a, 360); if (inside(q)) tag(g, b % 45 === 0 ? `${point(b)} ${b}°` : b + '°', q[0], q[1] + 44, '#dfe6ee'); }
  const q = touched && v.at(touched.az, touched.alt); if (inside(q)) { g.beginPath(); g.arc(...q, 13, 0, 7); g.moveTo(q[0] - 19, q[1]); g.lineTo(q[0] + 19, q[1]); g.moveTo(q[0], q[1] - 19); g.lineTo(q[0], q[1] + 19); g.lineWidth = 4.5; g.strokeStyle = 'rgba(15,22,30,.6)'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
}
function drawPanorama() {
  const [g, W, h] = prepare('pano'), view = S.cam && sight(), v = view ? { at: (az, alt) => project(az, alt, view), ppd: view.f * RAD } : lens(W, h), ms = now(), s = S.sky.pos('sun', ms), m = S.sky.pos('moon', ms), light = S.light === 'day' ? 40 : S.light === 'night' ? -20 : s.app, [c1, c2] = skyColours(light);
  if (!view) { const gr = g.createLinearGradient(0, Math.min(0, v.Y(35)), 0, v.Y(0)); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, W, h); }
  const paths = () => {
    if (S.cmp) return drawCompared(g, W, v);
    g.lineWidth = 1.2; for (const [i, c] of S.paths.more.entries()) { g.strokeStyle = i < 2 ? 'rgba(242,169,0,.5)' : 'rgba(143,159,224,.6)'; line(g, W, v, c); g.stroke(); }
    g.lineWidth = 1.2; g.setLineDash([5, 5]); g.strokeStyle = 'rgba(255,240,200,.75)'; for (const c of S.paths.solstices) { line(g, W, v, c); g.stroke(); } g.setLineDash([]);
    g.lineWidth = 2; g.strokeStyle = MOON; line(g, W, v, S.paths.moon); g.stroke(); g.strokeStyle = SUN; line(g, W, v, S.paths.sun); g.stroke();
  };
  // Where both are at this very moment, kept while the slider goes elsewhere.
  const real = Date.now(), apart = Math.abs(ms - real), stay = apart > 90000 && (S.cam || (!S.cmp && apart < 864e5));
  const present = () => {
    if (stay) for (const body of ['moon', 'sun']) {
      const p = S.sky.pos(body, real), q = v.at(p.az, p.app); if (!q) continue; g.save(); g.globalAlpha *= .8; body === 'sun' ? drawSun(g, ...q, p.r * v.ppd) : drawMoon(g, ...q, Math.max(ICON, p.r * v.ppd), real, p);
      const R = Math.max(ICON, p.r * v.ppd) + 13; g.globalAlpha /= .8; g.beginPath(); g.arc(...q, R, 0, 7); g.setLineDash([5, 4]); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]);
      g.font = `600 12px ${FONT}`; g.textAlign = 'center'; tag(g, t('now'), q[0], q[1] + R + 13); g.restore();
    }
  };
  const bodies = () => { present(); if (S.cmp) return drawSuns(g, W, v); const a = v.at(m.az, m.app), b = v.at(s.az, s.app); if (a) drawMoon(g, ...a, Math.max(ICON, m.r * v.ppd), ms, m); if (b) drawSun(g, ...b, s.r * v.ppd); };
  if (view) { g.save(); g.translate(W / 2, h / 2); g.rotate(S.roll * RAD); drawOver(g, W, h, v, paths, bodies); g.restore(); }
  else drawScene(g, W, h, v, { s, light, paths, bodies });
  $('clock').innerHTML = `${hhmm(ms)}<small>${S.cmp ? '' : human(dateOf(ms))}</small>`; $('time').value = S.minute;
  const state = (body, p) => !S.H ? '' : S.sky.clear(body, ms) > 0 ? t('in sight') : p.app > 0 ? t('behind the terrain') : t('below the horizon');
  const say = (name, body, p) => fill(t('{name}: bearing {az}°, altitude {alt}°'), { name, az: num(p.az), alt: num(p.app) }) + (S.H ? `, ${state(body, p)}.` : '.');
  $('status').textContent = say(t('Sun'), 'sun', s) + ' ' + say(t('Moon'), 'moon', m);
}

/* ---------- several days at once ---------- */
const MOST = 40, RAMP = [[43, 58, 158], [138, 47, 160], [214, 51, 108], [242, 113, 28], [255, 208, 46]], LOOSE = ['#ffd02e', '#d6336c', '#1b2a80', '#2e8b3d', '#f2711c', '#8a2fa0', '#ffffff', '#111111'];
const ramp = u => { const x = u * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(x)); return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * (x - i)))})`; };
function computeCompare() {
  const c = S.cmp; if (!c) return; const dates = c.mode === 'range' ? spread(c.a, c.b, MOST) : c.dates, key = [S.lat, S.lon, S.tz, S.near, !!S.H, c.mode, ...dates].join();
  if (c.key !== key) {
    c.key = key; c.list = dates.map((date, i) => { const a = dayStart(date), b = dayStart(addDays(date, 1)), path = track24('sun', a, b); return { date, a, path, zone: offset(a + 432e5), colour: c.mode === 'range' ? ramp(dates.length > 1 ? i / (dates.length - 1) : 1) : LOOSE[i % LOOSE.length], top: Math.max(...path.map(p => p[1])) }; });
    for (const x of c.mode === 'range' ? new Set([c.list[0], c.list.at(-1)]) : c.list) x.ev = S.H ? S.sky.day('sun', x.a, dayStart(addDays(x.date, 1)), 2 * MIN) : null;
  }
  showCompare();
}
function drawCompared(g, W, v) {
  const loose = S.cmp.mode === 'dates'; g.save(); g.setLineDash([]);
  for (const x of S.cmp.list) { line(g, W, v, x.path); if (loose) { g.lineWidth = 4.5; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke(); } g.lineWidth = loose ? 2.5 : 1.6; g.strokeStyle = x.colour; g.stroke(); }
  g.restore();
}
// Every sun at the same time of the clock, joined by a line: over a whole year it is the figure of eight photographers look for.
function drawSuns(g, W, v) {
  const { list, mode } = S.cmp, loose = mode === 'dates', q = list.map(x => { const p = S.sky.pos('sun', x.a + S.minute * MIN), e = v.at(p.az, p.app); return e && { ...x, x: e[0], y: e[1] }; }).filter(Boolean); if (!q.length) return; g.save(); g.setLineDash([]);
  if (!loose) { g.beginPath(); q.forEach((p, i) => { const b = q[i - 1]; b && b.zone === p.zone && Math.abs(b.x - p.x) < W / 3 ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
  for (const p of q) { g.beginPath(); g.arc(p.x, p.y, loose ? 10 : 5, 0, 7); g.fillStyle = p.colour; g.fill(); g.lineWidth = loose ? 2 : 1; g.strokeStyle = p.colour === '#ffffff' ? '#111' : '#fff'; g.stroke(); }
  g.font = `600 12px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(15,22,30,.85)'; g.fillStyle = '#fff'; const put = [];
  for (const p of loose ? q : [q[0], q.at(-1)]) { let y = p.y - 16; while (put.some(o => Math.abs(o.x - p.x) < 56 && Math.abs(o.y - y) < 15)) y -= 15; put.push({ x: p.x, y }); g.strokeText(human(p.date), p.x, y); g.fillText(human(p.date), p.x, y); }
  g.restore(); g.font = `11px ${FONT}`; g.textAlign = 'center';
}
function showCompare() {
  const c = S.cmp; $('compare').setAttribute('aria-pressed', String(!!c)); $('compare-box').hidden = !c; if (!c) return;
  for (const b of document.querySelectorAll('[data-compare]')) b.setAttribute('aria-pressed', String(b.dataset.compare === c.mode));
  $('compare-range').hidden = c.mode !== 'range'; $('compare-dates').hidden = c.mode !== 'dates'; $('compare-a').value = c.a; $('compare-b').value = c.b;
  const loose = c.mode === 'dates', rows = loose ? c.list : [...new Set([c.list[0], c.list.at(-1)])];
  $('compare-list').innerHTML = rows.map((x, i) => `<li><i style="background:${x.colour}"></i><b>${human(x.date, { year: 'numeric' })}</b> <span>${[x.ev?.rise && fill(t('appears {at}'), { at: hhmm(x.ev.rise.t) }), x.ev?.set && fill(t('hides {at}'), { at: hhmm(x.ev.set.t) }), fill(t('highest {n}°'), { n: Math.round(x.top) })].filter(Boolean).join(', ')}</span>${loose && c.list.length > 1 ? `<button type="button" class="link" data-off="${i}" aria-label="${t('Remove')}">✕</button>` : ''}</li>`).join('');
  const days = Math.round(Math.abs(Date.parse(c.b) - Date.parse(c.a)) / 864e5) + 1;
  $('compare-note').textContent = loose ? t('Move the time: every sun moves at once.') : (days > c.list.length ? fill(t('{n} paths, about one every {k} days. '), { n: c.list.length, k: num((days - 1) / (c.list.length - 1), 0) }) : fill(t('{n} paths, one a day. '), { n: c.list.length })) + t('The white line joins the sun of every day at the same time of the clock. Move the time and see how it changes.') + (c.list.some(x => x.zone !== c.list[0].zone) ? ' ' + t('It breaks where the clocks change.') : '');
}
function compare(next, wide) { S.cmp = next; if (next) computeCompare(); else showCompare(); if (wide && !S.cam) $('round').onclick(); else drawPanorama(); save(); }
const year = () => S.date.slice(0, 4);
$('compare').onclick = () => { track('compare'); compare(S.cmp ? null : { mode: 'range', a: `${year()}-06-21`, b: `${year()}-12-21`, dates: [S.date, `${year()}-06-21`].filter((d, i, l) => l.indexOf(d) === i) }, !S.cmp); };
for (const b of document.querySelectorAll('[data-compare]')) b.onclick = () => compare({ ...S.cmp, mode: b.dataset.compare });
for (const k of ['a', 'b']) $('compare-' + k).onchange = ev => { if (ev.target.value) compare({ ...S.cmp, [k]: ev.target.value }); };
for (const b of document.querySelectorAll('[data-span]')) b.onclick = () => { const [a, z] = b.dataset.span.split(' '); compare({ ...S.cmp, a: `${year()}-${a}`, b: `${year()}-${z}` }); };
$('compare-add').onclick = () => { const d = $('compare-day').value; if (d && !S.cmp.dates.includes(d) && S.cmp.dates.length < 8) compare({ ...S.cmp, dates: [...S.cmp.dates, d] }); };
$('compare-list').onclick = ev => { const b = ev.target.closest('[data-off]'); if (b) compare({ ...S.cmp, dates: S.cmp.dates.filter((_, i) => i !== +b.dataset.off) }); };

/* ---------- the map ---------- */
const CLOSE = 16;                     // the zoom that shows street names and single houses
const map = L.map('map', { center: [PLACES[0].lat, PLACES[0].lon], zoom: CLOSE, minZoom: 4, maxZoom: 19, doubleClickZoom: false, zoomControl: false, worldCopyJump: true });
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
L.control.scale({ imperial: false }).addTo(map);
const layers = () => ({
  streets: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }),
  photo: L.tileLayer('https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}', { maxZoom: 19, detectRetina: true, attribution: 'PNOA CC BY 4.0 <a href="https://www.scne.es">scne.es</a>' }),
});
const BASES = { ...layers(), relief: L.layerGroup() };
// The aerial photo only covers Spain: elsewhere its button goes away and the streets take its place.
const photographed = () => ['Europe/Madrid', 'Atlantic/Canary', 'Africa/Ceuta'].includes(zoneAt(S.lat, S.lon));
function showBase() {
  const spain = photographed(), base = S.base === 'photo' && !spain ? 'streets' : S.base;
  for (const [k, layer] of Object.entries(BASES)) if (k === base) layer.addTo(map); else layer.remove();
  for (const b of document.querySelectorAll('[data-base]')) { b.setAttribute('aria-pressed', b.dataset.base === base); if (b.dataset.base === 'photo') b.hidden = !spain; }
  if (base === 'relief') loadRelief();
}
let reliefTurn = 0;
async function loadRelief() {
  const mine = ++reliefTurn, c = map.getSize(), { lat, lng } = map.getCenter().wrap(), z = Math.min(14, map.getZoom());
  const met = 40075017 * Math.cos(lat * RAD) / 2 ** map.getZoom() / 256;
  let m; try { m = await mosaic(lat, lng, z, (Math.max(c.x, c.y) / 2 + 100) * met); } catch { return; }
  if (mine !== reliefTurn) return;
  const im = new ImageData(m.w, m.h), p = im.data, d = m.d, relief = Math.min(3, 60 / m.step + .6);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const k = y * m.w + x, h = d[k], j = k * 4; let r, g, b;
    if (h <= 0) { const u = Math.min(1, -h / 200); r = 168 - 50 * u; g = 205 - 40 * u; b = 222 - 26 * u; }
    else {
      const gx = (d[k + (x < m.w - 1 ? 1 : 0)] - d[k - (x ? 1 : 0)]) / 2 / m.step, gy = (d[k + (y < m.h - 1 ? m.w : 0)] - d[k - (y ? m.w : 0)]) / 2 / m.step;
      const l = Math.max(.5, Math.min(1.12, .96 + .5 * relief * (gx + gy) / Math.sqrt(1 + gx * gx + gy * gy))), u = Math.min(1, h / 1500);
      r = (214 + 16 * u) * l; g = (224 - 14 * u) * l; b = (196 - 6 * u) * l;
    }
    p[j] = r; p[j + 1] = g; p[j + 2] = b; p[j + 3] = 255;
  }
  const cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h; cv.getContext('2d').putImageData(im, 0, 0);
  const size = 256 * 2 ** z, corner = (x, y) => [invLat(y / size), x / size * 360 - 180];
  BASES.relief.clearLayers(); L.svgOverlay(cv, [corner(m.x0, m.y0 + m.h), corner(m.x0 + m.w, m.y0)]).addTo(BASES.relief);   // svgOverlay takes any element
}
const drawn = L.layerGroup().addTo(map), quiet = { interactive: false };
const me = L.marker([0, 0], { draggable: true, autoPan: true, keyboard: false, zIndexOffset: 1000, icon: L.divIcon({ className: 'me', iconSize: [20, 20] }) }).addTo(map);
me.on('dragend', () => { const p = me.getLatLng().wrap(); move(p.lat, p.lng); });
const pathTo = (az, d) => [[S.lat, S.lon], ...Array.from({ length: 12 }, (_, i) => destination(S.lat, S.lon, az, (d || REACH) * (i + 1) / 12))];
const sunCase = L.polyline([], { ...quiet, color: '#fff', opacity: .8, weight: 4, dashArray: '5 5' }).addTo(map), sunLine = L.polyline([], { ...quiet, color: '#c98600', weight: 2, dashArray: '5 5' }).addTo(map);
function drawSunRay() { const s = S.sky.pos('sun', now()), q = s.app > -1 ? pathTo(s.az) : []; sunCase.setLatLngs(q); sunLine.setLatLngs(q); }
function drawMap() {
  if (!S.sky) return;
  drawn.clearLayers(); me.setLatLng([S.lat, S.lon]);
  const ray = (az, colour, d, label) => {
    const q = pathTo(az, d), end = q[q.length - 1];
    L.polyline(q, { ...quiet, color: '#fff', opacity: .85, weight: 5 }).addTo(drawn); L.polyline(q, { ...quiet, color: colour, weight: 2.5 }).addTo(drawn);
    if (d) L.circleMarker(end, { ...quiet, radius: 6, color: '#fff', weight: 2, fillColor: colour, fillOpacity: 1 }).addTo(drawn);
    const far = d ? map.latLngToLayerPoint(end).distanceTo(map.latLngToLayerPoint(q[0])) * .6 : Infinity, r = Math.max(48, Math.min(far, 130)), a = az * RAD;
    L.marker(q[0], { ...quiet, keyboard: false, icon: L.divIcon({ className: 'ray', iconSize: [120, 18], iconAnchor: [60 - r * Math.sin(a), 18 + r * Math.cos(a)], html: `<span>${label}</span>` }) }).addTo(drawn);
  };
  if (S.ev) {
    const names = { sun: { rise: t('Sunrise'), set: t('Sunset') }, moon: { rise: t('Moonrise'), set: t('Moonset') } };
    for (const [body, colour] of [['moon', '#5a6bc0'], ['sun', '#c98600']]) for (const side of ['rise', 'set']) { const x = S.ev[body][side]; if (x) ray(x.az, colour, x.sea ? 0 : x.d, names[body][side]); }
  }
  if (S.H && S.target) ray(S.target.az, TARGET, S.target.sea ? 0 : S.target.d, t('Target'));
  drawSunRay();
}
const centre = (zoom = Math.max(map.getZoom(), CLOSE)) => map.setView([S.lat, S.lon], zoom, { animate: false });
function draw() { if (!S.d0) return; drawPanorama(); drawMap(); drawYear(); }

/* ---------- the year ---------- */
let yearTurn = 0;
const breathe = () => new Promise(r => setTimeout(r));
async function computeYear() {
  const mine = ++yearTurn, y = S.date.slice(0, 4), sky = S.sky, days = []; S.year = null; drawYear(); let t0 = performance.now();
  for (let f = y + '-01-01'; f.startsWith(y); f = addDays(f, 1)) {
    days.push({ date: f, ...sky.day('sun', dayStart(f), dayStart(addDays(f, 1)), 4 * MIN) });
    if (performance.now() - t0 > 30) { await breathe(); if (mine !== yearTurn) return; t0 = performance.now(); }
  }
  S.year = { y, days }; drawYear();
}
const localHour = ms => { const o = parts(ms); return +o.hour + o.minute / 60 + o.second / 3600; };
function axes(id, y0, y1, marks, label, title) {
  const [g, W, h] = prepare(id), L = 44, R = 8, T = 22, B = 20, n = S.year.days.length;
  const X = i => L + i / (n - 1) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (h - T - B);
  g.font = `11px ${FONT}`; g.fillStyle = '#6d6256'; g.strokeStyle = '#ebe6dc'; g.lineWidth = 1; g.textAlign = 'right';
  for (const m of marks) { g.beginPath(); g.moveTo(L, Y(m)); g.lineTo(W - R, Y(m)); g.stroke(); g.fillText(label(m), L - 5, Y(m) + 4); }
  g.textAlign = 'left';
  S.year.days.forEach((d, i) => { if (d.date.endsWith('-01')) g.fillText(new Date(d.date).toLocaleDateString(lang, { month: 'short', timeZone: 'UTC' }), X(i), h - 5); });
  g.fillStyle = INK; g.font = `600 12px ${FONT}`; g.fillText(title, L, 14);
  const i = S.year.days.findIndex(d => d.date === S.date);
  if (i >= 0) { g.strokeStyle = INK; g.beginPath(); g.moveTo(X(i), T); g.lineTo(X(i), h - B); g.stroke(); }
  return { g, X, Y };
}
function range(values, steps) {
  const lo = Math.min(...values), hi = Math.max(...values), p = steps.find(q => (hi - lo) / q <= 6) || 60, a = Math.floor(lo / p) * p, b = Math.max(a + p, Math.ceil(hi / p) * p), m = [];
  for (let x = a; x <= b + 1e-9; x += p) m.push(x); return [a, b, m];
}
function drawYear() {
  const side = S.side, Y = S.year; $('year-title').textContent = side === 'set' ? t('Sunset through the year') : t('Sunrise through the year');
  for (const b of document.querySelectorAll('[data-side]')) b.setAttribute('aria-pressed', String(b.dataset.side === side));
  const say = x => { $('year-summary').textContent = x; };
  if (!Y) { prepare('chart-az'); prepare('chart-time'); return say(S.H ? t('Computing the year…') : ''); }
  const list = Y.days.filter(d => d[side]);
  if (!list.length) { prepare('chart-az'); prepare('chart-time'); return say(t('There is none this year.')); }
  const spells = []; for (const d of list) { const last = spells.at(-1); if (last && last.sea === d[side].sea) last.b = d.date; else spells.push({ sea: d[side].sea, a: d.date, b: d.date }); }
  const wet = list.filter(d => d[side].sea).length, seas = spells.filter(x => x.sea), sorted = [...list].sort((a, b) => a[side].az - b[side].az), lo = sorted[0], hi = sorted.at(-1);
  const out = [fill(side === 'set' ? t('In {y} the sun sets over the sea on {sea} days and behind the terrain on {land}.') : t('In {y} the sun rises over the sea on {sea} days and behind the terrain on {land}.'), { y: Y.y, sea: wet, land: list.length - wet })];
  if (wet && seas.length <= 4) out.push(fill(t('Over the sea: {when}.'), { when: seas.map(x => x.a === x.b ? human(x.a) : `${human(x.a)} – ${human(x.b)}`).join(', ') }));
  out.push(fill(t('It goes from {a}° ({da}) to {b}° ({db}).'), { a: num(lo[side].az), da: human(lo.date), b: num(hi[side].az), db: human(hi.date) }));
  say(out.join(' '));
  const dots = (z, f) => Y.days.forEach((d, i) => { if (!d[side]) return; z.g.fillStyle = d[side].sea ? SEA : LAND; z.g.beginPath(); z.g.arc(z.X(i), z.Y(f(d[side])), 2.2, 0, 7); z.g.fill(); });
  let r = range(list.map(d => d[side].az), [1, 2, 5, 10, 15, 30, 60]);
  dots(axes('chart-az', r[0], r[1], r[2], m => m + '°', t('Bearing (degrees from north)')), x => x.az);
  const flat = side + 'Flat'; r = range(list.flatMap(d => [localHour(d[side].t), ...(d[flat] ? [localHour(d[flat])] : [])]), [.5, 1, 2, 4]);
  const z = axes('chart-time', r[0], r[1], r[2], m => `${Math.floor(m)}:${m % 1 ? '30' : '00'}`, t('Local time'));
  z.g.strokeStyle = '#8a949e'; z.g.lineWidth = 1.5; z.g.setLineDash([4, 4]); z.g.beginPath(); let last = null;
  Y.days.forEach((d, i) => { if (!d[flat]) { last = null; return; } const q = localHour(d[flat]); if (last === null || Math.abs(q - last) > .5) z.g.moveTo(z.X(i), z.Y(q)); else z.g.lineTo(z.X(i), z.Y(q)); last = q; });
  z.g.stroke(); z.g.setLineDash([]); dots(z, x => localHour(x.t));
}
function bubble(id, canvas, ev, text) {
  const b = $(id), box = canvas.getBoundingClientRect(), x = ev.clientX - box.left, y = ev.clientY - box.top;
  b.textContent = text; b.hidden = false; b.style.left = Math.max(0, Math.min(x + 12, box.width - b.offsetWidth - 4)) + 'px'; b.style.top = Math.max(0, y - 34) + 'px';
}
for (const id of ['chart-az', 'chart-time']) {
  const c = $(id), tip = id + '-tip', dayAt = ev => { const b = c.getBoundingClientRect(); return S.year?.days[Math.round(Math.max(0, Math.min(1, (ev.clientX - b.left - 44) / (b.width - 52))) * (S.year.days.length - 1))]; };
  c.addEventListener('pointermove', ev => { const d = dayAt(ev), x = d?.[S.side]; if (x) bubble(tip, c, ev, `${human(d.date)}: ${hhmm(x.t)}, ${num(x.az)}°, ${x.sea ? t('over the sea') : fill(t('land {d} away'), { d: km(x.d) })}`); });
  c.addEventListener('pointerleave', () => { $(tip).hidden = true; });
  c.addEventListener('click', ev => { const d = dayAt(ev); if (d) { setDate(d.date); look('sun-' + S.side); track('year-day'); } });
}

/* ---------- the inverse search: which days a body falls in one direction ---------- */
let searchTurn = 0;
// A target is kept as a place, so it is still the same hill after the reader moves.
function aim(az) {
  const f = facing(S.H, az); az = mod(az, 360);
  if (f.sea) S.target = { az, sea: true };
  else { const [lat, lon] = destination(S.lat, S.lon, az, f.d); S.target = { az, lat, lon, d: f.d, h: f.height, seen: true }; }
  track('target'); drawSearch(); drawPanorama(); drawMap(); save(true);
}
async function aimAt(lat, lon, quiet) {
  const H = S.H; if (!H) return;
  const p = towards(S.lat, S.lon, lat, lon);
  if (p.d < NEAR || p.d > REACH) { if (!quiet) $('target-text').textContent = t('That point is out of reach: choose one more than 40 m and less than 150 km away.'); return; }
  const h = H.at(lat, lon, p.d);         // the same terrain as the skyline, or the target would look hidden
  S.target = { az: p.az, lat, lon, d: p.d, h, seen: skyline(H, p.az) - angleTo(h, H.eye, p.d) < .15, front: facing(H, p.az).d };
  if (!quiet) { S.az = p.az; track('target'); save(true); }
  drawSearch(); draw();
}
// Which terrain this skyline is made of, because it says how far to trust a hill close by.
function showRelief() {
  const s = S.H?.source;
  $('relief').textContent = !s ? '' : s === 'spain' ? t('Detailed terrain of Spain up to 6 km; the general one beyond.') + (!S.H.things ? '' : ' ' + (S.near ? t('The houses and trees close by count: they are the grey shapes.') : t('The houses and trees close by do not count: with the button they do.')))
    : s === 'failed' ? t('The detailed terrain of Spain did not answer, so this is the general one: a hill close by can be higher than it looks here.')
    : t('General terrain, without trees or buildings: a hill close by can be higher than it looks here.');
}
function describe() {
  const o = S.target; $('target-controls').hidden = !o;
  if (!o) { $('target-text').textContent = t('Tap a hill, an island or a gap of sea in the panorama, or choose it on the map with "Choose a target".'); return; }
  const v = { az: num(o.az), p: point(o.az) };
  if (o.sea) { $('target-text').textContent = fill(t('Target at bearing {az}° ({p}): sea horizon.'), v); return; }
  let text = fill(t('Target at bearing {az}° ({p}): land {d} away, {h} m high.'), { ...v, d: km(o.d), h: Math.round(o.h) });
  if (!o.seen) text += ' ' + fill(o.front < o.d ? t('You cannot see it from here: the land {f} away covers it. The days are those of that direction.') : t('Higher land shows behind it, {f} away. The body hides behind that one, in the same direction.'), { f: km(o.front) });
  $('target-text').textContent = text;
}
async function computeSearch() {
  const mine = ++searchTurn, sky = S.sky, from = today(), r = { sun: [], moon: [] }; S.all = null; drawSearch(); let t0 = performance.now();
  for (let n = 0, f = from; n < 365; n++, f = addDays(f, 1)) {
    const a = dayStart(f), b = dayStart(addDays(f, 1));
    for (const body of ['sun', 'moon']) for (const x of sky.all(body, a, b, 2 * MIN)) r[body].push({ ...x, date: f });
    if (performance.now() - t0 > 30) { await breathe(); if (mine !== searchTurn) return; t0 = performance.now(); }
  }
  S.all = { from, to: addDays(from, 364), ...r, spans: { sun: spans(r.sun), moon: spans(r.moon) } }; drawSearch(); drawPanorama();
}
const daylight = a => a > 6 ? t('daylight') : a > 0 ? t('golden hour') : a > -6 ? t('blue hour') : a > -18 ? t('twilight') : t('night');
const sideOf = off => Math.abs(off) < .1 ? t('centred') : fill(off < 0 ? t('{n}° to the left') : t('{n}° to the right'), { n: num(Math.abs(off)) });
const withYear = date => human(date, { year: 'numeric' });
function drawSearchNow() {
  $('span-mark').style.background = S.body === 'moon' ? MOON : SUN; $('span-text').textContent = S.body === 'moon' ? t('where the moon rises and sets through the year') : t('where the sun rises and sets through the year');
  describe(); const box = $('days'), say = x => { $('search-summary').textContent = x; }, moon = S.body === 'moon'; box.hidden = true; $('full-label').hidden = !moon;
  $('body').value = S.body; $('margin').value = String(S.margin); $('full').checked = S.full;
  if (!S.target) return say(''); if (!S.all) return say(t('Computing the next 12 months…'));
  const r = search(S.all[S.body], S.target.az, S.margin, moon && S.full), span = { a: withYear(S.all.from), b: withYear(S.all.to) };
  if (!r.hits.length) {
    const q = r.nearest, { rise, set } = S.all.spans[S.body], way = az => `${point(az)} (${Math.round(az)}°)`;
    if (rise && set && !inSpan(rise, S.target.az, S.margin) && !inSpan(set, S.target.az, S.margin)) {
      return say((moon ? t('The moon never rises or sets there.') : t('The sun never rises or sets there.')) + ' ' + fill(t('From this place it always rises between {a} and {b}, and sets between {c} and {d}. Try a hill in one of those stretches: they are marked on the skyline of the panorama.'), { a: way(rise.a), b: way(rise.b), c: way(set.a), d: way(set.b) }));
    }
    return say(fill(t('No day between {a} and {b}: it never appears or hides less than {m}° from there.'), { ...span, m: num(S.margin) }) + (q ? ' ' + fill(t('The closest: {d} at {at}, {side}.'), { d: withYear(q.date), at: hhmm(q.t), side: sideOf(q.off) }) : ''));
  }
  say(fill(t('Between {a} and {b}: days, {n}; passes, {p}. In yellow, the best centred of each pass. Tap a date to see it in the panorama.'), { ...span, n: new Set(r.hits.map(x => x.date)).size, p: r.passes }));
  box.innerHTML = `<table><thead><tr>${[t('Day'), t('Time'), t('What it does'), t('From the target'), ...(moon ? [t('Lit'), t('Light')] : [])].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>`
    + r.hits.map((x, i) => `<tr${x.best ? ' class="best"' : ''}><td><button type="button" class="link" data-day="${i}">${human(x.date, { weekday: 'short', year: 'numeric' })}</button></td><td>${hhmm(x.t)}</td><td>${x.rises ? t('appears') : t('hides')}</td><td>${sideOf(x.off)}</td>${moon ? `<td>${Math.round(x.lit * 100)} %</td><td>${daylight(x.sunAlt)}</td>` : ''}</tr>`).join('') + '</tbody></table>';
  box.hidden = false; box.scrollTop = 0;
  box.onclick = ev => {
    const b = ev.target.closest('[data-day]'); if (!b) return; const x = r.hits[b.dataset.day], pano = $('pano');
    if (S.date !== x.date) setDate(x.date);
    S.minute = Math.max(0, Math.min(S.last, Math.floor((x.t - S.d0) / MIN) + (x.rises ? 2 : -2)));
    S.az = S.target.az; S.fov = Math.min(S.fov, 25); const tall = pano.clientHeight / pano.clientWidth * S.fov; S.alt = Math.max(skyline(S.H, S.az) + tall * .24, tall / 2 - 8);
    draw(); save(); track('search-day'); if (pano.getBoundingClientRect().top < 0) pano.scrollIntoView({ block: 'start' });
  };
}

/* ---------- actions ---------- */
let placeTurn = 0;
// The list is the browser's own, and it may spell a zone the old way (Kiev, Kyiv): add what is missing.
function showZone() { const list = $('tz'); if (![...list.options].some(o => o.value === S.tz)) list.add(new Option(S.tz, S.tz)); list.value = S.tz; }
function sum() { $('sum').textContent = `${S.me ? t('Where I am') : PLACES[+$('place').value]?.name || `${S.lat.toFixed(3)}, ${S.lon.toFixed(3)}`} · ${human(S.date)}`; }
function showPlace() {
  $('coords').value = `${S.lat.toFixed(5)}, ${S.lon.toFixed(5)}`; showZone(); $('eyes').value = S.eyes; $('date').value = S.date;
  $('place').value = PLACES.findIndex(p => Math.abs(p.lat - S.lat) < 1e-5 && Math.abs(p.lon - S.lon) < 1e-5); sum();
}
// The photos and the names come later, each when it can.
function dress(H) {
  const on = () => S.H === H, show = () => { if (on()) drawPanorama(); };
  paint(H, photographed(), on, show).catch(e => console.warn(e)).finally(() => { H.pieces = null; });   // some 90 MB
  names(H).then(n => { H.names = n; show(); }).catch(e => console.warn(e));
}
// With or without what stands close by: it changes the skyline, and with it every time.
function stand() { if (S.H) Object.assign(S.H, S.near ? S.H.full : S.H.open); $('near').hidden = !S.H?.things; $('near').setAttribute('aria-pressed', String(S.near)); }
$('near').onclick = () => { S.near = !S.near; stand(); computeDay(); drawSearch(); save(); computeYear().then(computeSearch); track('near'); };
$('light').onchange = ev => { S.light = ev.target.value; drawPanorama(); save(); track('light-' + S.light); };
async function loadPlace(keepView, first = 'sun-set') {
  const mine = ++placeTurn; ++yearTurn; ++searchTurn; S.H = null; S.year = null; S.all = null; showPlace();
  $('loading').hidden = false; $('progress').hidden = false; $('loading-text').textContent = t('Computing the horizon…'); computeDay(); drawSearch(); showBase(); drawMap();
  try {
    const H = await horizon(S.lat, S.lon, S.eyes, p => { if (mine === placeTurn) $('progress').value = p; }, () => mine === placeTurn);
    if (!H || mine !== placeTurn) return;
    S.H = H; stand(); dress(H); $('loading').hidden = true; computeDay(); if (!keepView && !S.cmp) look(first);
    const o = S.target; if (o && o.lat !== undefined) { S.target = null; await aimAt(o.lat, o.lon, true); } else if (o && !keepView) S.target = null;
    if (mine !== placeTurn) return;
    if (keepView && S.target) { S.az = S.target.az; S.fov = Math.min(S.fov, 60); frame(skyline(H, S.az)); }
    drawSearch(); draw(); save(); await computeYear(); if (mine === placeTurn) computeSearch();
  } catch (err) {
    if (mine !== placeTurn) return; console.error(err); $('progress').hidden = true;
    $('loading-text').textContent = t('The terrain could not be downloaded, and without it there is no real horizon. Check your connection and choose the place again.');
  }
}
function move(lat, lon, zone, me = false, now = false) {
  S.lat = Math.max(-80, Math.min(80, lat)); S.lon = mod(lon + 180, 360) - 180; S.tz = zone || zoneAt(S.lat, S.lon); S.me = me;   // before save(): the address must not show it, not even once
  $('locate-note').textContent = ''; ++locateTurn; locating(false); if (now) S.date = today(); save(!isFull()); loadPlace(false, now ? 'now' : undefined);
}
/* Where the reader is: asked once per tap, kept in this tab only, never written in the address bar. */
let locateTurn = 0;
const ME = 'sun_and_moon.me';
const locating = on => { for (const [id, text] of [['locate', 'Where I am'], ['here-now', 'Here and now']]) { $(id).disabled = on; $(id + '-text').textContent = on ? t('Locating…') : t(text); } };
// following: the phone is being followed on the full screen, so what happens is said there.
function locate(now, following) {
  const wait = on => { if (!following) return; $('loading').hidden = !on && !!S.H; $('progress').hidden = on; $('loading-text').textContent = on ? t('Locating…') : t('Computing the horizon…'); };
  const mine = ++locateTurn, say = (x, bad) => { $('locate-note').textContent = x; if (following && bad) leadNote(t('It is not known where you are, so the lines are those of the place chosen on the map. Allow the position, or choose your place on the map.'), 12000); };
  if (!navigator.geolocation || !window.isSecureContext) return say(t('This browser cannot give your position here.'), true);
  say(''); locating(true); wait(true); track(now ? 'here-now' : 'locate');
  navigator.geolocation.getCurrentPosition(p => {
    if (mine !== locateTurn) return;
    const { latitude, longitude, accuracy } = p.coords; wait(false);
    if (following && S.me && S.H && Math.hypot((latitude - S.lat) * 111200, (longitude - S.lon) * 111200 * Math.cos(S.lat * RAD)) < 30) return locating(false);     // the same spot: its horizon is good
    if (Math.abs(latitude) > 80) { locating(false); return say(t('Latitudes beyond 80° are not covered.'), true); }
    try { sessionStorage.setItem(ME, JSON.stringify([latitude, longitude])); } catch {}
    move(latitude, longitude, deviceZone(), true, now); centre(17);
    say(fill(t('Your position, give or take {d}.'), { d: km(Math.max(10, accuracy)) }));
  }, e => { if (mine !== locateTurn) return; locating(false); wait(false); say(e.code === 1 ? t('You have not given permission to use your position. You can tap the map instead.') : t('Your position could not be found. Try again, or tap the map.'), true); },
  { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}
$('locate').onclick = () => locate(false); $('here-now').onclick = () => locate(true);
// On a phone the settings fold away, and the button says what they hold.
$('fold').onclick = () => $('fold').setAttribute('aria-expanded', String($('filters').classList.toggle('open')));
$('to-map').onclick = () => { centre(); $('map').scrollIntoView({ block: 'center' }); };
function setDate(date) { const y = S.date.slice(0, 4); S.date = date; $('date').value = date; sum(); computeDay(); if (S.H && date.slice(0, 4) !== y) computeYear(); save(); }
function frame(alt) { const c = $('pano'), tall = c.clientHeight / c.clientWidth * S.fov; S.alt = Math.max(alt + tall * .24, tall / 2 - 8); }
// Turns to where the body is, wide enough to hold it, and always with the land in the picture.
const WIDE = () => $('pano').clientWidth < 600 ? 45 : 90;
function face(p) {
  const c = $('pano'), shape = c.clientHeight / c.clientWidth; S.az = p.az;
  S.fov = Math.max(WIDE(), Math.min(160, (Math.max(0, p.app) + 14) / shape)); S.alt = S.fov * shape / 2 - 7;
}
// The sun, or the moon when only the moon is up.
function leader(sky, ms) { const s = sky.pos('sun', ms), m = sky.pos('moon', ms); return s.app < -1 && m.app > 0 ? m : s; }
function setNow() { const x = Date.now(); if (dateOf(x) !== S.date) setDate(dateOf(x)); S.minute = Math.floor((x - S.d0) / MIN); }
function look(what) {
  const at = [S.az, S.alt, S.fov];
  if (what === 'now') { setNow(); face(leader(S.sky, now())); }
  else {
    const [body, side] = what.split('-'), x = S.ev?.[body][side]; if (!x) return;
    S.az = x.az; S.fov = Math.min(S.fov, WIDE()); S.minute = Math.max(0, Math.min(S.last, Math.floor((x.t - S.d0) / MIN) + (side === 'set' ? -4 : 4))); frame(x.alt);
  }
  if (S.cam) [S.az, S.alt, S.fov] = at;                 // over the camera only the time changes
  draw(); save();
}
function zoom(k) { const f = Math.max(6, Math.min(360, S.fov * k)); S.alt *= f / S.fov; S.fov = f; drawPanorama(); }
$('closer').onclick = () => zoom(1 / 1.5); $('wider').onclick = () => zoom(1.5); $('round').onclick = () => { S.fov = 360; S.az = 180; S.alt = 30; drawPanorama(); };
for (const b of document.querySelectorAll('[data-look]')) b.onclick = () => { look(b.dataset.look); track('look-' + b.dataset.look); };
for (const b of document.querySelectorAll('[data-side]')) b.onclick = () => { S.side = b.dataset.side; drawYear(); save(); };
for (const b of document.querySelectorAll('[data-tap]')) b.onclick = () => { S.tap = b.dataset.tap; for (const x of document.querySelectorAll('[data-tap]')) x.setAttribute('aria-pressed', String(x === b)); };
// Past midnight the clock goes on, and the page changes day once the slider is let go.
const inDay = () => S.minute >= 0 && S.minute <= S.last;
function settle() { if (inDay()) return; const x = now(); setDate(dateOf(x)); S.minute = Math.round((x - S.d0) / MIN); draw(); save(); track('next-day'); }
$('time').oninput = ev => { S.minute = +ev.target.value; drawPanorama(); drawSunRay(); if (inDay()) save(); };
$('time').onchange = settle;
for (const [id, n] of [['day-before', -1], ['day-after', 1]]) $(id).onclick = () => { setDate(addDays(S.date, n)); track('next-day'); };
let ticking = null;
$('play').onclick = () => {
  if (ticking) { clearInterval(ticking); ticking = null; save(); } else { ticking = setInterval(() => { S.minute++; if (inDay()) { drawPanorama(); drawSunRay(); } else settle(); }, 60); track('play'); }
  $('play').textContent = ticking ? '❚❚' : '▶';
};
$('date').onchange = ev => { if (ev.target.value) setDate(ev.target.value); };
$('eyes').onchange = ev => { S.eyes = Math.max(1, Math.min(500, +ev.target.value || 2)); loadPlace(true); };
$('tz').onchange = ev => { S.tz = ev.target.value; computeDay(); save(); if (S.H) computeYear().then(computeSearch); };
$('place').onchange = ev => { const p = PLACES[ev.target.value]; if (!p) return; track('place'); move(p.lat, p.lon, p.tz); centre(); };
$('coords').onchange = ev => {
  const m = ev.target.value.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
  if (m?.length === 2 && Math.abs(m[0]) <= 80 && Math.abs(m[1]) <= 180) { move(m[0], m[1]); centre(); } else showPlace();
};
$('body').onchange = ev => { S.body = ev.target.value; drawSearch(); drawPanorama(); save(); };
$('margin').onchange = ev => { S.margin = +ev.target.value; drawSearch(); drawPanorama(); save(); };
$('full').onchange = ev => { S.full = ev.target.checked; drawSearch(); save(); };
$('drop').onclick = () => { S.target = null; drawSearch(); drawPanorama(); drawMap(); save(true); };

/* The panorama under the fingers. In the page one finger turns it and still scrolls the page up and down;
   two fingers zoom, turn and tilt. On the full screen one finger moves it every way. */
const pano = $('pano'), fingers = new Map();
let far = 0, pinched = false, asked = 0;
// offsetX and offsetY are the picture's own, also when the whole view is turned on its side.
const bearingAt = ev => S.cam ? unproject(...level(ev.offsetX - pano.clientWidth / 2, ev.offsetY - pano.clientHeight / 2, S.roll), sight()).az : mod(S.az + (ev.offsetX - pano.clientWidth / 2) * S.fov / pano.clientWidth, 360);
const redraw = () => { asked ||= requestAnimationFrame(() => { asked = 0; drawPanorama(); }); };
const isFull = () => $('view').classList.contains('full');
function grip() {
  const p = [...fingers.values()], n = p.length, x = p.reduce((s, q) => s + q[0], 0) / n, y = p.reduce((s, q) => s + q[1], 0) / n;
  return { x, y, gap: n > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 };
}
// What was under the fingers stays under them, also while the zoom changes.
function hold(a, b, tilt) {
  if (S.cam) return S.adjust && match(a, b);
  const W = pano.clientWidth, h = pano.clientHeight, k = S.fov / W, dx = a.x - W / 2, dy = a.y - h / 2, was = [S.az, S.alt];
  const az = S.az + dx * k, alt = S.alt - dy * k;
  if (a.gap > 0 && b.gap > 0) S.fov = Math.max(6, Math.min(360, S.fov * a.gap / b.gap));
  const q = S.fov / W;
  S.az = mod(az - (b.x - W / 2) * q, 360);
  if (tilt) S.alt = Math.max(-10, Math.min(80, alt + (b.y - h / 2) * q));
  if (led) { led.fix.az += angleDiff(S.az, was[0]); led.fix.alt += S.alt - was[1]; $('lead-note').hidden = true; }   // following the phone, a drag is the correction
}
pano.addEventListener('pointerdown', ev => {
  if (ev.button) return; if (!fingers.size) { far = 0; pinched = false; }
  fingers.set(ev.pointerId, [ev.offsetX, ev.offsetY]); if (fingers.size > 1) pinched = true;
  pano.setPointerCapture(ev.pointerId); $('pano-hint').hidden = true;
});
pano.addEventListener('pointermove', ev => {
  if (fingers.has(ev.pointerId)) {
    const a = grip(), was = fingers.get(ev.pointerId); far += Math.hypot(ev.offsetX - was[0], ev.offsetY - was[1]);
    fingers.set(ev.pointerId, [ev.offsetX, ev.offsetY]);
    if (pinched || far > (ev.pointerType === 'mouse' ? 4 : 10)) { hold(a, grip(), pinched || isFull() || ev.pointerType === 'mouse'); redraw(); }
  }
  if (!S.H || ev.pointerType === 'touch') return; const az = bearingAt(ev), f = facing(S.H, az);
  bubble('pano-tip', pano, ev, `${num(az)}° ${point(az)} · ${fill(t('skyline at {alt}°'), { alt: num(f.alt) })}: ${f.sea ? t('sea') : fill(t('land {d} away, {h} m high'), { d: km(f.d), h: Math.round(f.height) })}`);
});
pano.addEventListener('pointerup', ev => {
  const tap = fingers.has(ev.pointerId) && !pinched && far <= (ev.pointerType === 'mouse' ? 4 : 10);
  fingers.delete(ev.pointerId); if (tap && S.adjust) return touchSky(ev); if (tap && S.H) aim(bearingAt(ev));
});
for (const what of ['pointercancel', 'lostpointercapture']) pano.addEventListener(what, ev => fingers.delete(ev.pointerId));
pano.addEventListener('pointerleave', () => { $('pano-tip').hidden = true; });
// With two fingers down the page must not scroll or zoom underneath.
for (const what of ['touchstart', 'touchmove']) pano.addEventListener(what, ev => { if (ev.touches.length > 1 && ev.cancelable) ev.preventDefault(); }, { passive: false });
if (!matchMedia('(pointer: coarse)').matches) $('pano-hint').hidden = true;

/* The full screen is a layer of the page, not the browser's own: iPhones do not offer that one for this.
   It is a step in the history, so the phone's back gesture closes it. */
// A turned phone or the full screen changes the shape of the picture: same scale, and the horizon where it was.
let shape = [pano.clientWidth, pano.clientHeight];
function refit() {
  if (S.cam) { shape = [pano.clientWidth, pano.clientHeight]; return; }
  const [W, h] = shape, w = pano.clientWidth, k = pano.clientHeight; if (!w || !k) return;
  if (W && h) { const f = Math.max(6, Math.min(360, S.fov * w / W)); S.alt *= (f * k / w) / (S.fov * h / W); S.fov = f; }
  shape = [w, k];
}
function setFull(on) {
  if (on === isFull()) return; if (!on) release();
  $('view').classList.toggle('full', on); document.documentElement.classList.toggle('held', on); $('pano-hint').hidden = true;
  refit(); drawPanorama();
}
function openFull() { if (isFull()) return; clearTimeout(pending); history.replaceState(null, '', address()); history.pushState(null, '', address()); setFull(true); }
$('full-view').onclick = () => { if (isFull()) return history.back(); openFull(); track('full-screen'); };

/* The panorama follows the phone: the centre of the picture is where its back points. No camera. The compass can be
   10 degrees off, so a drag corrects it and the correction stays while it follows. */
let led = null;
const Sensor = window.DeviceOrientationEvent, SENSED = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
$('lead').hidden = !Sensor || !matchMedia('(pointer: coarse)').matches;
function leadNote(text, ms) { const n = $('lead-note'); n.textContent = text; n.hidden = false; $('pano-hint').hidden = true; clearTimeout(leadNote.late); leadNote.late = setTimeout(() => { n.hidden = true; }, ms); }
function turnView(q) { $('view').classList.toggle('cw', q === 90); $('view').classList.toggle('ccw', q === -90); refit(); }
function sensed(ev) {
  if (!led || ev.alpha === null || ev.beta === null) return;
  const d = direction(led.north(ev.alpha, ev.beta, ev.gamma, ev.webkitCompassHeading, ev.webkitCompassAccuracy), ev.beta, ev.gamma);
  if (!led.at && !opening && !S.cam) hereNow(), leadNote(t('Point with the back of the phone. If it does not match, drag until a hill falls in its place.'), 12000);
  led.last = performance.now(); led.at = follow(led.at, d, S.cam ? .3 : .1);
  led.lean = follow(led.lean && { az: led.lean.az, alt: 0 }, { az: d.lean, alt: 0 }, S.cam ? .3 : .1);
  // With the rotation of the phone locked the page turns itself. It waits a little: unlocked, the browser does it.
  const turned = window.orientation ?? screen.orientation?.angle ?? 0, q = S.cam ? 0 : quarter(d.lean, d.firm, turned, led.quarter);   // over the camera the drawing leans, the page does not
  if (q === led.quarter) led.since = 0; else { led.since ||= ev.timeStamp; if (ev.timeStamp - led.since > 700) { led.quarter = q; led.since = 0; turnView(q); } }
  if (touched && touched.H !== S.H) untouch();          // the place changed meanwhile: those hills are no longer the ones
  if (S.cam) { S.az = mod(led.at.az + led.fix.az, 360); S.alt = Math.max(-89, Math.min(89, led.at.alt + led.fix.alt)); S.roll = angleDiff(led.lean.az, turned); askCompass(); return redraw(); }   // over the camera nothing stops it, a finger either
  if (fingers.size) return;                             // while a finger corrects it, it holds still
  const az = mod(led.at.az + led.fix.az, 360), alt = Math.max(-30, Math.min(85, led.at.alt + led.fix.alt));
  if (Math.abs(angleDiff(az, S.az)) + Math.abs(alt - S.alt) > .02) { S.az = az; S.alt = alt; redraw(); }
}
// Following starts here and now: anything else would not be what is in front. Another day or place can be chosen after.
function hereNow() { setNow(); redraw(); locate(true, true); }
async function lead() {
  if (led) return release();
  // iPhones ask the reader, and only right after a tap: nothing may be awaited before this.
  try { if (Sensor.requestPermission && await Sensor.requestPermission() !== 'granted') throw 0; } catch { return leadNote(t('Without permission to read how the phone moves, the panorama cannot follow it. Drag it with your finger.'), 9000); }
  if (led) return;
  const mine = led = { at: null, fix: { az: 0, alt: 0 }, north: compass(), quarter: 0, since: 0, awake: null };
  openFull(); $('lead').setAttribute('aria-pressed', 'true'); addEventListener(SENSED, sensed); track('lead');
  navigator.wakeLock?.request('screen').then(w => { if (led === mine) mine.awake = w; else w.release(); }).catch(() => {});
  const check = () => { if (led !== mine || mine.at) return; if (opening) return setTimeout(check, 2500); release(); leadNote(t('This device does not say where it points. Drag the panorama with your finger.'), 9000); };
  setTimeout(check, 2500);
}
function release() {
  if (!led) return; closeCamera(); led.awake?.release().catch(() => {}); if (led.quarter) turnView(0); led = null; removeEventListener(SENSED, sensed);
  $('lead').setAttribute('aria-pressed', 'false'); $('lead-note').hidden = true; S.alt = Math.max(-10, Math.min(80, S.alt)); redraw();
}
$('lead').onclick = lead;

/* The camera behind the lines. Its picture is only shown: nothing is kept or sent. No browser says how wide the lens
   is, so two fingers match it once and this device remembers it. */
S.lens = 66; try { S.lens = Math.max(25, Math.min(130, +localStorage.getItem('sun_and_moon.lens.v2') || 66)); } catch {}
let opening = false;
// An iPhone's compass cannot be read upright: until there is a good reading, ask for it.
function askCompass() {
  if (led.north.sure) { if (led.asking) { led.asking = false; $('lead-note').hidden = true; } return; }
  led.wait ||= led.last; if (!led.asking && led.last - led.wait > 1200) { led.asking = true; leadNote(t('Tilt the phone towards the ground for a moment, to read the compass.'), 60000); }
}
// Whichever of the two is in sight at this moment, whatever the slider says.
const seen = () => S.H ? ['sun', 'moon'].filter(b => S.sky.clear(b, Date.now()) > 0).map(b => ({ body: b, ...S.sky.pos(b, Date.now()) })) : [];
// What was touched to adjust: the sun and the moon are known by themselves, a hill has to be named by the reader. The turn
// is worked out at the touch, so the phone may move while the name is chosen.
let touched = null;
function untouch() { touched = null; $('pick').hidden = true; }
function turnBy(d, note, what) {
  S.az = mod(S.az + d.az, 360); S.alt += d.alt; led.fix.az += d.az; led.fix.alt += d.alt; redraw(); track('adjust-' + what); setAdjust(false); leadNote(note, 4000);
}
function touchSky(ev) {
  untouch(); const [x, y] = level(ev.offsetX - pano.clientWidth / 2, ev.offsetY - pano.clientHeight / 2, S.roll), view = sight(), p = unproject(x, y, view);
  const gap = b => Math.hypot(angleDiff(b.az, p.az) * Math.cos(b.app * RAD), b.app - p.alt), bodies = seen().filter(b => gap(b) <= 45 && Math.abs(b.app - p.alt) < 10).sort((a, c) => gap(a) - gap(c)), hills = candidates(S.H?.names || [], p);
  const withBody = b => turnBy(snap(x, y, view, b.az, b.app), b.body === 'sun' ? t('Adjusted with the sun.') : t('Adjusted with the moon.'), b.body);
  if (!hills.length) return bodies.length ? withBody(bodies[0]) : leadNote(!S.H?.names ? t('The names of the hills are still on their way. Touch again in a moment.') : t('No hill with a name is known there. Touch the top of another one, or drag the lines.'), 6000);
  touched = { ...p, H: S.H }; $('lead-note').hidden = true; const list = $('pick-list'); list.textContent = '';
  const add = (text, go) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = go; list.append(b); };
  for (const b of bodies) add(b.body === 'sun' ? t('Sun') : t('Moon'), () => withBody(b));
  for (const n of hills) { const name = n.tags['name:' + lang] || n.tags.name; add(`${name} · ${km(n.d)}`, () => turnBy(snap(x, y, view, n.az, n.alt), fill(t('Adjusted with {name}.'), { name }), 'hill')); }
  add(t('None of these'), () => { untouch(); redraw(); }); $('pick').hidden = false; redraw();
}
function setAdjust(on) {
  untouch(); S.adjust = on; $('adjust').setAttribute('aria-pressed', String(on)); $('adjust').textContent = on ? t('Done') : t('Adjust'); $('lead-note').hidden = true; redraw();
  if (on) { led.north.held = true; leadNote((seen().length ? t('Touch the top of a hill you know, the sun or the moon where you see it in the picture. Or drag the lines; two fingers make them larger or smaller.') : t('Touch the top of a hill you know where you see it in the picture. Or drag the lines; two fingers make them larger or smaller.')) + (led.north.error > 0 ? ' ' + fill(t('Your phone says its compass can be {n}° off.'), { n: Math.round(led.north.error) }) : ''), 12000); }
}
$('adjust').onclick = () => { setAdjust(!S.adjust); track('adjust'); };
$('camera').hidden = $('lead').hidden || !navigator.mediaDevices?.getUserMedia;
function match(a, b) {
  const f = sight().f, [x, y] = level(b.x - a.x, b.y - a.y, S.roll), az = -x / f / RAD / Math.max(.2, Math.cos(S.alt * RAD)), alt = y / f / RAD;
  S.az = mod(S.az + az, 360); S.alt += alt; led.fix.az += az; led.fix.alt += alt; $('lead-note').hidden = true; untouch();
  if (a.gap > 0 && b.gap > 0) { S.lens = pinch(S.lens, a.gap, b.gap); try { localStorage.setItem('sun_and_moon.lens.v2', S.lens.toFixed(1)); } catch {} }
}
async function openCamera(again) {
  if (S.cam) return closeCamera(); if (opening) return; opening = true; let stream = null;
  try {
    const fresh = !led; if (!led) await lead(); if (!led) return;            // the sensors first: an iPhone only asks for them right after the tap
    const mine = led; stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }).catch(e => (console.warn(e), null));
    if (!stream && fresh && led === mine) hereNow();
    if (!stream) return leadNote(t('The camera cannot be used: there is none, or it has no permission. The drawn panorama stays.'), 9000);
    if (led !== mine || document.hidden) return stream.getTracks().forEach(x => x.stop());
    const e = $('eye'); S.cam = stream; S.roll = 0; if (led.quarter) { led.quarter = 0; turnView(0); }
    fingers.clear(); setAdjust(false); led.last = performance.now(); e.srcObject = stream; e.hidden = false; e.onloadedmetadata = e.onresize = redraw; e.play().catch(() => {}); stream.getVideoTracks()[0].onended = closeCamera;
    if (again !== true) { if (fresh || !S.me) hereNow(); else setNow(); } $('view').classList.add('cam'); $('camera').setAttribute('aria-pressed', 'true'); track('camera'); redraw();
    leadNote(t('The lines follow the phone. If they do not fall on the hills, tap "Adjust". The picture stays in your phone.'), 14000);
  } finally { opening = false; }
}
function closeCamera() {
  if (!S.cam) return; S.adjust = false; untouch(); S.cam.getTracks().forEach(x => x.stop()); S.cam = null; const e = $('eye'); e.srcObject = null; e.hidden = true;
  $('view').classList.remove('cam'); $('camera').setAttribute('aria-pressed', 'false'); $('lead-note').hidden = true; redraw();
}
$('camera').onclick = openCamera;
// Nobody is looking: the camera goes off, and comes back with the reader.
let paused = false;
// Sensors that fall silent are asked again; if they stay so, it is said: the lines would be false.
setInterval(() => {
  if (!S.cam || !led) return; const quiet = performance.now() - led.last;
  if (quiet > 1500) { removeEventListener(SENSED, sensed); addEventListener(SENSED, sensed); }
  if (quiet > 4000) leadNote(t('The phone no longer says where it points. Close the camera and open it again.'), 1500);
}, 1000);
// Over the camera the time runs with the clock, until the reader moves it.
setInterval(() => { if (S.cam && !ticking && Math.abs(now() - Date.now()) < 150000) { setNow(); redraw(); } }, 15000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { paused = !!S.cam; closeCamera(); } else { if (paused && led && !S.cam) openCamera(true); paused = false; } });
addEventListener('keydown', ev => { if (ev.key === 'Escape' && isFull()) history.back(); });
map.on('click', ev => { const p = ev.latlng.wrap(); (S.tap === 'target' ? aimAt : move)(p.lat, p.lng); });
map.on('zoomend', () => drawMap()); map.on('moveend', () => { if (map.hasLayer(BASES.relief)) loadRelief(); });
$('map-in').onclick = () => map.zoomIn(); $('map-out').onclick = () => map.zoomOut(); $('map-me').onclick = () => centre();
for (const b of document.querySelectorAll('[data-base]')) b.onclick = () => { S.base = b.dataset.base; showBase(); save(); track('map-' + S.base); };
addEventListener('resize', () => { refit(); draw(); });

/* ---------- the address bar: every screen is a link ---------- */
let pending, tab = new URLSearchParams(location.search).get('tab') === 'house' ? 'house' : 'sky';
function address() {
  const q = new URLSearchParams({ at: S.me ? 'me' : `${S.lat.toFixed(5)},${S.lon.toFixed(5)}`, tz: S.tz, date: S.date, time: `${String(Math.floor(S.minute / 60)).padStart(2, '0')}${String(S.minute % 60).padStart(2, '0')}` });
  if (S.eyes !== 2) q.set('eyes', S.eyes); if (S.side !== 'set') q.set('side', S.side); if (S.base !== 'streets') q.set('map', S.base); if (S.light !== 'auto') q.set('light', S.light); if (S.near) q.set('near', 1);
  if (S.cmp) q.set('days', S.cmp.mode === 'range' ? `${S.cmp.a}..${S.cmp.b}` : S.cmp.dates.join(','));
  if (S.target) { q.set('to', S.target.sea ? S.target.az.toFixed(2) : `${S.target.lat.toFixed(5)},${S.target.lon.toFixed(5)}`); q.set('body', S.body); q.set('margin', S.margin); if (S.full) q.set('full', 1); }
  if (chosen()) q.set('lang', lang);
  return '?' + q.toString().replaceAll('%2C', ',').replaceAll('%2F', '/');
}
// A place or a target is a step back can undo. Everything else replaces, a little later: a slider writes often.
function save(step) {
  if (tab === 'house') return;
  clearTimeout(pending);
  if (step) history.pushState(null, '', address()); else pending = setTimeout(() => history.replaceState(null, '', address()), 250);
}
const pair = (s, a, b) => { const m = (s || '').split(',').map(Number); return s && m.length === 2 && Math.abs(m[0]) <= a && Math.abs(m[1]) <= b ? m : null; };
function restore() {
  const q = new URLSearchParams(location.search); let at = pair(q.get('at'), 80, 180); S.me = false;
  // "at=me": the position this tab already has. Someone else's link never asks for theirs.
  if (q.get('at') === 'me') { try { at = pair((JSON.parse(sessionStorage.getItem(ME)) || []).join(','), 80, 180); S.me = !!at; } catch {} }
  ++locateTurn; locating(false); $('locate-note').textContent = '';
  Object.assign(S, at ? { lat: at[0], lon: at[1] } : { lat: PLACES[0].lat, lon: PLACES[0].lon });
  S.tz = known(q.get('tz')) || zoneAt(S.lat, S.lon);
  const date = q.get('date'); S.date = /^\d{4}-\d\d-\d\d$/.test(date || '') && !isNaN(Date.parse(date + 'T00:00Z')) ? date : today();
  const time = /^([01]\d|2[0-3])([0-5]\d)$/.exec(q.get('time') || ''); S.minute = time ? +time[1] * 60 + +time[2] : 0;
  S.eyes = Math.max(1, Math.min(500, +q.get('eyes') || 2)); S.side = q.get('side') === 'rise' ? 'rise' : 'set'; S.base = ['photo', 'relief'].includes(q.get('map')) ? q.get('map') : 'streets';
  S.light = ['day', 'night'].includes(q.get('light')) ? q.get('light') : 'auto'; $('light').value = S.light; S.near = q.get('near') === '1';
  S.body = q.get('body') === 'moon' ? 'moon' : 'sun'; S.full = q.get('full') === '1'; S.margin = [.3, .5, 1, 2, 5].includes(+q.get('margin')) ? +q.get('margin') : 1;
  const days = (q.get('days') || '').split(/\.\.|,/).filter(d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T00:00Z'))).slice(0, 8), span = q.get('days')?.includes('..') && days.length === 2;
  S.cmp = !days.length ? null : { mode: span ? 'range' : 'dates', a: span ? days[0] : `${S.date.slice(0, 4)}-06-21`, b: span ? days[1] : `${S.date.slice(0, 4)}-12-21`, dates: span ? [S.date] : [...new Set(days)] }; if (!S.cmp) showCompare();
  const to = q.get('to'), place = pair(to, 85, 180); S.target = place ? { lat: place[0], lon: place[1], az: 0 } : to && !isNaN(+to) ? { az: mod(+to, 360), sea: true } : null;
  return !!time;
}
async function start() {
  const kept = restore();
  if (kept && !S.target) face(leader(skyAt(S.lat, S.lon, null), dayStart(S.date) + S.minute * MIN));
  if (S.cmp && !S.target) Object.assign(S, { fov: 360, az: 180, alt: 30 }, kept ? {} : { minute: 720 });
  centre(); await loadPlace(kept);
}
addEventListener('popstate', () => {
  const next = new URLSearchParams(location.search).get('tab') === 'house' ? 'house' : 'sky'; if (next !== tab) { show(next); return; } if (tab === 'house') return;
  if (!isFull()) return start(); setFull(false); clearTimeout(pending); history.replaceState(null, '', address()); });

for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => { setLang(b.dataset.lang); $('locate-note').textContent = ''; if (tab === 'house') return redrawHouse(); if (S.d0) { sum(); computeDay(); drawSearch(); } save(); });
// The brand reloads the project to its clean default view (CONVENTIONS.md section 2).
document.querySelector('.brand').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); });

$('place').insertAdjacentHTML('beforeend', PLACES.map((p, i) => `<option value="${i}">${p.name}</option>`).join(''));
const zones = [...new Set(['UTC', ...PLACES.map(p => p.tz), ...Intl.supportedValuesOf('timeZone')])]; $('tz').innerHTML = zones.map(z => `<option>${z}</option>`).join('');
try { sessionStorage.removeItem('sun_and_moon.again'); } catch {}
applyStatic();
document.fonts.ready.then(() => { draw(); redrawHouse(); });
/* Two pages in one: the horizon and the window. The home's place is never in the address, only that the tab is open. */
function show(next) {
  tab = next; $('sky-tab').hidden = tab !== 'sky'; $('house-tab').hidden = tab !== 'house';
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-selected', String(b.dataset.view === tab));
  if (tab === 'house') return openHouse(S.lat, S.lon, layers);
  if (!S.d0) start(); else { map.invalidateSize(); refit(); draw(); }
}
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => {
  if (b.dataset.view === tab) return; clearTimeout(pending); if (tab === 'sky') history.replaceState(null, '', address());
  const next = b.dataset.view; history.pushState(null, '', next === 'house' ? '?tab=house' + (chosen() ? '&lang=' + lang : '') : S.d0 ? address() : location.pathname); show(next);
};
show(tab);
