// The sun through a window. Pure maths: house.js asks and draws. Metres and degrees.
import { mod, RAD } from './astro.mjs?v=0.12.0';

const diff = (a, b) => mod(a - b + 180, 360) - 180;
export const WALL = .25, GAP = .2;      // how thick the wall is, and how far over the window the eave or balcony sits

// What part of the window the sun crosses, 0 to 1. win: { w, h, sill, over }; off: the sun's bearing from the front of
// the wall, positive to the right looking out. The wall's own thickness shades it from the side and from above.
export function beam(win, off, alt) {
  if (Math.abs(off) >= 89.5 || alt <= 0) return null;
  const down = Math.tan(alt * RAD) / Math.cos(off * RAD), side = WALL * Math.tan(Math.abs(off) * RAD), top = Math.max(WALL * down, win.over ? win.over * down - GAP : 0);
  return { down, side, top, part: Math.max(0, 1 - side / win.w) * Math.max(0, 1 - top / win.h) };
}
// The patch of sun on the floor, as four corners [x, y]: x to the right looking out from the middle of the window, y into the room.
export function patch(win, off, alt) {
  const b = beam(win, off, alt); if (!b || !b.part) return null;
  const t = Math.tan(off * RAD), xa = -win.w / 2 + (off < 0 ? b.side : 0), xb = win.w / 2 - (off > 0 ? b.side : 0), y0 = win.sill / b.down, y1 = (win.sill + win.h - b.top) / b.down;
  return [[xa - y0 * t, y0], [xb - y0 * t, y0], [xb - y1 * t, y1], [xa - y1 * t, y1]];
}

// The skyline seen from the window, every half degree from 90 to the left to 90 to the right.
// far(az): the skyline beyond 40 m. height(east, north): what stands that many metres away, for the house across the street.
// What is less than 6 m in front of the wall is not read: with a height every 5 m, it would be the house itself.
export function outlook(wall, eye, far, height) {
  const out = new Float32Array(361);
  for (let i = 0; i <= 360; i++) {
    const off = i / 2 - 90, az = wall + off, s = Math.sin(az * RAD), c = Math.cos(az * RAD), front = Math.cos(off * RAD); let a = far(mod(az, 360));
    for (let d = 8; d < 44; d += 2) if (d * front >= 6) a = Math.max(a, Math.atan((height(s * d, c * d) - eye) / d) / RAD);
    out[i] = a;
  }
  return out;
}
export const NIGHT = 0, AWAY = 1, HIDDEN = 2, SUN = 10;       // SUN + the part of the window it crosses, in hundredths
export function state(view, win, wall, az, alt) {
  if (alt <= -.27) return NIGHT; const off = diff(az, wall), b = beam(win, off, alt); if (!b || b.part < .05) return AWAY;
  const x = (off + 90) * 2, i = Math.floor(x), u = x - i; return alt < view[i] * (1 - u) + view[Math.min(360, i + 1)] * u ? HIDDEN : SUN + Math.round(b.part * 100);
}
