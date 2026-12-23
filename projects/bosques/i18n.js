// Two languages at birth. English is the source: every string in the code and in the page is
// written in English, and Spanish is a dictionary keyed by that English string, so a missing
// entry degrades to English instead of to a blank. scripts/i18n.test.mjs refuses a missing entry.
//
// Names of real things (people, places, works) are data, never dictionary entries.

const ES = {
  "Find a municipality": "Buscar municipio",
  "Clear": "Borrar",
  "No municipality with that name": "Ningún municipio con ese nombre",
  "The names could not be loaded": "No se han podido cargar los nombres",
  ["Forests"]: "Bosques",
  ["Which tree grows where in the Basque Country and Cantabria"]: "Qué árbol crece en cada sitio de Euskadi y Cantabria",
  'other interactive projects': 'otros proyectos interactivos',
  'Version and last update': 'Versión y última actualización',
  'Reload to the default view': 'Volver a la vista inicial',
  'Language': 'Idioma',
  'Close': 'Cerrar',
  'Suggestions and corrections': 'Sugerencias y correcciones',
  'Other maps in this series': 'Otros mapas de esta serie',
  'Plants of Spain': 'Plantas de España',
  'Where does each drop go in the Iberian Peninsula?': '¿A dónde va cada gota en la península ibérica?',
  'Hollow Cantabria': 'Cantabria hueca',
  // the bar
  'Region': 'Región',
  'Everything': 'Todo',
  'Which tree grows where in the Basque Country': 'Qué árbol crece en cada sitio de Euskadi',
  'Which tree grows where in Cantabria': 'Qué árbol crece en cada sitio de Cantabria',
  'Options': 'Opciones',
  'Legend': 'Leyenda',
  'note': 'aviso',
  'filters on': 'filtros puestos',
  'Edition of the forest map': 'Edición del mapa forestal',
  'Play the years one after another': 'Pasar los años uno tras otro',
  'Species': 'Especie',
  'Compare with': 'Comparar con',
  'All, by main species': 'Todas, por especie principal',
  'nothing': 'nada',
  'inventory': 'inventario',
  'yearly map': 'mapa anual',
  // the legend
  'there in': 'estaba en',
  'and in': 'y en',
  'and': 'y',
  'new between': 'nueva entre',
  'not in': 'no en',
  'other trees': 'otros árboles',
  'no tree species': 'sin especie arbórea',
  'In colour, the main species of': 'En color, la especie principal de',
  'where it differs from': 'donde no es la de',
  'trees in': 'árboles en',
  'none in': 'ninguno en',
  'same species': 'misma especie',
  'other native broadleaves': 'otras frondosas autóctonas',
  'other introduced conifers': 'otras coníferas introducidas',
  'other introduced broadleaves': 'otras frondosas introducidas',
  'Between these years the map was read anew from the air photos: part of the change is a new reading, not a new forest.': 'Entre estos años el mapa se volvió a leer de las fotos aéreas: parte del cambio es una lectura nueva, no un bosque nuevo.',
  // a click on the map
  'Loading…': 'Cargando…',
  'Land shared by several municipalities': 'Monte compartido por varios municipios',
  'to': 'a',
  'The main species of this 50 m square in each edition.': 'La especie principal de este cuadrado de 50 m en cada edición.',
  // the panel
  'Hectares by edition': 'Hectáreas por edición',
  'Shaded: years between two inventories, where part of the change is a new reading of the air photos.': 'Sombreado: años entre dos inventarios, donde parte del cambio es una lectura nueva de las fotos aéreas.',
  'change': 'cambio',
  'Show all': 'Ver todo',
  'Main species, ha': 'Especie principal, ha',
  'mapped': 'cartografiadas',
  'with a tree species in': 'con especie arbórea en',
  'in': 'en',
  'of': 'de',
  'Conifer': 'Conífera',
  'Broadleaf': 'Frondosa',
  'Mixture': 'Mezcla',
  'native here': 'autóctona aquí',
  'introduced': 'introducida',
  'native and introduced': 'autóctonas e introducidas',
  'as main species in': 'como especie principal en',
  'By municipality, largest change first': 'Por municipio, primero el mayor cambio',
  'Municipality': 'Municipio',
  'The Basque Country': 'Euskadi',
  'Pick a species to see where it grows, or click the map to see the history of a place.': 'Elige una especie para ver dónde crece, o pulsa en el mapa para ver la historia de un sitio.',
  'Hectares where the species is the main one of its patch of forest. The map records up to three per patch; only the first is used here.': 'Hectáreas donde la especie es la principal de su mancha de bosque. El mapa anota hasta tres por mancha; aquí solo se usa la primera.',
  // Cantabria
  'Cantabria: one edition only, not compared': 'Cantabria: una sola edición, sin comparar',
  'one edition only': 'una sola edición',
  'tree cover': 'arbolado',
  'What to show in Cantabria': 'Qué mostrar en Cantabria',
  'Same period': 'Misma época',
  'Puts the Basque Country in 2010, the edition closest in date to the only species map of Cantabria': 'Pone Euskadi en 2010, la edición más cercana en fecha al único mapa de especies de Cantabria',
  'in Cantabria': 'en Cantabria',
  'c.': 'hacia',
  'The main species of this 50 m square in the national forest map, the only edition for Cantabria.': 'La especie principal de este cuadrado de 50 m en el Mapa Forestal de España, la única edición para Cantabria.',
  'with a tree species in the national forest map of': 'con especie arbórea en el Mapa Forestal de España de',
  'The forest map of Cantabria has one edition only, so its species do not change over time.': 'Del mapa forestal de Cantabria hay una sola edición, así que sus especies no cambian con los años.',
  'The forest map of Cantabria has one edition only, so its species do not change over time. Its tree cover does:': 'Del mapa forestal de Cantabria hay una sola edición, así que sus especies no cambian con los años. Su arbolado sí:',
  'Tree cover counts every tree seen in the air photos of each year, with or without a species: a different measure from the forest map.': 'El arbolado cuenta todo árbol visto en las fotos aéreas de cada año, tenga o no especie: es una medida distinta del mapa forestal.',
  'as main species in the national forest map of': 'como especie principal en el Mapa Forestal de España de',
  'riverside woodland': 'bosque ribereño',
  'mixed Atlantic broadleaves': 'bosque mixto de frondosas atlántico',
  'Kind of wood': 'Tipo de bosque',
  'By kind of wood': 'Por tipo de bosque',
  'Already counted below, each under its main tree.': 'Ya está contado abajo, cada mancha en su árbol principal.',
  'by kind of wood, not by main species': 'por tipo de bosque, no por especie principal',
  'the map of Cantabria does not use this class': 'el mapa de Cantabria no usa esta clase',
  'in the national forest map of': 'en el Mapa Forestal de España de',
  'That map names the main tree of each patch and gives the kind of wood apart: it is the closest match to this Basque class, not the same one. The trees are also counted under their own species.': 'Ese mapa anota el árbol principal de cada mancha y, aparte, el tipo de bosque: es lo más parecido a esta clase vasca, no la misma. Los árboles cuentan también en su propia especie.',
  'The map of Cantabria does not use this class: it names the main tree of each patch instead.': 'El mapa de Cantabria no usa esta clase: anota el árbol principal de cada mancha.',
  'Ministry for the Ecological Transition and the Demographic Challenge': 'Ministerio para la Transición Ecológica y el Reto Demográfico',
  'national forest map': 'Mapa Forestal de España',
  'served by the': 'servido por el',
  // Cantabria, tree cover 1957 and 2020
  'Cantabria, tree cover': 'Cantabria, arbolado',
  'Tree cover': 'Arbolado',
  '2023 comes from another kind of map, a classification of the August 2023 images: part of the change is the method, not the forest.': '2023 viene de otro tipo de mapa, una clasificación de las imágenes de agosto de 2023: parte del cambio es el método, no el bosque.',
  'yes': 'sí',
  'no': 'no',
  'and other species': 'y otras especies',
  'no trees either year': 'sin árboles en ninguno de los dos años',
  'See it on the map': 'Verlo en el mapa',
  'Tree cover by municipality, largest gain first': 'Arbolado por municipio, primero el que más gana',
  // the About box
  'About': 'Acerca de',
  'About this map': 'Acerca de este mapa',
  'Where the data comes from': 'De dónde salen los datos',
  'Forests of the Basque Country': 'Bosques de Euskadi',
  'Forests of Cantabria': 'Bosques de Cantabria',
  'Tree cover of Cantabria in 1957, 2020 and 2023': 'Arbolado de Cantabria en 1957, 2020 y 2023',
  'Municipalities': 'Municipios',
  'Made from data of the Gobierno de Cantabria, free of charge at': 'Realizado a partir de datos del Gobierno de Cantabria disponibles de forma gratuita en',
  'Both forest maps are adapted here: redrawn as 50 m squares, each with its main species.': 'Los dos mapas forestales están adaptados: redibujados en cuadrados de 50 m, cada uno con su especie principal.',
  'forest map': 'mapa forestal',
};

