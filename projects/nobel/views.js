// Three more ways to see the same list: the prizes year by year, the journeys between countries, and
// the countries and centres on one time line. They draw what app.js hands them, already filtered.
import { t } from './i18n.js?v=0.5.0';
import { ctx, say, paint } from './plots.js?v=0.5.0';

const FIRST = 1901, esc = s => ctx.esc(s), box = view => document.getElementById(`view-${view}`);
const LAST = () => Math.max(...ctx.items.flatMap(it => it.prizes.map(p => p.y)));
const empty = () => `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`;
const ways = (label, now, all) => `<div class="measure" role="group" aria-label="${label}"><span>${label}</span>${all.map(([key, name]) => `<button type="button" data-by="${key}" aria-pressed="${key === now}">${name}</button>`).join('')}</div>`;
const last = it => it.last || ctx.name(it.id);

// What the open card is about wears a ring in every view.
let selected = null, scrolled = false;
export function markViews(id = selected) {
  const fresh = id !== selected;
  selected = id;
  for (const el of document.querySelectorAll('#view-years .won, #view-journeys g[data-id], #view-places .row')) {
    const own = el.dataset.id || el.dataset.of;
    el.classList.toggle('sel', !!id && (own === id || !!ctx.byId.get(id)?.won.includes(own)));
  }
  if (fresh || !scrolled) {                      // a card opened from elsewhere: bring its row into sight
    const el = document.querySelector('.view:not([hidden]) :is(.won, .row).sel'), view = el?.closest('.view');
    if (el) { const a = el.getBoundingClientRect(), b = view.getBoundingClientRect(); if (a.top < b.top + 40 || a.bottom > b.bottom) el.scrollIntoView({ block: 'center' }); scrolled = true; }
  }
}

// --- year by year: a row per year, a column per prize ----------------------------
let byPrize = null;
export function renderYears(list, state) {
  if (!byPrize) {
    byPrize = new Map();
    for (const it of ctx.items) for (const id of it.won) byPrize.set(id, [...(byPrize.get(id) || []), it]);
  }
  const passes = new Set(list.map(it => it.id)), r = state.f.year, picked = state.f.group;
  const inside = (g, y) => (!picked.size || picked.has(g)) && (r.min == null || y >= r.min) && (r.max == null || y <= r.max);
  paint(box('years'), width => {
    const cells = new Map();
    for (const it of list) for (const p of it.prizes) if (inside(p.g, p.y)) cells.set(`prize-${p.g}-${p.y}`, p);
    if (!cells.size) return empty();
    const groups = ctx.groups.filter(g => [...cells.values()].some(p => p.g === g)), whole = list.length === ctx.total();
    const start = new Map(groups.map(g => [g, Math.min(...Object.keys(ctx.prizes).filter(key => key.startsWith(`${g}-`)).map(key => Number(key.slice(-4))))]));
    const named = (width - 46) / groups.length >= 128, years = [];
    for (let y = LAST(); y >= FIRST; y--) if (whole || groups.some(g => cells.has(`prize-${g}-${y}`))) years.push(y);
    const decades = [...new Set(years.map(y => Math.floor(y / 10) * 10))];
    const cell = (g, y) => {
      const id = `prize-${g}-${y}`, them = byPrize.get(id);
      if (!them) return `<span class="none">${!whole || y < start.get(g) ? '' : `<abbr title="${t('Not awarded')}">–</abbr>`}</span>`;
      if (!cells.has(id)) return '<span class="none"></span>';
      const full = `${ctx.groupName(g)} ${y}: ${them.map(it => ctx.name(it.id)).join(', ')}`;
      return `<button type="button" class="won" data-id="${id}" title="${esc(full)}" aria-label="${esc(full)}">${them.map(it =>
        `<span class="${passes.has(it.id) ? '' : 'out'} ${ctx.markOf(it)}"><i style="background:${ctx.color({ group: g })}"></i>${named ? esc(last(it)) : ''}</span>`).join('')}</button>`;
    };
    let decade = null;
    return `<p class="aside">${t('Each box is a prize: touch it to see who won and why. A dash: not awarded that year.')}${whole ? '' : ` ${t('Faded: shared the prize but is outside the filters.')}`}</p>
      ${decades.length > 2 ? `<div class="jump" role="group" aria-label="${t('Go to a decade')}">${decades.map(d => `<button type="button" data-jump="${d}">${d}</button>`).join('')}</div>` : ''}
      <div class="calendar${named ? '' : ' tight'}" style="grid-template-columns:42px repeat(${groups.length}, minmax(0, 1fr))">
        <b class="head"></b>${groups.map(g => `<b class="head"><i style="background:${ctx.color({ group: g })}"></i><span>${esc(ctx.groupName(g))}</span></b>`).join('')}
        ${years.map(y => { const d = Math.floor(y / 10) * 10, first = d !== decade; decade = d;
          return `<b class="y${first ? ' first' : ''}"${first ? ` data-decade="${d}"` : ''}>${y}</b>${groups.map(g => cell(g, y)).join('')}`; }).join('')}
      </div>`;
  });
  markViews();
}
document.addEventListener('click', e => {
  const jump = e.target.closest('[data-jump]'), more = e.target.closest('[data-more-places]');
  if (jump) { const view = box('years'), row = view.querySelector(`[data-decade="${jump.dataset.jump}"]`); view.scrollTop += row.getBoundingClientRect().top - view.getBoundingClientRect().top - view.querySelector('.head').offsetHeight; }
  if (more) { places += 30; again(); }
});

