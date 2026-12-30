// When a body shows and hides behind the real horizon, and which days it does so in one direction.
// Pure: it takes a place and its horizon, and knows nothing of the page. Tested in scripts/.
import { position, phase, mod, RAD } from './astro.mjs?v=0.11.0';

export const MIN = 60000;
export const angleDiff = (a, b) => mod(a - b + 180, 360) - 180;
const LIMB = [-1, -.85, -.6, -.3, 0, .3, .6, .85, 1].map(s => [s, Math.sqrt(1 - s * s)]);

// Altitude of the skyline towards az, interpolated between two columns.
export function skyline(H, az) {
  const x = mod(az, 360) / 360 * H.N, i = Math.floor(x) % H.N, u = x - Math.floor(x);
  return H.ang[i] * (1 - u) + H.ang[(i + 1) % H.N] * u;
}
const column = (H, az) => Math.round(mod(az, 360) / 360 * H.N) % H.N;
// What stands on the skyline towards az.
export function facing(H, az) { const i = column(H, az); return { sea: !!H.sea[i], d: H.dist[i], height: H.height[i], alt: H.ang[i] }; }

// Every change of sign of f between a and b, to the second. `rises` is true when f becomes positive.
export function crossings(f, a, b, step) {
  const found = []; let v0 = f(a), t0 = a;
  while (t0 < b) {
    const t1 = Math.min(b, t0 + step), v1 = f(t1);
    if (v0 > 0 !== v1 > 0) {
      let x = t0, y = t1;
      while (y - x > 1000) { const m = (x + y) / 2; if (f(m) > 0 === v0 > 0) x = m; else y = m; }
      found.push({ t: y, rises: v1 > 0 });
    }
    v0 = v1; t0 = t1;
  }
  return found;
}

export function skyAt(lat, lon, H) {
  const pos = (body, ms) => position(body, ms, lat, lon, H ? H.eye : 0);
  // Degrees by which the clearest point of the disc stands above the skyline. Negative: hidden.
  function clear(body, ms) {
    const p = pos(body, ms);
    if (p.app - 1 > H.top) return p.app - H.top;
    if (p.app + 1 < H.low) return p.app - H.low;
    const ca = Math.cos(p.app * RAD); let m = -99;
    for (const [s, v] of LIMB) m = Math.max(m, p.app + p.r * v - skyline(H, p.az + p.r * s / ca));
    return m;
  }
  const flat = (body, ms) => { const p = pos(body, ms); return p.app + p.r; };
  const detail = (body, t) => { const p = pos(body, t); return { t, az: p.az, alt: p.app, ...pick(facing(H, p.az)) }; };
  const pick = ({ sea, d, height }) => ({ sea, d, height });

  // One day: first showing, last hiding, the same with a flat horizon, and what happens in between.
  function day(body, a, b, step) {
    const real = crossings(t => clear(body, t), a, b, step), level = crossings(t => flat(body, t), a, b, step);
    const up = real.filter(x => x.rises), down = real.filter(x => !x.rises);
    return { rise: up.length ? detail(body, up[0].t) : null, set: down.length ? detail(body, down.at(-1).t) : null,
      riseFlat: level.find(x => x.rises)?.t, setFlat: level.find(x => !x.rises)?.t,
      others: [...up.slice(1), ...down.slice(0, -1)].sort((x, y) => x.t - y.t) };
  }
  // Every showing and hiding between a and b, with what a photographer asks of each.
  function all(body, a, b, step) {
    return crossings(t => clear(body, t), a, b, step).map(x => ({ ...x, az: pos(body, x.t).az,
      sunAlt: body === 'sun' ? 0 : pos('sun', x.t).app, lit: body === 'sun' ? 1 : phase(x.t).frac }));
  }
  return { pos, clear, day, all };
}

// Dates from a to b, both included and evenly spread, never more than `most`: more lines than that are a blur.
export function spread(a, b, most) {
  const A = Date.parse(a + 'T00:00Z'), B = Date.parse(b + 'T00:00Z'), from = Math.min(A, B), n = Math.round(Math.abs(B - A) / 864e5), k = Math.min(most - 1, n);
  return Array.from({ length: k + 1 }, (_, i) => new Date(from + Math.round(k ? i * n / k : 0) * 864e5).toISOString().slice(0, 10));
}
// The stretches of the horizon, from the first bearing to the last clockwise, where it appears and where it hides.
// Around east and west, not as plain numbers: far north both can go past north.
export function spans(events) {
  const of = (rises, centre) => {
    const d = events.filter(x => x.rises === rises).map(x => angleDiff(x.az, centre)).filter(x => Math.abs(x) <= 100); if (!d.length) return null;
    const a = Math.min(...d), b = Math.max(...d); return { a: mod(centre + a, 360), b: mod(centre + b, 360), width: b - a };
  };
  return { rise: of(true, 90), set: of(false, 270) };
}
export const inSpan = (s, az, margin = 0) => !!s && mod(az - s.a + margin, 360) <= s.width + 2 * margin;

// The inverse search. From a list of events, those within `margin` degrees of az, grouped in passes
// (days in a row through the same spot) with the best centred one of each marked.
export function search(events, az, margin, full = false) {
  const pool = events.filter(x => !full || x.lit >= .9).map(x => ({ ...x, off: angleDiff(x.az, az) }));
  const closer = (a, b) => Math.abs(b.off) < Math.abs(a.off) ? b : a;
  const hits = pool.filter(x => Math.abs(x.off) <= margin), passes = [];
  let open = null;
  for (const x of hits) {
    if (!open || x.rises !== open.rises || x.t - open.last > 3 * 864e5) passes.push(open = { rises: x.rises, items: [] });
    open.last = x.t; open.items.push(x);
  }
  for (const p of passes) p.items.reduce(closer).best = true;
  return { hits, passes: passes.length, nearest: pool.length ? pool.reduce(closer) : null };
}
