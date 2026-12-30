// "My home": how much sun comes in through one window. It has its own place, date and map, apart from the panorama.
// The home stays in this browser (localStorage): never in the address, which the counters read.
import { track } from './counts.js?v=0.11.0';
import { t, lang } from './i18n.js?v=0.11.0';
import { position, mod, RAD } from './astro.mjs?v=0.11.0';
import { angleDiff, skyline } from './events.mjs?v=0.11.0';
import { zoneAt } from './zone.mjs?v=0.11.0';
import { horizon, breathe, mx, my } from './terrain.js?v=0.11.0';
import { patch, outlook, state, NIGHT, AWAY, HIDDEN, SUN } from './window.mjs?v=0.11.0';

const $ = id => document.getElementById(id), KEY = 'sun_and_moon.house', STEP = 5, SLOTS = 1440 / STEP, FONT = 'Inter, system-ui, sans-serif';
const INK = '#241a12', MUTED = '#6d6256', YELLOW = [255, 190, 20], COLOURS = { [NIGHT]: [38, 44, 74], [AWAY]: [214, 224, 234], [HIDDEN]: [139, 143, 158] };
const fill = (text, v) => text.replace(/\{(\w+)\}/g, (_, k) => v[k]);
const num = (x, d = 1) => x.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
const long = h => { const m = Math.round(h * 60 / 5) * 5; return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`; };
const human = (date, o) => new Date(date + 'T00:00Z').toLocaleDateString(lang, { timeZone: 'UTC', day: 'numeric', month: 'long', ...o });
const POINTS = () => [t('north'), t('north-east'), t('east'), t('south-east'), t('south'), t('south-west'), t('west'), t('north-west')];
const facingName = az => POINTS()[Math.round(az / 45) % 8];

const FIELDS = { floor: [0, 60], w: [.3, 8], h: [.3, 4], sill: [0, 2.5], over: [0, 5], deep: [1, 15], wide: [1, 15] };
const S = { lat: 0, lon: 0, wall: 180, floor: 2, w: 1.2, h: 1.2, sill: 1, over: 0, deep: 4, wide: 3, day: -1, minute: 720, H: null, sun: null, year: null };
let map = null, bases, spot, arrow, stem, front, turn = 0, late = 0;
const keep = () => { try { const { lat, lon, wall, ...r } = S; localStorage.setItem(KEY, JSON.stringify({ lat, lon, wall, ...Object.fromEntries(Object.keys(FIELDS).map(k => [k, r[k]])) })); } catch {} };

/* ---------- the year ---------- */
const eyes = () => S.floor * 3 + S.sill + S.h / 2;            // the middle of the window; three metres a floor
function offsets(zone, y) {                                    // minutes to add to UTC, as at noon of each day
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }), out = [];
  for (let d = Date.UTC(y, 0, 1); d < Date.UTC(y + 1, 0, 1); d += 864e5) { const o = {}; for (const p of f.formatToParts(d + 432e5)) o[p.type] = p.value; out.push((Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute) - d - 432e5) / 60000); }
  return out;
}
async function sunTable(mine) {                                // bearing and altitude every five minutes of the year
  const y = new Date().getFullYear(), off = offsets(zoneAt(S.lat, S.lon), y), n = off.length, az = new Float32Array(n * SLOTS), alt = new Float32Array(n * SLOTS); let t0 = performance.now();
  for (let d = 0; d < n; d++) {
    const a = Date.UTC(y, 0, 1) + d * 864e5 - off[d] * 60000;
    for (let k = 0; k < SLOTS; k++) { const p = position('sun', a + (k + .5) * STEP * 60000, S.lat, S.lon, 0); az[d * SLOTS + k] = p.az; alt[d * SLOTS + k] = p.app; }
    if (performance.now() - t0 > 40) { await breathe(); if (mine !== turn) return null; t0 = performance.now(); }
  }
  return { y, n, az, alt };
}
const dateOf = d => new Date(Date.UTC(S.sun.y, 0, 1) + d * 864e5).toISOString().slice(0, 10);
const dayOf = date => Math.max(0, Math.min(S.sun.n - 1, Math.round((Date.parse(date + 'T00:00Z') - Date.UTC(S.sun.y, 0, 1)) / 864e5)));
// Everything that depends on the window alone: quick, so it follows the arrow and the boxes.
function reckon() {
  if (!S.H || !S.sun) return; const { H, sun } = S, k = 1 / (40075017 * Math.cos(S.lat * RAD)), X = mx(S.lon), Y = my(S.lat);
  const view = S.view = outlook(S.wall, H.eye, az => skyline(H.full, az), (e, n) => H.surface(X + e * k, Y - n * k));
  const cells = new Uint8Array(sun.n * SLOTS), hours = new Float32Array(sun.n), hidden = new Float32Array(sun.n);
  for (let d = 0; d < sun.n; d++) for (let q = 0; q < SLOTS; q++) { const i = d * SLOTS + q, c = cells[i] = state(view, S, S.wall, sun.az[i], sun.alt[i]); if (c >= SUN) hours[d] += STEP / 60; else if (c === HIDDEN) hidden[d] += STEP / 60; }
  const months = Array.from({ length: 12 }, () => [0, 0]); for (let d = 0; d < sun.n; d++) { const m = months[+dateOf(d).slice(5, 7) - 1]; m[0] += hours[d]; m[1]++; }
  S.year = { cells, hours, hidden, months: months.map(m => m[0] / m[1]) }; if (S.day < 0) { S.day = dayOf(new Date().toLocaleDateString('en-CA')); middle(); } draw();
}
async function load() {
  const mine = ++turn; S.H = S.sun = S.year = null; $('house-out').hidden = true; $('house-wait').hidden = false; $('house-wait-text').textContent = t('Computing the year…'); $('house-bar').hidden = false;
  try {
    const H = await horizon(S.lat, S.lon, eyes(), p => { if (mine === turn) $('house-bar').value = p * .8; }, () => mine === turn); if (!H || mine !== turn) return;
    H.pieces = H.depth = H.tex = null;                          // nothing here is painted with them
    const sun = await sunTable(mine); if (!sun || mine !== turn) return;
    S.H = H; S.sun = sun; $('house-wait').hidden = true; $('house-out').hidden = false; reckon();
  } catch (e) { if (mine !== turn) return; console.error(e); $('house-bar').hidden = true; $('house-wait-text').textContent = t('The terrain could not be downloaded. Check your connection and move the window a little to try again.'); }
}
const soon = () => { keep(); clearTimeout(late); ++turn; late = setTimeout(load, 500); };

/* ---------- drawing ---------- */
function sheet(id) {
  const c = $(id), r = window.devicePixelRatio || 1, W = c.clientWidth, h = c.clientHeight; c.width = Math.round(W * r); c.height = Math.round(h * r);
  const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.font = `11px ${FONT}`; return [g, W, h];
}
const L = 40, B = 20;                                          // room for the hours and the months
function drawYear() {
  const [g, W, h] = sheet('house-year'), { n } = S.sun, im = new ImageData(n, SLOTS), p = im.data, { cells } = S.year;
  for (let d = 0; d < n; d++) for (let q = 0; q < SLOTS; q++) {
    const c = cells[d * SLOTS + q], j = (q * n + d) * 4, k = c >= SUN ? .45 + .55 * (c - SUN) / 100 : 1, from = COLOURS[AWAY], to = c >= SUN ? YELLOW : COLOURS[c];
    for (let i = 0; i < 3; i++) p[j + i] = from[i] + (to[i] - from[i]) * k; p[j + 3] = 255;
  }
  const cv = document.createElement('canvas'); cv.width = n; cv.height = SLOTS; cv.getContext('2d').putImageData(im, 0, 0);
  g.imageSmoothingEnabled = false; g.drawImage(cv, L, 0, W - L, h - B);
  g.fillStyle = MUTED; g.textAlign = 'right'; for (let q = 3; q < 24; q += 3) { const y = q / 24 * (h - B); g.fillText(q + ':00', L - 5, y + 4); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(L, y, W - L, 1); g.fillStyle = MUTED; }
  g.textAlign = 'left'; for (let m = 0; m < 12; m++) g.fillText(new Date(Date.UTC(2026, m, 1)).toLocaleDateString(lang, { month: W < 500 ? 'narrow' : 'short', timeZone: 'UTC' }), L + (m + .15) / 12 * (W - L), h - 5);
  const x = L + (S.day + .5) / n * (W - L), y = S.minute / 1440 * (h - B); g.strokeStyle = '#c0282d'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - B); g.stroke(); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke();
}
function drawMonths() {
  const [g, W, h] = sheet('house-months'), m = S.year.months, top = Math.max(1, ...m), w = W / 12; g.textAlign = 'center';
  m.forEach((v, i) => { const y = v / top * (h - 42); g.fillStyle = `rgb(${YELLOW})`; g.fillRect(i * w + 3, h - 20 - y, w - 6, y); g.fillStyle = INK; g.fillText(num(v), (i + .5) * w, h - 25 - y); g.fillStyle = MUTED; g.fillText(new Date(Date.UTC(2026, i, 1)).toLocaleDateString(lang, { month: W < 500 ? 'narrow' : 'short', timeZone: 'UTC' }), (i + .5) * w, h - 6); });
}
const moment = () => { const i = S.day * SLOTS + Math.min(SLOTS - 1, Math.floor(S.minute / STEP)); return { az: S.sun.az[i], alt: S.sun.alt[i], c: S.year.cells[i] }; };
// The room from above: the window at the top, and on the floor what the sun reaches.
function drawRoom() {
  const [g, W, h] = sheet('house-room'), { az, alt, c } = moment(), off = angleDiff(az, S.wall), out = 46, k = Math.min((W - 40) / S.wide, (h - out - 34) / S.deep), x0 = (W - S.wide * k) / 2, X = x => W / 2 + x * k, Y = y => out + y * k;
  const w = Math.min(S.w, S.wide);
  g.fillStyle = '#efe6d8'; g.fillRect(x0, out, S.wide * k, S.deep * k);
  g.strokeStyle = '#e0d4c1'; g.lineWidth = 1; for (let i = 1; i < S.deep; i++) { g.beginPath(); g.moveTo(x0, Y(i)); g.lineTo(x0 + S.wide * k, Y(i)); g.stroke(); }
  let deep = null, side = null;
  if (c >= SUN) {
    const p = patch(S, off, alt); g.save(); g.beginPath(); g.rect(x0, out, S.wide * k, S.deep * k); g.clip(); deep = p[2][1]; if (p[0][0] >= S.wide / 2 - .05) side = t('right'); else if (p[1][0] <= -S.wide / 2 + .05) side = t('left');
    g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); g.fillStyle = 'rgba(255,196,30,.85)'; g.fill(); g.strokeStyle = '#c98600'; g.stroke();
    const s = Math.tan(off * RAD); g.beginPath(); g.moveTo(X(-w / 2), Y(0)); g.lineTo(X(w / 2), Y(0)); g.lineTo(X(w / 2 - p[1][1] * s), Y(p[1][1])); g.lineTo(X(-w / 2 - p[0][1] * s), Y(p[0][1])); g.closePath(); g.fillStyle = 'rgba(255,214,90,.25)'; g.fill(); g.restore();
  }
  g.fillStyle = INK; g.fillRect(x0 - 6, out - 6, S.wide * k + 12, 6); g.fillRect(x0 - 6, out, 6, S.deep * k + 6); g.fillRect(x0 + S.wide * k, out, 6, S.deep * k + 6); g.fillRect(x0, out + S.deep * k, S.wide * k, 6);
  g.fillStyle = '#8ec3e6'; g.fillRect(X(-w / 2), out - 6, w * k, 6);
  if (alt > 0 && Math.abs(off) < 90) { const a = off * RAD , sx = Math.max(14, Math.min(W - 14, W / 2 + Math.tan(a) * 26)); g.fillStyle = c >= SUN ? '#ffc61a' : '#b9b3a8'; g.strokeStyle = c >= SUN ? '#b86e00' : '#8a8478'; g.beginPath(); g.arc(sx, 16, 9, 0, 7); g.fill(); g.lineWidth = 1.5; g.stroke(); }
  g.fillStyle = MUTED; g.textAlign = 'center'; g.fillText(`${num(S.wide)} × ${num(S.deep)} m`, W / 2, h - 6);
  const at = { at: clock(S.minute), d: deep === null ? '' : num(Math.min(deep, S.deep)) };
  $('house-now').textContent = c === NIGHT ? fill(t('At {at} it is night.'), at) : c === AWAY ? (Math.abs(off) >= 90 ? fill(t('At {at} the sun is behind the house.'), at) : fill(t('At {at} the sun is too far to the side or too high to come in.'), at))
    : c === HIDDEN ? fill(t('At {at} something covers the sun: a building, trees or a hill.'), at) : side ? fill(t('At {at} the sun comes in sideways and falls on the {side} wall.'), { ...at, side }) : deep >= S.deep ? fill(t('At {at} the sun comes in and reaches the back wall.'), at) : fill(t('At {at} the sun comes in and reaches {d} m into the room.'), at);
}
function drawWords() {
  const { hours, months, hidden } = S.year, all = hours.reduce((a, b) => a + b, 0), lost = hidden.reduce((a, b) => a + b, 0), month = i => new Date(Date.UTC(2026, i, 1)).toLocaleDateString(lang, { month: 'long', timeZone: 'UTC' });
  const best = months.indexOf(Math.max(...months)), worst = months.indexOf(Math.min(...months)), none = hours.filter(x => x < .05).length, spring = hours[dayOf(`${S.sun.y}-03-21`)];
  $('house-title').textContent = all < 1 ? t('The sun never comes in through this window.') : fill(t('{h} of sun a day, on average'), { h: long(all / hours.length) });
  const out = [fill(t('The window looks {p} ({az}°).'), { p: facingName(S.wall), az: Math.round(S.wall) })];
  if (all >= 1) out.push(fill(t('Best month: {a}, {x} a day. Worst: {b}, {y}.'), { a: month(best), x: long(months[best]), b: month(worst), y: long(months[worst]) }));
  if (all >= 1 && none) out.push(fill(t('On {n} days of the year no sun comes in.'), { n: none }));
  if (lost > 5) out.push(fill(t('Buildings, trees and hills take away {h} a day, on average.'), { h: long(lost / hours.length) }));
  out.push(fill(t('On 21 March it gets {h}. As a guide, the European daylight standard asks for 1 h 30 on a day near then, and calls 4 h a high level.'), { h: long(spring) }));
  $('house-words').textContent = out.join(' ');
  $('house-trust').textContent = S.H.source === 'spain' ? t('Counted with a clear sky all year: clouds take away a good part. The houses around come from a model with one height every 5 m, so the time they cover the sun can be off by many minutes, and trees count as if they always had leaves.')
    : t('Counted with a clear sky all year: clouds take away a good part. Here there is no data of buildings or trees, only of the land: if something stands in front, there will be less sun.');
}
function drawDay() {
  const h = S.year.hours[S.day], runs = []; for (let q = 0; q < SLOTS; q++) if (S.year.cells[S.day * SLOTS + q] >= SUN) { const r = runs.at(-1); if (r && r[1] === q) r[1] = q + 1; else runs.push([q, q + 1]); }
  $('house-date').value = dateOf(S.day); $('house-time').value = S.minute; $('house-clock').textContent = clock(S.minute);
  $('house-day').textContent = !runs.length ? fill(t('On {d} no sun comes in.'), { d: human(dateOf(S.day)) }) : fill(t('On {d} the sun comes in for {h}: {r}.'), { d: human(dateOf(S.day)), h: long(h), r: runs.map(r => `${clock(r[0] * STEP)} – ${clock(r[1] * STEP)}`).join(', ') });
  drawYear(); drawRoom();
}
function draw() { if (!S.year || !$('house-tab').clientWidth) return; drawWords(); drawMonths(); drawDay(); }
// The middle of that day's sun, which is what one wants to see first.
function middle() { const q = []; for (let i = 0; i < SLOTS; i++) if (S.year.cells[S.day * SLOTS + i] >= SUN) q.push(i); S.minute = q.length ? q[q.length >> 1] * STEP : 720; }
function pick(date) { S.day = dayOf(date); middle(); drawDay(); }

/* ---------- the map: the window, and an arrow that looks out of it ---------- */
function place() {
  const at = L_.latLng(S.lat, S.lon), p = map.latLngToContainerPoint(at), a = S.wall * RAD, to = (r, b) => map.containerPointToLatLng([p.x + r * Math.sin(b), p.y - r * Math.cos(b)]);
  spot.setLatLng(at); arrow.setLatLng(to(80, a)); stem.setLatLngs([at, to(80, a)]); front.setLatLngs([to(38, a - Math.PI / 2), to(38, a + Math.PI / 2)]);
  $('house-wall').value = Math.round(S.wall); $('house-looks').textContent = facingName(S.wall);
}
const L_ = window.L;
function base(kind) {
  const spain = ['Europe/Madrid', 'Atlantic/Canary', 'Africa/Ceuta'].includes(zoneAt(S.lat, S.lon)), k = spain ? kind : 'streets';
  for (const [n, layer] of Object.entries(bases)) if (n === k) layer.addTo(map); else layer.remove();
  for (const b of document.querySelectorAll('[data-hbase]')) { b.setAttribute('aria-pressed', String(b.dataset.hbase === k)); if (b.dataset.hbase === 'photo') b.hidden = !spain; }
}
function moveTo(lat, lon) { S.lat = lat; S.lon = lon; place(); soon(); }
function build(layers) {
  map = L_.map('house-map', { center: [S.lat, S.lon], zoom: 19, minZoom: 4, maxZoom: 20, zoomControl: false, doubleClickZoom: false });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>'); L_.control.scale({ imperial: false }).addTo(map); bases = layers;
  front = L_.polyline([], { color: '#fff', weight: 6, interactive: false }).addTo(map); stem = L_.polyline([], { color: '#ffc61a', weight: 4, interactive: false }).addTo(map);
  spot = L_.marker([S.lat, S.lon], { draggable: true, keyboard: false, icon: L_.divIcon({ className: 'me', iconSize: [20, 20] }) }).addTo(map);
  arrow = L_.marker([S.lat, S.lon], { draggable: true, keyboard: false, zIndexOffset: 500, icon: L_.divIcon({ className: 'look', iconSize: [34, 34], html: '☀' }) }).addTo(map);
  spot.on('drag', () => { const p = spot.getLatLng(); S.lat = p.lat; S.lon = p.lng; place(); }); spot.on('dragend', () => { keep(); soon(); });
  arrow.on('drag', () => { const a = map.latLngToContainerPoint(arrow.getLatLng()), p = map.latLngToContainerPoint(spot.getLatLng()); S.wall = mod(Math.atan2(a.x - p.x, p.y - a.y) / RAD, 360); stem.setLatLngs([spot.getLatLng(), arrow.getLatLng()]); $('house-wall').value = Math.round(S.wall); $('house-looks').textContent = facingName(S.wall); });
  arrow.on('dragend', () => { place(); keep(); reckon(); }); map.on('zoomend', place); map.on('click', ev => moveTo(ev.latlng.lat, ev.latlng.lng));
  $('house-in').onclick = () => map.zoomIn(); $('house-less').onclick = () => map.zoomOut();
  for (const b of document.querySelectorAll('[data-hbase]')) b.onclick = () => base(b.dataset.hbase);
  $('house-wall').onchange = ev => { S.wall = mod(+ev.target.value || 0, 360); place(); keep(); reckon(); };
  for (const [k, [a, b]] of Object.entries(FIELDS)) { const e = $('house-' + k); e.value = S[k]; e.onchange = () => { const v = parseFloat(String(e.value).replace(',', '.')); S[k] = Math.max(a, Math.min(b, isNaN(v) ? S[k] : v)); e.value = S[k]; keep(); if (['floor', 'sill', 'h'].includes(k)) soon(); else reckon(); }; }
  $('house-locate').onclick = () => {
    const note = x => { $('house-note').textContent = x; }; note(t('Locating…')); track('house-locate');
    if (!navigator.geolocation) return note(t('This browser cannot give your position here.'));
    navigator.geolocation.getCurrentPosition(p => { note(t('Now tap the exact wall where the window is.')); map.setView([p.coords.latitude, p.coords.longitude], 19, { animate: false }); moveTo(p.coords.latitude, p.coords.longitude); base('photo'); }, () => note(t('Your position could not be found. Try again, or tap the map.')), { enableHighAccuracy: true, timeout: 15000 });
  };
  $('house-date').onchange = ev => { if (ev.target.value && S.year) pick(ev.target.value); };
  $('house-time').oninput = ev => { S.minute = +ev.target.value; if (S.year) drawDay(); };
  for (const b of document.querySelectorAll('[data-hday]')) b.onclick = () => { if (S.year) pick(b.dataset.hday === 'today' ? new Date().toLocaleDateString('en-CA') : `${S.sun.y}-${b.dataset.hday}`); };
  const y = $('house-year'); let held = false; const at = ev => { if (!S.year) return; S.day = Math.max(0, Math.min(S.sun.n - 1, Math.floor((ev.offsetX - L) / (y.clientWidth - L) * S.sun.n))); S.minute = Math.max(0, Math.min(1439, Math.round(ev.offsetY / (y.clientHeight - B) * 1440))); drawDay(); };
  y.onpointerdown = ev => { held = true; at(ev); }; y.onpointermove = ev => { if (held) at(ev); }; y.onpointerup = y.onpointercancel = () => { held = false; };
  addEventListener('resize', () => { if (!$('house-tab').hidden) draw(); });
}
// Opened from app.js, which gives the place of the panorama for the first time and the map layers.
export function openHouse(lat, lon, layers) {
  if (!map) {
    let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch {}
    S.lat = lat; S.lon = lon; if (kept && isFinite(kept.lat) && isFinite(kept.lon)) { for (const k of ['lat', 'lon', 'wall', ...Object.keys(FIELDS)]) if (isFinite(kept[k])) S[k] = +kept[k]; }
    build(layers()); base('photo'); place(); load();
  }
  map.invalidateSize(); map.setView([S.lat, S.lon], map.getZoom(), { animate: false }); place(); draw(); track('house');
}
export function redrawHouse() { if (!map) return; place(); draw(); }