// --- countries and centres: a row each, a square per person on the year of the prize -----
let places = 20, again = () => {};
export function renderPlaces(list, by) {
  again = () => renderPlaces(list, by);
  paint(box('places'), width => {
    const pick = ways(t('Group by'), by, [['work', t('Workplace at the prize')], ['studied', t('University where they studied')], ['then_in', t('Country at the prize')], ['born_in', t('Country of birth')]]);
    const rows = new Map();
    for (const it of list) for (const id of it[by] || []) rows.set(id, [...(rows.get(id) || []), it]);
    const known = list.filter(it => it[by]?.length).length;
    if (!known) return `${pick}<p class="empty">${t('No place on record in this selection.')}</p>`;
    const all = [...rows].sort((a, b) => b[1].length - a[1].length || ctx.name(a[0]).localeCompare(ctx.name(b[0]))), some = all.slice(0, places);
    const NAME = width > 700 ? 250 : 0, W = width - NAME - (NAME ? 12 : 0), end = LAST(), span = Math.max(1, Math.ceil(6 / (W / (end - FIRST + 1))));
    const slots = Math.ceil((end - FIRST + 1) / span), step = W / slots, slot = it => Math.floor((it.year - FIRST) / span);
    const stacks = some.map(([, them]) => { const s = new Map(); for (const it of [...them].sort((a, b) => ctx.groups.indexOf(a.group) - ctx.groups.indexOf(b.group))) s.set(slot(it), [...(s.get(slot(it)) || []), it]); return s; });
    const most = Math.max(...stacks.flatMap(s => [...s.values()].map(x => x.length))), unit = Math.max(3, Math.min(7, 110 / most));
    const x = y => (y - FIRST) / span * step, ticks = [1925, 1950, 1975, 2000, 2025];
    const axis = `<svg width="${W}" height="16">${ticks.map(y => `<text class="axis" x="${x(y)}" y="12" text-anchor="${x(y) > W - 20 ? 'end' : 'middle'}">${y}</text>`).join('')}</svg>`;
    return `${pick}      <div class="rows${NAME ? '' : ' stacked'}"><div class="row top"><span></span>${axis}</div>
      ${some.map(([id, them], i) => { const H = Math.max(18, Math.max(...[...stacks[i].values()].map(s => s.length)) * unit + 2);
        return `<div class="row" data-of="${esc(id)}"><button type="button" data-id="${esc(id)}" title="${esc(ctx.name(id))}"><span>${esc(ctx.name(id))}</span><b>${them.length}</b></button>
          <svg width="${W}" height="${H}" role="img" aria-label="${esc(`${ctx.name(id)}: ${them.length}`)}">${ticks.map(y => `<line class="grid" x1="${x(y).toFixed(1)}" x2="${x(y).toFixed(1)}" y1="0" y2="${H}"/>`).join('')}${[...stacks[i]].map(([at, s]) => s.map((it, k) =>
            `<rect data-who="${esc(it.id)}" x="${(at * step + 0.5).toFixed(1)}" y="${(H - (k + 1) * unit).toFixed(1)}" width="${Math.max(2, step - 1).toFixed(1)}" height="${(unit - 0.7).toFixed(1)}" style="fill:${ctx.color(it)}"/>`).join('')).join('')}</svg></div>`; }).join('')}</div>
      ${all.length > some.length ? `<p class="aside after"><button type="button" class="more-families" data-more-places>${t('Show more')}</button> ${some.length} / ${all.length}</p>` : ''}
      <p class="aside after">${say('Each square is a laureate, on the year of the first prize. {n} different places; it is on record for {a} of {b}.', { n: all.length, a: known, b: list.length })} ${t('Someone with two places counts in both.')}${span > 1 ? ` ${say('Each column groups {n} years.', { n: span })}` : ''}</p>`;
  });
  markViews();
}

