// The map view. What it tells, in the order a reader meets it:
//   1. the rock that dissolves (limestone in strong blue, limestone mixed with marl in pale blue,
//      gypsum in purple) over a grey base map, so the blue is the only colour of the ground
//   2. the caves with a name, in orange, named on the map once you zoom in
//   3. an animal, only when the reader picks one (in the legend, the list, the gallery or a card):
//      the map goes dark and its places stay lit
// The big unnamed caves and shafts of the karst map are a layer the reader can turn on.
//
// The animals are never shown at the point of a record: several live in one or two caves and
// nowhere else, and a dot on a map is a dot for collectors too. A square of 10 km is the grid of the
// Spanish inventory of species. There is no map of every animal at once on purpose: summed up, the
// squares show where biologists have searched, not where the animals live.

import { t, lang } from './i18n.js?v=0.8.0';
import { sourceOf, sourceOfCave } from './sources.js?v=0.8.0';
import { initTowns } from './towns.js?v=0.8.0';

let map = null, torch = null, pendingFit = null, PICK = () => {};
let lastFit = null, fitting = false;   // the last fit, made again when the map changes size until the reader moves it
// What a link to this map carries: where the reader took it, and the layers when they are not the
// usual ones. A map nobody moved has no place in the address: it fits itself to each screen.
const LAYERS = ['rock', 'caves', 'karst'], USUAL = ['rock', 'caves'];
let moved = false, pendingView = null, at = null, wanted = new Set(USUAL), CHANGED = () => {};
let LAT = null, LON = null, X0 = null, Y0 = null, SPECIES = {}, SIDE = 10000, ready = null, META = {}, STATS = null;
let picture = { sel: null, color: '#b5542b', value: null };   // what is drawn now
let shown = new Map();                                        // id -> animal, for the popup and the picker
const PHONE = matchMedia('(max-width: 640px)');
// On a phone, how much of the top of the map the animals and the "Where I am" button take.
const topTaken = () => {
  const top = document.getElementById('map').getBoundingClientRect().top;
  return Math.max(8, ...['animal', 'locate'].map(id => document.getElementById(id).getBoundingClientRect()).filter(b => b.height).map(b => b.bottom - top + 8));
};
// A note of the map. On a phone it keeps to the free part: under the animals and the button, over the
// credits and over the card of an animal, and what does not fit scrolls inside it.
const Note = L.Popup.extend({
  _updateLayout() {
    if (PHONE.matches) {
      const box = document.getElementById('map').getBoundingClientRect(), card = document.getElementById('detail'), over = topTaken();
      const under = 38 + (card.hidden ? 0 : Math.max(0, box.bottom - card.getBoundingClientRect().top));
      Object.assign(this.options, { autoPanPaddingTopLeft: [8, over], autoPanPaddingBottomRight: [8, under], maxHeight: Math.max(90, box.height - over - under - 62) });
    }
    L.Popup.prototype._updateLayout.call(this);
  },
});
const layers = {};                                            // rock, caves, karst
const EARTH = 40075016.7;
const CANTABRIA = L.latLngBounds([42.76, -4.85], [43.51, -3.15]);
// The reportaje skin paints like Diego's mock-up: green relief, the rock pale as limestone is, the
// caves as lights.
const SKIN = document.documentElement.classList.contains('skin-reportaje');
const ROCK_STYLE = SKIN ? { limestone: ['#f6efdc', 0.42], mixed: ['#efe3c4', 0.26], gypsum: ['#f0c9ef', 0.42] }
  : { limestone: ['#1f6fb2', 0.55], mixed: ['#6fa8d6', 0.4], gypsum: ['#a2509f', 0.55] };
const CAVE = SKIN ? { unesco: '#f2c230', open: '#ffffff', other: '#a9dcff' } : { unesco: '#a3300f', open: '#e2711d', other: '#5b4636' };
const LABELS_FROM = 11;                                       // zoom at which cave names show

export let towns = null;                                      // the search box for a municipality
function toTown(box) {
  map.invalidateSize({ pan: false });
  const card = document.getElementById('detail').getBoundingClientRect(), area = document.getElementById('map').getBoundingClientRect(), legend = document.getElementById('legend');
  const side = card.height && card.left > area.left + 200 ? Math.max(0, area.right - card.left) : 0, under = PHONE.matches && card.height ? Math.max(0, area.bottom - card.top) : 0;
  const left = !PHONE.matches && !legend.classList.contains('folded') && area.width > 2 * legend.offsetWidth ? legend.offsetWidth + 12 : 0;
  pendingFit = pendingView = null;
  map.fitBounds(box, { paddingTopLeft: [left + 20, topTaken() + 12], paddingBottomRight: [side + 20, under + 20] });
}

