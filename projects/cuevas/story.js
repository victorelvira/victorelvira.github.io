// Hollow Cantabria · the story, first screen of the reportaje skin (?skin=reportaje).
// The same data as every other view, told the way Diego's posters tell it: a cave, how the rock
// becomes a cave, why its animals look the way they do, the animals with their own photo, and why
// the map never says which cave. Every figure is counted here from the data, never written by hand.
import { t, lang } from './i18n.js?v=0.7.1';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loc = (it, key) => it[`${key}_${lang}`] ?? it[key];
const num = n => n.toLocaleString(lang === 'es' ? 'es-ES' : 'en-GB');

// The opening photo, from Wikimedia Commons, with its credit always beside it.
const HERO = {
  src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Cueva%20de%20El%20Soplao%2C%20Cantabria.jpg?width=1600',
  page: 'https://commons.wikimedia.org/wiki/File:Cueva_de_El_Soplao,_Cantabria.jpg',
  credit: 'Cueva de El Soplao · María Jesús Tomé · CC BY 2.0',
};

// How a cave is made, in three small drawings: the same block of limestone, older each time.
const block = inner => `<svg viewBox="0 0 200 140" aria-hidden="true">
  <path d="M10 40 L100 12 L190 40 L190 120 L100 134 L10 120 Z" class="rock"/>
  <path d="M10 40 L100 66 L190 40 M100 66 L100 134" class="edge"/>
  <path d="M14 62 L100 88 L186 62 M14 86 L100 110 L186 86" class="bed"/>
  <path d="M10 40 L100 12 L190 40 L100 66 Z" class="top"/>${inner}</svg>`;
const STEPS = () => [
  [t('Rain picks up carbon dioxide from the air and the soil and turns slightly acid. It seeps into the cracks of the limestone.'),
    block('<path d="M70 32 L76 50 L72 70 L78 96" class="crack"/><path d="M70 6 q-5 8 0 11 q5-3 0-11z" class="drop"/><path d="M73 44 v40" class="seep"/>')],
  [t('Little by little it dissolves the rock and widens the cracks.'),
    block('<path d="M66 30 L74 52 L68 72 L76 100 L84 100 L78 72 L84 52 L76 30 Z" class="hole"/><path d="M76 40 v58" class="seep"/>')],
  [t('Over hundreds of thousands of years the cracks become galleries, chasms and caves, joined in a network under the ground.'),
    block(`<path d="M70 30 L78 52 L72 74 C40 76 34 104 46 116 L150 116 C166 100 150 78 112 76 L86 74 L92 52 L84 30 Z" class="hole"/>
      <path d="M60 80 l3 10 l3 -10 M80 77 l2 8 l2 -8 M120 79 l3 11 l3 -11 M140 86 l2 7 l2 -7" class="stal"/>
      <path d="M48 116 h102" class="pool"/>`)],
];

// Why they look the way they do: four line drawings in gold.
const ICON = {
  eye: '<path d="M4 16 C10 7 22 7 28 16 C22 25 10 25 4 16 Z"/><circle cx="16" cy="16" r="4"/><path d="M6 27 L26 5"/>',
  pale: '<path d="M16 4 C10 13 7 17 7 21 a9 9 0 0 0 18 0 C25 17 22 13 16 4 Z"/><path d="M12 21 a4 4 0 0 0 4 4"/>',
  feel: '<path d="M16 28 V18 M16 18 C12 12 8 8 3 6 M16 18 C20 12 24 8 29 6 M10 22 L4 26 M22 22 L28 26"/><circle cx="16" cy="20" r="3"/>',
  slow: '<path d="M8 4 H24 M8 28 H24 M10 4 C10 12 22 12 22 16 C22 20 10 20 10 28 M22 4 C22 12 10 12 10 16 C10 20 22 20 22 28"/>',
};
const TRAITS = () => [
  ['eye', t('No eyes, or almost none'), t('In total darkness they are of no use.')],
  ['pale', t('No colour'), t('Pale or see-through bodies: there is no sun to shield them from.')],
  ['feel', t('Long antennae and legs'), t('They find their way and their food by touch and smell.')],
  ['slow', t('A slow life'), t('With little food, they spend little energy and grow slowly.')],
];

const icon = name => `<svg viewBox="0 0 32 32" class="icon" aria-hidden="true">${ICON[name]}</svg>`;
const toMap = label => `<button type="button" class="cta" data-view="map">${label} →</button>`;