// --- the journeys: country of birth on the left, country at the prize on the right ----
export function renderJourneys(list, by) {
  const people = list.filter(it => it.flow), away = people.filter(it => it.birth_country !== it.flow[0].split('>')[1]).length;
  paint(box('journeys'), width => {
    const pick = ways(t('See'), by, [['flows', t('From and to')], ['left', t('Who left')], ['came', t('Who came')]]);
    if (!people.length) return `${pick}<p class="empty">${t('No journeys on record in this selection.')}</p>`;
    const head = `${pick}<p class="aside"><b>${say('{a} of {b} won while living or working outside their country of birth ({p} %).', { a: away, b: people.length, p: Math.round(100 * away / people.length) }).replace(/(\d) %/g, '$1\u00a0%')}</b></p>`;
    const foot = `<p class="aside after">${t('Countries with their borders of today. In sciences and economics it is the country of the workplace; in Literature and Peace, the residence. Organisations and people with no country on record are left out.')}</p>`;
    return head + (by === 'flows' ? flows(people, Math.min(width, 1100)) : balance(people, by)) + foot;
  });
  markViews();
}
const ends = it => it.flow[0].slice(5).split('>'), land = c => ctx.name(`country-${c}`);

function flows(people, W) {
  const top = W > 700 ? 14 : 9, side = i => { const n = new Map(); for (const it of people) n.set(ends(it)[i], (n.get(ends(it)[i]) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
  const keep = [0, 1].map(i => side(i).slice(0, top).map(([c]) => c)), REST = '';
  const pairs = new Map();
  for (const it of people) { const key = ends(it).map((c, i) => keep[i].includes(c) ? c : REST).join('>'); pairs.set(key, (pairs.get(key) || 0) + 1); }
  const H = Math.max(410, Math.min(620, box('journeys').clientHeight - 112)), GAP = 9, LABEL = W > 700 ? 170 : 106, BAR = 9, nodes = [0, 1].map(i => {
    const names = [...keep[i], ...(side(i).length > top ? [REST] : [])], size = c => [...pairs].filter(([key]) => key.split('>')[i] === c).reduce((sum, [, n]) => sum + n, 0);
    return names.map(c => ({ c, n: size(c), at: 0 }));
  });
  const scale = Math.min(...nodes.map(side => (H - 22 - GAP * (side.length - 1)) / people.length));
  const place = side => { let y = 20; for (const node of side) { node.y = y; node.h = Math.max(1, node.n * scale); y += Math.max(node.h, 5) + GAP; } return y; };
  const tall = Math.max(...nodes.map(place)), xs = [LABEL, W - LABEL - BAR];
  let ribbons = '', order = (i, c) => nodes[i].findIndex(node => node.c === c);
  const drawn = [...pairs].map(([key, n]) => [...key.split('>'), n]).sort((a, b) => order(0, a[0]) - order(0, b[0]) || order(1, a[1]) - order(1, b[1]));
  const into = [...drawn].sort((a, b) => order(1, a[1]) - order(1, b[1]) || order(0, a[0]) - order(0, b[0])), landing = new Map();
  for (const row of into) { const node = nodes[1][order(1, row[1])]; landing.set(row, node.y + node.at); node.at += row[2] * scale; }
  for (const row of drawn) {
    const [a, b, n] = row, from = nodes[0][order(0, a)], y1 = from.y + from.at, y2 = landing.get(row), h = n * scale, x1 = xs[0] + BAR + 1, x2 = xs[1] - 1, mid = (x1 + x2) / 2;
    from.at += h;
    const text = `${a ? land(a) : t('Other countries')} → ${b ? land(b) : t('Other countries')}: ${n}`, link = a && b ? ` data-id="${esc(`flow-${a}>${b}`)}" tabindex="0" role="button"` : '';
    ribbons += `<g class="ribbon${a && a === b ? ' home' : ''}" data-a="${esc(a)}" data-b="${esc(b)}"${link} aria-label="${esc(text)}"><title>${esc(text)}</title><path d="M${x1} ${y1.toFixed(1)}C${mid} ${y1.toFixed(1)} ${mid} ${y2.toFixed(1)} ${x2} ${y2.toFixed(1)}V${(y2 + h).toFixed(1)}C${mid} ${(y2 + h).toFixed(1)} ${mid} ${(y1 + h).toFixed(1)} ${x1} ${(y1 + h).toFixed(1)}Z"/></g>`;
  }
  const side_ = nodes.map((side, i) => side.map(({ c, n, y, h }) => `<g class="end" data-side="${i ? 'b' : 'a'}" data-c="${esc(c)}"${c ? ` data-id="${esc(`country-${c}`)}" tabindex="0" role="button"` : ''}><rect class="hit" x="${i ? xs[1] : 0}" y="${y - 4}" width="${LABEL + BAR}" height="${Math.max(h, 5) + GAP - 1}"/><rect class="bar-end" x="${xs[i]}" y="${y.toFixed(1)}" width="${BAR}" height="${h.toFixed(1)}" rx="1.500"/>
    <text x="${i ? xs[1] + BAR + 6 : xs[0] - 6}" y="${(y + Math.max(h, 5) / 2 + 4).toFixed(1)}" text-anchor="${i ? 'start' : 'end'}">${esc(short(c ? land(c) : t('Other countries'), W > 700 ? 20 : 11))} <tspan>${n}</tspan></text></g>`).join('')).join('');
  return `<svg class="flow" width="${W}" height="${Math.ceil(tall)}" viewBox="0 0 ${W} ${Math.ceil(tall)}" role="group" aria-label="${t('From the country of birth to the country at the prize')}">
    <text class="axis" x="${xs[0] + BAR}" y="11" text-anchor="end">${t('Born in')}</text><text class="axis" x="${xs[1]}" y="11">${t('Won in')}</text>${ribbons}${side_}</svg>
    <p class="aside after"><span class="key moved"></span>${t('changed country')} <span class="key stayed"></span>${t('won in their country of birth')}. ${t('Touch a band or a country to see who they are.')}</p>`;
}
const short = (text, room) => text.length > room ? `${text.slice(0, room - 1)}…` : text;
// Pointing at a country lights its bands and dims the rest.
document.addEventListener('pointerover', e => {
  const svg = document.querySelector('#view-journeys svg.flow');
  if (!svg) return;
  const end = e.target.closest?.('.end'), one = e.target.closest?.('.ribbon');
  svg.classList.toggle('lit', !!(end || one));
  for (const g of svg.querySelectorAll('.ribbon')) g.classList.toggle('in', g === one || (!!end && g.dataset[end.dataset.side] === end.dataset.c));
});

// Of those born in a country, how many won elsewhere; or of those who won there, how many came from elsewhere.
function balance(people, by) {
  const i = by === 'left' ? 0 : 1, lands = new Map();
  for (const it of people) { const c = ends(it)[i], row = lands.get(c) || [0, 0]; row[ends(it)[0] === ends(it)[1] ? 0 : 1]++; lands.set(c, row); }
  const least = Math.min(5, Math.max(...[...lands.values()].map(([a, b]) => a + b)));
  const all = [...lands].filter(([, [a, b]]) => a + b >= least).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1] || land(a[0]).localeCompare(land(b[0])));
  return `<p class="aside">${by === 'left' ? t('Of those born in each country, how many won in another one.') : t('Of those who won in each country, how many were born in another one.')}
      ${say('Countries with {n} or more.', { n: least })}</p>
    <div class="shares">${all.map(([c, [home, away]]) => { const pct = Math.round(100 * away / (home + away));
      return `<button type="button" data-id="${esc(`country-${c}`)}"><span>${esc(land(c))}</span><i><b style="width:${100 * away / (home + away)}%"></b></i><small>${away} ${t('of')} ${home + away} · ${pct}\u00a0%</small></button>`; }).join('')}</div>`;
}