export function initMap(pick, cellsUrl, layersUrl, meta = {}, changed = () => {}) {
  META = meta; PICK = pick; CHANGED = changed;
  // The zoom buttons go bottom right: the top left belongs to the legend.
  map = L.map('map', { preferCanvas: true, zoomSnap: 0.5, zoomControl: false }).fitBounds(CANTABRIA);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  // The reportaje skin lays the map on the aerial photo of Spain (PNOA, IGN, CC BY 4.0), dimmed by style.css.
  const aerial = SKIN;
  L.tileLayer(aerial
    ? 'https://www.ign.es/wmts/pnoa-ma?request=GetTile&service=WMTS&VERSION=1.0.0&Layer=OI.OrthoimageCoverage&Style=default&Format=image/jpeg&TileMatrixSet=GoogleMapsCompatible&TileMatrix={z}&TileRow={y}&TileCol={x}'
    : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: aerial ? 18 : 16,
    attribution: `${aerial ? 'PNOA, MDT &copy; IGN España, CC BY 4.0' : '&copy; OpenStreetMap contributors'} · IGME · Gobierno de Cantabria · AEMA · GBIF · Wikidata · INE · © EuroGeographics`,
  }).addTo(map);
  // the relief of the IGN, multiplied over the photo (style.css), gives the mountains their shade
  if (aerial) L.tileLayer('https://servicios.idee.es/wmts/mdt?request=GetTile&service=WMTS&VERSION=1.0.0&Layer=Relieve&Style=default&Format=image/jpeg&TileMatrixSet=GoogleMapsCompatible&TileMatrix={z}&TileRow={y}&TileCol={x}',
    { maxZoom: 18, className: 'relief' }).addTo(map);
  map.createPane('rock').style.zIndex = 350;
  towns = initTowns({ map, data: new URL('./data/', import.meta.url), version: cellsUrl.searchParams.get('v'), fit: toTown, changed: () => CHANGED() });
  if (SKIN) map.createPane('outside').style.cssText = 'z-index:340;pointer-events:none';
  map.createPane('torch').style.cssText = 'z-index:380;pointer-events:none';
  map.createPane('caves').style.zIndex = 620;
  const zoomClass = () => { map.getContainer().classList.toggle('names-off', map.getZoom() < LABELS_FROM); map.getContainer().classList.toggle('zoom-close', map.getZoom() >= LABELS_FROM); };
  map.on('zoomend', zoomClass); zoomClass();
  // The card opens beside the map after the fit, and narrows it: fit again, unless the reader has
  // moved the map since.
  new ResizeObserver(() => { map.invalidateSize(); if (!pendingFit && lastFit) pendingFit = lastFit; applyFit(); }).observe(document.getElementById('map'));
  map.on('dragstart zoomstart', () => { if (!fitting) { lastFit = null; moved = true; } });
  map.on('moveend', () => {
    // While "Where I am" is on, the centre of the map is the reader's own position: it never goes
    // into the address, where it would travel with a shared link.
    if (!moved || fitting || pendingView || pendingFit || meWatch != null) return;
    const c = map.getCenter();
    at = `${c.lat.toFixed(4)}_${c.lng.toFixed(4)}_${map.getZoom()}`;
    CHANGED();
  });
  map.on('dragstart', () => { if (meWatch != null && meFollow) { meFollow = false; meState(); } });
  map.on('click', e => { if (picture.value) whatLivesHere(e.latlng); else if (!matchMedia('(hover: hover)').matches) { hoverAt = e; hover(); } });
  document.getElementById('locate').addEventListener('click', toggleMe);
  const legend = document.getElementById('legend');
  legend.addEventListener('change', e => {
    const box = e.target.closest('[data-layer]');
    if (box) { wanted[box.checked ? 'add' : 'delete'](box.dataset.layer); showLayers(); CHANGED(); }
  });
  const animal = document.getElementById('animal');
  for (const box of [legend, animal]) {
    box.addEventListener('change', e => {
      if (e.target.id !== 'pick-animal') return;
      if (PHONE.matches) map.closePopup();      // the card comes up from below: leave the map in sight
      PICK(e.target.value || null);
    });
    box.addEventListener('click', e => { if (e.target.closest('#drop-animal')) PICK(null); });
  }
  // The legend starts under the animals, however many lines their note takes.
  new ResizeObserver(() => document.getElementById('view-map').style.setProperty('--animal', `${animal.offsetHeight}px`)).observe(animal);
  legend.addEventListener('click', e => {
    const fold = e.target.closest('#legend-fold');
    if (fold) {
      const folded = legend.classList.toggle('folded');
      fold.setAttribute('aria-expanded', String(!folded));
      fold.querySelector('span').textContent = folded ? '▸' : '▾';
    }
  });
  // A key of the legend under the pointer lights its places on the map and greys the rest; a tap
  // does the same on a touch screen, and a second tap lets go.
  legend.addEventListener('pointerover', e => { const k = e.target.closest('[data-key]'); if (k && e.pointerType === 'mouse') focus(k.dataset.key); });
  legend.addEventListener('pointerout', e => { const k = e.target.closest('[data-key]'); if (k && e.pointerType === 'mouse' && !k.contains(e.relatedTarget)) focus(pinned); });
  legend.addEventListener('click', e => {
    const k = e.target.closest('.keys [data-key]');
    if (!k) return;
    pinned = pinned === k.dataset.key ? null : k.dataset.key;
    focus(pinned);
  });
  map.on('mousemove', e => { hoverAt = e; if (!hoverFrame) hoverFrame = requestAnimationFrame(hover); });
  map.on('mouseout movestart', () => { hoverAt = null; hover(); });
  if (PHONE.matches) legend.classList.add('folded');
  for (const box of [legend, animal]) { L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box); }
  meState();
  const load = url => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  ready = Promise.all([load(cellsUrl), load(layersUrl)]).then(([cells, extra]) => {
    const n = cells.cells.length / 2;
    SIDE = cells.side;
    LAT = new Float32Array(n); LON = new Float32Array(n); X0 = new Float64Array(n); Y0 = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      LAT[i] = cells.cells[2 * i]; LON[i] = cells.cells[2 * i + 1];
      const p = map.project([LAT[i], LON[i]], 0);        // web mercator at zoom 0; zoom z is this times 2^z
      X0[i] = p.x; Y0[i] = p.y;
    }
    SPECIES = cells.species;
    drawLayers(extra);
    torch = new Torch().addTo(map);
  });
  return ready;
}

