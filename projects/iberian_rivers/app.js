// Where does each drop go in the Iberian Peninsula? Click a point: the drop runs down the slope (elevation model) to the first
// river, then follows the IGN river network to the sea, a sink, or across the border.
// All the heavy work is done offline (scripts/hydro/build_national.py, export_web.py); this file reads
// the pieces it needs, a 1 degree tile at a time.

import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.11.0';
import { initTowns } from './towns.js?v=0.11.0';
import { track } from './counts.js?v=0.11.0';
import './tips.js?v=0.11.0';

const DATA_V = '0.11.0', BUILD_AT = '2026-12-25 11:01';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

const DOMAINS = ['peninsula', 'canarias', 'azores', 'madeira'];
const N = 1200;                                   // cells per degree, and per tile side
const DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1];
const BLANK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

let map, pathLayer, picked = null, hl = null, basinOverlay = null;
const D = {};                                     // domain name -> { idx, ranges, grids: Map, links: Map }
const LEVELS = ['river', 'riverc', 'each', 'sea', 'dest', 'change'];
const state = { at: null, basin: false, dest: true, doubt: true, rivers: true, level: 'riverc',
  facts: false, fact: null, river: null, riverAt: null, list: false, as: 'list', asc: false, prov: '', sort: 'km', lq: '', lsea: '' };
const layers = { dest: [], river: [], riverc: [], each: [], sea: [], change: [], doubt: [] };
let legendCtl = null, riverLayer = null;

// --- numbers and words ----------------------------------------------------------
const fmt = (x, d = 1) => x.toLocaleString(lang === 'es' ? 'es-ES' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const loc = o => o ? (o[lang] || o.en || '') : '';
const seaOf = (lat, lon) => lat >= 43.0 && lon >= -7.9 && lon <= -1.75 ? 'Cantabrian Sea' : (lon >= -5.61 && lat < 43.0) || lon >= 0 ? 'Mediterranean Sea' : 'Atlantic Ocean';
const km = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111.2;

// --- where things are -----------------------------------------------------------
function domainAt(lat, lon) {
  return DOMAINS.find(d => { const b = D[d]?.idx.box; return b && lat >= b[0] && lat < b[2] && lon >= b[1] && lon < b[3]; });
}
// a cell is (domain, tile key, row, col) with rows from the north edge of its 1 degree tile
function cellAt(lat, lon) {
  const dom = domainAt(lat, lon);
  if (!dom) return null;
  const la0 = Math.floor(lat), lo0 = Math.floor(lon);
  return { dom, key: `${la0}_${lo0}`, la0, lo0, r: Math.floor((la0 + 1 - lat) * N), c: Math.floor((lon - lo0) * N) };
}
const centre = q => [q.la0 + 1 - (q.r + 0.5) / N, q.lo0 + (q.c + 0.5) / N];
function step(q, k) {
  let { la0, lo0 } = q, r = q.r + DR[k], c = q.c + DC[k];
  if (r < 0) { r += N; la0 += 1; } else if (r >= N) { r -= N; la0 -= 1; }
  if (c < 0) { c += N; lo0 -= 1; } else if (c >= N) { c -= N; lo0 += 1; }
  return { dom: q.dom, key: `${la0}_${lo0}`, la0, lo0, r, c };
}

// --- loading the pieces ---------------------------------------------------------
const base = dom => new URL(`./data/${dom}/`, import.meta.url);
const gunzip = r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
async function grid(dom, key) {
  const d = D[dom];
  if (!d.idx.tiles.includes(key)) return null;
  if (!d.grids.has(key)) {
    d.grids.set(key, fetch(new URL(`grid/${key}.bin.gz?v=${DATA_V}`, base(dom))).then(gunzip).then(buf => {
      const n = N * N, dv = new DataView(buf), m = dv.getUint32(7 * n, true);
      const g = { label: new Int32Array(buf, 0, n), dir: new Uint8Array(buf, 4 * n, n), p: new Uint8Array(buf, 5 * n, n),
                  ctry: new Uint8Array(buf, 6 * n, n), alt: new Map() };
      const off = 7 * n + 4, idx = new Uint32Array(buf.slice(off, off + 4 * m)), alt = new Int32Array(buf.slice(off + 4 * m, off + 8 * m)),
            pa = new Uint8Array(buf, off + 8 * m, m);
      for (let i = 0; i < m; i++) g.alt.set(idx[i], [alt[i], pa[i]]);
      return g;
    }));
    if (d.grids.size > 24) d.grids.delete(d.grids.keys().next().value);   // keep memory bounded
  }
  return d.grids.get(key);
}
function tileOfLink(dom, id) {
  const rs = D[dom].ranges;
  let lo = 0, hi = rs.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (rs[mid][0] <= id) lo = mid; else hi = mid - 1; }
  return rs[lo];
}
function linkDoc(dom, key) {
  const d = D[dom];
  if (!d.idx.link_tiles[key]) return Promise.resolve(null);
  if (!d.links.has(key)) d.links.set(key, fetch(new URL(`links/${key}.json.gz?v=${DATA_V}`, base(dom))).then(gunzip).then(b => JSON.parse(new TextDecoder().decode(b))));
  return d.links.get(key);
}
const decode = (g, scale) => { const out = []; let a = 0, b = 0; for (let k = 0; k < g.length; k += 2) { a += g[k]; b += g[k + 1]; out.push([a / scale, b / scale]); } return out; };
async function link(dom, id) {
  const [start, , key] = tileOfLink(dom, id);
  const doc = await linkDoc(dom, key), i = id - start;
  return {
    id, doc, i, next: doc.next[i], name: doc.names[doc.name[i]] || null, final: doc.names[doc.final[i]] || null,
    area: doc.area[i], end: doc.ends[i] || null, rid: doc.rid ? doc.rid[i] : 0, q: doc.q ? doc.q[i] : null, q80: doc.q80 ? doc.q80[i] : null, tc: doc.tc ? doc.tc[i] : 0,
    coords() { return this._c ??= decode(doc.geo[i], 1e5); },
  };
}

// --- mean natural flow (SIMPA), with the band the gauges give -----------------------
const flowText = q => q >= 10 ? `${fmt(q, 0)} m³/s` : q >= 1 ? `${fmt(q, 1)} m³/s` : q >= 0.001 ? `${fmt(q * 1000, 0)} l/s` : q > 0 ? `< 1 l/s` : '';
function flowBand(dom, area) {                              // measured/calculated at the gauges, for this size of catchment
  const bands = (D[dom].idx.flow || D.peninsula.idx.flow || {}).bands || [];
  return bands.find(b => area >= b.km2[0] && area < b.km2[1]) || bands[bands.length - 1];
}
function flowNote(j) {
  if (j.q0 == null || j.q0 < 0.001) return '';                // under 1 l/s there is nothing worth a sentence
  const b = j.tc ? null : flowBand(j.dom, j.area0), name = j.name0 ? `<b>${esc(j.name0)}</b>` : t('the stream');
  const range = b ? ` ${t('Gauges in natural regime measure, eight times in ten, between')} ${flowText(j.q0 * b.p10)} ${t('and')} ${flowText(j.q0 * b.p90)}.` : '';
  const pct = j.q80 != null ? Math.round((j.q80 / j.q0 - 1) * 100) : null;
  const recent = pct == null ? '' : ` ${t('Since 1980 the mean is')} <b>${flowText(j.q80)}</b> (${pct > 0 ? '+' : ''}${pct} %).`;
  return `<p>${t('Where the drop joins it,')} ${name} ${t('carries on average')} <b>${flowText(j.q0)}</b> ${t('in natural regime')}.${recent}${range}
    <span class="muted">${j.tc
      ? (j.dom === 'peninsula' ? t('Mean of 1958 to 2024, without dams or withdrawals (TerraClimate, scaled to SIMPA where Spain has both; not checked against gauges here).')
        : t('Mean of 1958 to 2024, without dams or withdrawals (TerraClimate, a world model at 4 km; not checked against gauges here).'))
      : t('Mean of 1940 to 2024, without dams or withdrawals (SIMPA, CEDEX).')}</span></p>`;
}

// --- the journey of one drop ----------------------------------------------------
// two IGN names of one river ("Río Ebro" and "L'Ebre/Río Ebro") are one stretch; the first name stays
const nameParts = n => new Set([n, ...n.split(/\/| - /)].map(x => x.trim().normalize('NFD').replace(/\p{M}/gu, '')));   // "Rio" in Portugal, "Río" in Spain
const sameRiver = (a, b) => a === b || (!!a && !!b && [...nameParts(a)].some(x => nameParts(b).has(x)));
// where the water enters the next river when it does not at its source: after a way over the land, or at a spring
const entersAt = end => end?.kind === 'overland' ? end.path[end.path.length - 1] : end?.kind === 'underground' ? end.spring : null;
// where the terrain says sea but the water is still in a tidal river (the Guadiana from Pomarão, and the streams
// that enter it there): the rest of the way to the real mouth (scripts/hydro/tides.py)
const TIDES = {};
const tides = dom => TIDES[dom] ??= fetch(new URL(`tides.json?v=${DATA_V}`, base(dom))).then(r => r.ok ? r.json() : null)
  .catch(() => null).then(x => x || { links: {}, rows: {} });
