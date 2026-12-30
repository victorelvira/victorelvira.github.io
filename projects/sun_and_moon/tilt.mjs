// Where the back of the phone points, from its orientation sensors. Pure maths: app.js listens and draws.
const RAD = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n, diff = (a, b) => mod(a - b + 180, 360) - 180;

// alpha, beta, gamma as in the W3C DeviceOrientation spec (Z-X'-Y''), alpha counted from north.
// lean: how far the phone is turned on its own plane, 0 upright, 90 with its top to the left. firm: 0 lying flat, 1 upright.
export function direction(alpha, beta, gamma) {
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
  const east = -(ca * sg + sa * sb * cg), north = -(sa * sg - ca * sb * cg), up = -cb * cg, x = -cb * sg, y = sb;
  return { az: mod(Math.atan2(east, north) / RAD, 360), alt: Math.asin(Math.max(-1, Math.min(1, up))) / RAD, lean: Math.atan2(x, y) / RAD, firm: Math.hypot(x, y) };
}

// iPhones give an alpha that starts anywhere, and the compass apart: the heading of the phone's top edge, which means
// nothing when that edge points at the sky. So the compass is only read with the phone tilted, and alpha carries it.
// north.sure: a good reading has arrived. north.held: the reader has matched it by eye, and the compass no longer moves it.
export function compass() {
  let turn = null, n = 0, best = Infinity;
  const north = (alpha, beta, gamma, heading, accuracy = 0) => {
    if (heading == null) { north.sure = true; return alpha; }
    if (accuracy >= 0 && !north.held) {
      const top = mod(-alpha, 360), flat = beta > -20 && beta < 55 && Math.abs(gamma) < 35;
      // Nearly upright, the top edge still leans to where the camera looks: good while both say the same.
      const steep = beta >= 55 && beta < 80 && Math.abs(diff(direction(alpha, beta, gamma).az, top)) < 12;
      const now = mod(-heading - alpha, 360);
      if ((flat || steep) && accuracy <= best * 1.5 + 5) {
        best = north.error = Math.min(best, accuracy); n++;
        turn = turn === null || !north.sure ? now : mod(turn + diff(now, turn) * Math.max(.02, 1 / n), 360); north.sure = true;
      } else if (turn === null) turn = now;
    }
    return mod(alpha + (turn ?? 0), 360);
  };
  north.sure = north.held = false; return north;
}

// Steady when the hand is still, quick when it moves.
export function follow(from, to, least = .1) {
  if (!from) return { az: to.az, alt: to.alt };
  const da = diff(to.az, from.az), dh = to.alt - from.alt, k = Math.min(1, least + Math.hypot(da, dh) / 12);
  return { az: mod(from.az + da * k, 360), alt: from.alt + dh * k };
}

// Quarter turn the page needs to look straight: 0, 90 or -90. It changes only when the phone is well past the middle.
export function quarter(lean, firm, screenAngle, was) {
  const off = diff(lean, screenAngle); if (firm < .5 || Math.abs(diff(off, was)) < 60) return was;
  return Math.abs(off) < 45 ? 0 : Math.abs(off) > 135 ? was : off > 0 ? 90 : -90;
}