// --- the fixed layers -----------------------------------------------------------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const num = (x, d = 0) => x.toLocaleString(lang === 'es' ? 'es-ES' : 'en-GB', { maximumFractionDigits: d });
const caveKind = c => c.unesco ? 'unesco' : c.open ? 'open' : 'other';
const caveName = c => cap(lang === 'en' && c.name_en ? c.name_en : c.name);
let ROCK_NAMES = {}, CAVES = [], ROCKS = [], CAVE_DOTS = [], POLYS = [], outline = null;

function drawLayers({ stats, rocks, rock_names, caves, karst, border }) {
  ROCK_NAMES = rock_names; CAVES = caves; STATS = stats;
  const renderer = L.canvas({ pane: 'rock' });
  const flip = ring => ring.map(([x, y]) => [y, x]);
  // Outside Cantabria the world goes dark, and the border shines: the region stands out as a block.
  if (SKIN && border?.length) {
    const svg = L.svg({ pane: 'outside', padding: 1 });
    L.polygon([[[-89, -179], [-89, 179], [89, 179], [89, -179]], ...border.map(flip)],
      { renderer: svg, stroke: false, fillColor: '#0b0805', fillOpacity: 0.74, interactive: false, className: 'outside' }).addTo(map);
    L.polygon(border.map(flip), { renderer: svg, fill: false, color: '#f3e7c6', weight: 1.6, opacity: 0.85, interactive: false, className: 'rim' }).addTo(map);
  }
  rockPath(rocks);
  ROCKS = rocks.map(r => L.polygon(r.t === 'MultiPolygon' ? r.g.map(p => p.map(flip)) : r.g.map(flip),
    { renderer, stroke: false, fillColor: ROCK_STYLE[r.c][0], fillOpacity: ROCK_STYLE[r.c][1], interactive: false }));
  ROCKS.forEach((poly, i) => { poly.kind = rocks[i].c; });
  layers.rock = L.layerGroup(ROCKS);
  outline = L.polygon([], { renderer: L.svg({ pane: 'rock' }), fill: false, color: SKIN ? '#fff6dc' : '#0d3d66', weight: 2, interactive: false, className: 'rock-outline' });
  CAVE_DOTS = caves.map(c => L.circleMarker([c.lat, c.lon], {
    pane: 'caves', radius: c.unesco || c.open ? 7 : 5.5, weight: 2, color: '#fff', fillColor: CAVE[caveKind(c)], fillOpacity: 1,
  }).bindPopup(new Note({ maxWidth: 260 }).setContent(() => cavePopup(c)))
    .on('mouseover', e => { caveOver = c; e.target.setRadius(e.target.options.radius + 3); hover(); })
    .on('mouseout', e => { caveOver = null; e.target.setRadius(c.unesco || c.open ? 7 : 5.5); hover(); })
    .bindTooltip(() => esc(caveName(c)), { permanent: true, direction: 'right', offset: [7, 0], className: 'cave-name', pane: 'caves' }));
  CAVE_DOTS.forEach((dot, i) => { dot.kind = caveKind(caves[i]); });
  layers.caves = L.layerGroup(CAVE_DOTS);
  // The big caves and shafts of the karst map have no names: a small mark is all they get, and
  // they start hidden.
  layers.karst = L.layerGroup(karst.map(k => L.circleMarker([k.lat, k.lon], {
    pane: 'caves', radius: 3.5, weight: 1, color: '#5b4636', fillColor: k.kind.startsWith('surgencia') ? '#6fa8d6' : '#fff', fillOpacity: 1,
  }).bindPopup(new Note().setContent(() => karstPopup(k)))));
  showLayers();
}

function showLayers() {
  for (const key of LAYERS) if (layers[key]) map[wanted.has(key) ? 'addLayer' : 'removeLayer'](layers[key]);
}

