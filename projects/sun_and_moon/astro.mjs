// Apparent position of the sun and the moon seen from a point on the Earth. Pure, no dependencies.
// Algorithms: Jean Meeus, "Astronomical Algorithms", chapters 22, 25 and 47 (shortened series).
// Checked against JPL Horizons: scripts/check_horizons.mjs downloads, scripts/astro.test.mjs compares.
export const RAD = Math.PI / 180, AU = 149597870.7, RE = 6378.137, FL = 1 / 298.257223563;
const DELTA_T = 69.2; // seconds between terrestrial time and UTC, good for these years
const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD);
export const mod = (a, n) => ((a % n) + n) % n;

// D, M, M', F, sine of longitude (1e-6 degrees), cosine of distance (1e-3 km)
const LR = [
  [0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],
  [0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],
  [2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],
  [2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],
  [0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],
  [0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],
  [4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],[2,1,0,0,-6766,30824],
  [1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],
  [2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],
  [0,1,-2,0,-2689,-7003],[2,-1,-2,0,2390,10056],[1,0,1,0,-2348,6322],
  [2,-2,0,0,2236,-9884]];
// D, M, M', F, sine of latitude (1e-6 degrees)
const B = [
  [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],
  [2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],
  [2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],
  [2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],
  [2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794],
  [0,0,0,3,-1749],[0,1,-1,1,-1565]];

function base(ms) {
  const jd = ms / 86400000 + 2440587.5;
  const T = (jd + DELTA_T / 86400 - 2451545) / 36525;
  const om = 125.04452 - 1934.136261 * T, L = 280.4665 + 36000.7698 * T, Lm = 218.3165 + 481267.8813 * T;
  const dpsi = (-17.20 * sin(om) - 1.32 * sin(2 * L) - 0.23 * sin(2 * Lm) + 0.21 * sin(2 * om)) / 3600;
  const deps = (9.20 * cos(om) + 0.57 * cos(2 * L) + 0.10 * cos(2 * Lm) - 0.09 * cos(2 * om)) / 3600;
  const eps = 23.4392911 - 0.0130042 * T + deps;
  const gst = mod(280.46061837 + 360.98564736629 * (jd - 2451545) + dpsi * cos(eps), 360);
  return { T, dpsi, eps, gst };
}

function sunEcl({ T, dpsi }) {
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const e = 0.016708634 - 0.000042037 * T;
  const C = (1.914602 - 0.004817 * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const R = 1.000001018 * (1 - e * e) / (1 + e * cos(M + C));
  return { lon: L0 + C - 20.4898 / 3600 / R + dpsi, lat: 0, dist: R * AU, radius: 696000 };
}

function moonEcl({ T, dpsi }) {
  const T2 = T * T;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T2;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T2;
  const F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T2;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  let sl = 0, sr = 0, sb = 0;
  for (const t of LR) {
    const a = t[0] * D + t[1] * M + t[2] * Mp + t[3] * F, k = E ** Math.abs(t[1]);
    sl += t[4] * k * sin(a); sr += t[5] * k * cos(a);
  }
  for (const t of B) sb += t[4] * E ** Math.abs(t[1]) * sin(t[0] * D + t[1] * M + t[2] * Mp + t[3] * F);
  const A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.29 * T, A3 = 313.45 + 481266.484 * T;
  sl += 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2);
  sb += -2235 * sin(Lp) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(Lp - Mp) - 115 * sin(Lp + Mp);
  return { lon: Lp + sl / 1e6 + dpsi, lat: sb / 1e6, dist: 385000.56 + sr / 1000, radius: 1737.4 };
}

// Refraction in degrees for a geometric altitude, at standard pressure and temperature.
export function refraction(h) {
  const x = Math.max(h, -1);
  const r = 1.02 / Math.tan((x + 10.3 / (x + 5.11)) * RAD) / 60;
  return h < -1 ? r * Math.max(0, 1 - (-1 - h) / 4) : r;
}

// body: 'sun' or 'moon'. Returns az (from north towards east), alt (geometric), app (altitude with
// refraction) and r (apparent radius), all in degrees.
export function position(body, ms, lat, lon, altM) {
  const b = base(ms), p = body === 'sun' ? sunEcl(b) : moonEcl(b);
  const cb = cos(p.lat), xe = cb * cos(p.lon), ye = cb * sin(p.lon), ze = sin(p.lat);
  const ce = cos(b.eps), se = sin(b.eps);
  const lst = b.gst + lon, sf = sin(lat), cf = cos(lat);
  const N = RE / Math.sqrt(1 - FL * (2 - FL) * sf * sf), hk = (altM || 0) / 1000;
  const rc = (N + hk) * cf, rs = (N * (1 - FL) ** 2 + hk) * sf;
  const x = p.dist * xe - rc * cos(lst);
  const y = p.dist * (ye * ce - ze * se) - rc * sin(lst);
  const z = p.dist * (ye * se + ze * ce) - rs;
  const xm = x * cos(lst) + y * sin(lst), east = -x * sin(lst) + y * cos(lst);
  const north = -xm * sf + z * cf, up = xm * cf + z * sf;
  const d = Math.hypot(x, y, z), alt = Math.asin(up / d) / RAD;
  return { az: mod(Math.atan2(east, north) / RAD, 360), alt, app: alt + refraction(alt), r: Math.asin(p.radius / d) / RAD, dist: d };
}

// Lit fraction, and the elongation: under 180 the moon is waxing.
export function phase(ms) {
  const b = base(ms), s = sunEcl(b), m = moonEcl(b);
  const e = mod(m.lon - s.lon, 360);
  return { frac: (1 - cos(e) * cos(m.lat)) / 2, elong: e };
}
