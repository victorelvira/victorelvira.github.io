// The search box for a municipality, over the map: it goes to it and draws its outline. The markup is #towns
// in the page, the data comes from scripts/towns.py. The same file in iberian_rivers, bosques and cuevas.
import { t } from './i18n.js?v=0.10.0';

const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[-\/'’]/g, ' ');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PHONE = matchMedia('(max-width: 640px)');

// map: the Leaflet map. data: the folder of towns.json. fit(bounds): takes the map there. changed(): the town in
// the address is another. For a page with its own card and outline: allow(id) says which can be chosen and
// pick(id) opens it, null to let go.
export function initTowns({ map, data, version, fit, changed = () => {}, allow = () => true, pick = null }) {
  const box = document.getElementById('towns'), q = document.getElementById('town-q'), ul = document.getElementById('town-hits');
  const open = document.getElementById('towns-open'), clear = document.getElementById('towns-clear');
  let list = null, hits = [], at = -1, outline = null, ticket = 0, shown = '';
  const api = { id: null };
  const get = f => fetch(new URL(`${f}?v=${version}`, data)).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  const load = () => list ??= get('towns.json').then(d => d.rows.map(([id, name, p, b, others = []]) => ({ id, name, prov: d.provs[p], box: [[b[0], b[1]], [b[2], b[3]]], keys: [name, ...others].map(n => [n, fold(n)]), parts: name.split(/\/| - /).slice(1).map(fold) })))
    .catch(e => { list = null; throw e; });
  const rank = (n, x) => n === x ? 0 : n.startsWith(x) ? 1 : n.includes(' ' + x) ? 2 : x.length > 3 && n.includes(x) ? 3 : 9;

  function hide() { ul.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); }
  async function suggest() {
    const x = fold(q.value.trim()), tk = ++ticket;
    clear.hidden = !q.value;
    if (x.length < 2) { hits = []; return hide(); }
    let all;
    try { all = await load(); } catch { all = null; }
    if (tk !== ticket) return;
    hits = []; at = -1;
    for (const m of all || []) {
      if (!allow(m.id)) continue;
      let best = 9, by = '';
      m.keys.forEach(([n, f], k) => { const r = rank(f, x) + (k ? .5 : 0); if (r < best) { best = r; by = k ? n : ''; } });
      for (const f of m.parts) { const r = rank(f, x); if (r < best) { best = r; by = ''; } }   // the other half of a double name
      if (best < 9) hits.push({ m, by, best });
    }
    hits.sort((a, b) => a.best - b.best || a.m.name.length - b.m.name.length || a.m.name.localeCompare(b.m.name, 'es'));
    hits.length = Math.min(hits.length, 8);
    ul.innerHTML = hits.map(({ m, by }, i) => `<li role="option" id="town-${i}" data-town="${i}" aria-selected="false"><b>${esc(m.name)}</b> <span>${by ? `${esc(by)} · ` : ''}${esc(m.prov)}</span></li>`).join('')
      || `<li class="none">${all ? t('No municipality with that name') : t('The names could not be loaded')}</li>`;
    ul.hidden = false; q.setAttribute('aria-expanded', 'true');
  }
  async function draw(m) {                                   // dashed: the outlines are simplified
    outline && outline.remove(); outline = null;
    if (pick || !m) return;
    const rings = (await get(`towns/${m.id.slice(0, 2)}.json`))[m.id].map(g => { let a = 0, b = 0; const out = []; for (let k = 0; k < g.length; k += 2) out.push([(a += g[k]) / 1e4, (b += g[k + 1]) / 1e4]); return out; });
    if (api.id !== m.id) return;
    if (!map.getPane('town')) map.createPane('town').style.cssText = 'z-index:480;pointer-events:none';
    const o = { pane: 'town', interactive: false, fill: false, lineJoin: 'round' };
    outline = L.layerGroup([L.polygon(rings, { ...o, color: '#fff', weight: 5, opacity: .9 }), L.polygon(rings, { ...o, color: '#d3380d', weight: 2.2, dashArray: '7 5' })]).addTo(map);
  }
  function label(name) { shown = name || ''; if (document.activeElement !== q) { q.value = shown; clear.hidden = !shown; } box.classList.toggle('on', !!shown); }
  function choose(m) {
    hits = []; hide(); api.id = m.id; label(m.name); q.value = m.name; q.blur(); box.classList.remove('open');
    if (pick) return pick(m.id);
    draw(m).catch(() => {});
    setTimeout(() => { map.invalidateSize({ animate: false }); fit(m.box); changed(); }, PHONE.matches ? 150 : 0);   // once the phone keyboard has gone
  }
  function letGo() {
    const had = api.id; api.id = null; hits = []; hide(); label(''); q.value = ''; clear.hidden = true; draw(null);
    if (had) { if (pick) pick(null); else changed(); }
  }
  // from the address: the town, and whether to go to it
  api.restore = async (id, go) => {
    if (id === api.id) return;
    api.id = /^\d{5}$/.test(id || '') ? id : null;
    const m = api.id ? (await load().catch(() => [])).find(x => x.id === api.id) : null;
    if (id && api.id !== id) return;
    if (!m) api.id = null;
    label(m?.name); draw(m).catch(() => {});
    if (m && go) fit(m.box);
  };
  api.label = (id, name) => { api.id = id; label(name); };    // the page chose another by itself

  q.addEventListener('input', suggest);
  q.addEventListener('focus', () => { q.select(); if (q.value && q.value !== shown) suggest(); });
  q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement === q) return; hide(); box.classList.remove('open'); q.value = shown; clear.hidden = !shown; }, 150));
  q.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); q.value = shown; q.blur(); }
    if (e.key === 'Enter') { e.preventDefault(); const h = hits[Math.max(0, at)]; if (h) choose(h.m); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
      e.preventDefault(); at = at < 0 && e.key === 'ArrowUp' ? hits.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      [...ul.children].forEach((li, i) => { li.classList.toggle('at', i === at); li.setAttribute('aria-selected', String(i === at)); });
      q.setAttribute('aria-activedescendant', `town-${at}`);
    }
  });
  ul.addEventListener('pointerdown', e => e.preventDefault());   // the field keeps the focus until the choice is made
  ul.addEventListener('click', e => { const li = e.target.closest('[data-town]'); if (li) choose(hits[+li.dataset.town].m); });
  clear.addEventListener('pointerdown', e => e.preventDefault());
  clear.addEventListener('click', () => { letGo(); if (box.classList.contains('open')) q.focus(); });
  open.addEventListener('click', () => { box.classList.add('open'); q.focus(); });
  return api;
}