// --- the map in the address bar -------------------------------------------------
export function writeMap(params) {
  if (at) params.set('m', at);
  const on = LAYERS.filter(key => wanted.has(key));
  if (on.join() !== USUAL.join()) params.set('layers', on.join('.') || 'none');
}
// True when the address says where to look, so nobody fits the map over it.
export function readMap(params) {
  const raw = params.get('layers');
  const known = (raw || '').split('.').filter(key => LAYERS.includes(key));
  wanted = new Set(known.length || raw === 'none' ? known : USUAL);
  showLayers();
  const hit = /^(-?\d+(?:\.\d+)?)_(-?\d+(?:\.\d+)?)_(\d+(?:\.\d+)?)$/.exec(params.get('m') || '');
  const [lat, lon, zoom] = hit ? hit.slice(1).map(Number) : [];
  const good = Boolean(hit) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180 && zoom <= 16;
  at = good ? hit[0] : null; moved = false;
  pendingView = good ? [[lat, lon], zoom] : null;
  if (good) { pendingFit = lastFit = null; applyFit(); }
  return good;
}

function cavePopup(c) {
  const url = (lang === 'en' && c.url_en) || c.url_es || c.url_en;
  const facts = [c.length && `${t('Length')} ${num(c.length)} m`, c.depth && `${t('Depth')} ${num(c.depth)} m`].filter(Boolean).join(' · ');
  return `<p class="pop-head">${esc(c.municipality || '')}</p><p><b>${esc(caveName(c))}</b></p>
    ${c.image ? `<img class="pop-img" src="${esc(c.image)}" alt="" loading="lazy" onerror="this.remove()"><p class="credit"><a href="${esc(c.image.replace('Special:FilePath/', 'File:').split('?')[0])}" target="_blank" rel="noopener">${t('Photo')}: Wikimedia Commons ↗</a></p>` : ''}
    ${c.open ? `<p>${t('Open to visitors')}</p>` : ''}${c.unesco ? `<p>${t('World Heritage: Palaeolithic cave art of northern Spain')}</p>` : ''}
    ${facts ? `<p>${facts}</p>` : ''}
    <p>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">Wikipedia ↗</a> ` : ''}${c.wikidata ? `<a href="https://www.wikidata.org/wiki/${esc(c.wikidata)}" target="_blank" rel="noopener">Wikidata ↗</a>` : ''}</p>
    ${sourceOfCave(c)}`;
}

// The karst map says what a point is in Spanish capitals; these are its words in the page's English.
const KARST = { 'cueva': 'Cave', 'sima': 'Shaft', 'cueva turistica': 'Show cave', 'surgencia karstica': 'Karst spring', 'polje': 'Polje' };
const KARST_DESC = {
  'desarrollo superior a los 3 km': 'more than 3 km of passages', 'desarrollo superior a los 10 km': 'more than 10 km of passages',
  'profundidad superior a los 300 m': 'more than 300 m deep',
};
function karstPopup(k) {
  return `<p class="pop-head">${t('Map of the Spanish Karst (IGME)')}</p><p><b>${t(KARST[k.kind] || 'Karst feature')}</b>${KARST_DESC[k.desc] ? `, ${t(KARST_DESC[k.desc])}` : ''}</p>
    <p class="aside">${t('A point of a map at 1:1 000 000: the place is right to within a kilometre or two, and the map gives no name.')}</p>`;
}

// --- what is under the pointer ------------------------------------------------------
// On the map, the pointer says what it is over in a note that follows it, and the legend lights the
// line that explains it. In the legend, a key lights its places and greys the rest of the map.
let hoverAt = null, hoverFrame = 0, caveOver = null, pinned = null, hit = null;
const PROBE = document.createElement('canvas').getContext('2d');
function rockAt(latlng) {
  if (!wanted.has('rock') || !POLYS.length) return null;
  const q = map.project(latlng, 0), x = q.x - ROCK_ORIGIN.x, y = q.y - ROCK_ORIGIN.y;
  return POLYS.find(p => x >= p.box[0] && x <= p.box[2] && y >= p.box[1] && y <= p.box[3] && PROBE.isPointInPath(p.path, x, y, 'evenodd')) || null;
}
function tip() {
  let el = document.getElementById('map-tip');
  if (!el) { el = L.DomUtil.create('div', 'map-tip', map.getContainer()); el.id = 'map-tip'; el.setAttribute('aria-hidden', 'true'); }
  return el;
}
function hover() {
  hoverFrame = 0;
  const el = tip();
  let key = null, html = '', point = hoverAt?.containerPoint, r = null;
  if (caveOver) {
    const c = caveOver;
    key = `cave:${caveKind(c)}`;
    html = `<b>${esc(caveName(c))}</b><span>${t({ unesco: 'Cave art, World Heritage', open: 'Open to visitors', other: 'Other caves' }[caveKind(c)])}${c.municipality ? ` · ${esc(c.municipality)}` : ''}</span>`;
    if (!point) point = map.latLngToContainerPoint([c.lat, c.lon]);
  } else if (hoverAt) {
    r = rockAt(hoverAt.latlng);
    if (r) {
      key = `rock:${r.c}`;
      html = `<b>${esc(ROCK_NAMES[r.c]?.[lang === 'es' ? 1 : 0] || r.c)}</b><span>${esc(r.d)} (IGME)</span>`;
    }
  }
  const now = r?.k ?? null;   // null, not undefined: before the rocks load there is no outline to remove
  if (now !== hit) {
    hit = now;
    if (r) outline.setLatLngs(ROCKS[r.k].getLatLngs()).addTo(map); else outline.remove();
  }
  el.innerHTML = html;
  el.classList.toggle('on', !!html);
  if (html && point) {
    const right = point.x > map.getSize().x - 240;
    el.style.transform = `translate(${right ? `calc(${point.x - 14}px - 100%)` : `${point.x + 16}px`}, ${point.y + 14}px)`;
  }
  for (const k of document.querySelectorAll('#legend [data-key]')) k.classList.toggle('hot', k.dataset.key === key);
}

// key: 'rock', 'rock:limestone', 'caves', 'cave:unesco', 'karst', or null for the plain map
function focus(key) {
  const [what, which] = (key || '').split(':'), rock = what === 'rock', cave = what === 'caves' || what === 'cave';
  map.getContainer().classList.toggle('focusing', !!key);
  for (const poly of ROCKS) {
    const [, alpha] = ROCK_STYLE[poly.kind];
    const lit = rock && (!which || which === poly.kind);
    poly.setStyle({ fillOpacity: !key ? alpha : lit ? Math.min(0.9, alpha * 1.8) : alpha * 0.15 });
  }
  for (const dot of CAVE_DOTS) {
    const lit = cave && (!which || which === dot.kind);
    dot.setStyle({ opacity: !key || lit ? 1 : 0.15, fillOpacity: !key || lit ? 1 : 0.15 });
  }
  for (const k of document.querySelectorAll('#legend [data-key]')) k.classList.toggle('lit', !!key && k.dataset.key === key);
}

// --- the animal picked -------------------------------------------------------------
// A torch in a cave: the map goes dark, and near the places of the animal the rock that dissolves
// lights up, because that is where the caves are; the ground around it only gets a dim light (bats
// also live off the rock). The outline a reader sees is the geology's, so the 10 km squares of the
// data never show as squares (Víctor, 2026-12-21). One canvas over the whole view, not tiles: at half zooms the
// seams between tiles would shine through the dark.
const TORCH = { dark: 'rgba(22, 17, 13, .7)', glow: '255, 193, 77', gold: 0.72, ground: 0.3, reach: 1.5 };   // reach: radius as a share of the 10 km side
// the edge of the light: a bell with no flat top, so neighbours melt into each other
const FADE = Array.from({ length: 13 }, (_, i) => [i / 12, i === 12 ? 0 : Math.exp(-3.6 * (i / 12) ** 2)]);
let ROCK_PATH = null, ROCK_ORIGIN = null;        // every rock polygon as one path, in web mercator at zoom 0
function rockPath(rocks) {
  ROCK_ORIGIN = map.project(CANTABRIA.getCenter(), 0);
  ROCK_PATH = new Path2D();
  POLYS = rocks.map((r, k) => {
    const own = new Path2D(), box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const poly of r.t === 'MultiPolygon' ? r.g : [r.g]) for (const ring of poly) {
      ring.forEach(([lon, lat], i) => {
        const q = map.project([lat, lon], 0), x = q.x - ROCK_ORIGIN.x, y = q.y - ROCK_ORIGIN.y;
        ROCK_PATH[i ? 'lineTo' : 'moveTo'](x, y); own[i ? 'lineTo' : 'moveTo'](x, y);
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      });
      ROCK_PATH.closePath(); own.closePath();
    }
    return { k, c: r.c, d: r.d, path: own, box };
  });
}
const Torch = L.Layer.extend({
  onAdd(m) {
    this._c = L.DomUtil.create('canvas', 'torch', m.getPane('torch'));
    m.on('move zoomend viewreset resize', this.redraw, this);
    m.on('zoomstart', this._hide, this);
    this.redraw();
  },
  onRemove(m) {
    m.off('move zoomend viewreset resize', this.redraw, this); m.off('zoomstart', this._hide, this);
    this._c.remove();
  },
  _hide() { if (!fitting) this._c.style.opacity = 0; },     // the canvas does not scale with the zoom animation
  redraw(e) {
    const { value } = picture, c = this._c, size = map.getSize(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!value || !size.x || !size.y) { c.style.opacity = 0; return; }
    if (c.width !== Math.round(size.x * dpr) || c.height !== Math.round(size.y * dpr)) {
      c.width = Math.round(size.x * dpr); c.height = Math.round(size.y * dpr);
      c.style.width = `${size.x}px`; c.style.height = `${size.y}px`;
    }
    L.DomUtil.setPosition(c, map.containerPointToLayerPoint([0, 0]));
    const ctx = c.getContext('2d'), spots = [];
    for (let i = 0; i < LAT.length; i++) {
      if (!value[i]) continue;
      const q = map.latLngToContainerPoint([LAT[i], LON[i]]);
      const r = Math.max(14, TORCH.reach * 256 * 2 ** map.getZoom() * SIDE / (EARTH * Math.cos(LAT[i] * Math.PI / 180)));
      if (q.x > -r && q.y > -r && q.x < size.x + r && q.y < size.y + r) spots.push([q.x, q.y, r]);
    }
    // The light is drawn once on a canvas of its own, where many places together only reach full
    // light, and then used at a set strength: ten neighbours never shine more than one.
    const lamp = this._lamp ||= document.createElement('canvas'), lc = lamp.getContext('2d');
    if (lamp.width !== c.width || lamp.height !== c.height) { lamp.width = c.width; lamp.height = c.height; }
    lc.setTransform(dpr, 0, 0, dpr, 0, 0); lc.clearRect(0, 0, size.x, size.y);
    for (const [x, y, r] of spots) {
      const g = lc.createRadialGradient(x, y, 0, x, y, r);
      for (const [at, a] of FADE) g.addColorStop(at, `rgba(${TORCH.glow}, ${a})`);
      lc.fillStyle = g; lc.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const shine = (how, strength) => { ctx.globalCompositeOperation = how; ctx.globalAlpha = strength; ctx.drawImage(lamp, 0, 0, size.x, size.y); };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, size.x, size.y);
    ctx.fillStyle = TORCH.dark; ctx.fillRect(0, 0, size.x, size.y);
    shine('destination-out', TORCH.ground);
    if (ROCK_PATH && spots.length) {
      const k = 2 ** map.getZoom(), o = map.latLngToContainerPoint(CANTABRIA.getCenter());
      ctx.save();
      ctx.translate(o.x, o.y); ctx.scale(k, k); ctx.clip(ROCK_PATH, 'evenodd');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      shine('destination-out', 1);                // the rock comes out of the dark
      shine('source-over', TORCH.gold);           // and shines
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (e?.type !== 'move' || !map._animatingZoom) c.style.opacity = 1;
  },
});

// items: every animal, for the picker; the filters belong to the lists and the map ignores them. sel: the animal picked, or null.
export function drawMap(items, sel, colorOf, fit = false) {
  if (!LAT) { ready?.then(() => drawMap(items, sel, colorOf, fit)); return 0; }
  shown = new Map(items.map(it => [it.id, it]));
  if (sel) shown.set(sel.id, sel);
  const cells = sel ? SPECIES[sel.id] || [] : [];
  const value = sel ? new Uint8Array(LAT.length) : null;
  for (const i of cells) value[i] = 1;
  picture = { sel: sel?.id || null, color: sel ? colorOf(sel) : null, value };
  torch.redraw();
  drawLegend(items, sel, cells.length);     // first: the fit leaves room for it
  if (fit) fitTo(sel ? cells : null);
  return cells.length;
}

const nameOf = it => (lang === 'es' && it.name_es) || it.name;
export function openLegend() {
  const box = document.getElementById('legend');
  map.closePopup();
  if (box.classList.contains('folded')) document.getElementById('legend-fold').click();
  document.getElementById('legend-fold').focus({ preventScroll: true });
}
const groupOf = it => (lang === 'es' && it.group_es) || it.group;

function drawLegend(items, sel, n) {
  const box = document.getElementById('legend');
  if (!box) return;
  const on = key => map.hasLayer(layers[key]) ? ' checked' : '';
  const open = box.querySelector('details')?.open ? ' open' : '';
  const pct = x => num(100 * x / STATS.km2);
  const rock = STATS.rock_km2, soluble = rock.limestone + rock.mixed + rock.gypsum;
  const groups = new Map();
  for (const it of [...shown.values()].sort((a, b) => nameOf(a).localeCompare(nameOf(b)))) {
    if (!groups.has(groupOf(it))) groups.set(groupOf(it), []);
    groups.get(groupOf(it)).push(it);
  }
  const options = [...groups].map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(it =>
    `<option value="${esc(it.id)}"${sel?.id === it.id ? ' selected' : ''}>${esc(nameOf(it))}${nameOf(it) !== it.sci ? ` (${esc(it.sci)})` : ''}${SPECIES[it.id] ? '' : ` · ${t('not on the map')}`}</option>`).join('')}</optgroup>`).join('');
  const swatch = (color, alpha = 1, round = false) => `<i class="sw${round ? ' dot' : ''}" style="background:${color};opacity:${alpha}"></i>`;
  const clear = `<button type="button" id="drop-animal" class="link">${t('Clear')}</button>`;
  const recorded = n ? `${t('Recorded in')} ${num(n)} ${n === 1 ? t('area of about 10 km') : t('areas of about 10 km')}.` : t('No record of it is placed to within 5 km, so it is not on the map.');
  document.getElementById('animal').innerHTML = `
    <select id="pick-animal" aria-label="${t('Where does an animal live?')}"><option value="">🔦 ${t('Where does an animal live?')}</option>${options}</select>
    ${sel ? `<p>${n ? swatch(`rgb(${TORCH.glow})`) : ''}${recorded} ${clear}</p>` : ''}`;
  box.innerHTML = `
    <button type="button" id="legend-fold" class="fold" aria-expanded="${!box.classList.contains('folded')}">${t('Legend')} <span aria-hidden="true">${box.classList.contains('folded') ? '▸' : '▾'}</span></button>
    <div class="legend-body">
      <p class="lead">${SKIN ? t('Pale is rock that water dissolves:') : t('Blue is rock that water dissolves:')} <b>${pct(soluble)} %</b> ${t('of Cantabria. That is where the caves are.')}</p>
      <label class="layer" data-key="rock"><input type="checkbox" data-layer="rock"${on('rock')}> <b>${t('Rock that dissolves')}</b></label>
      <p class="keys"><span data-key="rock:limestone">${swatch(ROCK_STYLE.limestone[0], .8)}${t('Limestone and dolomite')} <small>${pct(rock.limestone)} %</small></span>
        <span data-key="rock:mixed">${swatch(ROCK_STYLE.mixed[0], .6)}${t('Limestone with marl or sandstone')} <small>${pct(rock.mixed)} %</small></span>
        <span data-key="rock:gypsum">${swatch(ROCK_STYLE.gypsum[0], .8)}${t('Gypsum')} <small>${pct(rock.gypsum)} %</small></span></p>
      ${sourceOf('rock')}
      <label class="layer" data-key="caves"><input type="checkbox" data-layer="caves"${on('caves')}> <b>${t('Caves with a name')}</b> (${CAVES.length})</label>
      <p class="keys"><span data-key="cave:unesco">${swatch(CAVE.unesco, 1, true)}${t('Cave art, World Heritage')}</span>
        <span data-key="cave:open">${swatch(CAVE.open, 1, true)}${t('Open to visitors')}</span><span data-key="cave:other">${swatch(CAVE.other, 1, true)}${t('Other caves')}</span></p>
      ${sourceOf('caves')}
      <label class="layer"><input type="checkbox" data-layer="karst"${on('karst')}> ${t('Big caves and shafts with no name')}</label>
      ${sourceOf('karst')}
      <div class="animal">
        <b>${t('Where does an animal live?')}</b>
        <p class="aside">${t('The map goes dark and the rock lights up where the animal was recorded, to within about 10 km and never the cave itself. Some live in one cave and nowhere else.')}</p>
        ${sourceOf('animal')}
      </div>
      <details${open}><summary>${t('Where the records come from')}</summary>
        <p>${t('Animal records from GBIF.')} ${META.loose ? `${num(META.loose)} ${t('records placed more loosely than 5 km are left out.')}` : ''}</p>
        <ul>${(META.datasets || []).map(d => `<li>${esc(d.title)} <small>(${num(d.records)} · ${esc(d.license)})</small></li>`).join('')}</ul>
        ${habitatSentence()}</details>
    </div>`;
  if (pinned) focus(pinned);                 // the legend was drawn again: keep the key the reader tapped
}