async function tideOf(dom, id) {
  const a = (await tides(dom)).links[id]; if (!a) return null;
  return { r: (await rios(dom))?.rows[a[0]], km: a[1], pts: decode(a[2], 1e4) };
}
async function trace(lat, lon) {
  let q = cellAt(lat, lon);
  if (!q) return { outside: true };
  let g = await grid(q.dom, q.key);
  if (!g) return { outside: true };
  const k0 = q.r * N + q.c;
  if (g.ctry[k0] === 0) return { sea: true };
  if (g.ctry[k0] === 2) return { abroad: true };
  const doubt = { p: g.p[k0] / 255, alt: g.alt.get(k0) };
  const hill = [[lat, lon], centre(q)];
  let hillKm = 0;
  for (let guard = 0; guard < 200000; guard++) {
    const k = g.dir[q.r * N + q.c];
    if (k === 255) break;
    const nq = step(q, k), a = centre(q), b = centre(nq);
    hillKm += km(a, b); hill.push(b);
    if (nq.key !== q.key) { const ng = await grid(nq.dom, nq.key); if (!ng) break; g = ng; }
    q = nq;
  }
  const lb = g.label[q.r * N + q.c];
  if (lb < 0) return { hill, hillKm, end: lb === -1 ? 'sea-direct' : 'out', doubt, dom: q.dom };
  const stretches = [], meet = centre(q);
  let L = await link(q.dom, lb), from = 0, best = Infinity;
  L.coords().forEach((p, k) => { const d = km(p, meet); if (d < best) { best = d; from = k; } });
  let end = null, total = hillKm, head = null, endLink = null;
  for (let guard = 0; guard < 100000; guard++) {
    const pts = head ? fromOn(L.coords(), head) : L.coords().slice(from);
    let len = 0; for (let k = 1; k < pts.length; k++) len += km(pts[k - 1], pts[k]);
    const last = stretches[stretches.length - 1];
    if (last && sameRiver(last.name, L.name) && !last.abroad && !last.underground && !last.overland) { last.km += len; last.pts.push(...pts.slice(1)); }
    else stretches.push({ name: L.name, km: len, pts: [...pts], rid: L.rid });
    const cur = stretches[stretches.length - 1];
    cur.q = L.q; cur.area = L.area;                         // the mean flow where the drop leaves this river
    total += len;
    if (L.end && L.end.kind === 'underground') stretches.push({ underground: L.end, km: 0, pts: [], from: pts[pts.length - 1] });
    if (L.next < 0) { end = L.end || { kind: 'sink' }; endLink = L.id; break; }
    from = 0; head = null;
    const enter = entersAt(L.end);
    if (L.end && L.end.kind === 'overland') {               // the mapped channel stops; the water goes on down the land
      stretches.push({ overland: true, km: L.end.km, pts: [pts[pts.length - 1], ...L.end.path].filter(Boolean) });
      total += L.end.km;
    }
    L = await link(q.dom, L.next);
    if (enter) head = onto(L.coords(), enter);              // where on the drawn line, which is simplified
  }
  if (end && end.via) {                                    // down the real rivers of Portugal or France
    if (end.via.land_km > 0.05) stretches.push({ overland: true, km: end.via.land_km, pts: end.via.land });
    for (const r of end.via.rivers) stretches.push({ name: r.name || null, abroad: true, km: r.km, pts: r.pts });
    total += end.via.km;
  } else if (end && end.abroad && end.abroad.length) {
    if (end.kind === 'abroad') stretches.push({ name: end.mouth ? loc(end.mouth.river) : null, abroad: true, km: end.abroad_km, pts: end.abroad });
    else stretches.push({ overland: true, km: end.abroad_km, pts: end.abroad });
    total += end.abroad_km;
  }
  const tide = endLink != null ? await tideOf(q.dom, endLink) : null;
  if (tide) {
    const last = stretches[stretches.length - 1], own = tide.r && last && !last.overland && sameRiver(last.name, tide.r.name.replace(/ \(.*/, ''));
    if (own) { last.km += tide.km; last.pts = [...last.pts, ...tide.pts]; }
    else stretches.push({ name: tide.r?.name || null, km: tide.km, pts: tide.pts, rid: tide.r?.rids[0], q: tide.r?.q, area: tide.r?.km2 });
    total += tide.km;
  }
  // OSM draws some rivers in pieces, with short unnamed bits between them: a bit under 1 km without a
  // name, between two stretches of one river, is that river; then stretches of one river run together
  const plain = s => s && !s.abroad && !s.underground && !s.overland;
  // Where a big river (over 1 m3/s) loses its drawn channel, mostly across a reservoir, the water still
  // runs in that river: the stretch over the terrain, and the crumbs of other names it touches on the
  // way (under 1 km each), are that river until a drawn stretch of 1 km or more comes.
  for (let k = 1; k < stretches.length; k++) {
    const a = stretches[k - 1];
    if (!plain(a) || !a.name || !(a.q >= 1)) continue;
    let j = k, over = false;
    while (j < stretches.length && (stretches[j].overland || (plain(stretches[j]) && stretches[j].km < 1))) { if (stretches[j].overland) over = true; j++; }
    if (!over || (j < stretches.length && !plain(stretches[j]))) continue;
    for (let q = k; q < j; q++) { const b = stretches[q]; a.km += b.km; a.pts.push(...b.pts.slice(1)); if (b.q != null) { a.q = b.q; a.area = b.area; } }
    stretches.splice(k, j - k);
  }
  // (and a few such bits in a row, a spillway among them, under 1 km in all)
  for (let k = 0; k < stretches.length; k++) {
    const a = stretches[k]; if (!plain(a) || !a.name) continue;
    let km = 0, j = k + 1;
    while (j < stretches.length && plain(stretches[j]) && !sameRiver(stretches[j].name, a.name) && km + stretches[j].km < 1) km += stretches[j++].km;
    if (j > k + 1 && j < stretches.length && plain(stretches[j]) && sameRiver(stretches[j].name, a.name))
      for (let q = k + 1; q < j; q++) stretches[q].name = a.name;
  }
  for (let k = stretches.length - 1; k >= 1; k--) {
    const a = stretches[k - 1], b = stretches[k];
    if (plain(a) && plain(b) && sameRiver(a.name, b.name)) {
      a.km += b.km; a.pts.push(...b.pts.slice(1)); a.q = b.q; a.area = b.area; stretches.splice(k, 1);
    }
  }
  const lastName = [...stretches].reverse().find(s => s.name && !s.abroad)?.name;
  const first = await link(q.dom, lb);
  return { hill, hillKm, stretches, end, total, doubt, dom: q.dom, link: lb, lastName, q0: first.q, q80: first.q80, tc: first.tc, area0: first.area, name0: first.name };
}

async function describeAlt(dom, alt) {
  if (alt === -1) return t('straight into the sea');
  if (alt === -2) return t('out of the area');
  const L = await link(dom, alt), e = L.end || {};
  const where = e.kind === 'sea' || e.kind === 'abroad' ? t(e.sea) : e.kind === 'sink' ? t('a sink') : t('beyond the area');
  const river = e.mouth ? loc(e.mouth.river) : L.final;
  return river ? `${esc(river)} → ${esc(where)}` : esc(where);
}

// --- what drains here -----------------------------------------------------------
const NEXT = {}, COARSE = {};
async function network(dom) {
  if (!NEXT[dom]) NEXT[dom] = fetch(new URL(`next.bin.gz?v=${DATA_V}`, base(dom))).then(gunzip).then(buf => {
    const n = D[dom].idx.links, next = new Int32Array(buf, 0, n), own = new Float32Array(buf, 4 * n, n);
    const head = new Int32Array(n).fill(-1), sib = new Int32Array(n).fill(-1);   // children lists, flat
    for (let i = 0; i < n; i++) { const j = next[i]; if (j >= 0) { sib[i] = head[j]; head[j] = i; } }
    return { next, own, head, sib };
  });
  return NEXT[dom];
}
async function coarse(dom) {
  if (!COARSE[dom]) COARSE[dom] = fetch(new URL(`basin1km.bin.gz?v=${DATA_V}`, base(dom))).then(gunzip).then(b => new Int32Array(b));
  return COARSE[dom];
}
async function basinAt(lat, lon) {
  const q0 = cellAt(lat, lon);
  if (!q0) return null;
  const g = await grid(q0.dom, q0.key);
  if (!g) return null;
  // snap to the nearest river cell within 4 cells: a click on a slope means the river below it
  let best = null, bd = Infinity;
  for (let dr = -4; dr <= 4; dr++) for (let dc = -4; dc <= 4; dc++) {
    const r = q0.r + dr, c = q0.c + dc;
    if (r < 0 || r >= N || c < 0 || c >= N) continue;
    const k = r * N + c;
    if (g.dir[k] === 255 && g.label[k] >= 0 && dr * dr + dc * dc < bd) { bd = dr * dr + dc * dc; best = { ...q0, r, c }; }
  }
  if (!best) return { none: true };
  const id = g.label[best.r * N + best.c], net = await network(q0.dom);
  const up = [], stack = [];
  for (let ch = net.head[id]; ch >= 0; ch = net.sib[ch]) stack.push(ch);
  while (stack.length) { const i = stack.pop(); up.push(i); for (let ch = net.head[i]; ch >= 0; ch = net.sib[ch]) stack.push(ch); }
  let area = 0; for (const i of up) area += net.own[i];
  // the link itself: only the land that joins it above the point (in the tile clicked)
  const L = await link(q0.dom, id), pts = L.coords();
  const vtx = p => { let b = Infinity, j = 0; pts.forEach((x, k) => { const d = km(x, p); if (d < b) { b = d; j = k; } }); return j; };
  const cut = vtx(centre(best));
  const fine = new Uint8Array(N * N);
  let partial = 0;
  const cellKm2 = (111.2 / N) ** 2 * Math.cos((q0.la0 + 0.5) * Math.PI / 180);
  for (let k = 0; k < N * N; k++) {
    if (g.label[k] !== id) continue;
    let r = Math.floor(k / N), c = k - r * N;
    for (let guard = 0; guard < 5000; guard++) { const d = g.dir[r * N + c]; if (d === 255) break; r += DR[d]; c += DC[d]; if (r < 0 || r >= N || c < 0 || c >= N) break; }
    if (r >= 0 && r < N && c >= 0 && c < N && vtx(centre({ ...q0, r, c })) <= cut) { fine[k] = 1; partial++; }
  }
  area += partial * cellKm2;
  return { dom: q0.dom, id, up: new Set(up), fine, key: q0.key, la0: q0.la0, lo0: q0.lo0, area, name: L.name, at: centre(best) };
}
async function drawBasin(b) {
  basinOverlay && basinOverlay.remove();
  const idx = D[b.dom].idx, cs = idx.coarse, cpd = N / cs.step, [, w, n] = idx.box;
  const big = b.area > 400;
  // the 1 km grid draws big basins; the 90 m tile draws the small ones
  const cv = document.createElement('canvas');
  let bounds;
  if (big) {
    const cg = await coarse(b.dom);
    let r0 = cs.rows, r1 = -1, c0 = cs.cols, c1 = -1;
    const inB = v => v === b.id || b.up.has(v);
    for (let r = 0; r < cs.rows; r++) for (let c = 0; c < cs.cols; c++) if (inB(cg[r * cs.cols + c])) { if (r < r0) r0 = r; if (r > r1) r1 = r; if (c < c0) c0 = c; if (c > c1) c1 = c; }
    if (r1 < 0) return big;
    cv.width = c1 - c0 + 1; cv.height = r1 - r0 + 1;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(cv.width, cv.height);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (inB(cg[r * cs.cols + c])) img.data.set([11, 79, 138, 125], 4 * ((r - r0) * cv.width + (c - c0)));
    ctx.putImageData(img, 0, 0);
    bounds = [[n - (r1 + 1) / cpd, w + c0 / cpd], [n - r0 / cpd, w + (c1 + 1) / cpd]];
  } else {
    const g = await grid(b.dom, b.key);
    cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
    for (let k = 0; k < N * N; k++) if (b.fine[k] || b.up.has(g.label[k])) img.data.set([11, 79, 138, 125], 4 * k);
    ctx.putImageData(img, 0, 0);
    bounds = [[b.la0, b.lo0], [b.la0 + 1, b.lo0 + 1]];
  }
  basinOverlay = L.imageOverlay(cv.toDataURL(), bounds, { interactive: false, className: 'pixelated' }).addTo(map);
  return big;
}

// --- the panel ------------------------------------------------------------------
// While only part of Spain is built, the page says so wherever a reader could run into the edge.
const preview = () => D.peninsula?.idx.preview ? `<p class="preview">${t('Preview: for now only the eastern Cantabrian basins (Biscay, Gipuzkoa, Álava, eastern Cantabria and northern Burgos) are calculated. The rest of Spain is on its way.')}</p>` : '';
function endWords(j) {
  const e = j.end || {};
  if (j.end === 'sea-direct') return `${t('runs straight into the')} <b>${esc(t(seaOf(...state.at)))}</b>`;
  if (j.end === 'out') return t('leaves the area down the slope');
  if (e.kind === 'sea' || e.kind === 'abroad') {
    const m = e.mouth ? ` <span class="muted">(${esc(loc(e.mouth.place))})</span>` : '';
    return `${t('reaches the')} <b>${esc(t(e.sea))}</b>${m}`;
  }
  if (e.kind === 'sink') return `${t('disappears underground in a sink')} <span class="muted">(${t('karst or a closed basin')})</span>`;
  return t('goes on beyond the area');
}
// --- on a phone the panel is a sheet over the map: a summary (peek), half the screen, or all of it ---
const PHONE = matchMedia('(max-width: 640px)');
const PEEK = 150;                                            // what the sheet and its margin hide of the map, in px
const room = () => PHONE.matches ? { paddingTopLeft: [24, 24], paddingBottomRight: [24, PEEK + 10] } : {};
const sheet = {
  el: document.getElementById('detail'), key: null,
  set(s) {
    this.el.dataset.sheet = s; this.el.style.height = '';
    if (s === 'peek') this.el.scrollTop = 0;
    document.getElementById('sheet-handle').setAttribute('aria-expanded', String(s !== 'peek'));
  },
  sync() {                                                   // something new on the panel: start from its summary
    const kind = state.river ? 'river' : state.fact ? 'fact' : state.facts ? 'list' : state.list ? 'list' : state.at ? 'drop' : 'intro';
    const key = kind + (state.river ? state.river.dom + state.river.k : state.at && kind === 'drop' ? state.at.join() : kind === 'fact' ? state.fact : state.facts ? 'facts' : '');
    if (key === this.key) return;
    this.key = key; this.el.dataset.kind = kind; this.set(kind === 'list' ? 'full' : 'peek');
  },
};
{
  const el = sheet.el, handle = document.getElementById('sheet-handle');
  const toggle = () => sheet.set(el.dataset.sheet === 'peek' ? 'half' : 'peek');
  let from = null;
  el.addEventListener('pointerdown', e => {                  // the handle always drags; the summary, all of it
    if (!PHONE.matches || el.dataset.kind === 'intro' || !(e.target === handle || el.dataset.sheet === 'peek')) return;
    from = { y: e.clientY, h: el.offsetHeight, moved: false, on: e.target };
  });
  document.addEventListener('pointermove', e => {            // on the page: the finger leaves the sheet as it goes up
    if (!from) return;
    const dy = from.y - e.clientY;
    if (!from.moved && Math.abs(dy) < 6) return;
    if (!from.moved) { from.moved = true; el.classList.add('dragging'); }
    el.style.height = Math.max(60, Math.min(el.parentElement.offsetHeight, from.h + dy)) + 'px';
  });
  const drop = e => {
    if (!from) return;
    const f = from; from = null; el.classList.remove('dragging');
    if (f.moved) {
      const all = el.parentElement.offsetHeight, h = el.offsetHeight, up = h > f.h;
      sheet.set(h > all * .7 ? (up ? 'full' : 'half') : h > (up ? 170 : all * .4) ? 'half' : 'peek');
    } else if (e.type === 'pointerup' && (f.on === handle || !f.on.closest('button, a'))) toggle();
  };
  document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
  handle.addEventListener('click', e => { if (e.detail === 0) toggle(); });   // from the keyboard
}
// what a click pins, a drop or a river's card, is let go with Escape or this button
const unpinBtn = () => `<button type="button" class="unpin" data-unpin title="${esc(t('Let go (Esc)'))}" aria-label="${esc(t('Let go (Esc)'))}">×</button>`;
function unpin() {
  if (!state.at && !state.river && !state.list && !state.facts) return;
  state.at = state.river = state.fact = null; state.list = state.facts = false; state.basin = false; focus.hover = focus.pt = null;
  render.ticket = (render.ticket || 0) + 1;                  // an answer still on its way comes too late
  document.getElementById('hover').hidden = true;
  render(); writeUrl();
}
function clearMap() {
  pathLayer.clearLayers(); basinOverlay && basinOverlay.remove(); basinOverlay = null;
  if (picked) { picked.remove(); picked = null; }
}
async function render(opts = {}) {
  if (state.riverAt) await riverFromUrl();
  sheet.sync();
  document.body.classList.toggle('fact', !!state.fact && !state.river);   // the legend would cover half of the ways
  if (document.body.classList.toggle('wide', wide()) === false) map.invalidateSize({ animate: false });   // the window may have changed under the table
  if (state.river) return renderRiver(opts);
  if (focus.card || focus.pin) { focus.card = focus.pin = null; setFocus(); }
  if (state.facts) return state.fact ? renderFact(opts) : renderFacts();
  if (state.list) return renderList();
  const body = document.getElementById('detail-body');
  clearMap();
  if (!state.at) {
    body.innerHTML = `<h2>${t('If a drop falls here…')}</h2>
      <p class="phone">${t('Tap the map and follow the drop to the sea.')}</p>
      <p>${t('Click anywhere in Spain or Portugal. The drop runs down the slope to the first stream, and then down the rivers until it reaches the sea or disappears.')}</p>
      <p class="muted">${t('Colours show where each drop ends. Orange marks the places where that is in doubt.')}</p>${preview()}`;
    return null;
  }
  const [lat, lon] = state.at, ticket = (render.ticket = (render.ticket || 0) + 1);
  picked = L.circleMarker([lat, lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#0b4f8a', fillOpacity: 1 }).addTo(map);
  body.innerHTML = `<h2>${t('If a drop falls here…')}</h2><p class="muted">${t('Following the drop…')}</p>`;
  const j = await trace(lat, lon);
  const RR = j.dom ? await rios(j.dom) : null;
  if (ticket !== render.ticket) return null;                // another click came first
  const head = `${unpinBtn()}<h2>${t('If a drop falls here…')}</h2><p class="coords muted">${fmt(lat, 4)}, ${fmt(lon, 4)}</p>`;
  if (j.outside || j.abroad) { body.innerHTML = head + `<p>${t('This map follows the drops that fall in Spain and Portugal.')}</p>${preview()}`; return j; }
  if (j.sea) { body.innerHTML = head + `<p>${t('This is the sea.')}</p>`; return j; }
  L.polyline(j.hill, { color: '#fff', weight: 6, opacity: .9 }).addTo(pathLayer);
  L.polyline(j.hill, { color: '#2c86c8', weight: 3.5 }).addTo(pathLayer);
  const way = [...j.hill];
  const parts = [`<li class="hill">${t('runs down the slope for')} <b>${fmt(j.hillKm)} km</b></li>`];
  (j.stretches || []).forEach((s, i) => {
    if (s.underground) {
      if (s.underground.spring) L.polyline([s.from, s.underground.spring], { color: BLUE, weight: 3, dashArray: '1 7' }).addTo(pathLayer);   // its way is not known
      parts.push(`<li class="under">${esc(loc(s.underground.text))} <span class="muted">(${esc(s.underground.source)})</span></li>`); return; }
    way.push(...s.pts);
    if (s.overland) {
      L.polyline(s.pts, { color: '#7a4a2b', weight: 3, dashArray: '2 6' }).addTo(pathLayer);
      parts.push(`<li class="hill" data-step="${i}">${t('runs over the land, where no channel is mapped, for')} <b>${fmt(s.km)} km</b></li>`); return;
    }
    L.polyline(s.pts, { color: '#fff', weight: 8, opacity: .9 }).addTo(pathLayer);
    const line = L.polyline(s.pts, { color: BLUE, weight: 5, opacity: 1, dashArray: s.abroad ? '6 6' : null }).addTo(pathLayer);
    if (!PHONE.matches) line.bindTooltip(s.name || t('unnamed stream'), { sticky: true });
    const firstAbroad = s.abroad && !(j.stretches[i - 1] || {}).abroad;
    const card = !s.abroad && s.name && s.rid && RR?.byRid.get(s.rid);
    const nameHtml = card ? `<button type="button" class="link rname" data-river="${j.dom}:${card.k}" title="${esc(t('Open the card of this river'))}">${esc(s.name)}</button>` : `<b>${esc(s.name || t('unnamed stream'))}</b>`;
    const label = s.abroad && firstAbroad ? `${t('across the border')}${s.name ? ': <b>' + esc(s.name) + '</b>' : ''}` : nameHtml;
    parts.push(`<li data-step="${i}">${label} <span class="muted">${fmt(s.km)} km${s.q != null && !s.abroad ? ` · ${flowText(s.q)}` : ''}</span></li>`);
  });
  focus.pin = { dom: j.dom, way, hillN: j.hill.length, link: j.link }; focus.pt = null; setFocus();
  parts.push(`<li class="end ${j.end?.kind || j.end}">${endWords(j)}${j.stretches ? ` <span class="muted">${t('after')} ${fmt(j.total, 0)} km</span>` : ''}</li>`);
  const d = j.doubt, runs = D[j.dom].idx.runs;
  let doubtText = `<b>${t('A reliable result.')}</b> ${t('Heights on the map have small errors. We repeated the calculation')} ${runs} ${t('times, changing them a little, and the drop always ended in the same place.')}`;
  if (d.p < 0.995) {
    const alt = d.alt ? await describeAlt(j.dom, d.alt[0]) : '?';
    const pa = d.alt ? Math.round(d.alt[1] / 255 * runs) : 0;
    doubtText = `<b>${t('A doubtful result.')}</b> ${t('Heights on the map have small errors. We repeated the calculation')} ${runs} ${t('times, changing them a little: the drop ended here in')} <b>${Math.round(d.p * runs)}</b> ${t('and in')} <b>${pa}</b> ${t('it went elsewhere')}: ${alt}.`;
  }
  if (ticket !== render.ticket) return null;
  const abroadNote = j.end?.via ? `<p class="muted">${t('Beyond the border the drop follows the rivers mapped in OpenStreetMap.')}</p>`
    : j.end?.kind === 'abroad' ? `<p class="muted">${t('Beyond the border the way is drawn from the terrain alone.')}</p>` : '';
  const end = `${endWords(j)}${j.stretches ? ` <span class="muted">${t('after')} ${fmt(j.total, 0)} km</span>` : ''}`;
  body.innerHTML = head + `<p class="phone sum">${j.lastName ? `<b>${esc(j.lastName)}</b> → ` : ''}${end}</p><ol class="journey">${parts.join('')}</ol>
    ${j.lastName ? `<p>${t('Its last river in Spain or Portugal is the')} <b>${esc(j.lastName)}</b>.</p>` : ''}${flowNote(j)}${j.link != null ? `<p class="muted small">${t('On the map, in pale blue: the rivers whose water joins this drop on its way.')}</p>` : ''}${abroadNote}
    <p class="doubt ${d.p >= 0.995 ? 'sure' : 'unsure'}">${doubtText}</p>
    <p><button type="button" id="basin-btn" aria-pressed="${state.basin}">${state.basin ? t('Hide the basin of this point') : t('See the basin of this point')}</button></p>
    <p id="basin-note" class="muted">${t('Its basin is all the land whose rain ends up passing by here.')}</p>
    <p><button type="button" class="link" data-suggest="${fmt(lat, 4)}, ${fmt(lon, 4)} · ${esc(j.lastName || '')}">${t('Something wrong here? Tell me')}</button></p>`;
  for (const li of body.querySelectorAll('li[data-step]')) {
    const s = j.stretches[+li.dataset.step];
    li.addEventListener('mouseenter', () => { hl = L.polyline(s.pts, { color: '#f2b300', weight: 7, opacity: .8 }).addTo(map); });
    li.addEventListener('mouseleave', () => { hl && hl.remove(); hl = null; });
    li.addEventListener('click', e => { if (!e.target.closest('[data-river]')) { sheet.set('peek'); map.fitBounds(L.latLngBounds(s.pts).pad(0.2), room()); } });
  }
  document.getElementById('basin-btn').addEventListener('click', () => { state.basin = !state.basin; track('basin'); render(); writeUrl(); });
  if (state.basin) {
    const note = document.getElementById('basin-note');
    note.textContent = t('Working out the basin…');
    const b = await basinAt(lat, lon);
    if (ticket !== render.ticket) return null;
    if (!b || b.none) { note.textContent = t('There is no river within 400 m of this point.'); return j; }
    const big = await drawBasin(b);
    L.circleMarker(b.at, { radius: 5, color: '#fff', weight: 2, fillColor: '#f2b300', fillOpacity: 1 }).addTo(pathLayer);
    note.innerHTML = `<b>${fmt(b.area, b.area < 10 ? 1 : 0)} km²</b> ${t('drain into')} <b>${esc(b.name || t('an unnamed stream'))}</b> ${t('above the yellow point.')}${big ? ' ' + t('Drawn on a 1 km grid.') : ''}`;
  }
  return j;
}

// --- rivers: a card for each named river, and the list of them ---------------------
// rios.json.gz (export_web.py): one row per river 5 km long or more, with its main stem from the source
// of its name to its mouth, its basin and mean flow at the mouth, the provinces it crosses and what it
// flows into. A river that crosses the border under another name (Duero, Douro) is one row.
const SORTS = ['km', 'q', 'km2', 'name', 'hi', 'lo', 'peak', 'kids', 'all', 'allKm'];
const RIOS = {}, RIOS_GEO = {};
function rios(dom) {
  if (!D[dom]) return Promise.resolve(null);
  return RIOS[dom] ??= fetch(new URL(`rios.json.gz?v=${DATA_V}`, base(dom))).then(r => r.ok ? gunzip(r) : null).then(b => {
    if (!b) return null;
    const doc = JSON.parse(new TextDecoder().decode(b)), ix = Object.fromEntries(doc.cols.map((c, i) => [c, i]));
    const rows = doc.rows.map((a, k) => { const o = { dom, k }; for (const c in ix) o[c] = a[ix[c]]; return o; });
    const byRid = new Map(), kids = rows.map(() => []);
    for (const r of rows) { for (const id of r.rids) byRid.set(id, r); if (r.down >= 0) kids[r.down].push(r); }
    for (const ks of kids) ks.sort((a, b) => (b.q ?? 0) - (a.q ?? 0) || b.km2 - a.km2);
    return { dom, rows, provs: doc.provs, byRid, kids };
  }).catch(() => null);
}
function riosGeo(dom) {
  return RIOS_GEO[dom] ??= fetch(new URL(`rios_geo.json.gz?v=${DATA_V}`, base(dom))).then(r => r.ok ? gunzip(r) : null)
    .then(b => b ? JSON.parse(new TextDecoder().decode(b)) : null).catch(() => null);
}
async function riverLine(r) { const g = await riosGeo(r.dom); return g && g[r.k] ? decode(g[r.k], 1e4) : null; }
const allRios = () => Promise.all(Object.keys(D).map(rios)).then(a => a.filter(Boolean));
// --- the focus: one river and the land that drains into it; the rest of the map goes grey ----
// The river is the one of an open card (focus.card) or the one under the pointer (focus.hover: a line on
// the map, a name in the legend, the list, a card). Its land comes from the each-river tiles (ov/eachid):
// every pixel there carries the river whose land it is, and each.json says what each river flows into.
// From the map the pointer lights a drop's way instead (focus.pt): see pointPlan. A click on the land pins the
// journey of that drop (focus.pin). What is pinned, a card or a drop, stays until Escape or another click.
const focus = { card: null, hover: null, pt: null, pin: null, line: null, ticket: 0 };
const focusRow = () => focus.hover || focus.card;
function eachUp(doc) {                                       // for each river, the rivers that flow into it
  if (doc.up) return doc.up;
  const n = doc.col.length + 1, head = new Int32Array(n).fill(-1), nextK = new Int32Array(n);
  (doc.down || []).forEach((d, i) => { if (d) { nextK[i + 1] = head[d]; head[d] = i + 1; } });
  return (doc.up = { head, nextK });
}
function basinIds(doc, r) {                                  // 1 for every river whose water reaches r
  const n = doc.col.length + 1, inB = new Uint8Array(n), { head, nextK } = eachUp(doc), stack = [...r.rids];
  for (const id of r.rids) inB[id] = 1;
  while (stack.length) for (let c = head[stack.pop()]; c > 0; c = nextK[c]) if (!inB[c]) { inB[c] = 1; stack.push(c); }
  return inB;
}
const BLUE = '#0b4f8a';                                      // one river on its own is blue; the many colours are for many
const TRIB = { 2: '#4f97cf', 3: '#8fbcdf', 4: '#b3d0e6' };   // the rivers of its basin, by mask class: paler the less they count
const nearest = (line, ll) => {                             // the vertex of a line nearest a point
  let best = 0, bd = Infinity, cs = Math.cos(ll[0] * Math.PI / 180);
  line.forEach((q, k) => { const d = (q[0] - ll[0]) ** 2 + ((q[1] - ll[1]) * cs) ** 2; if (d < bd) { bd = d; best = k; } });
  return best;
};
// where a point falls on a line, between its corners: { k, q }, the corner before it and the point. The drawn
// lines are simplified, so the nearest corner can be kilometres away
const onto = (line, p) => {
  let best = { k: 0, q: line[0] }, bd = Infinity; const cs = Math.cos(p[0] * Math.PI / 180);
  for (let k = 0; k + 1 < line.length; k++) {
    const y = line[k][0] - p[0], x = (line[k][1] - p[1]) * cs, dy = line[k + 1][0] - line[k][0], dx = (line[k + 1][1] - line[k][1]) * cs;
    const l = dx * dx + dy * dy, f = l ? Math.max(0, Math.min(1, -(x * dx + y * dy) / l)) : 0, d = (x + f * dx) ** 2 + (y + f * dy) ** 2;
    if (d < bd) { bd = d; best = { k, q: [line[k][0] + f * dy, line[k][1] + f * dx / cs] }; }
  }
  return best;
};
const upTo = (line, at) => [...line.slice(0, at.k + 1), at.q], fromOn = (line, at) => [at.q, ...line.slice(at.k + 1)];
// how a river gets to the next one when it does not touch it: [[kind, points], ...], kind 0 a stream, 1 down
// the land with no channel on the map, 2 underground (scripts/hydro/joins.py)
const JOINS = {};
async function joinOf(r) {
  const j = await (JOINS[r.dom] ??= fetch(new URL(`joins.json.gz?v=${DATA_V}`, base(r.dom))).then(x => x.ok ? gunzip(x) : null)
    .then(b => b ? JSON.parse(new TextDecoder().decode(b)) : {}).catch(() => { JOINS[r.dom] = null; return {}; }));
  return (j[r.k] || []).map(([kind, g]) => [kind, decode(g, 1e4)]);
}
// The way of a drop from a point on a river to the sea, and every river of the basin it ends in, by what it
// is to that way (cls, per each-river id): 2 the water that passes the point, 3 the main river above the
// junction and what joins it there, 4 what joins the way below the point; 0 is outside, greyed.
const PLANS = new Map();
async function pointPlan(pt) {
  if (PLANS.has(pt.key)) return PLANS.get(pt.key);
  const doc = await eachDoc(pt.dom), R = await rios(pt.dom), n = doc.col.length + 1, dn = doc.down;
  const path = [], onPath = new Int32Array(n).fill(-1);
  for (let i = pt.id; i && onPath[i] < 0 && path.length < 5000; i = dn[i - 1]) { onPath[i] = path.length; path.push(i); }
  let r0 = null, k0 = 0;
  for (let i = 0; i < path.length && !r0; i++) { r0 = R.byRid.get(path[i]) || null; k0 = i; }
  let J = path.length;                                       // where the way leaves the pointed river
  if (r0) { const own = new Set(r0.rids); let seen = false;
    for (let i = k0; i < path.length; i++) { if (own.has(path[i])) seen = true; else if (seen) { J = i; break; } } }
  let main = r0 && r0.down >= 0 ? R.rows[r0.down] : null;
  // the lines: the pointed river above and below the point, then each river further down from where it is joined
  const line0 = r0 ? await riverLine(r0) : null;
  let above = [], way = [], mainAbove = [], mainLine = null, jv = -1;
  if (pt.link != null) {
    // down the links from the one pointed at, so the way starts on the very line under the pointer
    const own = new Set(r0 ? r0.rids : []); let L0 = await link(pt.dom, pt.link), junction = null, seen = own.has(L0.rid);
    const c0 = L0.coords(), k = nearest(c0, pt.ll);
    way = c0.slice(k);
    above = own.has(pt.id) && line0 ? line0.slice(0, nearest(line0, pt.ll) + 1) : c0.slice(0, k + 1);
    for (let j = L0.next, h = 0; j >= 0 && h < 6000; h++) {
      const enter = entersAt(L0.end), Lj = await link(pt.dom, j), full = Lj.coords(), cj = enter ? fromOn(full, onto(full, enter)) : full;
      if (!junction && seen && !own.has(Lj.rid)) { junction = cj[0]; main = R.byRid.get(Lj.rid) || main; }
      if (own.has(Lj.rid)) seen = true;
      way = way.concat(enter ? [...(L0.end.kind === 'overland' ? L0.end.path : []), ...cj] : cj.slice(1)); L0 = Lj; j = Lj.next;
    }
    if (L0.end?.abroad) way = way.concat(L0.end.abroad);
    const tide = await tideOf(pt.dom, L0.id); if (tide) way = way.concat(tide.pts);
    if (junction && main) { mainLine = await riverLine(main); if (mainLine) { const m = onto(mainLine, junction); jv = m.k; mainAbove = upTo(mainLine, m); } }
  } else if (line0) {
    const k = nearest(line0, pt.ll); above = line0.slice(0, k + 1); way = line0.slice(k);
    for (let r = r0, h = 0; r.down >= 0 && h < 40; h++) {
      const rn = R.rows[r.down], ln = await riverLine(rn); if (!ln) break;
      for (const [, p] of await joinOf(r)) way = way.concat(p);
      const at = onto(ln, way[way.length - 1]);
      if (!mainLine) { mainLine = ln; jv = at.k; mainAbove = upTo(ln, at); }
      way = way.concat(fromOn(ln, at)); r = rn;
    }
  }
  const cls = new Uint8Array(n), { head, nextK } = eachUp(doc);
  const fill = (root, c_) => { const st = [root]; cls[root] = c_;
    while (st.length) for (let c = head[st.pop()]; c > 0; c = nextK[c]) if (!cls[c] && onPath[c] < 0) { cls[c] = c_; st.push(c); } };
  for (let i = 0; i < path.length; i++) {
    const pid = path[i]; cls[pid] = i === 0 ? 2 : i === J ? 3 : 4;
    for (let c = head[pid]; c > 0; c = nextK[c]) {
      if (onPath[c] >= 0 || cls[c]) continue;
      let k_ = i === 0 ? 2 : 4;
      if (i === J) {                                         // into the main river: above the junction, or below?
        const rc = R.byRid.get(c);
        k_ = !rc || rc === main || !mainLine ? 3 : nearest(mainLine, rc.mouth) <= jv ? 3 : 4;
      }
      fill(c, k_);
    }
  }
  const plan = { cls, above, way, mainAbove, r0, main, col: BLUE };
  if (PLANS.size > 30) PLANS.delete(PLANS.keys().next().value);
  PLANS.set(pt.key, plan);
  return plan;
}
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
function dropAlong(pts, col, tk, hillN = 0) {                           // a drop that runs the way down to the sea, again and again
  if (REDUCED.matches || pts.length < 2) return null;
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], (pts[k][1] - pts[k - 1][1]) * Math.cos(pts[k][0] * Math.PI / 180)));
  // the slope is short next to the way to the sea: it takes at least a fifth of the time, so it can be seen
  const hill = hillN > 1 ? cum[Math.min(hillN, pts.length) - 1] : 0, len = cum[cum.length - 1];
  if (hill > 0 && hill < len / 5) { const f = (len - hill) / 4 / hill, add = hill * (f - 1);
    for (let k = 0; k < cum.length; k++) cum[k] = k < hillN ? cum[k] * f : cum[k] + add; }
  const total = cum[cum.length - 1], dur = Math.min(9000, Math.max(2500, len * 111.2 * 8)), t0 = performance.now();
  const m = L.marker(pts[0], { pane: 'drop', interactive: false, keyboard: false,
    icon: L.divIcon({ className: 'drop-run', html: `<i style="border-color:${col}"></i>`, iconSize: [14, 14], iconAnchor: [7, 9] }) });
  let k = 1;
  const step = now => {
    if (tk !== focus.ticket || !map.hasLayer(m)) return;
    const d = ((now - t0) % dur) / dur * total;
    if (d < cum[k - 1]) k = 1;
    while (k < cum.length - 1 && cum[k] < d) k++;
    const f = (d - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1), a = pts[k - 1], b = pts[k];
    m.setLatLng([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return m;
}
// The flow (an experiment, off unless asked for): over the rivers lit by the focus, small dashes run down to
// the sea, as wide as the river is and as fast as its flow, so the tributaries thicken as they go.
const flow = {
  cv: null, ctx: null, lines: [], raf: 0, t0: 0,
  ticket: 0, stream: null,
  setStream(pts, hillN) { this.stream = REDUCED.matches || pts.length < 2 ? null : { pts, hillN }; },
  async rebuild() {
    if (!this.cv) return;
    const tk = ++this.ticket, on = state.flow && focus.cls && !focus.pinned && !REDUCED.matches, lines = [];
    const st = this.stream;
    if (st) { st.z = map.getZoom(); 
      // only the points that make a difference on the screen: far out, a thousand kilometres are a few hundred
      st.px = []; st.hill = 0;
      st.pts.forEach((q, k) => { const p = map.project(q, st.z), l = st.px[st.px.length - 1];
        if (!l || k === st.pts.length - 1 || Math.hypot(p.x - l.x, p.y - l.y) >= 1.5) { st.px.push(p); if (k < st.hillN) st.hill = st.px.length; } });
      st.cum = [0];
      for (let k = 1; k < st.px.length; k++) st.cum.push(st.cum[k - 1] + Math.hypot(st.px[k].x - st.px[k - 1].x, st.px[k].y - st.px[k - 1].y)); }
    if (on) {
      const z = map.getZoom(), cls = focus.cls, dom = focus.dom, view = map.getBounds().pad(0.2);
      // every listed river of the basin, whole from its source to its mouth, so the dashes run on without a
      // break; each starts thin and widens down to its width at the mouth
      const R = await rios(dom), geo = await riosGeo(dom);
      if (tk !== this.ticket || !R || !geo) return;
      const minKm = z >= 10 ? 0 : z >= 8 ? 3 : z >= 7 ? 6 : 12;
      for (const r of R.rows) {
        if (!cls[r.rids[0]] || r.km < minKm) continue;
        const b = r.box; if (!view.intersects([[b[0], b[1]], [b[2], b[3]]])) continue;
        const px = decode(geo[r.k], 1e4).map(q => map.project(q, z)), cum = [0];
        for (let k = 1; k < px.length; k++) cum.push(cum[k - 1] + Math.hypot(px[k].x - px[k - 1].x, px[k].y - px[k - 1].y));
        if (cum[cum.length - 1] < 6) continue;
        lines.push({ px, cum, w: Math.max(0.8, width(r.km2, r.q, z) * 0.75), v: 12 + 24 * Math.log10(1 + (r.q || 0) * 4), main: cls[r.rids[0]] === 2 });
      }
      lines.sort((a, b) => a.w - b.w);
    }
    if (tk !== this.ticket) return;
    this.lines = lines; this.col = BLUE;
    if ((this.lines.length || this.stream) && !this.raf) { this.t0 = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); }
    if (!this.lines.length && !this.stream) { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); }
  },
  frame(now) {
    this.raf = 0;
    if (!this.lines.length && !this.stream) return;
    const sz = map.getSize(), dpr = devicePixelRatio || 1;
    if (this.cv.width !== sz.x * dpr || this.cv.height !== sz.y * dpr) { this.cv.width = sz.x * dpr; this.cv.height = sz.y * dpr; this.cv.style.width = sz.x + 'px'; this.cv.style.height = sz.y + 'px'; }
    const ctx = this.ctx, o = map.getPixelOrigin(), pan = map._getMapPanePos(), dt = (now - this.t0) / 1000;
    L.DomUtil.setPosition(this.cv, pan.multiplyBy(-1));     // the canvas stays on the window while its pane moves
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, sz.x, sz.y);
    ctx.lineCap = 'round';
    const GAP = 16;
    for (const l of this.lines) {
      const len = l.cum[l.cum.length - 1], ph = (dt * l.v) % GAP;
      ctx.strokeStyle = this.col; ctx.globalAlpha = l.main ? 1 : .8;
      let k = 1;
      for (let d = ph; d < len; d += GAP) {
        while (k < l.cum.length - 1 && l.cum[k] < d) k++;
        const a = l.px[k - 1], b = l.px[k], f = (d - l.cum[k - 1]) / ((l.cum[k] - l.cum[k - 1]) || 1);
        const x = a.x + (b.x - a.x) * f - o.x + pan.x, y = a.y + (b.y - a.y) * f - o.y + pan.y;
        if (x < -20 || y < -20 || x > sz.x + 20 || y > sz.y + 20) continue;
        const sl = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / sl, uy = (b.y - a.y) / sl;
        const w = 0.5 + (l.w - 0.5) * Math.sqrt(d / len), h = 2.5 + w;   // thin at the source, full at the mouth
        ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - ux * h, y - uy * h); ctx.lineTo(x, y); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (this.stream?.cum && this.stream.z === map.getZoom()) this.drawStream(ctx, sz, pan.x - o.x, pan.y - o.y, dt);
    this.raf = requestAnimationFrame(t => this.frame(t));
  },
};
// The spring that never stops: water from the point of the click, down the slope and the rivers to the sea.
flow.drawStream = function (ctx, sz, ox, oy, dt) {
  const { px, cum, hill } = this.stream, GAP = 15, ph = (dt * 34) % GAP;
  ctx.strokeStyle = '#d9efff'; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let k = 1; k < px.length; k++) {
    if (k === hill) { ctx.stroke(); ctx.lineWidth = 2.2; ctx.beginPath(); }
    const ax = px[k - 1].x + ox, ay = px[k - 1].y + oy, bx = px[k].x + ox, by = px[k].y + oy;
    if (Math.max(ax, bx) < 0 || Math.max(ay, by) < 0 || Math.min(ax, bx) > sz.x || Math.min(ay, by) > sz.y) continue;
    const sl = cum[k] - cum[k - 1]; if (!sl) continue;
    // each dash is 7 px long; a short piece of line draws only its share of it, so dashes bend with the river
    for (let d = Math.floor((cum[k - 1] - ph) / GAP) * GAP + ph; d < cum[k]; d += GAP) {
      const f0 = Math.max(0, (d - cum[k - 1]) / sl), f1 = Math.min(1, (d + 7 - cum[k - 1]) / sl); if (f1 <= f0) continue;
      ctx.moveTo(ax + (bx - ax) * f0, ay + (by - ay) * f0); ctx.lineTo(ax + (bx - ax) * f1, ay + (by - ay) * f1);
    }
  }
  ctx.stroke();
  const x = px[0].x + ox, y = px[0].y + oy;                   // the source: rings that open and fade
  ctx.strokeStyle = BLUE; ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) { const f = (dt / 1.8 + i / 2) % 1; ctx.globalAlpha = 1 - f; ctx.beginPath(); ctx.arc(x, y, 6 + 14 * f, 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1;
};
// the basin's other rivers, in blues, over their own colours
const tribs = { layer: null, lines: [], seen: null, draw() {
  this.layer && this.layer.remove(); this.layer = null;
  // a drop let fall: the rivers that join its water on the way, finer and paler, so the running water stands out
  const drop = focus.pinned, cls = drop ? focus.feeds : focus.cls; if (!cls || !state.rivers) return;
  const groups = new Map();
  for (const l of this.lines) {
    const c = l.dom === focus.dom && l.rid ? cls[l.rid] : 0; if (!c) continue;
    const k = c + '|' + l.w; (groups.get(k) || groups.set(k, { c, w: l.w, lines: [] }).get(k)).lines.push(l.pts);
  }
  this.rend ??= L.canvas({ pane: 'tribs' });
  this.layer = L.layerGroup([...groups.values()].sort((a, b) => b.c - a.c || a.w - b.w).map(g =>
    L.polyline(g.lines, { renderer: this.rend, pane: 'tribs', color: drop ? '#62a2d3' : TRIB[g.c], weight: drop ? Math.max(.8, g.w * .7) : g.w + 1, opacity: drop ? Math.min(1, .4 + .25 * g.w) : 1,   // a drop's streams fade the smaller they are
      interactive: false, lineCap: 'round', lineJoin: 'round' }))).addTo(map);
} };
function paintFocus() {                                      // the grey, the blues and the flow, once focus.cls is set
  map.getContainer().classList.toggle('one-river', !!focus.cls && state.level !== 'change');
  for (const l of maskLayers) l.repaint();
  tribs.draw(); flow.rebuild();
}
// The rivers a river goes on through to the sea, each cut where the one before joins it: the way below, and
// the rest of that river above the junction. Without their other tributaries.
async function wayOn(r, pts) {
  const R = await rios(r.dom), below = [], above = [], unseen = [];   // unseen: down the land or underground, no channel
  let at = pts[pts.length - 1];
  for (let c = r, g = 0; c.down >= 0 && g < 40; g++) {
    for (const [kind, p] of await joinOf(c)) { (kind ? unseen : below).push(p); at = p[p.length - 1]; }
    c = R.rows[c.down];
    const ln = await riverLine(c); if (!ln) break;
    const j = onto(ln, at), gap = km(at, j.q);
    if (gap > .3) unseen.push([at, j.q]);
    below.push(gap > .3 ? fromOn(ln, j) : [at, ...fromOn(ln, j)]); above.push(upTo(ln, j)); at = ln[ln.length - 1]; r = c;
  }
  const into = (await tides(r.dom)).rows[r.k], tide = into != null ? await tideOf(r.dom, into) : null;   // it ends in another's tidal water
  if (tide) below.push([at, ...tide.pts]);
  return { below, above, unseen };
}
// Every river whose water joins that of a drop somewhere on its way: the basin of the last river it runs down
async function feeders(dom, id) {
  const doc = await eachDoc(dom), seen = new Set();
  let L = await link(dom, id);
  while (!L.rid && L.next >= 0 && seen.size < 200) { seen.add(L.id); L = await link(dom, L.next); }
  if (!L.rid) return null;
  let last = L.rid; seen.clear();
  while (doc.down?.[last - 1] && !seen.has(last)) { seen.add(last); last = doc.down[last - 1]; }
  return basinIds(doc, { rids: [last] });
}
async function setFocus() {
  const tk = ++focus.ticket;
  flow.stream = null; focus.pinned = false; focus.feeds = null;
  if (focus.pin && !focus.hover) {                           // a drop let fall: all grey but its way, and water that never stops
    const { dom, way, hillN } = focus.pin;
    focus.dom = dom; focus.cls = new Uint8Array(1); focus.pinned = true;
    focus.line && focus.line.remove(); focus.line = null;
    flow.setStream(way, hillN);
    const m = dropAlong(way, BLUE, tk, hillN); if (m) focus.line = m.addTo(map);
    paintFocus();
    const pin = focus.pin; if (pin.link == null) return;
    pin.feeds ??= await feeders(dom, pin.link).catch(() => null);
    if (tk === focus.ticket) { focus.feeds = pin.feeds; tribs.draw(); }
    return;
  }
  if (focus.pt) {
    const pt = focus.pt, plan = await pointPlan(pt).catch(() => null);
    if (tk !== focus.ticket) return;
    focus.dom = pt.dom; focus.cls = plan?.cls || null;
    focus.line && focus.line.remove(); focus.line = null;
    paintFocus();
    if (!plan || !plan.way.length) return;
    const c = plan.col, o = { pane: 'focus', interactive: false, lineCap: 'round', lineJoin: 'round' };
    const parts = [
      plan.mainAbove.length > 1 && L.polyline(plan.mainAbove, { ...o, color: c, weight: 3, opacity: .55 }),
      plan.above.length > 1 && L.polyline(plan.above, { ...o, color: c, weight: 3.5, opacity: 1 }),
      L.polyline(plan.way, { ...o, color: '#fff', weight: 9, opacity: 1 }),
      L.polyline(plan.way, { ...o, color: c, weight: 5, opacity: 1 }),
      plan.mainAbove.length && L.circleMarker(plan.mainAbove[plan.mainAbove.length - 1], { pane: 'focus', radius: 3.5, color: '#fff', weight: 1.5, fillColor: c, fillOpacity: 1, interactive: false }),
      dropAlong(plan.way, c, tk),
    ].filter(Boolean);
    focus.line = L.layerGroup(parts).addTo(map);
    return;
  }
  const r = focusRow();
  if (r) { await eachDoc(r.dom).catch(() => null); if (tk !== focus.ticket) return; }
  const doc = r ? EACH_DOCS[r.dom] : null;
  focus.dom = r ? r.dom : null; focus.cls = doc ? basinIds(doc, r).map(v => v ? 2 : 0) : null;
  paintFocus();
  const pts = r ? await riverLine(r) : null, on = pts ? await wayOn(r, pts) : null;
  if (tk !== focus.ticket) return;
  focus.line && focus.line.remove(); focus.line = null;
  if (pts) {
    const o = { pane: 'focus', interactive: false, lineCap: 'round', lineJoin: 'round' };
    focus.line = L.layerGroup([
      L.polyline(on.above, { ...o, color: BLUE, weight: 2, opacity: .5 }),
      L.polyline(on.unseen, { ...o, color: BLUE, weight: 2.5, opacity: .9, dashArray: '1 7' }),
      L.polyline(on.below, { ...o, color: '#fff', weight: 6, opacity: 1 }),
      L.polyline(on.below, { ...o, color: BLUE, weight: 3, opacity: 1 }),
      L.polyline(pts, { pane: 'focus', color: '#fff', weight: 9, opacity: 1, interactive: false, lineCap: 'round', lineJoin: 'round' }),
      L.polyline(pts, { pane: 'focus', color: BLUE, weight: 5, opacity: 1, interactive: false, lineCap: 'round', lineJoin: 'round' }),
    ]).addTo(map);
  }
}
function lightRiver(r) {                                     // the river under the reader's pointer
  const cur = focus.hover;
  if (cur === r || (cur && r && cur.dom === r.dom && cur.k === r.k)) return;
  focus.hover = r || null; setFocus();
}
// the ids of an each-river tile, shared by the each layer and the focus mask
const EACH_TILES = new Map();
function eachTile(dom, z, x, y) {
  const key = `${dom}/${z}/${x}/${y}`;
  if (!EACH_TILES.has(key)) {
    if (EACH_TILES.size > 400) EACH_TILES.delete(EACH_TILES.keys().next().value);
    EACH_TILES.set(key, fetch(new URL(`ov/eachid/${z}/${x}/${y}.png?v=${DATA_V}`, base(dom))).then(r => r.ok ? r.blob() : null).then(async blob => {
      if (!blob) return null;
      const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const c2 = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
      c2.drawImage(bmp, 0, 0);
      const px = c2.getImageData(0, 0, 256, 256).data, ids = new Int32Array(65536);
      for (let k = 0; k < 65536; k++) if (px[4 * k + 3]) ids[k] = px[4 * k] << 16 | px[4 * k + 1] << 8 | px[4 * k + 2];
      return ids;
    }).catch(() => null));
  }
  return EACH_TILES.get(key);
}
const px32 = (r, g, b, a) => (r | g << 8 | b << 16 | a << 24) >>> 0;   // little endian
const MASK_GREY = px32(214, 214, 212, 222);
const LAND = px32(150, 195, 232, 105), WASH_BEFORE = px32(190, 216, 238, 90), WASH_AFTER = px32(232, 240, 247, 120);
const MaskLayer = L.GridLayer.extend({
  createTile(coords, done) {
    const cv = L.DomUtil.create('canvas'); cv.width = cv.height = 256;
    eachTile(this.options.dom, coords.z, coords.x, coords.y).then(ids => { cv._ids = ids; cv._z = coords.z; this.paint(cv); done(null, cv); });
    return cv;
  },
  paint(cv) {
    const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, 256, 256);
    const ids = cv._ids; if (!ids || !focus.cls) return;
    const mine = focus.dom === this.options.dom, cls = focus.cls;
    const img = ctx.createImageData(256, 256), out = new Uint32Array(img.data.buffer);
    for (let k = 0; k < 65536; k++) {
      const v = ids[k]; if (!v) continue;
      const id = v & (LINE_BIT - 1), c = mine && id !== COAST_ID ? cls[id] : 0;
      if (c === 2) out[k] = LAND;                              // the land the water comes from
      else if (c === 3) out[k] = WASH_BEFORE;                       // the main river above the junction: paler
      else if (c === 4) out[k] = WASH_AFTER;                   // what joins the way below the point: paler still
      else out[k] = MASK_GREY;
    }
    ctx.putImageData(img, 0, 0);
  },
  repaint() { for (const t of Object.values(this._tiles || {})) this.paint(t.el); },
  // the river line under a point, within a few screen pixels: its each-river id, or 0
  lineAt(ll) {
    const z = map.getZoom(), tz = Math.min(this.options.maxNativeZoom, Math.max(this.options.minNativeZoom, Math.round(z))), p = map.project(ll, tz), f = 2 ** (z - tz);
    const rad = Math.max(1, Math.ceil(5 / f));
    let best = 0, bd = Infinity;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const X = Math.floor(p.x) + dx, Y = Math.floor(p.y) + dy;
      const t = this._tiles?.[`${Math.floor(X / 256)}:${Math.floor(Y / 256)}:${tz}`]; const ids = t?.el._ids; if (!ids) continue;
      const v = ids[(((Y % 256) + 256) % 256) * 256 + (((X % 256) + 256) % 256)];
      if (v & LINE_BIT && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = v & (LINE_BIT - 1); }
    }
    return best && best !== COAST_ID ? best : 0;
  },
});
const maskLayers = [];
async function riverHit(ll) {                                // the river line under the pointer, and its listed river
  const dl = drawnAt(ll);
  if (dl && dl.rid) {
    const R = await rios(dl.dom), doc = await eachDoc(dl.dom).catch(() => null);
    for (let id = dl.rid, g = 0; id && g < 60; g++) {
      const r = R?.byRid.get(id);
      if (r) return { dom: dl.dom, id: dl.rid, link: dl.id >= 0 ? dl.id : null, r };
      id = doc?.down?.[id - 1] || 0;
    }
  }
  for (const l of maskLayers) {
    if (!map.hasLayer(l) || !L.latLngBounds(l.options.bounds).contains(ll)) continue;
    const id0 = l.lineAt(ll); if (!id0) continue;
    const dom = l.options.dom, R = await rios(dom), doc = await eachDoc(dom).catch(() => null);
    for (let id = id0, g = 0; id && g < 60; g++) {
      const r = R?.byRid.get(id);
      if (r) return { dom, id: id0, link: null, r };
      id = doc?.down?.[id - 1] || 0;
    }
  }
  return null;
}
const riverAtPoint = async ll => (await riverHit(ll))?.r || null;
async function riverFromUrl() {                              // a shared link names the river by its mouth
  let at = state.riverAt; state.riverAt = null;
  if (at.join() === '41.8841,-8.8432') at = [41.8639, -8.871];   // links from before the Miño reached its real mouth
  const dom = domainAt(...at) || 'peninsula', R = await rios(dom);
  let best = null, bd = Infinity;
  for (const r of R?.rows || []) { const d = km(r.mouth, at); if (d < bd) { bd = d; best = r; } }
  state.river = best && bd < 1 ? { dom, k: best.k, mouth: best.mouth } : null;
}
function openRiver(r) {
  state.river = { dom: r.dom, k: r.k, mouth: r.mouth }; state.at = null; state.basin = false;
  track('river'); render({ fit: true }); writeUrl();
}
const kmText = x => `${fmt(x, x < 10 ? 1 : 0)} km`;
const riverBtn = r => `<button type="button" class="link" data-river="${r.dom}:${r.k}">${esc(r.name)}</button>`;
const endText = r => r.end === 'sink' ? t('a sink (karst or a closed basin)') : r.sea ? `${t('the')} ${esc(t(r.sea))}` : t('beyond the area');

