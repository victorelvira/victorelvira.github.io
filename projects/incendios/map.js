// The map: province outlines and one circle per place, its area the hectares (or the fires). No tiles, no library.
const FLAT = Math.cos(40 * Math.PI / 180);
// The Canary Islands move next to the south-west coast, inside a box, as on any Spanish map.
const move = (lon, lat) => lat < 30 ? [lon + 7.7, lat + 6.3] : [lon, lat];
const flat = (lon, lat) => { const [x, y] = move(lon, lat); return [x * FLAT, -y]; };

export function createMap(canvas, shapes, places, codes) {
  const outlines = codes.map(code => (shapes[code] || []).map(ring => ring.map(p => flat(p[0], p[1]))));
  const boxes = outlines.map(rings => rings.reduce((b, ring) => ring.reduce((c, [x, y]) => [Math.min(c[0], x), Math.min(c[1], y), Math.max(c[2], x), Math.max(c[3], y)], b), [1e9, 1e9, -1e9, -1e9]));
  const spots = places.map(p => p[3] === null ? null : flat(p[4], p[3]));
  let circles = [], view = null, drawn = null;

  function draw(options) {
    drawn = options;
    const { byPlace, measure, provinces, chosen, hot } = options;
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
    if (!W || !H) return null;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const css = getComputedStyle(canvas), colour = name => css.getPropertyValue(name).trim();
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const wanted = provinces ? [...provinces] : codes.map((_, i) => i);
    const box = wanted.reduce((b, i) => [Math.min(b[0], boxes[i][0]), Math.min(b[1], boxes[i][1]), Math.max(b[2], boxes[i][2]), Math.max(b[3], boxes[i][3])], [1e9, 1e9, -1e9, -1e9]);
    const pad = 14, k = Math.min((W - 2 * pad) / (box[2] - box[0]), (H - 2 * pad) / (box[3] - box[1]));
    const ox = (W - k * (box[0] + box[2])) / 2, oy = (H - k * (box[1] + box[3])) / 2;
    view = { x: x => x * k + ox, y: y => y * k + oy };
    c.lineWidth = 1; c.lineJoin = 'round';
    outlines.forEach((rings, i) => {
      c.beginPath();
      for (const ring of rings) { ring.forEach(([x, y], j) => c[j ? 'lineTo' : 'moveTo'](view.x(x), view.y(y))); c.closePath(); }
      c.fillStyle = colour(!provinces || provinces.has(i) ? '--land' : '--land-off'); c.fill('evenodd');
      c.strokeStyle = colour('--border'); c.stroke();
    });
    if (!provinces) {
      const [x0, y0] = flat(-18.4, 29.6), [x1, y1] = flat(-13.1, 27.4);
      c.strokeStyle = colour('--border'); c.strokeRect(view.x(x0), view.y(y0), view.x(x1) - view.x(x0), view.y(y1) - view.y(y0));
    }
    const most = Math.max(0, ...[...byPlace.values()].map(v => v[measure])), R = Math.min(W, H) * (provinces ? .09 : byPlace.size > 2000 ? .045 : .065);
    circles = [];
    for (const [id, v] of byPlace) if (spots[id]) circles.push({ id, x: view.x(spots[id][0]), y: view.y(spots[id][1]), r: Math.max(1.1, R * Math.sqrt(v[measure] / most)), v });
    circles.sort((a, b) => b.r - a.r);
    for (const o of circles) {
      const own = places[o.id][0] < 2;                   // a hollow circle: only the province is known
      c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7);
      if (own) { c.globalAlpha = .55; c.fillStyle = colour('--fire'); c.fill(); c.globalAlpha = 1; }
      if (o.r > 3 || !own) { c.lineWidth = own ? .8 : 1.6; c.strokeStyle = colour('--fire-edge'); c.stroke(); }
      if (o.id === hot || o.id === chosen) { c.lineWidth = 2.5; c.strokeStyle = colour('--ink'); c.stroke(); }
    }
    return circles[0] || null;
  }
  // The smallest circle under the pointer wins: a big one must not cover the villages inside it.
  function at(x, y, slack = 4) {
    let best = null;
    for (const o of circles) { const d = Math.hypot(o.x - x, o.y - y); if (d <= o.r + slack && (!best || o.r < best.r || d < best.d && o.r === best.r)) best = { ...o, d }; }
    return best;
  }
  return { draw, at, again: extra => drawn && draw({ ...drawn, ...extra }) };
}