// Habitat 8310 in one sentence, here and in the Numbers view: how few squares Spain reports.
export function habitatSentence(m = META) {
  const h = m.habitat_8310;
  if (!h) return '';
  return `<p class="habitat-note">${t('Europe has only')} <b>${num(h.cells)} ${t('squares of 10 km')}</b> ${t('of protected caves (habitat 8310, caves not open to the public) recorded in Cantabria')}${h.status === 'Unknown' ? `, ${t('and their state as unknown')}` : ''}. ${t('Source: the report of Spain to the Habitats Directive, 2019-2024 (European Environment Agency).')}</p>`;
}

function fitTo(indexes) {
  if (!indexes) { pendingFit = CANTABRIA; return applyFit(); }
  if (!indexes.length) return;
  let s = 90, w = 180, nn = -90, e = -180;
  for (const i of indexes) { s = Math.min(s, LAT[i]); nn = Math.max(nn, LAT[i]); w = Math.min(w, LON[i]); e = Math.max(e, LON[i]); }
  // at least 40 km across, so one square sits among places a reader knows
  const mid = [(s + nn) / 2, (w + e) / 2], half = [Math.max((nn - s) / 2 + 0.06, 0.18), Math.max((e - w) / 2 + 0.08, 0.25)];
  pendingFit = L.latLngBounds([mid[0] - half[0], mid[1] - half[1]], [mid[0] + half[0], mid[1] + half[1]]);
  applyFit();
}