async function renderRiver(opts = {}) {
  const body = document.getElementById('detail-body'), ticket = (render.ticket = (render.ticket || 0) + 1);
  clearMap();
  const R = await rios(state.river.dom), r = R?.rows[state.river.k];
  await measured();
  if (ticket !== render.ticket) return null;
  if (!r) { state.river = null; return render(); }
  focus.card = r; focus.hover = focus.pt = focus.pin = null; setFocus();
  const provs = R.provs, here = r.provs.map(([p, k]) => ({ name: provs[p][0], country: provs[p][2], km: k }));
  const where = [...new Set(here.map(h => h.country))].map(c => t(c === 'PRT' ? 'Portugal' : 'Spain')).join(` ${t('and')} `);
  const way = []; for (let c = r, g = 0; c.down >= 0 && g < 40; g++) { c = R.rows[c.down]; way.push(c); }
  const last = way.length ? way[way.length - 1] : r;
  const pct = r.q80 != null && r.q ? Math.round((r.q80 / r.q - 1) * 100) : null;
  const kids = R.kids[r.k], MAXK = 15;
  const kidLi = x => `<li>${riverBtn(x)} <span class="muted">${kmText(x.km)}${x.q != null ? ' · ' + flowText(x.q) : ''}</span></li>`;
  body.innerHTML = unpinBtn() + (state.list || state.facts ? `<p class="back"><button type="button" class="link" id="r-back">← ${state.facts ? t('Back to the curiosities') : t('Back to the list')}</button></p>` : '')
    + `<h2>${esc(r.name)}</h2><p class="phone sum">${kmText(r.km)} · ${fmt(r.km2, r.km2 < 10 ? 1 : 0)} km²${r.q != null && r.q >= 0.001 ? ' · ' + flowText(r.q) : ''} → ${r.down >= 0 ? riverBtn(R.rows[r.down]) : endText(r)}</p><p class="muted where">${t('River of')} ${where || t('Spain')}</p>
    <ul class="facts">
      <li><span>${t('Length')}</span><b>${kmText(r.km)}</b></li>
      <li><span>${t('Basin')}</span><b>${fmt(r.km2, r.km2 < 10 ? 1 : 0)} km²</b></li>
      ${r.q != null && r.q >= 0.001 ? `<li><span>${t('Mean flow at its mouth')}</span><b>${flowText(r.q)}</b></li>` : ''}
      ${pct != null && r.q >= 0.001 ? `<li><span>${t('Since 1980')}</span><b>${flowText(r.q80)}</b> <span class="muted">(${pct > 0 ? '+' : ''}${pct} %)</span></li>` : ''}
      <li><span>${t('Flows into')}</span>${r.down >= 0 ? riverBtn(R.rows[r.down]) : `<b>${endText(r)}</b>`}</li>
    </ul>
    ${measuredCard(r)}
    <p class="way"><span class="muted">${t('On to the sea')}:</span> ${[r, ...way].map(x => x === r ? `<b>${esc(x.name)}</b>` : riverBtn(x)).join(' → ')} → ${endText(last)}</p>
    <h3>${t('Passes through')}</h3>
    <ul class="chips">${here.map(h => `<li><button type="button" class="chip" data-prov="${esc(h.name)}" title="${esc(t('Rivers of this province'))}">${esc(h.name)} <span class="muted">${kmText(h.km)}</span></button></li>`).join('') || `<li class="muted">${t('outside the provinces of Spain and Portugal')}</li>`}</ul>
    ${kids.length ? `<h3>${t('Tributaries')} <span class="muted">(${kids.length}, ${t('by flow')})</span></h3>
      <ol class="tribs">${kids.slice(0, MAXK).map(kidLi).join('')}</ol>
      ${kids.length > MAXK ? `<p><button type="button" class="link" id="r-allkids">${t('Show all')} ${kids.length}</button></p>` : ''}` : `<p class="muted">${t('No tributary of 5 km or more.')}</p>`}
    <p class="muted small">${t('On the map, in blue: the river, its tributaries and the land that drains into it. Thinner, the rivers it goes on through to the sea.')} ${t('Dotted: the water goes on down the land or underground, with no channel on the map.')}</p>
    <p class="btns"><button type="button" class="btn" id="r-tree">${t('See it in the tree of rivers')}</button><button type="button" class="btn" id="r-src">${t('Follow a drop from its source')}</button></p>
    <p class="muted small">${t('Length along its main channel on the map, from where the name starts to its mouth. Basin and flow at the mouth; mean natural flow, without dams or withdrawals')} (${r.tc ? 'TerraClimate' : 'SIMPA, CEDEX'}).</p>
    <p><button type="button" class="link" data-suggest="${esc(r.name)}">${t('Something wrong here? Tell me')}</button></p>`;
  document.getElementById('r-back')?.addEventListener('click', () => { state.river = null; render(); writeUrl(); });
  document.getElementById('r-allkids')?.addEventListener('click', e => { body.querySelector('.tribs').innerHTML = kids.map(kidLi).join(''); e.target.remove(); });
  document.getElementById('r-tree').addEventListener('click', () => showInTree(R, r));
  document.getElementById('r-src').addEventListener('click', () => {
    state.at = [...r.src]; state.river = state.fact = null; state.list = state.facts = false; track('drop-source');
    render().then(() => { const b = L.featureGroup(pathLayer.getLayers()).getBounds(); b.isValid() && map.fitBounds(b.pad(0.1), room()); }); writeUrl();
  });
  const pts = await riverLine(r);
  if (ticket !== render.ticket) return null;
  if (pts) {
    L.circleMarker(r.src, { radius: 5, color: '#fff', weight: 2, fillColor: '#2c9fd8', fillOpacity: 1 }).bindTooltip(t('Where its name starts')).addTo(pathLayer);
    L.circleMarker(r.mouth, { radius: 6, color: '#fff', weight: 2, fillColor: '#0b4f8a', fillOpacity: 1 }).bindTooltip(t('Its mouth')).addTo(pathLayer);
    if (opts.fit) {                                        // leave the legend's corner free when there is room
      const wide = map.getSize().x > 600, lg = legendCtl.getContainer();
      map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [wide && !lg.hidden ? lg.offsetWidth + 20 : 20, 20], paddingBottomRight: [20, PHONE.matches ? PEEK + 10 : 20] });
    }
  }
  return null;
}

