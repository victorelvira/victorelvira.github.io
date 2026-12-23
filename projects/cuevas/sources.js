// Where each thing on the page comes from, said beside the thing itself: under every filter, under
// every block of the legend, in the cards and in About. One place, so they cannot disagree. What
// Víctor's own lists decide (data/vocab/) is said to be ours, and that no specialist has checked it.
import { t, lang } from './i18n.js?v=0.7.2';

// name is the one build.py writes in meta.sources: About finds its line here by it.
const FROM = {
  gbif: { name: 'GBIF', url: 'https://www.gbif.org', gives: () => t('where, when and how many times each animal was recorded') },
  rocks: { name: 'IGME geological map of Cantabria 1:100 000', es: 'Mapa geológico de Cantabria 1:100 000 del IGME', url: 'https://mapas.igme.es/gis/rest/services/Cartografia_Geologica/IGME_GeologicoCantabria_100/MapServer', gives: () => t('the rock under the ground') },
  karst: { name: 'IGME Map of the Spanish Karst', es: 'Mapa del Karst de España del IGME', url: 'https://mapas.igme.es/gis/rest/services/Cartografia_Tematica/IGME_Karst_1M/MapServer', gives: () => t('the big caves and shafts with no name') },
  gov: { name: 'Government of Cantabria', es: 'Gobierno de Cantabria', url: 'https://geoservicios.cantabria.es/inspire/rest/services/Ocio_Deportes_Turismo/MapServer/4', gives: () => t('which caves are open to visitors') },
  eea: { name: 'European Environment Agency, Habitats Directive report 2019-2024', es: 'Agencia Europea de Medio Ambiente, informe de la Directiva Hábitats 2019-2024', url: 'https://bio.discomap.eea.europa.eu/arcgis/rest/services/Article17/ART17_2019_2024_public/MapServer/5', gives: () => t('the protected caves, habitat 8310') },
  wikidata: { name: 'Wikidata', url: 'https://www.wikidata.org', gives: () => t('the other caves with a name, which ones are World Heritage, their length and depth') },
};
const link = key => { const s = FROM[key]; return `<a href="${s.url}" target="_blank" rel="noopener">${(lang === 'es' && s.es) || s.name} ↗</a>`; };
const own = () => t('our own list, made by hand and not yet checked by a specialist');

const LINES = {
  group: () => own(),
  life: () => own(),
  genus: () => t('the first word of the scientific name'),
  cells: () => `${link('gbif')}, ${t('counting only records placed to within 5 km')}`,
  rock: () => `${link('rocks')}. ${t('Which rocks dissolve is our own reading of that map.')}`,
  caves: () => `${link('wikidata')} ${t('and')} ${link('gov')} (${t('which caves are open to visitors')})`,
  karst: () => link('karst'),
  animal: () => link('gbif'),
};
const wrap = html => `<span class="src"><b>${t('Source')}:</b> ${html}</span>`;
export const sourceOf = key => LINES[key] ? wrap(LINES[key]()) : '';
export const sourceOfCave = c => wrap([c.wikidata && link('wikidata'), c.open && `${link('gov')} (${t('Open to visitors').toLowerCase()})`].filter(Boolean).join(' · '));

// The card of an animal: each group of facts with the hand it comes from.
export const cardSources = it => `<div class="card-src"><b>${t('Where each fact comes from')}</b><ul>
  <li>${t('Common name, kind of animal and how it lives')}: ${own()}.</li>
  ${it.records ? `<li>${t('Records, years and areas of 10 km')}: ${link('gbif')}.</li>` : ''}
  ${it.photo ? `<li>${t('Photo')}: ${t('its author and licence are under the picture')}.</li>` : ''}</ul></div>`;

// About: every source, what it gives and when it was read; then what is ours.
export const aboutSources = list => list.map(s => {
  const key = Object.keys(FROM).find(k => FROM[k].name === s.name);
  return `<li>${key ? `${link(key)}: ${FROM[key].gives()}` : s.name} <small>(${t('retrieved')} ${s.retrieved})</small></li>`;
}).join('') + `<li><b>${t('Ours')}</b>: ${t('which animals are here, their kind, how they live and which rocks dissolve. Made by hand and not yet checked by a specialist.')}</li>`;