function applyFit() {
  map.invalidateSize({ pan: false });       // Leaflet keeps the size it saw last, 0 if the view was hidden
  const size = map.getSize();
  if (!size.x || !size.y) return;
  if (pendingView && !pendingFit) {          // a link that says where to look
    fitting = true; map.setView(...pendingView, { animate: false }); fitting = false;
    pendingView = null; moved = true; return;
  }
  if (!pendingFit) return;
  // The card covers the right of the map on a wide screen, the legend its left: fit into what is left.
  const card = document.getElementById('detail'), mapBox = document.getElementById('map').getBoundingClientRect();
  const covered = card && !card.hidden && card.getBoundingClientRect().left > mapBox.left + 200 ? Math.max(0, mapBox.right - card.getBoundingClientRect().left) : 0;
  // On a phone the card is a sheet over the bottom of the map.
  const under = PHONE.matches && card && !card.hidden ? Math.max(0, mapBox.bottom - card.getBoundingClientRect().top) : 0, over = PHONE.matches ? topTaken() : 0;
  const legend = document.getElementById('legend'), left = legend && !legend.classList.contains('folded') && mapBox.width > 2 * legend.offsetWidth ? legend.offsetWidth + 12 : 0;
  fitting = true;
  map.fitBounds(pendingFit, { animate: false, paddingTopLeft: [left, over], paddingBottomRight: [covered, under], maxZoom: 11 });
  fitting = false;
  lastFit = pendingFit; pendingFit = pendingView = null; moved = false;
  if (at) { at = null; CHANGED(); }          // fitted again: the place in the address is an old one
}

