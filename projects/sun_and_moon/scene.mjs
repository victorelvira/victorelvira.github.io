// What makes the panorama look like the place: aerial photos laid over the terrain, and the names of what shows.
// Both arrive after the horizon and neither is needed: without them the panorama keeps its plain relief.
import { breathe, towards, angleTo, mx, my } from './terrain.js?v=0.10.0';

const RAD = Math.PI / 180;
const PNOA = (z, x, y) => `https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix=${z}&tilerow=${y}&tilecol=${x}`;
const S2 = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;   // the 2016 one: later years are not free to reuse
// url, zoom, how far it is used (metres), gamma: the satellite pictures are dark
const FAR = [[S2, 10, 50000, .6], [S2, 8, 150000, .6]];
const SPAIN = [[PNOA, 19, 150, .85], [PNOA, 17, 600, .85], [PNOA, 15, 2600, .8], [PNOA, 13, 12000, .75], ...FAR], WORLD = [[S2, 14, 4000, .65], [S2, 12, 15000, .62], ...FAR];

// One picture, asked up to three times and never waited for longer than 10 s; at most 12 on the way at once.
const queue = []; let busy = 0;
const next = () => { while (busy < 12 && queue.length) { busy++; queue.shift()().finally(() => { busy--; next(); }); } };
const once = url => new Promise(done => {
  const i = new Image(), end = x => { clearTimeout(late); i.onload = i.onerror = null; done(x); }, late = setTimeout(() => { end(null); i.src = ''; }, 10000);
  i.crossOrigin = 'anonymous'; i.onload = () => end(i); i.onerror = () => end(null); i.src = url;
});
const picture = (url, current) => new Promise(done => {
  queue.push(async () => { let i = null; for (let k = 0; k < 3 && !i && current(); k++) { if (k) await new Promise(r => setTimeout(r, 400 * k)); i = await once(url); } done(i); }); next();
});
async function photo(lat, lon, [url, z, reach, gamma], current) {
  const n = 2 ** z, m = reach / (40075017 * Math.cos(lat * RAD) / n) * 1.03 + .01, cx = mx(lon) * n, cy = my(lat) * n;
  const x0 = Math.floor(cx - m), x1 = Math.floor(cx + m), y0 = Math.max(0, Math.floor(cy - m)), y1 = Math.min(n - 1, Math.floor(cy + m)), jobs = [];
  const c = document.createElement('canvas'), w = c.width = (x1 - x0 + 1) * 256, h = c.height = (y1 - y0 + 1) * 256, g = c.getContext('2d', { willReadFrequently: true });
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push(picture(url(z, (x % n + n) % n, y), current).then(i => i && g.drawImage(i, (x - x0) * 256, (y - y0) * 256)));
  await Promise.all(jobs); const d = g.getImageData(0, 0, w, h).data; c.width = c.height = 0;   // phones have little memory for canvases
  return { d, w, h, x0: x0 * 256, y0: y0 * 256, scale: n * 256, reach, blank: url === PNOA, curve: Uint8Array.from({ length: 256 }, (_, v) => Math.round(255 * (v / 255) ** gamma)) };
}