export const DICTS = { es: ES };
export const LANGS = ['en', 'es'];
const KEY = 'bosques.lang';
const inBrowser = typeof document !== 'undefined';

// A language asked for in the address counts as chosen, so the link keeps saying it.
let asked = null;
export function chosen() { try { return localStorage.getItem(KEY) || asked; } catch { return asked; } }
// The address wins, then what this reader chose before, then the browser, then English.
function pick() {
  if (!inBrowser) return 'en';
  const inAddress = new URLSearchParams(location.search).get('lang');
  asked = LANGS.includes(inAddress) ? inAddress : null;
  return [asked, chosen(), (navigator.language || 'en').slice(0, 2)].find(l => LANGS.includes(l)) || 'en';
}
export let lang = pick();
export const t = s => (DICTS[lang] && DICTS[lang][s]) || s;

export function setLang(next) {
  lang = LANGS.includes(next) ? next : 'en';
  try { localStorage.setItem(KEY, lang); } catch {}
  applyStatic();
}

// The page's own text: the English original is remembered on the element the first time, so
// switching back and forth needs no reload.
export function applyStatic() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-i18n]')) { el.__en ??= el.textContent; el.textContent = t(el.__en); }
  for (const [mark, attr] of [['data-i18n-ph', 'placeholder'], ['data-i18n-title', 'title'], ['data-i18n-label', 'aria-label']])
    for (const el of document.querySelectorAll(`[${mark}]`)) { el[`__en_${attr}`] ??= el.getAttribute(attr); el.setAttribute(attr, t(el[`__en_${attr}`])); }
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  const title = document.querySelector('.brand strong');
  if (title) document.title = title.textContent;
}