// Three ways to see the rivers: a list beside the map; a table, and a tree from each river that reaches the
// sea to the tributaries of its tributaries, both over the map. They share the filters and the order.
const VIEWS = ['list', 'table', 'tree'];
const wide = () => state.list && !state.facts && !state.river && state.as !== 'list';
const tree = { open: new Set(), show: null };                // rows unfolded, and one to bring into view
const idOf = r => `${r.dom}:${r.k}`;
let wideTop = 0;                                             // where the table was, to come back to it from a card
// what a river gathers: its tributaries and theirs (5 km or more), and the kilometres of them all
function gather(R) {
  if (R.gathered) return;
  const of = r => {
    if (r.all != null) return;
    r.all = 0; r.allKm = 0; r.kids = R.kids[r.k].length;
    for (const c of R.kids[r.k]) { of(c); r.all += 1 + c.all; r.allKm += c.km + c.allKm; }
  };
  R.rows.forEach(of); R.gathered = true;
}
// The highest and lowest flow measured at a gauge of the river (scripts/hydro/extremes.py), as r.m
let MEASURED = null;
function measured() {
  return MEASURED ??= Promise.all([fetch(new URL(`measured.json?v=${DATA_V}`, base('peninsula'))).then(r => r.ok ? r.json() : null), rios('peninsula')]).then(([doc, R]) => {
    for (const row of doc?.rows || []) { const m = Object.fromEntries(doc.cols.map((c, i) => [c, row[i]])), r = R?.byRid.get(m.river); if (r) r.m = m; }
  }).catch(() => { MEASURED = null; });
}
const monthName = k => new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', { month: 'long' }).format(new Date(2001, k - 1, 1));
const dateText = d => new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', { dateStyle: 'long' }).format(new Date(d[0], d[1] - 1, d[2]));
const m3 = q => q == null ? '' : q >= 10 || q === 0 ? fmt(q, 0) : q >= 1 ? fmt(q, 1) : q >= 0.005 ? fmt(q, 2) : '< 0' + (lang === 'es' ? ',' : '.') + '01';
const dry = q => q > 0 ? flowText(q) : t('dry');
function measuredCard(r) {
  const m = r.m; if (!m) return '';
  return `<h3>${t('Floods and low water, measured')}</h3><ul class="facts">
      <li><span>${t('Fullest day of a typical year')}</span><b>${flowText(m.hi)}</b></li>
      <li><span>${t('Lowest day of a typical year')}</span><b>${dry(m.lo)}</b></li>
      <li><span>${t('Highest ever measured')}</span><span><b>${flowText(m.peak)}</b>${m.peak_date ? ` <span class="muted">${dateText(m.peak_date)}${m.instant ? '' : `, ${t('mean of the day')}`}</span>` : ''}</span></li>
      ${m.wet ? `<li><span>${t('Fullest and lowest month')}</span><span><b>${monthName(m.wet)}</b> <span class="muted">${flowText(m.wet_q)}</span>, <b>${monthName(m.dry)}</b> <span class="muted">${dry(m.dry_q)}</span></span></li>` : ''}</ul>
    <p class="muted small">${t('Gauge of')} ${esc(m.gauge)}: ${m.years} ${t('years of data between')} ${m.from} ${t('and')} ${m.to}. ${t('Share of the basin that passes by it:')} ${fmt(m.share * 100, 0)} %. ${t('Measured water, with the dams and withdrawals of each time; the mean flow above is the natural one, calculated.')}</p>`;
}
// the columns of the table, and what each orders by
const COLS = [
  { k: 'name', label: () => t('River') },
  { k: 'into', label: () => t('Flows into'), plain: true },
  { k: 'km', label: () => t('Length'), unit: 'km', get: r => r.km, show: r => fmt(r.km, 0) },
  { k: 'km2', label: () => t('Basin'), unit: 'km²', get: r => r.km2, show: r => fmt(r.km2, 0) },
  { k: 'q', label: () => t('Mean flow'), unit: 'm³/s', tip: () => t('Mean natural flow at the mouth, calculated: without dams or withdrawals'), get: r => r.q, show: r => m3(r.q) },
  { k: 'hi', label: () => t('Fullest day'), unit: 'm³/s', tip: () => t('Measured at a gauge: the day with most water in a typical year'), get: r => r.m?.hi, show: r => m3(r.m?.hi) },
  { k: 'lo', label: () => t('Lowest day'), unit: 'm³/s', tip: () => t('Measured at a gauge: the day with least water in a typical year'), get: r => r.m?.lo, show: r => m3(r.m?.lo) },
  { k: 'peak', label: () => t('Record flood'), unit: 'm³/s', tip: () => t('The highest flow ever measured at its gauge'), get: r => r.m?.peak, show: r => r.m ? `${m3(r.m.peak)}${r.m.peak_date ? ` <span class="muted">(${r.m.peak_date[0]})</span>` : ''}` : '' },
  { k: 'kids', label: () => t('Tributaries'), unit: () => t('direct'), get: r => r.kids, show: r => r.kids ? fmt(r.kids, 0) : '' },
  { k: 'all', label: () => t('Tributaries'), unit: () => t('in all'), tip: () => t('Its tributaries, theirs, and so on up to the last'), get: r => r.all, show: r => r.all ? fmt(r.all, 0) : '' },
  { k: 'allKm', label: () => t('Length of them all'), unit: 'km', get: r => r.allKm, show: r => r.all ? fmt(r.allKm, 0) : '' },
];
async function renderList() {
  const body = document.getElementById('detail-body'), ticket = (render.ticket = (render.ticket || 0) + 1);
  clearMap();
  const views = `<div class="views" role="group" aria-label="${esc(t('See the rivers as'))}">${[['list', t('List')], ['table', t('Table')], ['tree', t('Tree')]].map(([v, l]) => `<button type="button" data-as="${v}" aria-pressed="${v === state.as}">${l}</button>`).join('')}</div>`;
  body.innerHTML = `<h2>${t('Rivers of Spain and Portugal')}</h2><p class="muted">${t('Loading the list of rivers…')}</p>`;
  const all = await allRios();
  if (all.length) { await measured(); all.forEach(gather); }
  if (ticket !== render.ticket || !all.length) return null;
  const provs = all[0].provs, groups = new Map(), as = state.as;
  provs.forEach(([name, region, c]) => { const g = c === 'PRT' ? 'Portugal' : region; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(name); });
  const gnames = [...groups.keys()].sort((a, b) => (a === 'Portugal') - (b === 'Portugal') || a.localeCompare(b, 'es'));
  const seas = ['Atlantic Ocean', 'Cantabrian Sea', 'Mediterranean Sea'];
  const orders = [['km', t('length')], ['q', t('flow')], ['km2', t('basin')], ['name', t('name')], ...(as === 'tree' ? [['all', t('number of tributaries')]] : [])];
  if (as !== 'table' && !orders.some(([v]) => v === state.sort)) state.sort = 'km';
  const note = `<p class="muted small">${t('Rivers 5 km long or more, as named on the map (IGN in Spain, OpenStreetMap in Portugal). Length along the main channel; flow and basin at the mouth.')}`
    + (as === 'table' ? ` ${t('Mean flow: natural, calculated. Fullest day, lowest day and record: measured at the gauge furthest down each river (ROEA), with its dams and withdrawals; empty where no gauge covers enough of it.')}` : '') + '</p>';
  body.innerHTML = `${unpinBtn()}<h2>${t('Rivers of Spain and Portugal')}</h2>${views}
    <div class="lctl">
      <label>${t('Province')} <select id="l-prov"><option value="">${t('All')}</option>${gnames.map(g => `<optgroup label="${esc(g === 'Portugal' ? t('Portugal') : g)}">${groups.get(g).sort((a, b) => a.localeCompare(b, 'es')).map(p => `<option${p === state.prov ? ' selected' : ''}>${esc(p)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label>${t('Ends in')} <select id="l-sea"><option value="">${t('Any sea')}</option>${seas.map(x => `<option value="${x}"${x === state.lsea ? ' selected' : ''}>${esc(t(x))}</option>`).join('')}</select></label>
      ${as === 'table' ? '' : `<label>${t('Order by')} <select id="l-sort">${orders.map(([v, l]) => `<option value="${v}"${v === state.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`}
      <input id="q" type="search" name="q" placeholder="${esc(t('Find a river'))}" value="${esc(state.lq)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" inputmode="search" data-form-type="other" data-lpignore="true" data-1p-ignore>
    </div>
    <p class="muted small" id="l-count"></p>
    ${as === 'list' ? `<table class="rlist"><thead><tr><th></th><th>${t('River')}</th><th>km</th><th>m³/s</th><th>km²</th></tr></thead><tbody></tbody></table>`
      : `<div class="wide-box">${as === 'table' ? '<table class="rtable"><thead><tr></tr></thead><tbody></tbody></table>'
        : `<div class="rtree"><div class="tn head"><span>${t('River')}</span><span>km</span><span>m³/s</span><span>km²</span><span class="trib">${t('Tributaries')}</span></div><ul></ul></div>`}`}
    <p><button type="button" class="link" id="l-more" hidden>${t('Show 100 more')}</button></p>
    ${note}${as === 'list' ? '' : '</div>'}`;
  const norm = x => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const byDom = Object.fromEntries(all.map(R => [R.dom, R])), box = body.querySelector('.wide-box');
  let shown = 100, kept = null, hits = null;
  const inOrder = rows => {
    if (state.sort === 'name') return rows.sort((a, b) => a.name.localeCompare(b.name, 'es') * (state.asc ? -1 : 1));
    const get = COLS.find(c => c.k === state.sort).get, sign = state.asc ? 1 : -1;
    return rows.sort((a, b) => { const x = get(a), y = get(b); return x == null || y == null ? (x == null) - (y == null) : (x - y) * sign || b.km2 - a.km2; });
  };
  const into = r => r.down >= 0 ? esc(byDom[r.dom].rows[r.down].name) : endText(r);
  // a row of the tree, and under it, once unfolded, those of its tributaries
  const node = (r, depth) => {
    const id = idOf(r), mine = byDom[r.dom].kids[r.k], kids = !kept || hits.has(r) ? mine : mine.filter(c => kept.has(c)), open = tree.open.has(id) && kids.length;
    return `<li><div class="tn${hits?.has(r) ? ' hit' : ''}" data-id="${id}"><span class="tname" style="--d:${depth}">${kids.length ? `<button type="button" class="tw" data-node="${id}" aria-expanded="${!!open}" aria-label="${esc(`${t('Tributaries')}: ${r.name}`)}"></button>` : '<i class="tw"></i>'}${riverBtn(r)}${depth ? '' : ` <span class="muted small">→ ${endText(r)}</span>`}</span>
      <span>${fmt(r.km, 0)}</span><span>${m3(r.q)}</span><span>${fmt(r.km2, 0)}</span><span class="trib">${r.all ? `${fmt(r.all, 0)} <span class="muted">(${fmt(r.allKm, 0)} km)</span>` : ''}</span></div>${open ? `<ul>${inOrder([...kids]).map(c => node(c, depth + 1)).join('')}</ul>` : ''}</li>`;
  };
  const fill = () => {
    const pi = state.prov ? provs.findIndex(p => p[0] === state.prov) : -1, nq = norm(state.lq.trim());
    let rows = all.flatMap(R => R.rows);
    if (pi >= 0) rows = rows.filter(r => r.provs.some(([p]) => p === pi));
    if (state.lsea) rows = rows.filter(r => r.sea === state.lsea);
    if (nq) rows = rows.filter(r => norm(r.name).includes(nq));
    document.getElementById('l-count').textContent = `${fmt(rows.length, 0)} ${t('rivers')}${state.prov ? ` ${t('pass through')} ${state.prov}` : ''}`;
    if (as === 'tree') {
      // what the filters let through, with the rivers it flows into, so each keeps its place in the tree
      kept = hits = null;
      if (pi >= 0 || state.lsea || nq) {
        hits = nq ? new Set(rows) : new Set(); kept = new Set();
        const unfold = nq.length > 1 && rows.length <= 60;
        for (const r of rows) for (let c = r, g = 0; c && g < 50; c = c.down >= 0 ? byDom[c.dom].rows[c.down] : null, g++) { kept.add(c); if (unfold && c !== r) tree.open.add(idOf(c)); }
      }
      const roots = inOrder(all.flatMap(R => R.rows).filter(r => r.down < 0 && (!kept || kept.has(r))));
      if (tree.show) { const top = tree.show.at(-1), at = roots.findIndex(r => idOf(r) === top); shown = Math.max(shown, at + 1); }
      body.querySelector('.rtree > ul').innerHTML = roots.slice(0, shown).map(r => node(r, 0)).join('');
      document.getElementById('l-more').hidden = roots.length <= shown;
      return;
    }
    inOrder(rows);
    if (as === 'table') {
      body.querySelector('.rtable thead tr').innerHTML = COLS.map(c => { const u = typeof c.unit === 'function' ? c.unit() : c.unit, on = c.k === state.sort, l = `${c.label()}${u ? ` <small>${u}</small>` : ''}`;
        const up = c.k === 'name' ? !state.asc : state.asc;
        return `<th scope="col"${on ? ` aria-sort="${up ? 'ascending' : 'descending'}"` : ''}${c.tip ? ` title="${esc(c.tip())}"` : ''}>${c.plain ? l : `<button type="button" data-sort="${c.k}">${l}</button>`}</th>`; }).join('');
      body.querySelector('.rtable tbody').innerHTML = rows.slice(0, shown).map(r => `<tr>${COLS.map(c => c.k === 'name' ? `<th scope="row">${riverBtn(r)}</th>` : `<td>${c.k === 'into' ? into(r) : c.show(r)}</td>`).join('')}</tr>`).join('');
    } else body.querySelector('.rlist tbody').innerHTML = rows.slice(0, shown).map((r, i) => {
      const inProv = pi >= 0 ? r.provs.find(([p]) => p === pi)?.[1] : null;
      return `<tr data-river="${idOf(r)}" title="${esc(t('Open the card of this river'))}"><td class="muted">${i + 1}</td><td><b>${esc(r.name)}</b><br><span class="muted small">→ ${into(r)}${inProv != null ? ` · ${kmText(inProv)} ${t('here')}` : ''}</span></td>`
        + `<td>${fmt(r.km, 0)}</td><td>${m3(r.q)}</td><td>${fmt(r.km2, 0)}</td></tr>`;
    }).join('');
    document.getElementById('l-more').hidden = rows.length <= shown;
  };
  const changed = () => { shown = 100; if (box) box.scrollTop = 0; fill(); writeUrl(false); };
  body.querySelector('.views').addEventListener('click', e => { const b = e.target.closest('[data-as]'); if (!b || b.dataset.as === state.as) return; state.as = b.dataset.as; state.asc = false; wideTop = 0; track('rivers-' + state.as); render(); writeUrl(); });
  document.getElementById('l-prov').addEventListener('change', e => { state.prov = e.target.value; changed(); });
  document.getElementById('l-sea').addEventListener('change', e => { state.lsea = e.target.value; changed(); });
  document.getElementById('l-sort')?.addEventListener('change', e => { state.sort = e.target.value; state.asc = false; changed(); });
  document.getElementById('q').addEventListener('input', e => { state.lq = e.target.value; changed(); });
  document.getElementById('l-more').addEventListener('click', () => { shown += 100; fill(); });
  box?.addEventListener('click', e => {
    wideTop = box.scrollTop;
    const s = e.target.closest('[data-sort]'), n = e.target.closest('[data-node]');
    if (s) { const k = s.dataset.sort; state.asc = k === state.sort && !state.asc; state.sort = k; changed(); box.querySelector(`[data-sort="${k}"]`).focus(); }
    if (n) { const id = n.dataset.node; if (!tree.open.delete(id)) tree.open.add(id); fill(); box.querySelector(`[data-node="${id}"]`)?.focus({ preventScroll: true }); }
  });
  const top = wideTop;
  fill();
  if (box) box.scrollTop = top;
  if (tree.show) { const el = box?.querySelector(`.tn[data-id="${tree.show[0]}"]`); tree.show = null; if (el) { el.classList.add('hit'); el.scrollIntoView({ block: 'center' }); } }
  return null;
}
// from a card to its place in the tree: every river it flows into unfolded, and its own tributaries
function showInTree(R, r) {
  state.facts = false; state.fact = null;
  const path = []; for (let c = r, g = 0; c && g < 50; c = c.down >= 0 ? R.rows[c.down] : null, g++) path.push(idOf(c));
  path.forEach(id => tree.open.add(id)); tree.show = path;
  Object.assign(state, { list: true, as: 'tree', river: null, prov: '', lsea: '', lq: '', asc: false });
  track('rivers-tree'); render(); writeUrl();
}

// --- the curiosities: questions whose answer was looked for in every point (scripts/hydro/curious.py) ---------
// state.fact is 'near.0': the question, and its place in the ranking. Its card draws the drops and their ways.
let CURIOUS = null;
const curious = () => CURIOUS ??= fetch(new URL(`./data/curious.json?v=${DATA_V}`, import.meta.url)).then(r => { if (!r.ok) throw new Error('curious'); return r.json(); }).catch(e => { CURIOUS = null; throw e; });
const DROPS = ['#0b4f8a', '#c2410c', '#2f7d32'];
const FACTS = {
  near: { title: () => t('Neighbouring drops that end far apart'), says: () => t('Two drops fall side by side, 90 metres apart, on either side of a divide. How far from each other do they reach the sea?'),
    value: f => kmText(f.d), card: f => `${t('Two drops that fall together, less than 100 metres apart, reach the sea')} <b>${kmText(f.d)}</b> ${t('from each other, in a straight line.')}` },
  same: { title: () => t('Far points, one river, one mouth'), says: () => t('The two points furthest apart whose water ends in the same mouth.'),
    value: f => kmText(f.d), card: f => `${t('Two drops that fall')} <b>${kmText(f.d)}</b> ${t('apart end in the same place: the mouth of the same river.')}` },
  two: { title: () => t('Far points, two rivers, close mouths'), says: () => t('The two points furthest apart of two different rivers whose mouths are within 50 km. Rivers with a basin of 1,000 km² or more.'),
    value: f => kmText(f.d), extra: f => `${t('mouths')} ${kmText(f.m)} ${t('apart')}`, card: f => `${t('Two drops that fall')} <b>${kmText(f.d)}</b> ${t('apart, in two different rivers, reach the sea only')} <b>${kmText(f.m)}</b> ${t('from each other.')}` },
  sea: { title: () => t('Near the sea, but the long way'), says: () => t('Points close to a coast whose water goes to another one. The longest way from less than 10, 30 and 40 km from the sea.'),
    value: f => kmText(f.km), extra: f => `${t('at')} ${kmText(f.d)} ${t('from the sea')}`, card: f => `${t('This drop falls')} <b>${kmText(f.d)}</b> ${t('from the sea, and yet it travels')} <b>${kmText(f.km)}</b> ${t('to reach it.')}` },
  far: { title: () => t('The furthest of all'), says: () => t('The longest way to the sea, and the point furthest from any open sea.'),
    value: f => kmText(f.km || f.d), extra: f => f.what === 'longest' ? t('the longest way') : t('furthest from the sea, in a straight line'),
    card: f => f.what === 'longest' ? `${t('No drop in Spain or Portugal goes further: it travels')} <b>${kmText(f.km)}</b> ${t('to reach the sea.')}` : `${t('The point furthest from the sea: the nearest open sea is')} <b>${kmText(f.d)}</b> ${t('away in a straight line.')}` },
  seas: { title: () => t('One peak, three seas'), says: () => t('The point where the land of the Atlantic, the Cantabrian Sea and the Mediterranean meets.'),
    value: () => t('3 seas'), card: () => t('Three drops that fall on this peak, less than 200 metres apart, end in three seas: the Atlantic, the Cantabrian Sea and the Mediterranean.') },
};
const factRivers = f => f.r.map(x => esc(x.replace(/ \(.*/, ''))).join(' · ');
let factsTop = 0;                                            // where the list was, to come back to it
async function renderFacts() {
  const body = document.getElementById('detail-body'), ticket = (render.ticket = (render.ticket || 0) + 1);
  clearMap(); body.innerHTML = unpinBtn() + `<h2>${t('Curiosities')}</h2><p class="muted">${t('Loading…')}</p>`;
  let C, R; try { [C, R] = await Promise.all([curious(), rios('peninsula')]); } catch { C = null; }
  if (ticket !== render.ticket) return null;
  if (!C || !R) { body.innerHTML = unpinBtn() + `<p>${t('The data could not be loaded. Check your connection and reload the page.')}</p>`; return null; }
  const seas = D.peninsula.idx.legend.sea, all = seas.reduce((a, s) => a + s.km2, 0), rgb = s => `rgb(${s.rgb})`, pct = s => fmt(s.km2 / all * 100, s.km2 / all < .1 ? 1 : 0) + ' %';
  const rank = (rows, val, what) => `<ol class="fx">${rows.map((r, i) => `<li><button type="button" data-river="${r.dom}:${r.k}"><span class="n">${i + 1}</span><span>${esc(r.name)}</span><span class="v">${val(r)}</span></button></li>`).join('')}</ol>`;
  const top = (get, keep = () => true) => R.rows.filter(keep).sort((a, b) => get(b) - get(a)).slice(0, 5), loss = r => (r.q80 / r.q - 1) * 100;
  body.innerHTML = unpinBtn() + `<h2>${t('Curiosities')}</h2><p class="muted">${t('We followed the water from every point of mainland Spain and Portugal, one every 90 metres. Pick one to see it on the map.')}</p>`
    + Object.entries(FACTS).map(([k, F]) => `<h3>${F.title()}</h3><p class="muted small fx-q">${F.says()}</p><ol class="fx">${C[k].map((f, i) =>
      `<li><button type="button" data-fact="${k}.${i}"><span class="n">${C[k].length > 1 ? i + 1 : ''}</span><span>${factRivers(f)}</span><span class="v">${F.value(f)}</span>${f.town || F.extra ? `<small>${[F.extra?.(f), f.town && esc(f.town)].filter(Boolean).join(' · ')}</small>` : ''}</button></li>`).join('')}</ol>`).join('')
    + `<h3>${t('Which sea gets the rain')}</h3><p class="muted small fx-q">${t('Share of the land of mainland Spain and Portugal and the Balearics whose water ends in each sea.')}</p>
      <div class="shares">${seas.map(s => `<i style="flex:${s.km2};background:${rgb(s)}"></i>`).join('')}</div>
      <ul class="facts">${seas.map(s => `<li><span><i class="key-sw" style="background:${rgb(s)}"></i>${s.key === 'sink' ? t('Never reaches the sea') : esc(t(s.key))}</span><b>${pct(s)}</b> <span class="muted">${fmt(s.km2, 0)} km²</span></li>`).join('')}</ul>
      <h3>${t('The longest rivers')}</h3>${rank(top(r => r.km), r => kmText(r.km))}
      <h3>${t('The rivers with most water')}</h3><p class="muted small fx-q">${t('Mean natural flow at the mouth, tributaries too.')}</p>${rank(top(r => r.q || 0), r => flowText(r.q))}
      <h3>${t('The rivers that have lost most water')}</h3><p class="muted small fx-q">${t('Mean since 1980 against the mean since 1940, in natural regime. Rivers of 10 m³/s or more.')}</p>${rank(top(r => -loss(r), r => r.q >= 10 && r.q80 != null && !r.tc), r => `${fmt(loss(r), 0).replace('-', '−')} %`)}
      <p class="muted small">${t('Distances between points and between mouths are in a straight line. Only points whose end is the same in at least 36 of the 40 repetitions are counted.')}</p>`;
  for (const b of body.querySelectorAll('[data-fact]')) b.addEventListener('click', () => { factsTop = sheet.el.scrollTop; state.fact = b.dataset.fact; track('fact'); render({ fit: true }); writeUrl(); });
  sheet.el.scrollTop = factsTop;
  return null;
}
async function renderFact(opts = {}) {
  const body = document.getElementById('detail-body'), ticket = (render.ticket = (render.ticket || 0) + 1);
  clearMap();
  const C = await curious().catch(() => null), [k, n] = state.fact.split('.'), F = FACTS[k], f = C?.[k]?.[+n];
  if (ticket !== render.ticket) return null;
  if (!f) { state.fact = null; return render(); }
  const many = C[k].length, go = d => { state.fact = `${k}.${(+n + d + many) % many}`; render({ fit: true }); writeUrl(); };
  const head = `${unpinBtn()}<div class="walk"><button type="button" class="link" id="f-back">← ${t('Curiosities')}</button>${many > 1 ? `<button type="button" class="step" data-walk="-1" aria-label="${esc(t('Previous'))}">‹</button><span>${+n + 1} / ${many}</span><button type="button" class="step" data-walk="1" aria-label="${esc(t('Next'))}">›</button>` : ''}</div><h2>${F.title()}</h2><p>${F.card(f)}</p>${f.town ? `<p class="muted small">${t('Where')}: ${esc(f.town)}</p>` : ''}`;
  const wire = () => { document.getElementById('f-back').addEventListener('click', () => { state.fact = null; render(); writeUrl(); });
    for (const b of body.querySelectorAll('[data-walk]')) b.addEventListener('click', () => go(+b.dataset.walk)); };
  body.innerHTML = head + `<p class="muted">${t('Following the drop…')}</p>`; wire();
  focus.dom = 'peninsula'; focus.cls = new Uint8Array(1); focus.pinned = true; focus.feeds = null; focus.hover = focus.pt = null; paintFocus();   // the rest of the map goes grey
  const js = await Promise.all(f.pts.map(p => trace(...p)));
  if (ticket !== render.ticket) return null;
  const ends = [], li = js.map((j, i) => {
    const pts = [...j.hill], c = DROPS[i], names = [];
    for (const s of j.stretches || []) { pts.push(...s.pts); if (s.name && s.km >= 1 && names[names.length - 1] !== s.name) names.push(s.name); }
    L.polyline(pts, { color: '#fff', weight: 8, opacity: .9, interactive: false }).addTo(pathLayer);
    L.polyline(pts, { color: c, weight: 4.5, opacity: 1, interactive: false }).addTo(pathLayer);
    L.circleMarker(pts[0], { radius: 6, color: '#fff', weight: 2, fillColor: c, fillOpacity: 1, interactive: false }).addTo(pathLayer);
    ends.push(pts[pts.length - 1]);
    return `<li style="--c:${c}">${endWords(j)} <span class="muted">${t('after')} ${fmt(j.total, 0)} km</span><br><span class="muted small">${names.slice(-6).map(esc).join(' → ')}</span><br><button type="button" class="link small" data-drop="${i}">${t('Follow this drop')}</button></li>`;
  });
  const label = (a, b, x) => { const d = map.distance(a, b) / 1000; if (d < 5) return;
    L.polyline([a, b], { color: '#14283a', weight: 2, dashArray: '3 6', interactive: false }).addTo(pathLayer).bindTooltip(kmText(x), { permanent: true, direction: 'center', className: 'fx-label' }); };
  if (k === 'near') label(ends[0], ends[1], f.d);
  if (k === 'same' || k === 'two') label(f.pts[0], f.pts[1], f.d);
  if (k === 'two') label(ends[0], ends[1], f.m);
  body.innerHTML = head + `<ul class="drops">${li.join('')}</ul>`; wire();
  for (const b of body.querySelectorAll('[data-drop]')) b.addEventListener('click', () => { state.at = f.pts[+b.dataset.drop]; state.facts = false; state.fact = null; render(); writeUrl(); });
  if (opts.fit) { const b = L.featureGroup(pathLayer.getLayers()).getBounds(); map.fitBounds(b.pad(.05), room()); }
  return js;
}

// --- hover: what the cursor is on (from zoom 9, where a tile is worth loading) ----
let hoverTicket = 0;
async function hoverAt(e) {
  if (PHONE.matches) return;                                 // a finger does not hover: the tap says it all
  const box = document.getElementById('hover');
  if (map.getContainer().classList.contains('on-river')) { box.style.left = (e.containerPoint.x + 14) + 'px'; box.style.top = (e.containerPoint.y + 12) + 'px'; return; }
  const q = map.getZoom() >= 9 ? cellAt(e.latlng.lat, e.latlng.lng) : null;
  if (!q) { box.hidden = true; return; }
  const tk = ++hoverTicket, g = await grid(q.dom, q.key);
  if (tk !== hoverTicket || !g) return;
  const k = q.r * N + q.c, lb = g.label[k];
  let text;
  if (g.ctry[k] === 0) text = t('Sea');
  else if (g.ctry[k] === 2) text = t('Outside Spain and Portugal');
  else if (lb < 0) text = t('Runs straight into the sea');
  else {
    const L = await link(q.dom, lb);
    if (tk !== hoverTicket) return;
    const own = L.name, fin = L.final;
    text = `${g.dir[k] === 255 ? '' : t('Slope of') + ' '}${own || t('an unnamed stream')}${fin && fin !== own ? ' → ' + fin : ''}`;
    if (g.p[k] < 255) text += ` · ${t('in doubt')} (${Math.round(g.p[k] / 255 * 100)} %)`;
  }
  box.textContent = text;
  box.style.left = (e.containerPoint.x + 14) + 'px'; box.style.top = (e.containerPoint.y + 12) + 'px';
  box.hidden = false;
}

// --- the address bar ------------------------------------------------------------
function readUrl() {
  const p = new URLSearchParams(location.search);
  const at = (p.get('at') || '').split(',').map(Number);
  state.at = at.length === 2 && at.every(Number.isFinite) ? at : null;
  const v = (p.get('v') || '').split(',').map(Number);         // what the map shows: latitude, longitude, zoom
  state.view = v.length === 3 && v.every(Number.isFinite) && Math.abs(v[0]) <= 85 && v[2] >= 4 && v[2] <= 18 ? v : null;
  state.basin = p.get('basin') === '1';
  state.dest = p.get('dest') !== '0';
  state.doubt = p.get('doubt') !== '0';
  state.rivers = p.get('rivers') !== '0';
  state.gauges = p.get('gauges') === '1';
  state.flow = p.get('flow') === '1';
  state.level = LEVELS.includes(p.get('level')) ? p.get('level') : 'riverc';   // the default: rivers in the colour of their basin
  const rv = (p.get('river') || '').split(',').map(Number);
  state.riverAt = rv.length === 2 && rv.every(Number.isFinite) ? rv : null;
  if (!state.riverAt) state.river = null;
  state.list = p.get('list') === '1';
  state.fact = /^\w+\.\d+$/.test(p.get('fact') || '') ? p.get('fact') : null; state.facts = !!state.fact || p.get('facts') === '1';
  state.prov = p.get('prov') || ''; state.lsea = p.get('sea') || ''; state.lq = p.get('q') || '';
  state.sort = SORTS.includes(p.get('sort')) ? p.get('sort') : 'km';
  state.as = VIEWS.includes(p.get('as')) ? p.get('as') : 'list'; state.asc = p.get('asc') === '1';
}
let towns = null;                                            // the search box for a municipality
function writeUrl(push = true) {
  const p = new URLSearchParams();
  if (state.at) p.set('at', state.at.map(x => x.toFixed(5)).join(','));
  if (state.basin) p.set('basin', '1');
  if (!state.dest) p.set('dest', '0');
  if (!state.doubt) p.set('doubt', '0');
  if (!state.rivers) p.set('rivers', '0');
  if (state.gauges) p.set('gauges', '1');
  if (state.flow) p.set('flow', '1');
  if (state.level !== 'riverc') p.set('level', state.level);
  if (state.river) p.set('river', state.river.mouth.join(','));
  if (state.fact) p.set('fact', state.fact); else if (state.facts) p.set('facts', '1');
  if (state.list) {
    p.set('list', '1');
    if (state.prov) p.set('prov', state.prov);
    if (state.lsea) p.set('sea', state.lsea);
    if (state.lq) p.set('q', state.lq);
    if (state.sort !== 'km') p.set('sort', state.sort);
    if (state.as !== 'list') p.set('as', state.as);
    if (state.asc) p.set('asc', '1');
  }
  if (towns?.id) p.set('place', towns.id);
  if (state.view) p.set('v', state.view.join(','));
  if (chosen()) p.set('lang', lang);
  const url = location.pathname + (p.toString() ? '?' + p.toString().replaceAll('%2C', ',') : '');
  if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url);
}

// --- the rivers, as lines whose width grows with the land they drain --------------
const RIVERS = {};
// a river shows from far away if it drains much land or carries much water; its width grows with its flow
const minArea = z => z <= 5 ? 3000 : z === 6 ? 1000 : z === 7 ? 300 : z === 8 ? 100 : z === 9 ? 40 : 5;
const minQ = z => z <= 5 ? 15 : z === 6 ? 4 : z === 7 ? 1 : z === 8 ? 0.3 : z === 9 ? 0.1 : 0;
const shows = (a, q, z) => a >= minArea(z) || (q != null && q >= minQ(z));
const width = (a, q, z) => Math.max(0.6, Math.min(8, (q != null ? 0.6 + 1.2 * Math.log10(1 + q * 5) : 0.5 + Math.log10(a / 10)) + 0.25 * (Math.min(z, 11) - 6)));
async function riverLines(dom) {
  if (!RIVERS[dom]) RIVERS[dom] = fetch(new URL(`rivers.json.gz?v=${DATA_V}`, base(dom))).then(gunzip)
    .then(b => JSON.parse(new TextDecoder().decode(b)))
    .then(doc => doc.area.map((a, i) => { const pts = decode(doc.geo[i], 1e4); return { a, q: doc.q?.[i], c: doc.col?.[i] ?? 0, g: doc.g?.[i] ?? -1, id: doc.id?.[i] ?? -1, rid: doc.rid?.[i] ?? 0, pts, b: L.latLngBounds(pts) }; }))
    .catch(() => []);
  return RIVERS[dom];
}
let riverTicket = 0;
// the lines on the map, projected at the zoom in use, in a grid of GRID_PX squares, for the pointer
const DRAWN = { lines: [], z: null, grid: null };
const GRID_PX = 32;
function drawnGrid() {
  const z = map.getZoom();
  if (DRAWN.z === z && DRAWN.grid) return DRAWN.grid;
  const grid = new Map();
  DRAWN.lines.forEach((l, li) => {
    l.px = l.pts.map(q => map.project(q, z));
    for (let k = 1; k < l.px.length; k++) {
      const a = l.px[k - 1], b = l.px[k];
      for (let gx = Math.floor(Math.min(a.x, b.x) / GRID_PX); gx <= Math.floor(Math.max(a.x, b.x) / GRID_PX); gx++)
        for (let gy = Math.floor(Math.min(a.y, b.y) / GRID_PX); gy <= Math.floor(Math.max(a.y, b.y) / GRID_PX); gy++) {
          const key = gx + ':' + gy; (grid.get(key) || grid.set(key, []).get(key)).push(li * 4096 + k);
        }
    }
  });
  DRAWN.z = z; DRAWN.grid = grid;
  return grid;
}
function drawnAt(ll) {                                        // the drawn line nearest the pointer, if close enough
  if (!DRAWN.lines.length) return null;
  const grid = drawnGrid(), p = map.project(ll, map.getZoom());
  let best = null, bd = Infinity;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    for (const v of grid.get((Math.floor(p.x / GRID_PX) + dx) + ':' + (Math.floor(p.y / GRID_PX) + dy)) || []) {
      const l = DRAWN.lines[Math.floor(v / 4096)], k = v % 4096, a = l.px[k - 1], b = l.px[k];
      const ex = b.x - a.x, ey = b.y - a.y, len2 = ex * ex + ey * ey || 1;
      const f = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / len2));
      const d = Math.hypot(a.x + f * ex - p.x, a.y + f * ey - p.y), lim = Math.max(PHONE.matches ? 9 : 5, l.w / 2 + 3);
      if (d <= lim && d - l.w / 2 < bd) { bd = d - l.w / 2; best = l; }
    }
  }
  return best;
}
async function drawRivers() {
  const tk = ++riverTicket;
  if (!state.rivers) { riverLayer.clearLayers(); tribs.draw(); return; }
  const z = map.getZoom(), view = map.getBounds().pad(0.1), min = minArea(z), groups = new Map();
  const each = state.dest && state.level === 'each';        // each river in its own colour, else all blue
  const byBasin = state.dest && state.level === 'riverc';   // each river in the colour of its big river's basin
  const basinCol = (dom, g) => g >= 0 ? `rgb(${D[dom].idx.each_palette[g]})` : '#7f97ab';
  // up to zoom 10 the each-river tiles draw them: the lines are only gathered, for the tributaries of the focus
  const quiet = each && z <= 10, seen = z + '|' + view.toBBoxString();
  if (quiet) { riverLayer.clearLayers(); if (tribs.seen === seen) return; }
  const drawn = [];
  const add = (a, q, pts, dom, c, rid, g = -1, id = -1) => {
    if (quiet) { drawn.push({ dom, id, rid, pts, w: Math.round(width(a, q, z) * 2) / 2, q: q ?? 0 }); return; }
    const tp = hoverRiver && EACH_DOCS[dom] ? eachTops(EACH_DOCS[dom], z) : null;
    const lit = !hoverRiver ? 1 : hoverRiver[0] === dom && (tp ? tp[rid] : rid) === hoverRiver[1] ? 2 : 0;
    const w = Math.round(width(a, q, z) * 2) / 2 + (lit === 2 ? 1.5 : 0), col = each ? `rgb(${(D[dom].idx.each_palette || [])[c] || [74, 143, 208]})` : byBasin ? basinCol(dom, g) : '#4a8fd0', k = w + '|' + col + '|' + lit;
    (groups.get(k) || groups.set(k, { w, col, lit, lines: [] }).get(k)).lines.push(pts);
    drawn.push({ dom, id, rid, pts, w, q: q ?? 0 });
  };
  for (const dom of Object.keys(D)) {
    if (z < 10) {
      for (const r of await riverLines(dom)) if (shows(r.a, r.q, z) && view.intersects(r.b)) add(r.a, r.q, r.pts, dom, r.c, r.rid, r.g, r.id);
    } else {
      const keys = [];
      for (let la = Math.floor(view.getSouth()); la <= Math.floor(view.getNorth()); la++)
        for (let lo = Math.floor(view.getWest()); lo <= Math.floor(view.getEast()); lo++) keys.push(`${la}_${lo}`);
      if (keys.length > 6) continue;
      const ed = byBasin ? await eachDoc(dom).catch(() => null) : null;
      for (const doc of await Promise.all(keys.map(k => linkDoc(dom, k)))) {
        if (!doc) continue;
        doc.area.forEach((a, i) => { const q = doc.q?.[i]; if ((each && !quiet) || shows(a, q, z)) { const pts = decode(doc.geo[i], 1e5); if (view.intersects(L.latLngBounds(pts))) add(a, q, pts, dom, doc.col?.[i] ?? 0, doc.rid?.[i], ed?.g ? ed.g[(doc.rid?.[i] || 1) - 1] : -1, doc.start + i); } });
      }
    }
  }
  if (tk !== riverTicket) return;
  tribs.lines = drawn; tribs.seen = quiet ? seen : null;
  if (quiet) { flow.rebuild(); tribs.draw(); return; }
  DRAWN.lines = drawn; DRAWN.z = null; flow.rebuild(); tribs.draw();
  riverLayer.clearLayers();
  for (const { w, col, lit, lines } of [...groups.values()].sort((p, q) => p.lit - q.lit || p.w - q.w))
    L.polyline(lines, { pane: 'rivers', color: col, weight: byBasin ? w + .5 : w, opacity: lit === 0 ? .3 : each || byBasin ? .95 : .8, interactive: false, lineCap: 'round', lineJoin: 'round' }).addTo(riverLayer);
}

// --- gauges: where the flow is measured, against what is calculated --------------------
// Colour by measured / calculated: red, the river carries less than its natural flow (dams, irrigation,
// towns); green, they agree; blue, it carries more (springs, transfers). Grey: not matched to our network.
let gaugeLayer = null, gaugesLoaded = null;
const GAUGE_CLASSES = [[0.5, '#b2182b', 'under half'], [0.8, '#ef8a62', 'less'], [1.25, '#4dac26', 'about the same'], [2, '#67a9cf', 'more'], [Infinity, '#2166ac', 'over double']];
const gaugeColour = r => r == null ? '#999' : GAUGE_CLASSES.find(c => r < c[0])[1];
const regimeText = r => ({ natural: t('natural'), alterado: t('altered'), regulado: t('regulated') })[(r || '').toLowerCase()] || t('not stated');
function loadGauges() {
  if (gaugesLoaded) return gaugesLoaded;
  const rend = L.canvas({ pane: 'gauges' });
  gaugesLoaded = fetch(new URL(`gauges.json?v=${DATA_V}`, base('peninsula'))).then(r => r.ok ? r.json() : null).then(doc => {
    if (!doc) return;
    const ix = Object.fromEntries(doc.cols.map((c, i) => [c, i]));
    for (const row of doc.rows) {
      const g = Object.fromEntries(Object.entries(ix).map(([c, i]) => [c, row[i]]));
      const pt = g.q_obs == null;                   // Portugal: the station, without its measured flow
      const r = g.q && !pt ? g.q_obs / g.q : null;
      const m = L.circleMarker([g.lat, g.lon], { renderer: rend, radius: pt ? Math.max(3, 2.5 + 2 * Math.log10((g.q || 0) + 1)) : Math.max(3, 2.5 + 2 * Math.log10(g.q_obs + 1)),
        weight: pt ? 1.5 : 1, color: pt ? '#555' : '#fff', fillColor: pt ? '#fff' : gaugeColour(r), fillOpacity: .9, bubblingMouseEvents: false });
      m.bindTooltip(`${esc(g.name)} · ${esc(g.river)}`);
      m.bindPopup(() => `<b>${esc(g.name)}</b> <span class="muted">(${esc(g.river)})</span><br>`
        + (pt ? `<span class="muted">${t('Portugal: its measured flow is in SNIRH (APA), which does not open to readers from outside Portugal, so it cannot be compared here.')}</span><br>`
              : `${t('Measured')}: <b>${flowText(g.q_obs)}</b> <span class="muted">${g.period[0]}–${g.period[1]}, ${g.years} ${t('years')}</span><br>`)
        + (g.q ? `${t('Calculated, natural regime')}: <b>${flowText(g.q)}</b><br>${r != null ? `${t('Measured / calculated')}: <b>${fmt(r, 2)}</b><br>` : ''}`
               : `<span class="muted">${t('Not matched to a river of the map: its catchment does not agree with ours.')}</span><br>`)
        + `${t('Regime')}: ${regimeText(g.regime)} · ${t('Catchment')}: ${fmt(g.km2, 0)} km²`);
      m.addTo(gaugeLayer);
    }
  });
  return gaugesLoaded;
}
const gaugeLegend = () => !state.gauges ? '' : `<b>${t('Gauges: measured / calculated')}</b><ul>`
  + GAUGE_CLASSES.map(([, c, k]) => `<li><span class="sw round" style="background:${c}"></span>${t(k)}</li>`).join('')
  + `<li><span class="sw round" style="background:#999"></span>${t('not matched')}</li>`
  + `<li><span class="sw round" style="background:#fff;border:1.5px solid #555"></span>${t('Portugal, no measured flow')}</li></ul>`;

// --- each river: tiles carry river numbers, the page paints them ------------------
// A pixel is 24 bits: the number (1 + id) of the river whose land it is, with LINE_BIT set where the
// river itself runs. Painting here lets one river light up and the legend list the rivers in view.
const LINE_BIT = 1 << 23, COAST_ID = LINE_BIT - 1, EACH = {};
let hoverRiver = null;                                     // [domain, id] lit up from the legend or the map
const EACH_DOCS = {};                                     // the each docs once loaded, for the hover
function eachDoc(dom) {
  if (!EACH[dom]) EACH[dom] = fetch(new URL(`each.json.gz?v=${DATA_V}`, base(dom))).then(gunzip)
    .then(b => JSON.parse(new TextDecoder().decode(b))).then(doc => {
      const pal = D[dom].idx.each_palette, cream = D[dom].idx.each_cream || [250, 243, 226], n = doc.col.length + 1;
      doc.zone = new Uint32Array(n); doc.zoneLit = new Uint32Array(n); doc.line = new Uint32Array(n);
      const rgba = (r, g, b, a) => (a << 24 | b << 16 | g << 8 | r) >>> 0;   // little endian ImageData
      doc.col.forEach((c, i) => {
        const [r, g, b] = pal[c], mix = (k, f) => Math.round(pal[c][k] * f + cream[k] * (1 - f));
        doc.zone[i + 1] = rgba(mix(0, .55), mix(1, .55), mix(2, .55), 120);
        doc.zoneLit[i + 1] = rgba(mix(0, .8), mix(1, .8), mix(2, .8), 200);
        doc.line[i + 1] = rgba(r, g, b, 255);
      });
      doc.dim = rgba(250, 243, 226, 40);
      const cr = D[dom].idx.coast_rgba || [150, 150, 150, 110]; doc.coast = rgba(...cr);
      EACH_DOCS[dom] = doc;
      return doc;
    }).catch(err => { delete EACH[dom]; throw err; });    // try again next time
  return EACH[dom];
}
const EachLayer = L.GridLayer.extend({
  createTile(coords, done) {
    const cv = L.DomUtil.create('canvas'); cv.width = cv.height = 256;
    Promise.all([eachTile(this.options.dom, coords.z, coords.x, coords.y), eachDoc(this.options.dom)]).then(async ([ids]) => {
      if (ids) { cv._ids = ids; cv._z = coords.z; await this.paint(cv); }
      done(null, cv);
    }).catch(() => done(null, cv));
    return cv;
  },
  async paint(cv) {
    if (!cv._ids) return;
    const doc = await eachDoc(this.options.dom).catch(() => null), ids = cv._ids, ctx = cv.getContext('2d');
    if (!doc) return;
    const img = ctx.createImageData(256, 256), out = new Uint32Array(img.data.buffer);
    const lit = hoverRiver && hoverRiver[0] === this.options.dom ? hoverRiver[1] : 0, lines = map.getZoom() <= 10;
    const top = lit ? eachTops(doc, map.getZoom()) : null;
    for (let k = 0; k < 65536; k++) {
      const v = ids[k]; if (!v) continue;
      const id = v & (LINE_BIT - 1);
      if (id === COAST_ID) { out[k] = lit ? doc.dim : doc.coast; continue; }
      const on = lit && top[id] === lit;
      if (v & LINE_BIT && lines) out[k] = lit && !on ? doc.zone[id] : doc.line[id];
      else out[k] = !lit ? doc.zone[id] : on ? doc.zoneLit[id] : doc.dim;
    }
    ctx.putImageData(img, 0, 0);
  },
  repaint() { for (const t of Object.values(this._tiles || {})) this.paint(t.el); },
  // rivers in view, by how much of the view their land fills
  inView() {
    const z = map.getZoom(), pb = map.getPixelBounds(), count = new Map();
    for (const t of Object.values(this._tiles || {})) {
      const ids = t.el._ids; if (!ids || t.coords.z !== t.el._z) continue;
      const f = 2 ** (z - t.coords.z), x0 = t.coords.x * 256 * f, y0 = t.coords.y * 256 * f;
      if (t.coords.z !== Math.min(10, Math.max(5, Math.round(z)))) continue;
      const a0 = Math.max(0, Math.floor((pb.min.x - x0) / f)), a1 = Math.min(256, Math.ceil((pb.max.x - x0) / f));
      const b0 = Math.max(0, Math.floor((pb.min.y - y0) / f)), b1 = Math.min(256, Math.ceil((pb.max.y - y0) / f));
      for (let y = b0; y < b1; y += 2) for (let x = a0; x < a1; x += 2) {
        const id = ids[y * 256 + x] & (LINE_BIT - 1); if (id && id !== COAST_ID) count.set(id, (count.get(id) || 0) + 1);
      }
    }
    return count;
  },
});
const eachLayers = () => layers.each.filter(l => map.hasLayer(l));
// A river too small to be seen at this zoom stands for the one it flows into: tops[id] is the first river
// downstream (itself included) with land enough for a few hundred screen pixels. Hovering any land lights
// that river and all the small ones that end in it.
function eachTops(doc, z) {
  doc.tops = doc.tops || {};
  const zk = Math.round(z);
  if (doc.tops[zk]) return doc.tops[zk];
  const pxKm = 40075 * Math.cos(40 * Math.PI / 180) / (256 * 2 ** zk), minKm2 = 600 * pxKm * pxKm;
  const n = doc.col.length + 1, top = new Int32Array(n), down = doc.down || [];
  for (let id = 1; id < n; id++) {
    // climb without deep recursion: walk down to the first known or big enough, then fill back
    const path = []; let c = id;
    while (!top[c]) {
      path.push(c);
      const d = down[c - 1] || 0;
      if (doc.km2[c - 1] >= minKm2 || !d || path.includes(d)) { top[c] = c; path.pop(); break; }
      c = d;
    }
    const t = top[c];
    for (const q of path) top[q] = t;
  }
  return (doc.tops[zk] = top);
}
function eachAt(ll) {                                       // the river whose land is under a point, from the loaded tiles
  for (const l of eachLayers()) {
    const tz = Math.min(10, Math.max(5, Math.round(map.getZoom()))), p = map.project(ll, tz);
    const tile = l._tiles?.[`${Math.floor(p.x / 256)}:${Math.floor(p.y / 256)}:${tz}`];
    const ids = tile?.el._ids; if (!ids) continue;
    const id = ids[(Math.floor(p.y) % 256) * 256 + (Math.floor(p.x) % 256)] & (LINE_BIT - 1);
    if (id && id !== COAST_ID) return [l.options.dom, id];
  }
  return [null, 0];
}
function setHover(dom, id) {
  if (dom && id && EACH_DOCS[dom]) id = eachTops(EACH_DOCS[dom], map.getZoom())[id] || id;
  const key = dom && id ? dom + ':' + id : '';
  if (key === (hoverRiver ? hoverRiver.join(':') : '')) return;
  hoverRiver = key ? [dom, id] : null;
  for (const l of eachLayers()) l.repaint();
  for (const li of legendCtl.getContainer().querySelectorAll('li[data-rid]')) li.classList.toggle('lit', li.dataset.rid === key);
  drawRivers();
}
let eachLegendTimer = 0;
function eachLegendSoon() { clearTimeout(eachLegendTimer); eachLegendTimer = setTimeout(() => state.dest && state.level === 'each' && legend(), 250); }
async function eachLegendRows() {
  const rows = [];
  for (const l of eachLayers()) {
    if (!map.getBounds().intersects(l.options.bounds)) continue;
    const dom = l.options.dom, doc = await eachDoc(dom).catch(() => null), byName = new Map();
    if (!doc) continue;
    for (const [id, n] of l.inView()) {
      const name = doc.names[doc.name[id - 1]]; if (!name) continue;
      const r = byName.get(id) || { dom, id, name, rgb: D[dom].idx.each_palette[doc.col[id - 1]], n: 0 };
      r.n += n; byName.set(id, r);
    }
    rows.push(...byName.values());
  }
  return rows.sort((a, b) => b.n - a.n).slice(0, 14);
}

function legend() {
  const c = map.getCenter(), dom = domainAt(c.lat, c.lng) || 'peninsula';   // the legend of the part of Spain in view
  const el = legendCtl.getContainer(), i = (D[dom] || D.peninsula).idx, lg = i.legend || {};
  const row = (rgb, text, alpha = .6, attr = '') => `<li${attr}><span class="sw" style="background:rgba(${rgb.join(',')},${alpha})"></span>${text}</li>`;
  const km = a => `<span class="muted">${fmt(a, 0)} km²</span>`;
  const seaName = k => k === 'sink' ? t('Sinks (karst or closed basins)') : k === 'edge' ? t('Goes on beyond the calculated area') : t(k);
  let html = '';
  if (state.level === 'sea') html = `<b>${t('Where the drops end')}</b><ul>${(lg.sea || []).map(r => row(r.rgb, `${esc(seaName(r.key))} ${km(r.km2)}`, .6,
      r.key === 'sink' || r.key === 'edge' ? '' : ` class="click" data-sea="${esc(r.key)}" title="${esc(t('List the rivers that end here'))}"`)).join('')}</ul>`;
  else if (state.level === 'river' || state.level === 'riverc') {
    const vb = map.getBounds(), inView = (lg.river || []).filter(r => !r.box || vb.intersects([[r.box[0], r.box[1]], [r.box[2], r.box[3]]]));
    const shown = inView.slice(0, 16), more = inView.length - shown.length;
    html = `<b>${inView.length ? t('Rivers in view') : t('Basins')}</b>${inView.length ? ` <span class="muted">(${t('land in Spain and Portugal')})</span>` : ''}<ul>${shown.map(r => row(r.rgb, `${esc(r.name)} ${km(r.km2)}`, .6, r.row != null ? ` class="click" data-river="${dom}:${r.row}" title="${esc(t('Open the card of this river'))}"` : '')).join('')}`
      + (more > 0 ? `<li class="muted">${t('and')} ${more} ${t('more; zoom in to see them')}</li>` : '')
      + row([150, 150, 150], t('Land that runs straight to the sea, with no river'), .45)
      + ((lg.sea || []).some(r => r.key === 'sink') ? row([110, 92, 74], t('Sinks (karst or closed basins)')) : '') + '</ul>';
  } else if (state.level === 'change') {
    const ch = i.flow?.change || D.peninsula.idx.flow?.change;
    const lbl = ([lo, hi]) => lo < -1e8 ? `${t('below')} ${hi} %` : hi > 1e8 ? `${t('over')} +${lo} %` : `${lo > 0 ? '+' : ''}${lo} ${t('to')} ${hi > 0 ? '+' : ''}${hi} %`;
    html = `<b>${t('Water from 1980 to 2024, against 1940 to 2024')}</b><ul>${(ch?.classes || []).map(c => row(c[2], lbl(c))).join('')}</ul>`
      + `<p class="muted">${t('Mean runoff of the land (SIMPA). All together:')} ${ch ? `${ch.total_pct > 0 ? '+' : ''}${fmt(ch.total_pct, 1)} %` : ''}</p>`;
  } else if (state.level === 'each') {
    html = `<b>${t('Rivers in view')}</b><ul class="each-list"></ul><ul>${row([150, 150, 150], t('Land that runs straight to the sea, with no river'), .45)}</ul><p class="muted">${t('The tint is the land that drains straight into that river. Unnamed streams count for the river they reach. Rivers that touch never share a colour.')}</p>`;
    eachLegendRows().then(rows => {
      const ul = el.querySelector('.each-list'); if (!ul) return;
      const lit = hoverRiver ? hoverRiver.join(':') : '';
      ul.innerHTML = rows.map(r => `<li data-rid="${r.dom}:${r.id}" class="click${lit === r.dom + ':' + r.id ? ' lit' : ''}" title="${esc(t('Open the card of this river'))}"><span class="sw" style="background:rgb(${r.rgb.join(',')})"></span>${esc(r.name)}</li>`).join('');
    });
  }
  else html = `<b>${t('Each mouth or sink, one colour')}</b><p class="muted">${t('Neighbouring basins get different colours; sinks are brown.')}</p>`;
  // on a phone the legend is a pill that opens; on a wide screen the button does not show
  el.innerHTML = `<button type="button" class="fold" aria-expanded="${el.classList.contains('open')}">${t('Legend')}</button><div class="keys">${gaugeLegend() + (state.dest ? html : '')}</div>`;
  el.hidden = !state.dest && !state.gauges;
}

function syncLayers() {
  for (const lv of LEVELS) for (const l of layers[lv]) state.dest && state.level === lv ? l.addTo(map) : l.remove();
  for (const l of layers.doubt) state.doubt ? l.addTo(map) : l.remove();
  document.getElementById('show-dest').checked = state.dest;
  document.getElementById('show-doubt').checked = state.doubt;
  document.getElementById('show-rivers').checked = state.rivers;
  document.getElementById('show-gauges').checked = state.gauges;
  document.getElementById('show-flow').checked = state.flow;
  if (gaugeLayer) state.gauges ? (loadGauges(), gaugeLayer.addTo(map)) : gaugeLayer.remove();
  document.getElementById('level').value = state.level;
  document.getElementById('level').disabled = !state.dest;
  legendCtl && legend();
  riverLayer && drawRivers();
  focusRow() && setFocus();
}
function note() {
  const i = D.peninsula.idx, el = document.getElementById('note');
  el.innerHTML = `<span class="sw doubt"></span> ${t('Orange: a doubtful destination. An error of a few metres in the heights of the map would send the drop elsewhere.')}`;
  el.title = el.textContent;
}
function showSources() {                                     // in the About box
  const row = (what, who) => `<li><b>${t(what)}</b>: ${esc(who)}</li>`;
  document.getElementById('sources').innerHTML = row('Rivers', D.peninsula.idx.sources[0]) + row('Rivers of Portugal and abroad', '© OpenStreetMap (ODbL)')
    + row('Flows', 'SIMPA (CEDEX, MITECO), ROEA, TerraClimate') + row('Terrain', 'Copernicus DEM GLO-90') + row('Borders', 'Natural Earth') + row('Municipalities (search)', 'INE, © EuroGeographics (GISCO), Wikidata');
  const sister = (page, name, what) => `<li><a href="https://victorelvira.github.io/projects/${page}.html?lang=${lang}">${t(name)}</a>: ${t(what)}</li>`;
  document.getElementById('sisters').innerHTML = sister('bosques', 'Forests', 'which tree grows where in the Basque Country and Cantabria')
    + sister('plantas', 'Plants', 'which plants have been found in each place of Spain');
  document.getElementById('about-build').textContent = document.getElementById('build').textContent;
}
{
  const box = document.getElementById('about');
  document.getElementById('open-about').addEventListener('click', () => box.showModal());
  box.addEventListener('click', e => {                         // the inner margin is the box too: only outside closes it
    const r = box.getBoundingClientRect(), out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if ((e.target === box && out) || e.target.closest('[data-close], [data-suggest]')) box.close();
  });
}
{                                                            // on a phone the layers wait behind a button, over the map
  const bar = document.getElementById('bar'), btn = document.getElementById('open-options');
  const show = on => { bar.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on)); };
  btn.addEventListener('click', () => show(!bar.classList.contains('open')));
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#options, #open-options')) show(false);
    const key = PHONE.matches && !e.target.closest('.legend') && document.querySelector('.legend.open');
    if (key) { key.classList.remove('open'); key.querySelector('.fold').setAttribute('aria-expanded', 'false'); }
  });
  document.addEventListener('click', e => { if (e.target.closest('[data-go]')) show(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { e.preventDefault(); show(false); btn.focus(); } });
}

// --- start ----------------------------------------------------------------------
function resizablePanel() {
  const panel = document.getElementById('detail'), grip = document.getElementById('detail-grip'), KEY = 'iberian_rivers.panel';
  try { const w = +localStorage.getItem(KEY); if (w > 240) panel.style.width = w + 'px'; } catch {}
  grip.addEventListener('pointerdown', e => {
    grip.setPointerCapture(e.pointerId);
    const move = ev => { panel.style.width = Math.max(260, Math.min(window.innerWidth - 200, window.innerWidth - ev.clientX)) + 'px'; map && map.invalidateSize(); };
    const up = () => { grip.removeEventListener('pointermove', move); try { localStorage.setItem(KEY, parseInt(panel.style.width)); } catch {} };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up, { once: true });
  });
}
const tileUrl = (dom, layer) => new URL(`ov/${layer}/`, base(dom)).href + `{z}/{x}/{y}.png?v=${DATA_V}`;

async function main() {
  applyStatic();
  readUrl();
  resizablePanel();
  map = L.map('map', { zoomControl: true, minZoom: 4, ...(PHONE.matches ? { maxBounds: [[20, -40], [58, 14]], maxBoundsViscosity: .9 } : {}) }).setView([40.2, -3.6], window.innerWidth <= 640 ? 5 : 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  map.createPane('rivers').style.zIndex = 350;
  map.createPane('mask').style.zIndex = 360;
  map.createPane('focus').style.zIndex = 370;
  // the flow over the lit rivers, the running drop over both (in the lines' own pane Leaflet put it under them)
  map.createPane('tribs').style.zIndex = 365;
  map.getPane('tribs').style.pointerEvents = 'none';
  map.createPane('flow').style.zIndex = 460;
  map.createPane('drop').style.zIndex = 640;
  map.getPane('flow').style.pointerEvents = map.getPane('drop').style.pointerEvents = 'none';
  flow.cv = L.DomUtil.create('canvas', 'flow-canvas', map.getPane('flow')); flow.ctx = flow.cv.getContext('2d');
  map.on('zoomstart', () => { flow.cv.hidden = true; });
  map.on('zoomend', () => { flow.cv.hidden = false; });
  map.getPane('mask').style.pointerEvents = map.getPane('focus').style.pointerEvents = 'none';
  map.createPane('gauges').style.zIndex = 450;
  gaugeLayer = L.layerGroup();
  riverLayer = L.layerGroup().addTo(map);
  pathLayer = L.layerGroup().addTo(map);
  legendCtl = new (L.Control.extend({ onAdd: () => L.DomUtil.create('div', 'legend') }))({ position: 'bottomleft' }).addTo(map);
  L.DomEvent.disableScrollPropagation(legendCtl.getContainer());
  L.DomEvent.disableClickPropagation(legendCtl.getContainer());
  document.getElementById('detail-body').innerHTML = `<p class="muted">${t('Loading the rivers…')}</p>`;
  try {
    for (const dom of DOMAINS) {
      const idx = await fetch(new URL(`index.json?v=${DATA_V}`, base(dom))).then(r => r.ok ? r.json() : null).catch(() => null);
      if (!idx) continue;
      D[dom] = { idx, grids: new Map(), links: new Map(), ranges: Object.entries(idx.link_tiles).map(([k, [s, c]]) => [s, c, k]).sort((a, b) => a[0] - b[0]) };
      const [s, w, n, e] = idx.box, opt = { minNativeZoom: idx.zooms[0], maxNativeZoom: idx.zooms[1], maxZoom: 18, bounds: [[s, w], [n, e]], errorTileUrl: BLANK, className: 'pixelated basins' };
      for (const lv of LEVELS) layers[lv].push(lv === 'each' ? new EachLayer({ ...opt, dom })
        : lv === 'riverc' ? L.tileLayer(tileUrl(dom, 'river'), { ...opt, opacity: .45 }) : L.tileLayer(tileUrl(dom, lv), opt));
      layers.doubt.push(L.tileLayer(tileUrl(dom, 'doubt'), opt));
      maskLayers.push(new MaskLayer({ ...opt, className: '', pane: 'mask', dom }).addTo(map));
    }
    if (!D.peninsula) throw new Error('no data');
  } catch (err) {
    document.getElementById('detail-body').innerHTML = `<p>${t('The data could not be loaded. Check your connection and reload the page.')}</p>`;
    throw err;
  }
  syncLayers(); note(); showSources();
  if (!state.at && D.peninsula.idx.preview) { const [s, w, n, e] = D.peninsula.idx.box; map.fitBounds([[s, w], [n, e]]); }
  // a shared link opens on the view it carries, or else on the whole journey
  const showView = () => map.setView(state.view.slice(0, 2), state.view[2], { animate: false });
  if (state.view) showView();
  await render({ fit: !state.view });
  if (!state.view && state.at && !state.river && !state.list && !state.facts) { const b = L.featureGroup(pathLayer.getLayers()).getBounds(); b.isValid() ? map.fitBounds(b.pad(0.15), room()) : map.setView(state.at, 11); }
  // a click on a river opens its card; anywhere else, a drop falls
  map.on('click', async e => {
    const r = await riverAtPoint(e.latlng);
    if (r) { state.list = state.facts = false; state.fact = null; document.getElementById('hover').hidden = true; openRiver(r); return; }
    state.at = [e.latlng.lat, e.latlng.lng]; state.river = state.fact = null; state.list = state.facts = false; state.basin = false; track('drop'); render(); writeUrl();
    if (PHONE.matches) map.panInside(e.latlng, room());       // not under the sheet
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) unpin(); });
  document.addEventListener('click', e => { if (e.target.closest('[data-unpin]')) unpin(); });
  let lineTicket = 0;
  map.on('mousemove', async e => {
    if (PHONE.matches) return;
    if (state.dest && state.level === 'each') return;          // there the land itself lights its river
    const tk = ++lineTicket, hit = await riverHit(e.latlng), r = hit?.r;
    if (tk !== lineTicket) return;
    map.getContainer().classList.toggle('on-river', !!r);
    // from the map the pointer lights the drop's way from where it is to the sea
    const key = hit ? `${hit.dom}:${hit.link ?? 'e' + hit.id}` : null;
    if (!focus.card && !focus.pin && !state.fact && key !== (focus.pt?.key ?? null)) { focus.pt = hit ? { ...hit, key, ll: [e.latlng.lat, e.latlng.lng] } : null; setFocus(); }
    const box = document.getElementById('hover');
    if (r) { const into = r.down >= 0 ? (await rios(hit.dom)).rows[r.down] : null;
      box.innerHTML = `<b>${esc(r.name)}</b> · ${kmText(r.km)}${r.q != null && r.q >= 0.001 ? ' · ' + flowText(r.q) : ''}${into ? `<br>→ ${esc(into.name)}` : ''}<br><span class="tip-hint">${esc(t('Click for its card'))}</span>`;
      box.style.left = (e.containerPoint.x + 14) + 'px'; box.style.top = (e.containerPoint.y + 12) + 'px'; box.hidden = false; }
  });
  map.on('mouseout', () => { lineTicket++; if (focus.pt) { focus.pt = null; setFocus(); } map.getContainer().classList.remove('on-river'); });
  document.getElementById('open-list').addEventListener('click', () => { state.list = true; state.facts = false; state.river = state.fact = null; state.at = null; track('list'); render(); writeUrl(); });
  document.getElementById('open-facts').addEventListener('click', () => { state.facts = true; state.list = false; state.river = state.fact = null; state.at = null; track('facts'); render(); writeUrl(); });
  document.addEventListener('keydown', e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d && state.fact && !state.river && !e.target.closest('input, select, #map')) document.querySelector(`#detail-body [data-walk="${d}"]`)?.click();
  });
  // anything that names a river opens its card; a province, the list of its rivers
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-river],[data-prov],[data-rid].click,[data-sea].click');
    if (!b || !document.body.contains(b)) return;
    if (b.dataset.river) { const [d, k] = b.dataset.river.split(':'); const R = await rios(d); if (R?.rows[+k]) openRiver(R.rows[+k]); return; }
    if (b.dataset.rid) { const [d, id] = b.dataset.rid.split(':'); const R = await rios(d), r = R?.byRid.get(+id); if (r) openRiver(r); return; }
    if (b.dataset.prov != null) { state.list = true; state.facts = false; state.fact = null; state.river = null; state.prov = b.dataset.prov; state.lsea = ''; state.lq = ''; render(); writeUrl(); return; }
    if (b.dataset.sea) { state.list = true; state.facts = false; state.fact = null; state.river = null; state.at = null; state.lsea = b.dataset.sea; state.prov = ''; state.lq = ''; render(); writeUrl(); }
  });
  // hovering a river named anywhere draws it on the map
  document.addEventListener('mouseover', async e => {
    const b = e.target.closest('[data-river]');
    if (!b) return;
    const [d, k] = b.dataset.river.split(':'); const R = await rios(d); lightRiver(R?.rows[+k]);
  });
  document.addEventListener('mouseout', e => { const b = e.target.closest('[data-river]'); if (b && !b.contains(e.relatedTarget)) lightRiver(null); });
  map.on('mousemove', hoverAt);
  map.on('mouseout', () => { hoverTicket++; document.getElementById('hover').hidden = true; });
  document.getElementById('show-dest').addEventListener('change', e => { state.dest = e.target.checked; syncLayers(); writeUrl(false); });
  document.getElementById('show-doubt').addEventListener('change', e => { state.doubt = e.target.checked; syncLayers(); writeUrl(false); });
  document.getElementById('show-flow').addEventListener('change', e => { state.flow = e.target.checked; if (state.flow) track('flow'); flow.rebuild(); writeUrl(false); });
  document.getElementById('show-gauges').addEventListener('change', e => { state.gauges = e.target.checked; if (state.gauges) track('gauges'); syncLayers(); writeUrl(false); });
  document.getElementById('show-rivers').addEventListener('change', e => { state.rivers = e.target.checked; drawRivers(); writeUrl(false); });
  document.getElementById('level').addEventListener('change', e => { state.level = e.target.value; track('level-' + state.level); syncLayers(); writeUrl(false); });
  map.on('moveend', () => { drawRivers(); legend(); });
  // the address follows the map, so it can be shared as it is
  let viewTimer = 0;
  map.on('moveend', () => { clearTimeout(viewTimer); viewTimer = setTimeout(() => {
    const c = map.getCenter(), z = map.getZoom(), d = z >= 12 ? 4 : z >= 9 ? 3 : 2;
    state.view = [+c.lat.toFixed(d), +c.lng.toFixed(d), z]; writeUrl(false);
  }, 250); });
  legend(); drawRivers();                     // the view was set before this listener: the legend and the rivers of where it opened
  map.on('zoomend', () => { for (const l of eachLayers()) l.repaint(); });   // the tiles draw the lines up to zoom 10, the page from 11
  for (const l of layers.each) l.on('load', eachLegendSoon);
  // tiles of the zoom before stay under the new ones when some tiles 404 (the sea): where both show,
  // the colour doubles. Drop them as soon as the layer has loaded.
  const prune = l => { const z = l._tileZoom; for (const [k, tl] of Object.entries(l._tiles || {})) if (tl.coords.z !== z) l._removeTile(k); };
  for (const lv of [...LEVELS, 'doubt']) for (const l of layers[lv]) l.on('load', () => prune(l));
  map.on('moveend', () => setTimeout(() => { for (const lv of [...LEVELS, 'doubt']) for (const l of layers[lv]) if (map.hasLayer(l)) prune(l); }, 1500));
  const lg = legendCtl.getContainer();
  lg.addEventListener('click', e => { const b = e.target.closest('.fold'); if (b) b.setAttribute('aria-expanded', String(lg.classList.toggle('open'))); });
  lg.addEventListener('mouseover', e => { const li = e.target.closest('li[data-rid]'); if (li) { const [d, id] = li.dataset.rid.split(':'); setHover(d, +id); } });
  lg.addEventListener('mouseleave', () => setHover(null));
  L.DomEvent.on(lg, 'mousemove', L.DomEvent.stopPropagation);   // the map under the legend must not take the hover away
  map.on('mousemove', e => { if (state.dest && state.level === 'each') { const [d, id] = eachAt(e.latlng); setHover(d, id); } });
  map.on('mouseout', () => setHover(null));
  document.getElementById('locate').addEventListener('click', () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(pos => {
      state.at = [pos.coords.latitude, pos.coords.longitude]; state.river = state.fact = null; state.list = state.facts = false; track('locate');
      map.setView(state.at, Math.max(map.getZoom(), 12)); render(); writeUrl();
    });
  });
  for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => {
    const v = { peninsula: [[36, -9.4], [43.8, 3.4]], baleares: [[38.6, 1.1], [40.1, 4.4]], canarias: [[27.6, -18.2], [29.5, -13.4]], azores: [[36.9, -31.3], [39.8, -25.0]], madeira: [[32.6, -17.3], [33.1, -16.2]] }[b.dataset.go];
    map.fitBounds(v);
  });
  document.querySelector('.brand').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lang]');
    if (b) { setLang(b.dataset.lang); note(); showSources(); legend(); render(); writeUrl(false); }
  });
  towns = initTowns({ map, data: new URL('./data/', import.meta.url), version: DATA_V, changed: () => { track('town'); writeUrl(); },
    fit: b => map.fitBounds(b, PHONE.matches ? room() : { padding: [30, 30] }) });
  const asked = new URLSearchParams(location.search).get('place');
  if (asked) towns.restore(asked, !state.view).then(() => writeUrl(false));
  window.addEventListener('popstate', () => { clearTimeout(viewTimer); readUrl(); towns.restore(new URLSearchParams(location.search).get('place'), !state.view); syncLayers(); if (state.view) showView(); render({ fit: !state.view }); });
}

main();
