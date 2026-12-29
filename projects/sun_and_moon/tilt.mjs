// Where the back of the phone points, from its orientation sensors. Pure maths: app.js listens and draws.
const RAD = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n, diff = (a, b) => mod(a - b + 180, 360) - 180;

// alpha, beta, gamma as in the W3C DeviceOrientation spec (Z-X'-Y''), alpha counted from north.
// lean: how far the phone is turned on its own plane, 0 upright, 90 with its top to the left. firm: 0 lying flat, 1 upright.
export function direction(alpha, beta, gamma) {
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
  const east = -(ca * sg + sa * sb * cg), north = -(sa * sg - ca * sb * cg), up = -cb * cg, x = -cb * sg, y = sb;
  return { az: mod(Math.atan2(east, north) / RAD, 360), alt: Math.asin(Math.max(-1, Math.min(1, up))) / RAD, lean: Math.atan2(x, y) / RAD, firm: Math.hypot(x, y) };
}

// iPhones give an alpha that starts anywhere, and the compass apart: the heading of the phone's top edge, which
// means nothing once that edge points at the sky. So the compass is only read with the phone tilted, and alpha carries it.
export function compass() {
  let turn = null, sure = false;
  return (alpha, beta, gamma, heading, accuracy = 0) => {
    if (heading == null) return alpha;
    if (accuracy >= 0) {
      const good = beta > -20 && beta < 55 && Math.abs(gamma) < 35, now = mod(-heading - alpha, 360);
      if (turn === null || (good && !sure)) turn = now; else if (good) turn = mod(turn + .05 * diff(now, turn), 360);
      sure ||= good;
    }
    return mod(alpha + (turn ?? 0), 360);
  };
}

// Steady when the hand is still, quick when it moves.
export function follow(from, to) {
  if (!from) return { az: to.az, alt: to.alt };
  const da = diff(to.az, from.az), dh = to.alt - from.alt, k = Math.min(1, .1 + Math.hypot(da, dh) / 12);
  return { az: mod(from.az + da * k, 360), alt: from.alt + dh * k };
}

// Quarter turn the page needs to look straight: 0, 90 or -90. It changes only when the phone is well past the middle.
export function quarter(lean, firm, screenAngle, was) {
  const off = diff(lean, screenAngle); if (firm < .5 || Math.abs(diff(off, was)) < 60) return was;
  return Math.abs(off) < 45 ? 0 : Math.abs(off) > 135 ? was : off > 0 ? 90 : -90;
}
