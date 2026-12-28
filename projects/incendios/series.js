// The drawings of the Series view, as markup: the big chart and the small one of each row. What to draw comes from app.js.
import { trend, ticks } from './core.mjs?v=0.6.0';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// lines: [{ name, values, whole, none, notes, slot }]; a note on a year means its figure is provisional. One line: a bar per year and its trend. Several: only the trends, or they cannot be read.
// Returns the markup and `yearAt(x)`, so the page can answer the pointer.
export function chart({ lines, W, H, first, year, compare, format, label }) {
  const YEARS = lines[0].values.length, narrow = W < 520, left = 56, right = compare ? (narrow ? 84 : 128) : 8, top = 10, foot = 20;
  const trends = lines.map(l => trend(l.values, l.whole)), high = Math.max(...(compare ? trends.flat().filter(v => v !== null) : lines[0].values), 0);
  const axis = ticks(high), roof = axis.at(-1), step = (W - left - right) / YEARS;
  const x = j => left + (j + .5) * step, y = v => top + (H - top - foot) * (1 - v / roof), out = [];
  out.push(`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="application" aria-label="${esc(label)}">`);
  for (const v of axis) out.push(`<line class="rule" x1="${left}" x2="${W - right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${left - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(format(v))}</text>`);
  for (let j = 0; j < YEARS; j++) if ((first + j) % 10 === 0) out.push(`<text x="${x(j).toFixed(1)}" y="${H - 4}" text-anchor="middle">${first + j}</text>`);
  if (year !== null) out.push(`<rect class="chosen" x="${(left + year * step).toFixed(1)}" y="${top}" width="${step.toFixed(1)}" height="${H - top - foot}"/>`);
  if (!compare) lines[0].values.forEach((v, j) => {
    const l = lines[0], at = `x="${(left + j * step + 1).toFixed(1)}" width="${Math.max(1, step - 2).toFixed(1)}"`;
    if (l.none[j]) out.push(`<rect class="void" ${at} y="${top}" height="${H - top - foot}"/>`);
    else out.push(`<rect class="bar${l.notes[j] ? ' draft' : l.whole[j] ? '' : ' part'}${j === year ? ' now' : ''}" ${at} y="${y(v).toFixed(1)}" height="${(y(0) - y(v)).toFixed(1)}"/>`);
  });
  const ends = [];
  trends.forEach((points, k) => {
    let path = '', last = null;
    points.forEach((v, j) => { if (v === null) return; path += `${j && points[j - 1] !== null ? 'L' : 'M'}${x(j).toFixed(1)} ${y(v).toFixed(1)}`; last = j; });
    if (!path) return;
    out.push(`<path class="trend ${compare ? `s${lines[k].slot}` : ''}" d="${path}"/>`);
    if (compare) ends.push({ x: x(last), y: y(points[last]), at: y(points[last]), k });
  });
  // The names go beside the end of each line, pushed apart when they would touch.
  ends.sort((a, b) => a.at - b.at);
  ends.forEach((e, i) => { if (i) e.at = Math.max(e.at, ends[i - 1].at + 14); });
  const over = ends.length ? ends.at(-1).at - (H - foot) : 0;
  if (over > 0) for (let i = ends.length - 1, floor = H - foot; i >= 0; i--) { ends[i].at = Math.min(ends[i].at, floor); floor = ends[i].at - 14; }
  const room = Math.floor((right + 4 * step - 14) / 6.3);
  for (const e of ends) {
    const name = lines[e.k].name;
    out.push(`<circle class="s${lines[e.k].slot} end" cx="${e.x.toFixed(1)}" cy="${e.y.toFixed(1)}" r="4"/><text class="name" x="${(e.x + 9).toFixed(1)}" y="${(e.at + 4).toFixed(1)}">${esc(name.length > room ? `${name.slice(0, room - 1)}…` : name)}</text>`);
  }
  out.push(`<line class="cross" y1="${top}" y2="${H - foot}" visibility="hidden"/></svg>`);
  return { html: out.join(''), trends, x, yearAt: px => { const j = Math.floor((px - left) / step); return j >= 0 && j < YEARS ? j : null; } };
}

// The small one: a bar per year, on its own scale, so the shape can be read even where little burns.
export function spark({ values, whole, none, notes = [] }, year) {
  const high = Math.max(...values, 1e-12);
  return `<svg class="spark" viewBox="0 0 ${values.length} 24" preserveAspectRatio="none" aria-hidden="true">${Array.from(values, (v, j) => none[j] ? `<rect class="void" x="${j}" width="1" y="0" height="24"/>`
    : `<rect class="bar${notes[j] ? ' draft' : whole[j] ? '' : ' part'}${j === year ? ' now' : ''}" x="${j + .1}" width=".8" y="${(24 - v / high * 24).toFixed(2)}" height="${(v / high * 24).toFixed(2)}"/>`).join('')}</svg>`;
}
