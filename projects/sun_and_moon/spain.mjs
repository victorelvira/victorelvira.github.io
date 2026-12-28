// Spain in detail: IGN's 5 m models (WCS, CC BY 4.0 scne.es), asked in web mercator, whole metres.
//   surface: what blocks the view, with trees and buildings.   ground: where the reader stands, and where the sea is.
// Two traps. Both answer 0 for the sea and also for any place outside Spain, and the surface has a metre or
// two of noise over water. So the ground model decides what is sea, and the general model fills the rest.
const RAD = Math.PI / 180, HALF = 20037508.342789244, CRS = 'http://www.opengis.net/def/crs/EPSG/0/3857';
const SURFACE = ['https://wcs-mds.idee.es/mds', 'mds05'], GROUND = ['https://servicios.idee.es/wcs-inspire/mdt', 'Elevacion4258_5'];
const SNAP = 1500, SHORE = 300;    // the box moves in steps, so that it never says where the reader is; metres
const cache = new Map();

export const inSpain = (lat, lon) => (lat > 35.1 && lat < 43.9 && lon > -9.6 && lon < 4.6) || (lat > 27.4 && lat < 29.6 && lon > -18.4 && lon < -13.2);

// The square to ask for: it always covers `reach` metres around the point, with cells of about `cell` metres.
export function box(lat, lon, reach, cell) {
  const k = 1 / Math.cos(lat * RAD), size = Math.round(cell * k * 10) / 10;
  const x = Math.round(lon / 180 * HALF / SNAP) * SNAP, y = Math.round(Math.asinh(Math.tan(lat * RAD)) / Math.PI * HALF / SNAP) * SNAP;
  const n = 2 * Math.ceil((reach * k + SNAP / 2) / size + 2), half = n * size / 2;
  return { x0: x - half, x1: x + half, y0: y - half, y1: y + half, n, size, step: size / k };
}
// Uncompressed GeoTIFF of one band, which is what the service sends.
export function readTiff(buffer) {
  const v = new DataView(buffer), le = v.getUint16(0) === 0x4949; if (v.getUint16(2, le) !== 42) throw new Error('not a TIFF');
  const at = v.getUint32(4, le), tag = {};
  for (let i = 0; i < v.getUint16(at, le); i++) {
    const p = at + 2 + i * 12, type = v.getUint16(p + 2, le), n = v.getUint32(p + 4, le), w = type === 3 ? 2 : type === 4 ? 4 : 0; if (!w) continue;
    const from = n * w > 4 ? v.getUint32(p + 8, le) : p + 8;
    tag[v.getUint16(p, le)] = Array.from({ length: n }, (_, j) => w === 2 ? v.getUint16(from + j * 2, le) : v.getUint32(from + j * 4, le));
  }
  const w = tag[256][0], h = tag[257][0], bits = tag[258][0], float = tag[339]?.[0] === 3;
  if ((tag[259]?.[0] || 1) !== 1 || (tag[277]?.[0] || 1) !== 1 || !(bits === 16 && !float || bits === 32 && float)) throw new Error('unexpected TIFF');
  const d = new Float32Array(w * h); let k = 0;
  tag[273].forEach((from, s) => { for (let p = from, end = from + tag[279][s]; p < end && k < d.length; p += bits / 8) d[k++] = float ? v.getFloat32(p, le) : v.getInt16(p, le); });
  if (k !== d.length) throw new Error('TIFF cut short');
  return { d, w, h };
}
async function ask([url, id], b, n) {
  const q = `${url}?SERVICE=WCS&REQUEST=GetCoverage&VERSION=2.0.1&COVERAGEID=${id}&SUBSETTINGCRS=${CRS}&OUTPUTCRS=${CRS}&SUBSET=x(${b.x0},${b.x1})&SUBSET=y(${b.y0},${b.y1})&SCALESIZE=x(${n}),y(${n})&FORMAT=image/tiff`;
  if (!cache.has(q)) {
    const p = (async () => {
      const res = await fetch(q, { signal: AbortSignal.timeout(20000) }); if (!res.ok) throw new Error('IGN: HTTP ' + res.status);
      const r = readTiff(await res.arrayBuffer()); if (r.w !== n || r.h !== n) throw new Error('IGN: wrong size'); return r;
    })();
    cache.set(q, p); p.catch(() => cache.delete(q)); if (cache.size > 12) cache.delete(cache.keys().next().value);
  }
  return cache.get(q);
}
// Whether each cell has a marked one within r cells (square window), by a running sum in each direction.
function near(mark, n, r) {
  const pass = (from, a, b) => { const to = new Uint8Array(n * n); for (let i = 0; i < n; i++) { let sum = 0; for (let j = -r; j < n; j++) { if (j + r < n) sum += from[i * a + (j + r) * b]; if (j - r - 1 >= 0) sum -= from[i * a + (j - r - 1) * b]; if (j >= 0) to[i * a + j * b] = sum > 0 ? 1 : 0; } } return to; };
  return pass(pass(mark, n, 1), 1, n);
}
// surface: n x n. ground: half that. base(i, j): the general model at the centre of a surface cell.
export function merge(surface, ground, n, step, base) {
  const m = n / 2, land = new Uint8Array(m * m), wet = new Uint8Array(m * m), d = new Float32Array(n * n); let any = false;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * m + i; if (ground[k] > 0) land[k] = any = 1; if (base(i * 2 + .5, j * 2 + .5) <= 0) wet[k] = 1; }
  const r = Math.round(SHORE / (step * 2)), byLand = near(land, m, r), bySea = near(wet, m, r);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, g = (j >> 1) * m + (i >> 1);
    if (ground[g] > 0) { d[k] = Math.max(surface[k], ground[g]); continue; }
    const b = base(i, j);                        // near both the coast and Spanish land, a 0 is the sea; elsewhere, no data
    d[k] = b <= 0 || (byLand[g] && bySea[g]) ? 0 : b;
  }
  return { d, any: !!any };
}
// Same shape as mosaic() in terrain.js, plus `ground`, the height of the soil. Null where Spain has no data.
export async function detail(lat, lon, reach, cell, baseAt, onTile) {
  const b = box(lat, lon, reach, cell), { n } = b, W = 2 * HALF, scale = W / b.size, x0 = (b.x0 + HALF) / b.size, y0 = (HALF - b.y1) / b.size;
  onTile(2); const done = r => (onTile(), r);
  const [s, g] = await Promise.all([ask(SURFACE, b, n).then(done), ask(GROUND, b, n / 2).then(done)]);
  const { d, any } = merge(s.d, g.d, n, b.step, (i, j) => baseAt((x0 + i + .5) / scale, (y0 + j + .5) / scale));
  return any ? { d, w: n, h: n, x0, y0, scale, step: b.step, ground: { d: g.d, w: n / 2, h: n / 2, x0: x0 / 2, y0: y0 / 2, scale: scale / 2 } } : null;
}
