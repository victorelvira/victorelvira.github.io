// Forests: the Basque Country, 2005 to 2024, and Cantabria. One picture per edition of the Basque forest map: a
// byte per 50 m cell (0 outside, 1 land with no tree species, 2 and up the main species). Cantabria
// has one edition (the national forest map, c. 2010), the same in every picture, and is never
// counted as change. The page colours those bytes on a canvas; every hectare it quotes was counted
// on the 25 m grid by scripts/build.py. For Cantabria there is also its tree cover in 1957, 2020
// and 2023 (tc.png: 1 + a bit per year, in the order of META.tree.years), two years at a time.
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.8.0';
import { track } from './counts.js?v=0.8.0';
import './tips.js?v=0.8.0';
import { initTowns } from './towns.js?v=0.8.0';

const DATA_V = '0.8.0', BUILD_AT = '2026-12-23 21:38';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (x, d = 0) => Number(x).toLocaleString(lang === 'es' ? 'es-ES' : 'en-GB', { maximumFractionDigits: d });
const ha = x => x >= 10 ? num(x) : num(x, 1);
const signed = x => (x > 0 ? '+' : x < 0 ? '−' : '±') + ha(Math.abs(x));

// --- colours --------------------------------------------------------------------------------
// The common species get their own colour; the rest take the colour of their kind and origin.
// Introduced conifers are warm (orange, brown, pink), eucalyptus blue, native broadleaves green.
const OWN = {
  28: '#e08a2e', 26: '#a5602a', 25: '#7b5b4a', 21: '#c9a66b', 34: '#b0546b', 35: '#d8b55a', 18: '#9c6f8a',
  902: '#d4477d', 901: '#8e2d4f', 921: '#c77c5a',
  64: '#2b5fb4', 61: '#6d9bd8', 60: '#a5bfe6', 63: '#a5bfe6', 62: '#a5bfe6',
  48: '#c86b4f', 92: '#bfa04a', 960: '#bdb7a3', 961: '#cdb497', 962: '#c4bca7',
  71: '#1f5f2a', 982: '#4f9a46', 41: '#86b84a', 42: '#9bc25b', 43: '#a9c96c', 44: '#6f8f3a', 45: '#3e5d34',
  50: '#4fae9b', 72: '#8c7a3a', 981: '#7aa37a', 243: '#93a95a',
};
const BY_KIND = { 'broadleaf native': '#b4cf9a', 'broadleaf introduced': '#b9c6d6', 'conifer native': '#a8b08a',
  'conifer introduced': '#dcbd9c', 'broadleaf mixed': '#c8cbb2', 'conifer mixed': '#d2c6b4', mixed: '#c9c4b0' };