export function renderStory(box, items, stats) {
  const soluble = Object.values(stats.rock_km2 || {}).reduce((a, b) => a + b, 0);
  const pct = stats.km2 ? Math.round(soluble / stats.km2 * 100) : null;
  const under = items.filter(it => it.life === 'Lives only underground').length;
  // The animals with a photo of their own, those placed on the map first, then by name.
  const own = items.filter(it => it.image && !it.photo?.of)
    .sort((a, b) => (b.cells > 0) - (a.cells > 0) || loc(a, 'name').localeCompare(loc(b, 'name')));
  const facts = it => [loc(it, 'life'),
    it.cells ? `${t('Recorded in')} ${num(it.cells)} ${it.cells === 1 ? t('area of about 10 km') : t('areas of about 10 km')}` : t('Not on the map: no record placed closely enough'),
  ];
  box.innerHTML = `
  <header class="hero" style="--hero:url('${HERO.src}')">
    <div class="hero-text">
      <p class="eyebrow">${t('Hollow Cantabria')}</p>
      <h1>${t('The Cantabria that lives')} <mark>${t('underground')}</mark></h1>
      <p class="lead">${t('Under the meadows and the forests, rain has been dissolving the rock for millions of years. It has left caves, chasms and galleries, and in the dark live animals that almost nobody has seen.')}</p>
      <p class="ctas"><a class="cta" href="#story-animals">${t('Meet the animals')} ↓</a> ${toMap(t('Explore the map'))}</p>
    </div>
    <a class="hero-credit" href="${HERO.page}" target="_blank" rel="noopener">${t('Photo')}: ${esc(HERO.credit)}</a>
  </header>

  <section class="figures">
    ${pct != null ? `<p><b>${pct}%</b>${t('of Cantabria is rock that water dissolves')}</p>` : ''}
    <p><b>${num(items.length)}</b>${t('cave animals in this atlas')}</p>
    <p><b>${num(under)}</b>${t('live only underground')}</p>
    <p><b>${num(stats.named_caves ?? 0)}</b>${t('caves with a name on the map')}</p>
  </section>

  <section class="chapter">
    <h2><span>${t('How a cave is made')}</span></h2>
    <ol class="steps">${STEPS().map(([text, svg], i) => `<li>${svg}<p><b>${i + 1}</b> ${text}</p></li>`).join('')}</ol>
    <p class="aside-line">${pct != null ? `${t('In Cantabria')} ${pct}% ${t('of the land is limestone, dolomite or gypsum: the rock where caves are made.')}` : ''} ${toMap(t('See it on the map'))}</p>
  </section>

  <section class="chapter">
    <h2><span>${t('Why they are so strange')}</span></h2>
    <ul class="traits">${TRAITS().map(([name, head, text]) => `<li>${icon(name)}<p><b>${head}</b>${text}</p></li>`).join('')}</ul>
    <p class="aside-line">${num(under)} ${t('of the')} ${num(items.length)} ${t('animals here live only underground. The others shelter in caves, or live both inside and out.')}</p>
  </section>

  <section class="chapter" id="story-animals">
    <h2><span>${t('Who lives down there')}</span></h2>
    <div class="specimens">${own.map(it => `<button type="button" class="specimen" data-id="${esc(it.id)}">
      <img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <span class="label"><b>${esc(loc(it, 'name'))}</b>${loc(it, 'name') !== it.sci ? `<em>${esc(it.sci)}</em>` : ''}</span>
      <span class="facts">${facts(it).map(f => `<small>${esc(f)}</small>`).join('')}</span></button>`).join('')}</div>
    <p class="aside-line">${t('These have a photo of their own. The other')} ${num(items.length - own.length)} ${t('are in the gallery, some with the photo of a close relative.')}
      <button type="button" class="cta" data-view="gallery">${t('See them all')} →</button></p>
  </section>

  <section class="chapter protect">
    <h2><span>${t('Where they live, without giving the cave away')}</span></h2>
    <p>${t('Some of these animals live in a single cave in the world, and a collector who knew which one could wipe them out. So the map never shows the cave: it lights up the rock around areas of about 10 km where each animal has been recorded.')}</p>
    <p>${toMap(t('Explore the map'))}</p>
  </section>

  <p class="story-sources">${t('Data: IGME, Government of Cantabria, GBIF, Wikidata and the European Environment Agency. Each photo names its author in the card of its animal.')}</p>`;
}