// First the wide pictures, few and light, then the near ones: the hills never wait for the last tile.
export async function paint(H, spain, current, show) {
  const list = spain ? SPAIN : WORLD, near = list.length - 3, all = list.map(s => photo(H.lat, H.lon, s, current));
  const wide = await Promise.all(all.slice(near)); if (!current()) return;
  await colour(H, wide, current); if (!current()) return; show();
  const every = [...await Promise.all(all.slice(0, near)), ...wide]; if (!current()) return;
  await colour(H, every, current); show();
}
async function colour(H, shots, current) {
  const { pieces: P, N, tall, rows, bottom } = H, im = new ImageData(N, tall), px = im.data, cX = mx(H.lon), cY = my(H.lat), rgb = [0, 0, 0];
  const pick = (d, X, Y) => {                    // the sharpest picture that has this spot; false if none does
    for (let k = 0; k < shots.length; k++) {
      const m = shots[k]; if (d >= m.reach && k < shots.length - 1) continue;
      const x = X * m.scale - m.x0 | 0, y = Y * m.scale - m.y0 | 0; if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
      const j = (y * m.w + x) * 4, a = m.d[j], b = m.d[j + 1], c = m.d[j + 2];
      if (!m.d[j + 3] || (m.blank && a + b + c > 759)) continue;      // not downloaded, or PNOA's white: no data
      rgb[0] = m.curve[a]; rgb[1] = m.curve[b]; rgb[2] = m.curve[c]; return true;
    }
    return false;
  };
  // The ground at the feet is one colour, the average of the photo around: seen so flat, a photo is only streaks.
  const sum = [0, 0, 0, 0], reach = Math.min(150, (H.eye - H.ground) / Math.tan(-bottom * RAD)), k1 = 1 / (40075017 * Math.cos(H.lat * RAD));
  const spot = (X, Y, d) => { if (!pick(d, X, Y)) return false; if (H.wet(X, Y) && rgb[0] < 150) [rgb[0], rgb[1], rgb[2]] = [38, 92, 122]; return true; };   // sand at low tide is bright, water is not
  for (let a = 0; a < 48; a++) for (const u of [.3, .6, 1]) if (spot(cX + Math.sin(a / 48 * 2 * Math.PI) * reach * u * k1, cY - Math.cos(a / 48 * 2 * Math.PI) * reach * u * k1, reach * u)) { for (let j = 0; j < 3; j++) sum[j] += rgb[j]; sum[3]++; }
  const near = H.near = sum[3] ? sum.slice(0, 3).map(v => Math.round(v / sum[3])) : H.near;
  let t0 = performance.now();
  for (let t = 0; t < P.length; t += 8) {
    const i = P[t], from = P[t + 1], d = P[t + 4], X = P[t + 5], Y = P[t + 6], light = P[t + 7], end = P[t + 2], last = Math.min(end, tall - 1);
    const wet = light < 0, haze = 1 - Math.exp(-d / 45000), k = wet ? 1 : .5 + .5 * light, back = Math.max(8, d * .005) / d;   // back: to the sample before
    const q = j => { const v = Math.min(255, rgb[j] * k); return v + ([168, 190, 208][j] - v) * haze; };
    for (let f = from; f <= last; f++) {
      let c = P[t + 3];
      if (d <= 40) {                             // from the feet to the first ray: flat ground, seen from the eyes
        const a = bottom + (f + .5) / rows, foot = -Math.atan((H.eye - H.ground) / 40) / RAD;       // foot: where that flat ground ends
        const u = a < foot ? (H.eye - H.ground) / Math.tan(-a * RAD) / 40 : .8 + .2 * Math.min(1, (a - foot) / Math.max(.05, bottom + (end + 1) / rows - foot));   // above it, whatever stands there
        if (spot(cX + (X - cX) * u, cY + (Y - cY) * u, 40 * u)) c = rgb[0] << 16 | rgb[1] << 8 | rgb[2];
      } else {                                                 // a slope climbs from the sample before to this one: every row has its own spot
        const u = 1 - back * (1 - (f - from + 1) / (end - from + 1));
        if (pick(d, cX + (X - cX) * u, cY + (Y - cY) * u) && (!wet || (d < 3000 && rgb[0] > 150))) c = q(0) << 16 | q(1) << 8 | q(2);   // a bright spot in the water by the shore is sand at low tide
      }
      const j = ((tall - 1 - f) * N + i) * 4, w = Math.max(0, Math.min(1, (-3 - bottom - (f + .5) / rows) / (-3.5 - bottom)));   // w: how much of the colour at the feet
      px[j] = (c >> 16) + (near[0] - (c >> 16)) * w; px[j + 1] = (c >> 8 & 255) + (near[1] - (c >> 8 & 255)) * w; px[j + 2] = (c & 255) + (near[2] - (c & 255)) * w; px[j + 3] = 255;
    }
    if (t % 80000 === 0 && performance.now() - t0 > 40) { await breathe(); t0 = performance.now(); if (!current()) return; }
  }
  H.tex.getContext('2d').putImageData(im, 0, 0);
}