const NO_TREE = '#efece4', OTHER_TREE = '#d9d6cc', OUTLINE = '#241a12', SAME = '#e3e0d7';
const KEPT = '#3d3d3d', GAINED = '#1b9e77', LOST = '#d95f02', NOT_COMPARED = '#c9ccd4', WOODED = '#a9b48f';
const colourOf = s => OWN[s.code] || BY_KIND[`${s.kind} ${s.origin}`] || BY_KIND[s.kind] || BY_KIND.mixed;
// a colour as one 32-bit pixel, in the byte order of ImageData on a little-endian machine
const px = hex => { const n = parseInt(hex.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

// --- data -----------------------------------------------------------------------------------
let META, SP, BY_CODE, YEARS, W, H;
const grids = new Map();                     // year -> Uint8Array, one byte per cell
let towns = null;                           // the search box for a municipality
let muniGrid = null, regionGrid = null;   // municipality (index + 1) and region (1 Basque, 2 Cantabria) of each cell

async function pixels(url) {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
async function bytes(url) {
  const data = await pixels(url), out = new Uint8Array(data.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4];
  return out;
}
async function places() {                    // munis.png: red + 256 * green the municipality, blue the region
  const data = await pixels(`bosques/data/munis.png?v=${DATA_V}`), n = data.length / 4;
  muniGrid = new Uint16Array(n); regionGrid = new Uint8Array(n);
  for (let i = 0; i < n; i++) { muniGrid[i] = data[i * 4] | (data[i * 4 + 1] << 8); regionGrid[i] = data[i * 4 + 2]; }
}
const inCantabria = k => regionGrid?.[k] === 2;
let tcGrid = null, tcLoading = null;         // tree cover of Cantabria, 1957, 2020 and 2023
const treeCover = () => tcLoading ??= bytes(`bosques/data/tc.png?v=${DATA_V}`).then(a => (tcGrid = a));
// The Basque classes the Cantabria map does not use as a main species. For two of them it has its own
// formation (form.png: 1, 2... in the order of META.can.form.codes), drawn and counted instead.
let formGrid = null, formLoading = null;
const formations = () => formLoading ??= bytes(`bosques/data/form.png?v=${DATA_V}`).then(a => (formGrid = a));
const formOf = s => s ? META.can.form.codes.indexOf(s.code) : -1;
const notInCantabria = s => !s.can && (s.kind === 'mixed' || s.code === 59);
const loading = new Map();
function grid(year) {
  if (!loading.has(year)) loading.set(year, bytes(`bosques/data/y${year}.png?v=${DATA_V}`).then(a => (grids.set(year, a), a)));
  return loading.get(year);
}

// --- state and the address bar --------------------------------------------------------------
const state = { reg: null, year: null, sp: null, cmp: null, muni: null, tc: null };   // tc: two tree-cover years, or null
// The pairs of tree-cover years on offer. 2023 comes from another kind of map (see the note it shows)
// The published data may come without it (scripts/tree_cover.py): then nothing of it shows
const PAIRS = [[1957, 2020], [2020, 2023], [1957, 2023]], pairs = () => META.tree ? PAIRS : [];
const wooded = (v, y) => ((v - 1) >> META.tree.years.indexOf(y)) & 1;
const otherMethod = pair => pair?.includes(2023);
// One region alone, or both (null). Its link says region=pv or region=cantabria.
const REGIONS = { eus: 'pv', can: 'cantabria' };
const shows = reg => !state.reg || state.reg === reg;
const growsHere = s => (shows('eus') && s.ha.some(v => v)) || (shows('can') && (s.can > 0 || META.can.form.ha[formOf(s)] > 0));
const home = () => state.reg ? regionBox(state.reg) : META.bounds;
// What the region on show does not have is let go: Cantabria has one edition, so no years to compare
function keepToRegion() {
  if (!shows('eus')) state.cmp = null;
  if (!shows('can')) state.tc = null;
  if (state.sp && !growsHere(SP[state.sp])) state.sp = null;
  if (state.muni && !shows(META.munis[state.muni - 1].reg)) state.muni = null;
}
function readAddress() {
  const q = new URLSearchParams(location.search);
  state.reg = Object.keys(REGIONS).find(r => REGIONS[r] === q.get('region')?.toLowerCase()) ?? null;
  const y = +q.get('y');
  state.year = YEARS.includes(y) ? y : YEARS.at(-1);
  const c = +q.get('c');
  state.cmp = YEARS.includes(c) && c !== state.year ? c : null;
  state.sp = BY_CODE.get(+q.get('s'))?.i ?? null;
  const tc = q.get('tc');
  state.tc = (tc === '1' ? pairs()[0] : pairs().find(p => p.join('-') === tc)) || null;
  const m = META.munis.findIndex(x => x.id === q.get('m'));
  state.muni = m >= 0 ? m + 1 : null;
  keepToRegion();
}
// The view of the map, in the address only once the reader has moved it: v=lat_lng_zoom. A view the page
// chose itself (everything, a municipality, Cantabria) needs no saying, and adapts to each screen.
let view = null, base = null, fitting = false;
function readView() {
  const p = (new URLSearchParams(location.search).get('v') || '').split('_').map(Number);
  return p.length === 3 && p.every(Number.isFinite) && L.latLngBounds(META.bounds).pad(0.5).contains([p[0], p[1]]) ? p : null;
}
// The framing keeps clear of the key: the whole map if nothing framed falls under it, else the room to its
// right or above it, whichever shows the most. A phone has no such room and frames as if there were no key.
let framed = null;
const ROOMY = matchMedia('(min-width: 761px)');
function fit(box, options) {
  framed = [box, options];
  const [px, py] = options.padding, key = inMap($('#legend')), { clientWidth: w, clientHeight: h } = $('#map'), go = o => {
    map.fitBounds(box, { maxZoom: options.maxZoom, animate: false, ...o }); return { o, z: map.getZoom(), under: underKey() }; };
  fitting = true;
  const whole = go({ padding: options.padding });
  if (ROOMY.matches && whole.under) {
    const rest = [w - key.right > 200 && { paddingTopLeft: [key.right + 8, py], paddingBottomRight: [px, py] },
      key.top > 110 && { paddingTopLeft: [px, Math.max(py, 34)], paddingBottomRight: [px, h - key.top + 8] }].filter(Boolean).map(go);   // 34: the dates
    const best = [whole, ...rest].sort((a, b) => a.under - b.under || b.z - a.z)[0];
    go(best.o);
  }
  fitting = false;
  view = null; base = [map.getCenter(), map.getZoom()];
}
// How many of the municipalities framed touch the key
function underKey() {
  const key = inMap($('#legend')), all = L.latLngBounds(framed[0]);
  if (key.right - key.left < 30) return 0;       // not written yet
  return META.munis.filter(m => {
    if (!shows(m.reg)) return false;
    if (!all.contains(L.latLngBounds(m.box).getCenter())) return false;
    const a = map.latLngToContainerPoint([m.box[1][0], m.box[0][1]]), b = map.latLngToContainerPoint([m.box[0][0], m.box[1][1]]);
    return a.x < key.right && b.x > key.left && a.y < key.bottom && b.y > key.top;
  }).length;
}
// The key has grown, or the window has changed: frame again, unless the reader has moved the map
function reframe() {
  if (view || !framed || !ROOMY.matches || !underKey()) return;
  fitting = true; map.invalidateSize({ animate: false, pan: false }); fitting = false;
  fit(...framed);
}
function moved() {
  if (fitting) return;
  const c = map.getCenter(), z = map.getZoom();
  // a window resize also ends in a move, of a pixel or none
  if (!view && base && z === base[1] && map.project(c, z).distanceTo(map.project(base[0], z)) < 3) return;
  view = [+c.lat.toFixed(4), +c.lng.toFixed(4), +z.toFixed(2)];
  writeAddress();
}
function writeAddress() {
  const q = new URLSearchParams();
  if (state.reg) q.set('region', REGIONS[state.reg]);
  if (shows('eus') && state.year !== YEARS.at(-1)) q.set('y', state.year);
  if (state.sp) q.set('s', SP[state.sp].code);
  if (state.cmp) q.set('c', state.cmp);
  if (state.tc) q.set('tc', state.tc.join('-'));
  if (state.muni) q.set('m', META.munis[state.muni - 1].id);
  if (view) q.set('v', view.join('_'));
  if (chosen()) q.set('lang', lang);
  history.replaceState(null, '', q.size ? `?${q}` : location.pathname);
}

// --- names ----------------------------------------------------------------------------------
const spName = s => s[lang] || s.en;
const spFull = s => `${esc(spName(s))}${s.sci ? ` <i>${esc(s.sci)}</i>` : ''}`;
const kindOf = y => META.editions.find(e => e.year === y).kind;
const kindLabel = y => t(kindOf(y) === 'inventory' ? 'inventory' : 'yearly map');
const yi = y => YEARS.indexOf(y);

// --- the map --------------------------------------------------------------------------------
let map, ctx, image;
// An image overlay whose image is a canvas: Leaflet places and scales it like any picture.
const CanvasLayer = L.ImageOverlay.extend({
  _initImage() {
    const el = this._image = this.options.canvas;
    L.DomUtil.addClass(el, 'leaflet-image-layer');
    if (this._zoomAnimated) L.DomUtil.addClass(el, 'leaflet-zoom-animated');
    el.onselectstart = L.Util.falseFn;
    el.onmousemove = L.Util.falseFn;
    this._updateOpacity();
  },
});

function initMap() {
  map = L.map('map', { zoomSnap: 0.25, minZoom: ROOMY.matches ? 6.5 : 8, maxZoom: 16 });
  // OpenStreetMap in grey under the cells, so the only colours on the map are the trees
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'grey', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  canvas.className = 'cells';
  ctx = canvas.getContext('2d');
  image = ctx.createImageData(W, H);
  new CanvasLayer('', META.bounds, { canvas, opacity: 0.85 }).addTo(map);
  fit(home(), { padding: [6, 6] });
  map.on('moveend', moved);
  map.on('move zoomend resize', dates);
  const sizes = new ResizeObserver(() => { reframe(); dates(); });
  sizes.observe($('#legend')); sizes.observe($('#map'));
  map.on('zoomstart', () => { for (const id of ['#date-eus', '#date-can']) $(id).style.visibility = 'hidden'; });
  map.on('click', e => clickAt(e.latlng));
  map.on('mousemove', e => hoverAt(e.latlng, e.containerPoint));
  map.on('mouseout', () => { $('#hover').hidden = true; });
}

function cellAt(latlng) {
  const P = ll => L.Projection.SphericalMercator.project(L.latLng(ll));
  const p = P(latlng), a = P([META.bounds[1][0], META.bounds[0][1]]), b = P([META.bounds[0][0], META.bounds[1][1]]);
  const c = Math.floor((p.x - a.x) / (b.x - a.x) * W), r = Math.floor((p.y - a.y) / (b.y - a.y) * H);
  const k = c >= 0 && c < W && r >= 0 && r < H ? r * W + c : -1;
  return k >= 0 && shows(inCantabria(k) ? 'can' : 'eus') ? k : -1;       // a region left out is not there to touch
}

// --- drawing --------------------------------------------------------------------------------
let drawn = 0;
async function draw() {
  const ticket = ++drawn;
  const f = formOf(SP[state.sp]);
  const [now, then, tc, form] = await Promise.all([grid(state.year), state.cmp ? grid(state.cmp) : null, state.tc ? treeCover() : null, f >= 0 ? formations() : null]);
  if (ticket !== drawn) return;
  const out = new Uint32Array(image.data.buffer), n = W * H, sel = state.sp;
  const lut = new Uint32Array(256);
  lut[1] = px(NO_TREE);
  for (const s of META.species) lut[s.i] = sel ? px(s.i === sel ? colourOf(s) : OTHER_TREE) : px(colourOf(s));
  const none = px(NO_TREE), other = px(OTHER_TREE), lost = px(LOST), flat = px(NOT_COMPARED), reg = regionGrid;
  if (sel && then) {
    const kept = px(KEPT), gained = px(GAINED), here = lut[sel];
    for (let i = 0; i < n; i++) {
      const a = now[i], b = then[i];
      out[i] = a === 0 ? 0 : reg[i] === 2 ? (a === sel ? here : flat) : a === sel ? (b === sel ? kept : gained) : b === sel ? lost : a > 1 ? other : none;
    }
  } else if (then) {
    const same = px(SAME);
    for (let i = 0; i < n; i++) {
      const a = now[i], b = then[i];
      out[i] = a === 0 ? 0 : reg[i] === 2 ? flat : a === b || (a < 2 && b < 2) ? (a > 1 ? same : none) : a > 1 ? lut[a] : lost;
    }
  } else {
    for (let i = 0; i < n; i++) out[i] = lut[now[i]];
  }
  if (form) {                                  // Cantabria: its own formation for this Basque class
    const here = px(colourOf(SP[sel]));
    for (let i = 0; i < n; i++) if (form[i] === f + 1) out[i] = here;
  }
  if (tc) {                                    // Cantabria: its tree cover in two years instead
    const [a, b] = state.tc, by = new Uint32Array(256), cls = [px(NO_TREE), px(GAINED), px(LOST), px(WOODED)];
    for (let v = 1; v < 256; v++) by[v] = cls[wooded(v, b) + 2 * wooded(v, a)];
    for (let i = 0; i < n; i++) if (tc[i]) out[i] = by[tc[i]];
  }
  if (state.muni && muniGrid) {                // the chosen municipality's outline
    const m = state.muni, line = px(OUTLINE);
    for (let i = W; i < n - W; i++)
      if (muniGrid[i] === m && (muniGrid[i - 1] !== m || muniGrid[i + 1] !== m || muniGrid[i - W] !== m || muniGrid[i + W] !== m)) out[i] = line;
  }
  if (state.reg) {                             // one region alone: the other is not drawn
    const only = state.reg === 'can' ? 2 : 1;
    for (let i = 0; i < n; i++) if (reg[i] !== only) out[i] = 0;
  }
  ctx.putImageData(image, 0, 0);
  legend();
}

// Two editions straddle a new inventory when one is before 2018 and the other from 2018 on, or
// one is 2005 and the other later: the map was read anew from the air photos in between.
const straddles = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b); return (lo < 2018 && hi >= 2018) || (lo < 2010 && hi >= 2010); };

function legend() {
  const sw = (c, label) => `<li><i style="background:${c}"></i>${label}</li>`;
  const s = SP[state.sp], y = state.year, c = state.cmp;
  const here = x => (shows('eus') ? x.ha[yi(y)] : 0) + (shows('can') ? x.can : 0);
  let rows;
  if (s && c) rows = [sw(KEPT, `${t('there in')} ${c} ${t('and in')} ${y}`), sw(GAINED, `${t('new between')} ${c} ${t('and')} ${y}`),
    sw(LOST, `${t('there in')} ${c}, ${t('not in')} ${y}`), sw(OTHER_TREE, t('other trees')), sw(NO_TREE, t('no tree species'))];
  else if (s) rows = [sw(colourOf(s), esc(spName(s))), sw(OTHER_TREE, t('other trees')), sw(NO_TREE, t('no tree species'))];
  else if (c) rows = [`<li class="say">${t('In colour, the main species of')} ${y} ${t('where it differs from')} ${c}.</li>`,
    sw(LOST, `${t('trees in')} ${c}, ${t('none in')} ${y}`), sw(SAME, t('same species'))];
  else if (state.tc) rows = [...META.species.filter(x => OWN[x.code]).sort((a, b) => b.ha[yi(y)] - a.ha[yi(y)]).slice(0, 6).map(x => sw(colourOf(x), esc(spName(x)))),
    `<li class="say">${t('and other species')}</li>`];
  else rows = [...META.species.filter(x => OWN[x.code] && here(x)).sort((a, b) => here(b) - here(a)).slice(0, 14).map(x => sw(colourOf(x), esc(spName(x)))),
    sw(BY_KIND['broadleaf native'], t('other native broadleaves')), sw(BY_KIND['conifer introduced'], t('other introduced conifers')),
    sw(BY_KIND['broadleaf introduced'], t('other introduced broadleaves')), sw(NO_TREE, t('no tree species'))];
  if (c && shows('can') && s && (s.can || formOf(s) >= 0)) rows.push(sw(colourOf(s), `${esc(spName(s))} ${t('in Cantabria')}, ${META.can.year.replace('c.', t('c.'))}`));
  if (c && shows('can') && !state.tc) rows.push(sw(NOT_COMPARED, t('Cantabria: one edition only, not compared')));
  const [t0, t1] = state.tc || [];
  const tree = state.tc ? `<p class="say"><b>${t('Cantabria, tree cover')}</b></p><ul>${[sw(WOODED, `${t('trees in')} ${t0} ${t('and in')} ${t1}`),
    sw(GAINED, `${t('trees in')} ${t1}, ${t('none in')} ${t0}`), sw(LOST, `${t('trees in')} ${t0}, ${t('none in')} ${t1}`), sw(NO_TREE, t('no trees either year'))].join('')}</ul>`
    + (otherMethod(state.tc) ? `<p class="warn">${t('2023 comes from another kind of map, a classification of the August 2023 images: part of the change is the method, not the forest.')}</p>` : '') : '';
  $('#legend').innerHTML = `<div class="${state.tc ? 'eus' : ''}"><div class="when">${[shows('eus') && `<b>${t('The Basque Country')}, ${y}</b> <small>${kindLabel(y)}</small>`,
    shows('can') && !c && !state.tc && `<b>Cantabria, ${canDate()}</b> <small>${t('one edition only')}</small>`].filter(Boolean).join('<br>')}</div><ul class="${rows.length > 9 ? 'many' : ''}">${rows.join('')}</ul></div>`
    + tree
    + (c && straddles(c, y) ? `<p class="warn">${t('Between these years the map was read anew from the air photos: part of the change is a new reading, not a new forest.')}</p>` : '');
  $('#legend-note').hidden = !$('#legend .warn');       // a folded key still says that it holds a warning
  reframe(); dates();
}

// --- the date of each region, written over it --------------------------------------------------
// The two regions are never of the same date, so each carries its own: above the part of it in view.
const canDate = () => META.can.year.replace('c.', t('c.'));
function dates() {
  if (!map) return;
  const c = state.cmp, [a, b] = c ? [Math.min(c, state.year), Math.max(c, state.year)] : [];
  $('#date-eus').innerHTML = `<b>${t('The Basque Country')}</b> ${c ? `${a} ${t('to')} ${b}` : state.year}`;
  $('#date-can').innerHTML = `<b>Cantabria</b> ${state.tc ? `${t('tree cover')} ${state.tc.join(` ${t('to')} `)}` : canDate()}`;
  const holder = map.getContainer(), size = { x: holder.clientWidth, y: holder.clientHeight };   // Leaflet's own size lags a resize
  const taken = [...document.querySelectorAll('#legend, #open-legend, #map .leaflet-control')].map(inMap).filter(o => o.right > o.left);
  for (const [id, reg] of [['#date-can', 'can'], ['#date-eus', 'eus']]) {
    if (!shows(reg)) { $(id).style.visibility = 'hidden'; continue; }
    const el = $(id), box = regionBox(reg), nw = map.latLngToContainerPoint([box[1][0], box[0][1]]), se = map.latLngToContainerPoint([box[0][0], box[1][1]]);
    const x0 = Math.max(nw.x, 0), x1 = Math.min(se.x, size.x), w = el.offsetWidth, h = el.offsetHeight;
    const at = x1 - x0 > 30 && se.y > 30 && nw.y < size.y && freePlace((x0 + x1) / 2 - w / 2, nw.y - h - 4, w, h, x0, x1, size, taken);
    el.style.visibility = at ? 'visible' : 'hidden';
    if (!at) continue;
    el.style.left = `${at.left}px`; el.style.top = `${at.top}px`;
    taken.push({ left: at.left, right: at.left + w, top: at.top, bottom: at.top + h });
  }
}

function inMap(el) {
  const o = $('#map').getBoundingClientRect(), r = el.getBoundingClientRect();
  return { left: r.left - o.left, right: r.right - o.left, top: r.top - o.top, bottom: r.bottom - o.top };
}

// The free place nearest to the wanted one, clear of the key, the zoom buttons and the other date.
// Leaving the width of its own region (x0 to x1) costs more than moving up or down.
const GAP = 6;
function freePlace(x, y, w, h, x0, x1, size, taken) {
  const inside = (v, max) => Math.max(8, Math.min(v, max - 8));
  const wx = inside(x, size.x - w), wy = inside(y, size.y - h);
  const lefts = [wx, ...taken.flatMap(o => [o.right + GAP, o.left - w - GAP])], tops = [wy, 8, ...taken.flatMap(o => [o.bottom + GAP, o.top - h - GAP])];
  let best = null;
  for (const left of lefts) for (const top of tops) {
    if (left < 8 || top < 8 || left + w > size.x - 8 || top + h > size.y - 8) continue;
    if (taken.some(o => left < o.right + GAP - .5 && left + w > o.left - GAP + .5 && top < o.bottom + GAP - .5 && top + h > o.top - GAP + .5)) continue;
    const mid = left + w / 2, cost = Math.hypot(left - wx, top - wy) + 3 * Math.max(0, x0 - mid, mid - x1);
    if (!best || cost < best.cost) best = { left, top, cost };
  }
  return best;
}

// --- hover and click ------------------------------------------------------------------------
function hoverAt(latlng, at) {
  const box = $('#hover'), g = grids.get(state.year), k = cellAt(latlng);
  if (!g || k < 0 || !g[k] || matchMedia('(hover: none)').matches) { box.hidden = true; return; }
  box.textContent = state.tc && tcGrid?.[k] ? tcText(tcGrid[k]) : g[k] > 1 ? spName(SP[g[k]]) : t('no tree species');
  box.style.left = `${at.x + 14}px`; box.style.top = `${at.y + 10}px`;
  box.hidden = false;
}

const tcText = v => { const [a, b] = state.tc, x = wooded(v, a), y = wooded(v, b);
  return x && y ? `${t('trees in')} ${a} ${t('and in')} ${b}` : y ? `${t('trees in')} ${b}, ${t('none in')} ${a}` : x ? `${t('trees in')} ${a}, ${t('none in')} ${b}` : t('no trees either year'); };
const tcYears = v => META.tree.years.map(y => `${y} ${wooded(v, y) ? t('yes') : t('no')}`).join(', ');

async function clickAt(latlng) {
  const k = cellAt(latlng);
  if (k < 0 || !grids.get(state.year)?.[k]) return;
  track('cell');
  const pop = L.popup({ maxWidth: 300 }).setLatLng(latlng).setContent(`<p class="aside">${t('Loading…')}</p>`).openOn(map);
  const m = muniGrid?.[k] ? META.munis[muniGrid[k] - 1] : null;
  const head = m ? `<button type="button" class="link" data-muni="${muniGrid[k]}">${esc(m.name)}</button>` : '';
  if (inCantabria(k)) {
    const v = grids.get(state.year)[k], [cover, form] = await Promise.all([META.tree ? treeCover() : null, formations()]), c = cover?.[k], wood = form[k] && BY_CODE.get(META.can.form.codes[form[k] - 1]);
    pop.setContent(`${head}<ul class="history"><li><span>${META.can.year.replace('c.', t('c.'))}</span>${v > 1
      ? `<button type="button" class="link" data-sp="${v}"><i style="background:${colourOf(SP[v])}"></i>${esc(spName(SP[v]))}</button>` : `<em>${t('no tree species')}</em>`}</li></ul>
      <p class="aside">${t('The main species of this 50 m square in the national forest map, the only edition for Cantabria.')}</p>
      ${wood ? `<p><b>${t('Kind of wood')}:</b> <button type="button" class="link" data-sp="${wood.i}">${t(FORM_NAME[wood.code])}</button>.</p>` : ''}
      ${c ? `<p><b>${t('Tree cover')}:</b> ${tcYears(c)}.</p>` : ''}`);
    return;
  }
  const all = await Promise.all(YEARS.map(grid));
  const runs = [];
  all.forEach((g, i) => { const v = g[k]; if (runs.length && runs.at(-1).v === v) runs.at(-1).to = YEARS[i]; else runs.push({ v, from: YEARS[i], to: YEARS[i] }); });
  pop.setContent(`${head || `<p class="aside">${t('Land shared by several municipalities')}</p>`}
    <ul class="history">${runs.map(r => `<li><span>${r.from === r.to ? r.from : `${r.from} ${t('to')} ${r.to}`}</span>${r.v > 1
      ? `<button type="button" class="link" data-sp="${r.v}"><i style="background:${colourOf(SP[r.v])}"></i>${esc(spName(SP[r.v]))}</button>` : `<em>${t('no tree species')}</em>`}</li>`).join('')}</ul>
    <p class="aside">${t('The main species of this 50 m square in each edition.')}</p>`);
}

// --- the side panel -------------------------------------------------------------------------
function chart(series, colour) {
  const w = 300, h = 120, top = 8, right = 44, bottom = 18, left = 8;
  const x0 = YEARS[0], x1 = YEARS.at(-1), peak = Math.max(...series), max = peak * 1.08 || 1;
  const X = y => left + (y - x0) / (x1 - x0) * (w - right - left), Y = v => top + (1 - v / max) * (h - top - bottom);
  const shade = [[2005, 2010], [2016, 2018]].map(([a, b]) => `<rect x="${X(a)}" y="${top}" width="${X(b) - X(a)}" height="${h - top - bottom}" class="jump"/>`).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${t('Hectares by edition')}">${shade}
    <polyline points="${YEARS.map((y, i) => `${X(y).toFixed(1)},${Y(series[i]).toFixed(1)}`).join(' ')}" fill="none" stroke="${colour}" stroke-width="2"/>
    ${YEARS.map((y, i) => `<circle cx="${X(y)}" cy="${Y(series[i])}" r="${y === state.year ? 4.5 : 2.5}" fill="${y === state.year ? colour : '#fff'}" stroke="${colour}" stroke-width="1.5"><title>${y}: ${ha(series[i])} ha</title></circle>`).join('')}
    <text x="${w - right + 4}" y="${Y(peak) + 4}" class="ax">${ha(peak)}</text><text x="${w - right + 4}" y="${Y(0)}" class="ax">0 ha</text>
    <text x="${X(x0)}" y="${h - 3}" class="ax">${x0}</text><text x="${X(x1)}" y="${h - 3}" class="ax" text-anchor="end">${x1}</text></svg>
    <p class="aside small">${t('Shaded: years between two inventories, where part of the change is a new reading of the air photos.')}</p>`;
}

const ref = () => state.cmp ?? YEARS[0];
const table = (rows, head, more) => `<table class="t"><thead><tr><th>${head}</th><th class="n">${ref()}</th><th class="n">${state.year}</th><th class="n">${t('change')}</th></tr></thead><tbody>${rows.join('')}</tbody></table>${more}`;
const row = (label, a, b, attrs) => `<tr ${attrs}><td>${label}</td><td class="n">${ha(a)}</td><td class="n">${ha(b)}</td><td class="n ${b > a ? 'up' : b < a ? 'down' : ''}">${signed(b - a)}</td></tr>`;
const dot = s => `<i class="dot" style="background:${colourOf(s)}"></i>`;
let showAll = false;
const cut = (list, n) => [list.slice(0, showAll ? Infinity : n), list.length > n && !showAll ? `<button type="button" class="more" data-all>${t('Show all')} (${list.length})</button>` : ''];

// Tree cover, a different measure from the forest map: any trees seen from the air, species or not
const oneEdition = () => META.tree ? t('The forest map of Cantabria has one edition only, so its species do not change over time. Its tree cover does:') : t('The forest map of Cantabria has one edition only, so its species do not change over time.');
function treeLine(v) {
  if (!v) return '';
  const ys = META.tree.years;
  return `<p><b>${t('Tree cover')}:</b> ${ys.map((y, k) => `${ha(v[k])} ha ${t('in')} ${y}`).join(', ')}.
    ${state.tc ? '' : `<button type="button" class="link" data-tc>${t('See it on the map')}</button>`}</p>
    <p class="aside small">${t('2023 comes from another kind of map, a classification of the August 2023 images: part of the change is the method, not the forest.')}</p>
    <p class="aside small">${t('Tree cover counts every tree seen in the air photos of each year, with or without a species: a different measure from the forest map.')}</p>`;
}
function treeTable() {
  const [a, b] = state.tc, ka = META.tree.years.indexOf(a), kb = META.tree.years.indexOf(b);
  const list = META.munis.map((x, i) => ({ x, i: i + 1 })).filter(z => z.x.tree).sort((p, q) => (q.x.tree[kb] - q.x.tree[ka]) - (p.x.tree[kb] - p.x.tree[ka]));
  const [shown, more] = cut(list, 15);
  return `<h3>${t('Tree cover by municipality, largest gain first')}</h3><table class="t"><thead><tr><th>${t('Municipality')}</th><th class="n">${a}</th><th class="n">${b}</th><th class="n">${t('change')}</th></tr></thead>
    <tbody>${shown.map(z => row(esc(z.x.name), z.x.tree[ka], z.x.tree[kb], `data-muni="${z.i}" class="go"`)).join('')}</tbody></table>${more}`;
}

// What Cantabria's map calls the woods that have a class of their own in the Basque map
const FORM_NAME = { 50: 'riverside woodland', 982: 'mixed Atlantic broadleaves' };
const formLine = v => v.some(x => x) ? `<p>${t('By kind of wood')}: ${META.can.form.codes.map((c, k) => v[k] ? `<button type="button" class="link" data-sp="${BY_CODE.get(c).i}">${t(FORM_NAME[c])}</button> <b>${ha(v[k])} ha</b>` : '').filter(Boolean).join(', ')}. <span class="aside">${t('Already counted below, each under its main tree.')}</span></p>` : '';

function panel() {
  const body = $('#detail-body'), y = yi(state.year), r = yi(ref());
  $('#detail-close').hidden = !(state.sp || state.muni);
  towns?.label(state.muni ? META.munis[state.muni - 1].id : null, state.muni ? META.munis[state.muni - 1].name : '');
  const s = SP[state.sp], m = state.muni ? META.munis[state.muni - 1] : null;
  let html;
  const canYear = META.can.year.replace('c.', t('c.'));
  const one = (rows, head, more) => `<table class="t"><thead><tr><th>${head}</th><th class="n">${canYear}</th></tr></thead><tbody>${rows.join('')}</tbody></table>${more}`;
  const row1 = (label, v, attrs) => `<tr ${attrs}><td>${label}</td><td class="n">${ha(v)}</td></tr>`;
  if (m && m.reg === 'can') {
    const list = Object.entries(m.ha).map(([i, v]) => ({ s: SP[+i], v })).sort((p, q) => q.v - p.v);
    const [shown, more] = cut(list, 15);
    html = `<p class="kicker">${esc(m.prov)}</p><h2>${esc(m.name)}</h2>
      <p class="where">${ha(m.land)} ha ${t('mapped')}, ${ha(list.reduce((sum, x) => sum + x.v, 0))} ha ${t('with a tree species in the national forest map of')} ${canYear}.
      ${oneEdition()}</p>
      ${treeLine(m.tree)}
      ${s ? `<p>${dot(s)} ${spFull(s)}: ${notInCantabria(s) ? (formOf(s) >= 0 ? `<b>${ha(m.form[formOf(s)])} ha</b> ${t('by kind of wood, not by main species')}` : t('the map of Cantabria does not use this class')) : `<b>${ha(m.ha[state.sp] || 0)} ha</b>`}</p>` : ''}
      ${formLine(m.form)}
      ${one(shown.map(x => row1(`${dot(x.s)}${esc(spName(x.s))}`, x.v, `data-sp="${x.s.i}" class="go${x.s.i === state.sp ? ' on' : ''}"`)), t('Main species, ha'), more)}`;
  } else if (m) {
    const list = Object.entries(m.ha).map(([i, v]) => ({ s: SP[+i], a: v[r], b: v[y] })).filter(x => x.a || x.b).sort((p, q) => q.b - p.b || q.a - p.a);
    const [shown, more] = cut(list, 15);
    html = `<p class="kicker">${esc(m.prov)}</p><h2>${esc(m.name)}</h2>
      <p class="where">${ha(m.land)} ha ${t('mapped')}, ${ha(list.reduce((sum, x) => sum + x.b, 0))} ha ${t('with a tree species in')} ${state.year}.</p>
      ${s ? `<p>${dot(s)} ${spFull(s)}: <b>${ha(m.ha[state.sp]?.[y] || 0)} ha</b> ${t('in')} ${state.year}</p>${m.ha[state.sp] ? chart(m.ha[state.sp], colourOf(s)) : ''}` : ''}
      ${table(shown.map(x => row(`${dot(x.s)}${esc(spName(x.s))}`, x.a, x.b, `data-sp="${x.s.i}" class="go${x.s.i === state.sp ? ' on' : ''}"`)), t('Main species, ha'), more)}`;
  } else if (s) {
    const munis = META.munis.map((x, i) => ({ x, i: i + 1, a: x.ha[state.sp]?.[r] || 0, b: x.ha[state.sp]?.[y] || 0 })).filter(z => z.x.reg === 'eus' && (z.a || z.b))
      .sort((p, q) => Math.abs(q.b - q.a) - Math.abs(p.b - p.a) || q.b - p.b);
    const [shown, more] = cut(munis, 15);
    const canMunis = META.munis.map((x, i) => ({ x, i: i + 1, v: x.reg !== 'can' ? 0 : (formOf(s) >= 0 ? x.form[formOf(s)] : x.ha[state.sp]) || 0 })).filter(z => z.v).sort((p, q) => q.v - p.v);
    const [canShown, canMore] = state.reg === 'can' ? cut(canMunis, 15) : [canMunis.slice(0, 10), ''];
    const kind = { conifer: 'Conifer', broadleaf: 'Broadleaf' }[s.kind] || 'Mixture';
    const origin = { native: 'native here', introduced: 'introduced' }[s.origin] || 'native and introduced';
    html = `<p class="kicker">${dot(s)} ${t(kind)} · ${t(origin)}</p>
      <h2>${esc(spName(s))}</h2><p class="where">${s.sci ? `<i>${esc(s.sci)}</i>` : ''}${s.eu ? ` · <span lang="eu">${esc(s.eu)}</span>` : ''}</p>
      ${shows('eus') ? `<h3>${t('The Basque Country')}</h3>
      <p><b>${ha(s.ha[y])} ha</b> ${t('as main species in')} ${state.year}; ${ha(s.ha[r])} ha ${t('in')} ${ref()} (${signed(s.ha[y] - s.ha[r])}).</p>
      ${s.ha.some(v => v) ? chart(s.ha, colourOf(s)) : ''}
      ${s.ha.some(v => v) ? `<h3>${t('By municipality, largest change first')}</h3>
      ${table(shown.map(z => row(esc(z.x.name), z.a, z.b, `data-muni="${z.i}" class="go"`)), t('Municipality'), more)}` : ''}` : ''}
      ${!shows('can') ? '' : `<h3>Cantabria</h3>
      ${!notInCantabria(s) ? `<p><b>${ha(s.can)} ha</b> ${t('as main species in the national forest map of')} ${canYear}.</p>`
        : formOf(s) >= 0 ? `<p><b>${ha(META.can.form.ha[formOf(s)])} ha</b> ${t('of')} ${t(FORM_NAME[s.code])} ${t('in the national forest map of')} ${canYear}.</p>
      <p class="aside small">${t('That map names the main tree of each patch and gives the kind of wood apart: it is the closest match to this Basque class, not the same one. The trees are also counted under their own species.')}</p>`
        : `<p>${t('The map of Cantabria does not use this class: it names the main tree of each patch instead.')}</p>`}
      ${canShown.length ? one(canShown.map(z => row1(esc(z.x.name), z.v, `data-muni="${z.i}" class="go"`)), t('Municipality'), canMore) : ''}`}`;
  } else {
    const list = META.species.filter(x => x.ha[y] || x.ha[r]).sort((p, q) => q.ha[y] - p.ha[y]);
    const [shown, more] = cut(list, 20);
    const eus = `<h2>${t('The Basque Country')}</h2>
      <p class="where">${ha(META.land[y] - META.no_tree[y])} ha ${t('with a tree species in')} ${state.year}, ${t('of')} ${ha(META.land[y])} ha ${t('mapped')}.
      ${t('Pick a species to see where it grows, or click the map to see the history of a place.')}</p>
      ${table(shown.map(x => row(`${dot(x)}${esc(spName(x))}`, x.ha[r], x.ha[y], `data-sp="${x.i}" class="go"`)), t('Main species, ha'), more)}`;
    const inCan = META.species.filter(x => x.can).sort((p, q) => q.can - p.can), [canShown, canMore] = state.reg === 'can' ? cut(inCan, 20) : [inCan.slice(0, 10), ''];
    const can = `<h2>Cantabria</h2>
      <p class="where">${ha(META.can.land - META.can.no_tree)} ha ${t('with a tree species in the national forest map of')} ${canYear}, ${t('of')} ${ha(META.can.land)} ha ${t('mapped')}.
      ${oneEdition()}</p>
      ${treeLine(META.tree?.ha)}
      ${formLine(META.can.form.ha)}
      ${state.tc ? treeTable() : ''}
      ${one(canShown.map(x => row1(`${dot(x)}${esc(spName(x))}`, x.can, `data-sp="${x.i}" class="go"`)), t('Main species, ha'), canMore)}`;
    html = state.reg ? { eus, can }[state.reg] : state.tc ? can + eus.replace('<h2>', '<h2 class="next">') : eus + can.replace('<h2>', '<h2 class="next">');
  }
  body.innerHTML = html + `<p class="aside small">${t('Hectares where the species is the main one of its patch of forest. The map records up to three per patch; only the first is used here.')}</p>`;
}

// --- controls -------------------------------------------------------------------------------
// 2010 is the Basque edition closest to the Cantabria map: the one year to look at both together
const SAME_YEAR = 2010, samePeriod = () => state.year === SAME_YEAR && !state.cmp && !state.tc;
function controls() {
  const [title, tagline] = { eus: ['Forests of the Basque Country', 'Which tree grows where in the Basque Country'], can: ['Forests of Cantabria', 'Which tree grows where in Cantabria'] }[state.reg]
    || ['Forests', 'Which tree grows where in the Basque Country and Cantabria'];
  for (const [id, text] of [['#title', title], ['#tagline', tagline]]) { $(id).__en = text; $(id).textContent = t(text); }   // __en: see applyStatic
  document.title = t(title);
  $('.brand').href = `bosques.html${state.reg ? `?region=${REGIONS[state.reg]}` : ''}`;     // the first view of the link one was given
  $('#reg').innerHTML = [['', t('Everything')], ['eus', t('The Basque Country')], ['can', 'Cantabria']].map(([v, name]) => `<option value="${v}"${v === (state.reg || '') ? ' selected' : ''}>${name}</option>`).join('');
  $('#of-eus').hidden = $('.years').hidden = !shows('eus');
  $('#of-can').hidden = !shows('can') || (!shows('eus') && !META.tree);       // alone and with one map, nothing to choose
  $('#same').hidden = !shows('eus');
  $('#years').innerHTML = YEARS.map(y => `<button type="button" data-year="${y}" aria-pressed="${y === state.year}" class="${kindOf(y)}" title="${kindLabel(y)}">${y}</button>`).join('');
  const most = s => (shows('eus') ? Math.max(...s.ha) : 0) + (shows('can') ? s.can : 0);
  const byHa = META.species.filter(growsHere).sort((a, b) => most(b) - most(a));
  $('#sp').innerHTML = `<option value="">${t('All, by main species')}</option>` + byHa.map(s => `<option value="${s.i}"${s.i === state.sp ? ' selected' : ''}>${esc(spName(s))}</option>`).join('');
  $('#tc').innerHTML = `<option value="">${t('Species')}, ${canDate()}</option>` + pairs().map(p => `<option value="${p.join('-')}"${p === state.tc ? ' selected' : ''}>${t('Tree cover')}, ${p[0]} ${t('to')} ${p[1]}</option>`).join('');
  $('#tc').hidden = !META.tree;
  const strip = $('#years'), on = strip.querySelector('[aria-pressed=true]');       // on a phone the years scroll
  strip.scrollLeft += on.getBoundingClientRect().right - strip.getBoundingClientRect().right + 40;
  $('#same').setAttribute('aria-pressed', String(samePeriod()));
  const filters = [state.reg, state.sp, state.cmp, state.tc].filter(Boolean).length, badge = $('#options-on');   // seen with the options folded
  badge.hidden = !filters; badge.textContent = filters;
  badge.setAttribute('aria-label', `${filters} ${t('filters on')}`);
  $('#cmp').innerHTML = `<option value="">${t('nothing')}</option>` + YEARS.filter(y => y !== state.year).map(y => `<option value="${y}"${y === state.cmp ? ' selected' : ''}>${y}</option>`).join('');
}

function update({ toMuni } = {}) {
  if (state.cmp === state.year) state.cmp = null;
  controls(); dates(); writeAddress(); draw(); panel();
  if (toMuni && state.muni) { fit(META.munis[state.muni - 1].box, { padding: [20, 20], maxZoom: 13 }); writeAddress(); }
}

// --- on a phone, the options and the key are folded -------------------------------------------
// The years stay in sight, in a row of their own under the title; the rest drops down over the map.
const PHONE = matchMedia('(max-width: 640px)');
function unfold(id, open) {
  $(id).setAttribute('aria-expanded', String(open));
  document.body.classList.toggle(id === '#options' ? 'show-options' : 'show-legend', open);
  if (id === '#open-legend') dates();
}
const unfolded = id => $(id).getAttribute('aria-expanded') === 'true';
function arrange() {
  const years = $('.years'), home = $('#cmp').closest('fieldset');
  if (PHONE.matches) $('#bar').append(years); else home.insertBefore(years, $('#cmp').closest('label'));
  unfold('#options', false); unfold('#open-legend', false);
  if (META) controls();                          // moving the strip of years loses its scroll
}
for (const id of ['#options', '#open-legend']) $(id).addEventListener('click', () => unfold(id, !unfolded(id)));
let folding = false;
$('#view-map').addEventListener('pointerdown', e => {
  folding = unfolded('#options') && !!e.target.closest('#map');
  if (folding) unfold('#options', false);
}, true);
// the tap that folds the options does not also ask the map for the history of that place
$('#view-map').addEventListener('click', e => { if (folding) e.stopPropagation(); folding = false; }, true);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || $('#about').open) return;
  for (const id of ['#options', '#open-legend']) if (unfolded(id)) { unfold(id, false); return $(id).focus(); }
});
PHONE.addEventListener('change', arrange);

let timer = null;
function play() {
  if (timer) { clearInterval(timer); timer = null; $('#play').textContent = '▶'; return; }
  track('play');
  YEARS.forEach(grid);
  $('#play').textContent = '❚❚';
  timer = setInterval(() => { state.year = YEARS[(yi(state.year) + 1) % YEARS.length]; update(); }, 1100);
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-year], [data-sp], [data-muni], [data-lang], [data-all], [data-tc], #detail-close, #play, #same');
  if (!el) return;
  if (el.id === 'play') return play();
  if (el.id === 'same') {
    if (timer) play();                          // stop the years going by
    state.year = samePeriod() ? YEARS.at(-1) : SAME_YEAR; state.cmp = null; state.tc = null;
    track('same-period'); return update();
  }
  if (el.dataset.tc !== undefined) return setTreeCover(PAIRS[0]);
  if (el.dataset.lang) { setLang(el.dataset.lang); controls(); dates(); panel(); legend(); showSources(); writeAddress(); return; }
  if (el.dataset.year) state.year = +el.dataset.year;
  else if (el.dataset.sp) { state.sp = +el.dataset.sp; showAll = false; map.closePopup(); }
  else if (el.dataset.muni) { state.muni = +el.dataset.muni; showAll = false; map.closePopup(); return update({ toMuni: true }); }
  else if (el.dataset.all !== undefined) { showAll = true; return panel(); }
  else if (el.id === 'detail-close') { if (state.muni) state.muni = null; else state.sp = null; showAll = false; }
  update();
});
$('#sp').addEventListener('change', e => { state.sp = +e.target.value || null; showAll = false; track('species'); update(); });
$('#reg').addEventListener('change', e => {
  if (timer) play();                            // stop the years going by
  state.reg = e.target.value || null; showAll = false;
  keepToRegion(); track('region'); map.closePopup();
  if (!state.muni) fit(home(), { padding: [6, 6] });
  update({ toMuni: !!state.muni });
});
function setTreeCover(pair) {
  const was = state.tc;
  state.tc = pair; showAll = false;
  if (pair) { track('tree-cover'); if (!was && !state.muni) fit(regionBox('can'), { padding: [10, 10] }); }
  update();
}
$('#tc').addEventListener('change', e => setTreeCover(pairs().find(p => p.join('-') === e.target.value) || null));
$('#cmp').addEventListener('change', e => { state.cmp = +e.target.value || null; track('compare'); update(); });
document.addEventListener('keydown', e => {
  if (!shows('eus') || e.target.closest('input, select, textarea, dialog') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const k = yi(state.year) + (e.key === 'ArrowRight' ? 1 : -1);
  if (k >= 0 && k < YEARS.length) { state.year = YEARS[k]; update(); }
});

const boxes = {};
function regionBox(reg) {
  const b = META.munis.filter(m => m.reg === reg).map(m => m.box);
  return boxes[reg] ??= [[Math.min(...b.map(x => x[0][0])), Math.min(...b.map(x => x[0][1]))], [Math.max(...b.map(x => x[1][0])), Math.max(...b.map(x => x[1][1]))]];
}

// --- the About box ---------------------------------------------------------------------------
// The attribution Open Data Euskadi asks for, in its own words (CC BY 4.0), and the rest of the sources
function showSources() {
  const row = (what, who) => `<li><b>${what}</b>: ${who}</li>`;
  $('#sources').innerHTML = row(t('Forests of the Basque Country'), `<a href="https://opendata.euskadi.eus/catalogo/-/mapa-forestal-del-pais-vasco/" rel="noopener">Eusko Jaurlaritza / Gobierno Vasco</a>, ${t('forest map')} (<a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener">CC BY 4.0</a>)`)
    + row(t('Forests of Cantabria'), `<a href="https://www.miteco.gob.es/es/biodiversidad/temas/inventarios-nacionales/mapa-forestal-espana.html" rel="noopener">${t('Ministry for the Ecological Transition and the Demographic Challenge')}</a>, ${t('national forest map')} (<a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener">CC BY 4.0</a>), ${t('served by the')} Gobierno de Cantabria`)
    + (META.tree ? row(t('Tree cover of Cantabria in 1957, 2020 and 2023'), t('Made from data of the Gobierno de Cantabria, free of charge at') + ' <a href="https://mapas.cantabria.es" rel="noopener">https://mapas.cantabria.es</a>') : '')
    + row(t('Municipalities'), 'INE, © EuroGeographics');
  // the sister maps, by their full address (a relative one breaks on localhost) and in the reader's language
  const sister = (file, name) => `<li><a href="https://victorelvira.github.io/projects/${file}.html?lang=${lang}" data-goatcounter-click="bosques/series-${file}">${name}</a></li>`;
  $('#series').innerHTML = sister('iberian_rivers', t('Where does each drop go in the Iberian Peninsula?')) + sister('cuevas', t('Hollow Cantabria')) + sister('plantas', t('Plants of Spain'));
  $('#about-build').textContent = $('#build').textContent;
}
{
  const box = $('#about');
  $('#open-about').addEventListener('click', () => box.showModal());
  box.addEventListener('click', e => {
    const r = box.getBoundingClientRect();       // the box's own padding is not outside
    const outside = e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest('[data-close], [data-suggest]')) box.close();
  });
}

// --- start ----------------------------------------------------------------------------------
(async () => {
  applyStatic();
  arrange();
  META = await (await fetch(`bosques/data/meta.json?v=${DATA_V}`)).json();
  SP = []; for (const s of META.species) SP[s.i] = s;
  BY_CODE = new Map(META.species.map(s => [s.code, s]));
  YEARS = META.editions.map(e => e.year);
  [W, H] = META.size;
  readAddress();
  showSources();
  await places();
  initMap();
  const byId = new Map(META.munis.map((m, i) => [m.id, i + 1]));
  towns = initTowns({ map, data: new URL('./data/', import.meta.url), version: DATA_V, allow: id => byId.has(id) && shows(META.munis[byId.get(id) - 1].reg),
    pick: id => { state.muni = id ? byId.get(id) : null; showAll = false; map.closePopup(); if (id) track('town'); update({ toMuni: true }); } });
  const shared = readView();
  if (shared) { fitting = true; map.setView([shared[0], shared[1]], shared[2], { animate: false }); fitting = false; view = shared; }
  else if (state.tc && !state.muni) fit(regionBox('can'), { padding: [10, 10] });
  update({ toMuni: !shared && !!state.muni });
})();
