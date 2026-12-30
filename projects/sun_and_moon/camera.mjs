// What a camera sees: a true perspective, unlike the drawn panorama, where a degree measures the same everywhere.
// Points are in pixels from the centre of the picture, with the horizon level: app.js turns the canvas by the roll.
const RAD = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n;

// Focal length in pixels of a w x h box that the picture covers. lens: degrees along the long side of the picture.
export function focal(W, h, width, height, lens) {
  const k = width && height ? Math.max(W / width, h / height) * Math.max(width, height) : Math.max(W, h);
  return k / 2 / Math.tan(lens / 2 * RAD);
}
// null for what is behind or too far to the side.
export function project(az, alt, view) {
  const a = (az - view.az) * RAD, b = alt * RAD, c = view.alt * RAD, level = Math.cos(b) * Math.cos(a), up = Math.sin(b);
  const depth = level * Math.cos(c) + up * Math.sin(c); if (depth < .12) return null;
  return [view.f * Math.cos(b) * Math.sin(a) / depth, -view.f * (up * Math.cos(c) - level * Math.sin(c)) / depth];
}
export function unproject(x, y, view) {
  const c = view.alt * RAD, u = -y / view.f, r = x / view.f, level = Math.cos(c) - u * Math.sin(c), up = Math.sin(c) + u * Math.cos(c);
  return { az: mod(view.az + Math.atan2(r, level) / RAD, 360), alt: Math.atan2(up, Math.hypot(r, level)) / RAD };
}
// From the screen, which may lean, to the level picture.
export const level = (x, y, roll) => { const c = Math.cos(roll * RAD), s = Math.sin(roll * RAD); return [x * c + y * s, y * c - x * s]; };
// The lens after the fingers go from one gap to another.
export const pinch = (lens, was, now) => Math.max(25, Math.min(130, 2 * Math.atan(Math.tan(lens / 2 * RAD) * was / now) / RAD));
// The hills that may be the one touched at p, likeliest first. The phone knows its tilt well and its compass badly, so the
// altitude counts more. Very near ones are left out: a position some metres off would move them several degrees.
const POINTED = ['peak', 'islet', 'lighthouse'];
export function candidates(names, p, most = 4) {
  const gap = n => Math.hypot((mod(n.az - p.az + 180, 360) - 180) / 3, n.alt - p.alt);
  return names.filter(n => POINTED.includes(n.kind) && n.d >= 500 && Math.abs(mod(n.az - p.az + 180, 360) - 180) < 40 && Math.abs(n.alt - p.alt) < 5).sort((a, b) => gap(a) - gap(b)).slice(0, most);
}
// How much the view must turn (az, alt) for something in the sky to fall on the point where it is seen.
export function snap(x, y, view, az, alt) {
  const v = { ...view };
  for (let k = 0; k < 8; k++) { const p = unproject(x, y, v); v.az += mod(az - p.az + 180, 360) - 180; v.alt = Math.max(-89, Math.min(89, v.alt + alt - p.alt)); }
  return { az: v.az - view.az, alt: v.alt - view.alt };
}