export function focusItem(id) { if (SPECIES[id]) fitTo(SPECIES[id]); }

// A click on a square of the animal picked: what else of the shown animals was recorded there.
function whatLivesHere(latlng) {
  if (!LAT || !picture.value) return;
  const p = map.project(latlng, 0), z = 2 ** map.getZoom();
  let best = -1, dist = Infinity;
  for (let i = 0; i < LAT.length; i++) {
    const d = Math.max(Math.abs((X0[i] - p.x) * z), Math.abs((Y0[i] - p.y) * z));
    if (d < dist) { dist = d; best = i; }
  }
  const side = Math.max(3, 256 * z * SIDE / (EARTH * Math.cos(latlng.lat * Math.PI / 180)));
  if (best < 0 || dist > Math.max(side / 2, 8) || !picture.value[best]) return;
  const here = [...shown.values()].filter(it => (SPECIES[it.id] || []).includes(best));
  new Note({ maxWidth: 300 }).setLatLng(latlng).setContent(
    `<p class="pop-head">${t('Also recorded in this area of about 10 km')}</p>
     <ul class="pop-list">${here.map(it => `<li><button type="button" class="link" data-id="${esc(it.id)}">${esc(nameOf(it))}</button>${nameOf(it) !== it.sci ? ` <em>${esc(it.sci)}</em>` : ''}</li>`).join('')}</ul>`).openOn(map);
}