/* ---------- names ---------- */
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'], asked = new Map();
// The square moves in steps, so it does not give the exact point away.
export function query(lat, lon) {
  const sq = km => { const s = .05, a = km / 111.2, o = a / Math.cos(lat * RAD), low = v => (Math.floor(v / s) * s).toFixed(2), high = v => (Math.ceil(v / s) * s).toFixed(2); return `(${low(lat - a)},${low(lon - o)},${high(lat + a)},${high(lon + o)})`; };
  return `[out:json][timeout:20];(node[natural=peak][name]${sq(30)};node[place~"^(city|town)$"][name]${sq(35)};node[place~"^(village|suburb)$"][name]${sq(12)};nwr[place~"^(archipelago|island|islet)$"][name]${sq(30)};nwr[natural~"^(beach|cape)$"][name]${sq(5)};nwr[man_made=lighthouse][name]${sq(12)};);out tags center qt 4000;`;
}
async function fetchNames(q) {
  for (const url of SERVERS) try {
    const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(20000) });
    if (r.ok) return (await r.json()).elements;
  } catch (e) { console.warn(e); }
  throw new Error('no names');
}
// What a name is worth, and the metres that take one point away: a beach matters near, a town from afar.
const WORTH = { city: [13, 12000], town: [10, 9000], archipelago: [14, 12000], island: [9, 8000], islet: [4, 3000], village: [6, 3000], suburb: [4, 2000], beach: [6, 800], cape: [5, 1500], lighthouse: [5, 3000], peak: [0, 12000] };
// Keeps the ones that show from here, each with its bearing and the altitude where it is seen.
export function visible(H, elements) {
  const out = [], { depth, N, tall, rows, bottom } = H;
  for (const e of elements) {
    const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon, g = e.tags; if (la === undefined) continue;
    const p = towards(H.lat, H.lon, la, lo), kind = g.natural === 'peak' ? 'peak' : g.place || g.natural || g.man_made; if (p.d < 150 || p.d > 60000) continue;
    const room = kind === 'peak' ? Math.max(80, p.d * .02) : kind === 'archipelago' ? 2500 : Math.max(150, p.d * .04), half = Math.min(kind === 'archipelago' ? 12 : 4, Math.max(.1, room / p.d / RAD * (kind === 'peak' ? .5 : 1)));
    let best = null;                              // the nearest column with that distance in it, and its highest row
    for (let k = 0, far = Math.ceil(half * N / 360); k <= far && !best; k++) for (const s of k ? [-k, k] : [0]) {
      const i = ((Math.round(p.az * N / 360) + s) % N + N) % N;
      for (let f = tall - 1; f >= 0; f--) { const d = depth[(tall - 1 - f) * N + i] * 4; if (d && Math.abs(d - p.d) < room) { best = { az: i * 360 / N, alt: bottom + (f + 1) / rows, sky: H.ang[i] }; break; } }
      if (best) break;
    }
    if (!best) continue;
    const ele = H.at(la, lo, p.d); if (kind === 'peak' && best.alt < angleTo(ele, H.eye, p.d) - .4) continue;     // only its slope shows
    const score = (kind === 'peak' ? 2 + Math.min(4, best.alt) + (best.sky - best.alt < .15 ? 2 : 0) + Math.min(10, Math.max(0, ele - H.eye) / 400) : WORTH[kind]?.[0] || 1) - p.d / (WORTH[kind]?.[1] || 3000);
    if (score < 1.5) continue;
    out.push({ tags: g, kind, d: p.d, az: best.az, alt: best.alt, score });
  }
  const seen = new Set();
  return out.sort((a, b) => b.score - a.score).filter(x => !seen.has(x.tags.name) && seen.add(x.tags.name));
}
// Hills OpenStreetMap does not name. The position is the top in IGN's terrain.
export const OWN = [{ lat: 43.4160, lon: -3.4125, tags: { name: 'La Atalaya', natural: 'peak' } }];
export async function names(H) {
  const q = query(H.lat, H.lon); if (!asked.has(q)) { const p = fetchNames(q); asked.set(q, p); p.catch(() => asked.delete(q)); }
  return visible(H, [...OWN, ...await asked.get(q).catch(e => (console.warn(e), []))]);
}
