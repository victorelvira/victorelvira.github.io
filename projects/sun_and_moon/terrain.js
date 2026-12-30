// The terrain: downloads elevation tiles (Terrarium format, AWS Open Data) and casts one ray per
// direction to find how high the land stands there. In Spain the first 6 km come from spain.mjs.
import { inSpain, detail } from './spain.mjs?v=0.12.0';

const RAD = Math.PI / 180, R = 6371008, K = 0.13; // K: the usual terrestrial refraction
const TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const RINGS = [{ z: 13, r: 6000 }, { z: 11, r: 30000 }, { z: 9, r: 150000 }];
const FINE = [{ r: 2200, cell: 5 }, { r: 6000, cell: 12 }];   // Spain: these two take the place of the first ring
const N = 7200, ROWS = 20, BOTTOM = -8;     // panorama columns, rows per degree, bottom edge in degrees
const THINGS = 2200;                         // metres: how far houses are told from land, where the 5 m model ends
const cache = new Map();

export const mx = lon => (lon + 180) / 360;
export const my = lat => (1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2;
export const invLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD;

async function read(z, x, y) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${TILES}/${z}/${x}/${y}.png`, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
      for (let i = 0, j = 0; i < 65536; i++, j += 4) h[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768;
      return h;
    } catch (e) { if (attempt >= 2) throw e; }
  }
}
function tile(z, x, y) {
  const n = 2 ** z; x = ((x % n) + n) % n;
  if (y < 0 || y >= n) return Promise.resolve(new Float32Array(65536));
  const k = `${z}/${x}/${y}`;
  if (!cache.has(k)) {
    const p = read(z, x, y); cache.set(k, p); p.catch(() => cache.delete(k));
    if (cache.size > 400) cache.delete(cache.keys().next().value);
  }
  return cache.get(k);
}

// Joins into one array the tiles that cover a radius around the point.
export async function mosaic(lat, lon, z, radius, onTile) {
  const n = 2 ** z, met = 40075017 * Math.cos(lat * RAD) / n;   // metres per tile
  const m = radius / met * 1.04 + 0.02, cx = mx(lon) * n, cy = my(lat) * n;
  const x0 = Math.floor(cx - m), x1 = Math.floor(cx + m), y0 = Math.floor(cy - m), y1 = Math.floor(cy + m);
  const w = (x1 - x0 + 1) * 256, h = (y1 - y0 + 1) * 256, d = new Float32Array(w * h), jobs = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    jobs.push(tile(z, x, y).then(t => {
      for (let f = 0; f < 256; f++) d.set(t.subarray(f * 256, f * 256 + 256), ((y - y0) * 256 + f) * w + (x - x0) * 256);
      onTile && onTile();
    }));
  }
  onTile && onTile(jobs.length);
  await Promise.all(jobs);
  return { d, w, h, x0: x0 * 256, y0: y0 * 256, scale: n * 256, step: met / 256 };
}
export function heightAt(m, X, Y) { // X, Y in mercator 0..1; bilinear
  let x = X * m.scale - m.x0 - 0.5, y = Y * m.scale - m.y0 - 0.5;
  x = x < 0 ? 0 : x > m.w - 1.001 ? m.w - 1.001 : x; y = y < 0 ? 0 : y > m.h - 1.001 ? m.h - 1.001 : y;
  const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * m.w + i, d = m.d;
  return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + m.w] * (1 - u) + d[k + m.w + 1] * u) * v;
}

// The ground point d metres away looking towards az, on the ellipsoid.
export function destination(lat, lon, az, d) {
  const a = 6378137, e2 = 0.00669437999014, sf = Math.sin(lat * RAD), cf = Math.cos(lat * RAD);
  const Nn = a / Math.sqrt(1 - e2 * sf * sf), n = d * Math.cos(az * RAD), e = d * Math.sin(az * RAD);
  const x = Nn * cf - n * sf, y = e, z = Nn * (1 - e2) * sf + n * cf, p = Math.hypot(x, y);
  let f = Math.atan2(z, p * (1 - e2));
  for (let i = 0; i < 3; i++) { const s = Math.sin(f); f = Math.atan2(z + e2 * a / Math.sqrt(1 - e2 * s * s) * s, p); }
  return [f / RAD, lon + Math.atan2(y, x) / RAD];
}

// Bearing and distance from one point to another, on the ellipsoid: the inverse of destination().
export function towards(lat, lon, lat2, lon2) {
  const a = 6378137, e2 = 0.00669437999014;
  const xyz = (f, l) => { const s = Math.sin(f * RAD), c = Math.cos(f * RAD), n = a / Math.sqrt(1 - e2 * s * s); return [n * c * Math.cos(l * RAD), n * c * Math.sin(l * RAD), n * (1 - e2) * s]; };
  const p = xyz(lat, 0), q = xyz(lat2, lon2 - lon), x = q[0] - p[0], y = q[1], z = q[2] - p[2];
  const n = -x * Math.sin(lat * RAD) + z * Math.cos(lat * RAD);
  return { az: (Math.atan2(y, n) / RAD + 360) % 360, d: Math.hypot(n, y) };
}

// Lets the page paint. Not setTimeout: browsers slow it to once a second in a tab that is not in front.
export const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

const DIST = [];                              // sampling distances, further and further apart
for (let d = 40; d < 150000; d += Math.max(8, d * 0.005)) DIST.push(d);

export async function horizon(lat, lon, eyes, progress, current) {
  let done = 0, total = 0;
  const tick = n => { if (n) total += n; else done++; progress(0.7 * done / Math.max(total, 1)); };
  let M = await Promise.all(RINGS.map(a => mosaic(lat, lon, a.z, a.r, tick))), limits = RINGS.map(a => a.r), source = 'general';
  if (!current()) return null;
  if (inSpain(lat, lon)) {
    const general = M[0];
    try {
      const fine = await Promise.all(FINE.map(a => detail(lat, lon, a.r, a.cell, (X, Y) => heightAt(general, X, Y), tick)));
      if (fine[1]) { M = [fine[0] || general, fine[1], ...M.slice(1)]; limits = [...FINE.map(a => a.r), ...limits.slice(1)]; source = 'spain'; }
    } catch (e) { console.warn(e); source = 'failed'; }
    if (!current()) return null;
  }
  // The feet are on the soil, not on a roof or a tree. Where Spain has no soil (sea, abroad), the merged model says.
  const soil = M[0].ground ? heightAt(M[0].ground, mx(lon), my(lat)) : 0;
  const ground = Math.max(0, soil || heightAt(M[0], mx(lon), my(lat))), eye = ground + eyes;
  const ang = new Float32Array(N), dist = new Float32Array(N), height = new Float32Array(N), sea = new Uint8Array(N);
  // Houses, and trees on flat ground, are not land: a height every 5 m draws them as mountains. They are kept apart as
  // plain silhouettes: `wall` is their top in each column, `foot` where they stop being seen. Trees on a hillside stay.
  const G = M[0].ground, wall = new Float32Array(N).fill(-90), foot = new Float32Array(N), wallDist = new Float32Array(N), wallHeight = new Float32Array(N);
  const slope = (X, Y) => { const p = 1.5 / G.scale, q = 6 * M[0].step; return Math.hypot(heightAt(G, X + p, Y) - heightAt(G, X - p, Y), heightAt(G, X, Y + p) - heightAt(G, X, Y - p)) / q; };
  // The height of the soil under something that stands on it, or -1.
  const under = (X, Y, h, d) => { if (!G || d > THINGS || h <= 0) return -1; const g = heightAt(G, X, Y); return g > 0 && h - g > 2.5 && (d < 600 || slope(X, Y) < .12) ? g : -1; };
  const rows = (90 - BOTTOM) * ROWS, nd = DIST.length;
  const drop = DIST.map(d => d * d * (1 - K) / (2 * R));
  const ring = DIST.map(d => { const i = limits.findIndex(r => d < r); return i < 0 ? limits.length - 1 : i; });
  let top = 0; const pieces = [];           // visible stretches: column, first row, last row, colour, distance, X, Y, light (-1: water)
  let t0 = performance.now();
  for (let i = 0; i < N; i++) {
    const az = i * 360 / N; let max = -90, dprev = 0;
    let k0 = 0, X0 = mx(lon), Y0 = my(lat), kd = 0, X1 = X0, Y1 = Y0;
    for (let s = 0; s < nd; s++) {
      const d = DIST[s];
      while (d > kd) { k0 = kd; X0 = X1; Y0 = Y1; kd += 2500; const q = destination(lat, lon, az, kd); X1 = mx(q[1]); Y1 = my(q[0]); }
      const u = (d - k0) / 2500, X = X0 + (X1 - X0) * u, Y = Y0 + (Y1 - Y0) * u;
      let m = M[ring[s]], raw = heightAt(m, X, Y), wide = m.step; const soil = under(X, Y, raw, d);
      if (soil > 0) {
        const w = Math.atan((raw - eye - drop[s]) / d) / RAD; if (w > max && w > wall[i]) { wall[i] = w; foot[i] = Math.max(max, Math.atan((soil - eye - drop[s]) / d) / RAD); wallDist[i] = d; wallHeight[i] = raw; }
        raw = soil; m = G; wide *= 2;
      }
      const h = raw > 0 ? raw : 0;
      const a = Math.atan((h - eye - drop[s]) / d) / RAD;
      if (a <= max) continue;
      const f0 = Math.max(0, Math.floor((max - BOTTOM) * ROWS)), f1 = Math.floor((a - BOTTOM) * ROWS);
      if (f1 > f0 || (f1 >= 0 && max < BOTTOM)) {
        const p = 1 / m.scale, haze = 1 - Math.exp(-d / 38000); let r, g, b, lit = -1;
        if (raw <= 0) { r = 38; g = 92; b = 122; }
        else {
          const q = 2 * wide;
          const gx = (heightAt(m, X + p, Y) - heightAt(m, X - p, Y)) / q, gy = (heightAt(m, X, Y + p) - heightAt(m, X, Y - p)) / q;
          const light = Math.max(0.35, Math.min(1.35, (0.75 + 0.55 * gx + 0.55 * gy) / Math.sqrt(1 + gx * gx + gy * gy) + 0.15));
          const tall = Math.min(1, h / 1600), edge = dprev && d > dprev * 1.15 && d - dprev > 60 ? 0.68 : 1; lit = light * edge;
          r = (74 + 66 * tall) * light * edge; g = (98 + 34 * tall) * light * edge; b = (62 + 58 * tall) * light * edge;
        }
        pieces.push(i, f0, f1, (r + (158 - r) * haze) << 16 | (g + (180 - g) * haze) << 8 | (b + (198 - b) * haze), d, X, Y, lit);
      }
      max = a; dprev = d; dist[i] = d; height[i] = h; sea[i] = raw <= 0 ? 1 : 0;
    }
    ang[i] = max; if (max > top) top = max;
    if (performance.now() - t0 > 40) {
      progress(0.7 + 0.3 * i / N); await breathe(); t0 = performance.now();
      if (!current()) return null;
    }
  }
  const tall = Math.min(rows, Math.ceil((top - BOTTOM) * ROWS) + 2);
  const im = new ImageData(N, tall), px = im.data, depth = new Uint16Array(N * tall);   // depth: distance of each dot, in units of 4 m
  for (let t = 0; t < pieces.length; t += 8) {
    const c = pieces[t + 3], far = Math.max(1, Math.round(pieces[t + 4] / 4));
    for (let f = pieces[t + 1]; f <= Math.min(pieces[t + 2], tall - 1); f++) {
      const j = ((tall - 1 - f) * N + pieces[t]) * 4; depth[j / 4] = far;
      px[j] = c >> 16; px[j + 1] = c >> 8 & 255; px[j + 2] = c & 255; px[j + 3] = 255;
    }
  }
  const tex = document.createElement('canvas'); tex.width = N; tex.height = tall; tex.getContext('2d').putImageData(im, 0, 0);
  const at = (la, lo, d) => { const i = limits.findIndex(r => d < r), X = mx(lo), Y = my(la), h = heightAt(M[i < 0 ? M.length - 1 : i], X, Y), g = under(X, Y, h, d); return Math.max(0, g > 0 ? g : h); };
  const wet = (X, Y) => heightAt(G || M[0], X, Y) <= (G ? .2 : 0);
  const open = { N, ang, dist, height, sea, top, low: Math.min(...ang) }, full = { N, ang: ang.slice(), dist: dist.slice(), height: height.slice(), sea: sea.slice() }; let things = false;
  for (let i = 0; i < N; i++) if (wall[i] > ang[i]) { things = true; full.ang[i] = wall[i]; full.dist[i] = wallDist[i]; full.height[i] = wallHeight[i]; full.sea[i] = 0; }
  full.top = Math.max(...full.ang); full.low = Math.min(...full.ang);
  return { ...open, open, full, things, wall, foot, wet, surface: (X, Y) => heightAt(M[0], X, Y), source, at, lat, lon, ground, eye, tex, bottom: BOTTOM, topEdge: BOTTOM + tall / ROWS, near: ground > 0 ? [74, 98, 62] : [38, 92, 122], pieces, depth, tall, rows: ROWS };
}

// Apparent altitude, in degrees, of something at height h and distance d for an eye at height `eye`.
export const angleTo = (h, eye, d) => Math.atan((h - eye - d * d * (1 - K) / (2 * R)) / d) / RAD;