// --- where I am ---------------------------------------------------------------
// Three states, because two was a lie: off, following, and watching without chasing (you panned
// away to look at something). The button says which one it is in and what the next tap will do.
let meWatch = null, meDot = null, meHalo = null, meFollow = false;

function meState() {
  const btn = document.getElementById('locate');
  btn.textContent = '📍 ' + (meWatch == null ? t('Where I am') : meFollow ? t('Following') : t('Re-centre'));
  btn.classList.toggle('active', meWatch != null);
}
export const relabelMap = meState;   // the language changed: say the same thing in the other one
function stopMe() {
  navigator.geolocation.clearWatch(meWatch);
  meWatch = null; meFollow = false;
  if (meDot) { map.removeLayer(meDot); map.removeLayer(meHalo); }
  meDot = meHalo = null; meState();
}
function toggleMe() {
  const btn = document.getElementById('locate');
  if (meWatch != null && !meFollow && meDot) { meFollow = true; map.setView(meDot.getLatLng(), Math.max(map.getZoom(), 12)); return meState(); }
  if (meWatch != null) return stopMe();
  if (!navigator.geolocation) { btn.textContent = '📍 ' + t('Not available'); return; }
  btn.textContent = '📍 ' + t('Locating…');
  let first = true, last = null;
  meFollow = true;
  meWatch = navigator.geolocation.watchPosition(pos => {
    const { latitude: lat, longitude: lon, accuracy } = pos.coords;
    if (!meDot) {
      meHalo = L.circle([lat, lon], { radius: accuracy || 0, color: '#2f6fd0', weight: 1, fillOpacity: .12, interactive: false }).addTo(map);
      meDot = L.circleMarker([lat, lon], { radius: 7, color: '#fff', weight: 3, fillColor: '#2f6fd0', fillOpacity: 1 }).addTo(map);
    } else { meDot.setLatLng([lat, lon]); meHalo.setLatLng([lat, lon]).setRadius(accuracy || 0); }
    meHalo.setStyle({ color: '#2f6fd0', fillColor: '#2f6fd0' });
    meState();
    if (first) { first = false; last = [lat, lon]; return map.fitBounds(L.latLng(lat, lon).toBounds(8000)); }
    if (meFollow && map.distance(last, [lat, lon]) > 20) { last = [lat, lon]; map.panTo(last); }
  }, err => {
    if (err.code === 1) { stopMe(); btn.textContent = '📍 ' + t('Permission denied'); }
    else if (meHalo) meHalo.setStyle({ color: '#9a958a', fillColor: '#9a958a' });
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
}
