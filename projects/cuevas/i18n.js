// Two languages at birth. English is the source: every string in the code and in the page is
// written in English, and Spanish is a dictionary keyed by that English string, so a missing
// entry degrades to English instead of to a blank. scripts/i18n.test.mjs refuses a missing entry.
//
// Names of real things (people, places, works) are data, never dictionary entries.
// CHANGE ME (4 of 5): when you rename a column or add a sentence, add its Spanish here.

const ES = {
  ["Hollow Cantabria"]: "Cantabria hueca",
  ["Where the rock dissolves, the caves you can visit and the animals that live in the dark"]: "Dónde se disuelve la roca, las cuevas que se visitan y los animales que viven a oscuras",
  "No record of it is placed to within 5 km, so it has no square on the map.": "Ningún registro suyo está situado con menos de 5 km de error, así que no tiene cuadrícula en el mapa.",
  "Kind of animal": "Tipo de animal",
  "How it lives": "Cómo vive",
  "Squares of 10 km": "Cuadrículas de 10 km",
  "Records": "Registros",
  "First record": "Primer registro",
  "Last record": "Último registro",
  "Length": "Longitud",
  "Depth": "Profundidad",
  "Open to visitors": "Abierta al público",
  "World Heritage: Palaeolithic cave art of northern Spain": "Patrimonio Mundial: arte rupestre paleolítico del norte de España",
  "Map of the Spanish Karst (IGME)": "Mapa del Karst de España (IGME)",
  "A point of a map at 1:1 000 000: the place is right to within a kilometre or two, and the map gives no name.": "Un punto de un mapa a 1:1 000 000: el sitio es correcto con uno o dos kilómetros de margen, y el mapa no da nombre.",
  "square of 10 km": "cuadrícula de 10 km",
  "squares of 10 km": "cuadrículas de 10 km",
  "animals shown": "animales a la vista",
  "How many of them were recorded in each square. Pick an animal to see it alone.": "Cuántos de ellos se han registrado en cada cuadrícula. Elige un animal para verlo solo.",
  "Rock that dissolves": "Roca que se disuelve",
  "Caves with a name": "Cuevas con nombre",
  "Big caves, shafts and springs": "Grandes cuevas, simas y surgencias",
  "Cave art, World Heritage": "Arte rupestre, Patrimonio Mundial",
  "Other caves": "Otras cuevas",
  "Where the records come from": "De dónde salen los registros",
  "Animal records from GBIF, shown on squares of 10 km so that no cave can be told from the map.": "Registros de animales de GBIF, en cuadrículas de 10 km para que el mapa no delate ninguna cueva.",
  "records placed more loosely than 5 km are left out.": "registros situados con más de 5 km de error se quedan fuera.",
  "Square of 10 km": "Cuadrícula de 10 km",
  "None of the shown animals was recorded here.": "Aquí no se ha registrado ninguno de los animales a la vista.",
  "Cave": "Cueva",
  "Shaft": "Sima",
  "Show cave": "Cueva turística",
  "Karst spring": "Surgencia kárstica",
  "Polje": "Poljé",
  "Karst feature": "Forma kárstica",
  "more than 3 km of passages": "más de 3 km de galerías",
  "more than 10 km of passages": "más de 10 km de galerías",
  "more than 300 m deep": "más de 300 m de profundidad",
  "Limestone and dolomite": "Caliza y dolomía",
  "Limestone with marl or sandstone": "Caliza con margas o areniscas",
  "Gypsum": "Yeso",
  "Legend": "Leyenda",
  "Blue is rock that water dissolves:": "En azul, la roca que el agua disuelve:",
  "of Cantabria. That is where the caves are.": "de Cantabria. Ahí están las cuevas.",
  "Big caves and shafts with no name": "Grandes cuevas y simas sin nombre",
  "Caves in the European count": "Cuevas en el recuento europeo",
  "The squares of 10 km where Spain reports habitat 8310, caves not open to the public, to the Habitats Directive. In Cantabria there are only": "Las cuadrículas de 10 km donde España declara a la Directiva Hábitats el hábitat 8310, cuevas no explotadas por el turismo. En Cantabria hay solo",
  "with their state unknown: the official count falls far short of the caves.": "y su estado figura como desconocido: el recuento oficial se queda muy corto ante las cuevas que hay.",
  "Habitats Directive, report 2019-2024": "Directiva Hábitats, informe 2019-2024",
  "Habitat 8310: caves not open to the public": "Hábitat 8310: cuevas no explotadas por el turismo",
  "Spain told Europe that this square of 10 km has caves of this kind.": "España ha declarado a Europa que en esta cuadrícula de 10 km hay cuevas de este tipo.",
  "State of conservation": "Estado de conservación",
  "unknown": "desconocido",
  "favourable": "favorable",
  "unfavourable, inadequate": "desfavorable, inadecuado",
  "unfavourable, bad": "desfavorable, malo",
  "A square of the European grid, the one the report uses. It says nothing of where the caves are inside it.": "Es una cuadrícula de la malla europea, la que usa el informe. No dice dónde están las cuevas dentro de ella.",
  "Where does an animal live?": "¿Dónde vive un animal?",
  "Pick one of the": "Elige uno de los",
  "animals": "animales",
  "Clear": "Quitar",
  "Its squares of 10 km show where it was recorded, never the cave itself: some live in one cave and nowhere else.": "Sus cuadrículas de 10 km dicen dónde se ha registrado, nunca la cueva: algunos viven en una sola cueva y en ningún otro sitio.",
  "Animal records from GBIF.": "Registros de animales de GBIF.",
  "Also recorded in this square of 10 km": "También registrados en esta cuadrícula de 10 km",
  "no square": "sin cuadrícula",
  'other interactive projects': 'otros proyectos interactivos',
  'Version and last update': 'Versión y última actualización',
  'Reload to the default view': 'Volver a la vista inicial',
  'Language': 'Idioma',
  'View': 'Vista',
  'Map': 'Mapa',
  'Gallery': 'Galería',
  'Table': 'Tabla',
  'Timeline': 'Línea de tiempo',
  'Numbers': 'Cifras',
  'Tree': 'Árbol',
  'Remove this filter': 'Quitar este filtro',
  'Part of': 'Parte de',
  'Contains': 'Contiene',
  'only this': 'solo esto',
  'card': 'ficha',
  'all': 'ver',
  'Not part of anything on record': 'Sin "parte de" registrado',
  'Show only what points here': 'Ver solo lo que apunta aquí',
  'Previous': 'Anterior',
  'Next': 'Siguiente',
  'Filters': 'Filtros',
  'Search': 'Buscar',
  'from': 'desde',
  'to': 'hasta',
  'More filters': 'Más filtros',
  'Suggestions and corrections': 'Sugerencias y correcciones',
  'Suggest a correction': 'Sugerir una corrección',
  'All': 'Todo',
  'more': 'más',
  // this project
  'Scientific name': 'Nombre científico',
  'Genus': 'Género',
  'Recorded in': 'Registrado en',
  'known only': 'solo con dato',
  'Hide what has no value here': 'Ocultar lo que no tiene este dato',
  'with no': 'sin',
  'pass that filter.': 'pasan ese filtro.',
  'only': 'solo',
  'hide': 'ocultar',
  'Show only what you marked with a heart': 'Ver solo lo que marcaste con corazón',
  'Hide what you crossed out': 'Ocultar lo que tachaste',
  'I want this': 'Me interesa',
  'Not for me': 'Descartar',
  'Your marks': 'Tus marcas',
  'How complete the data is': 'Cuánto dato hay',
  'Description': 'Descripción',
  'Image': 'Imagen',
  'Coordinates': 'Coordenadas',
  'Source': 'Fuente',
  'of': 'de',
  'show everything': 'ver todo',
  'Close': 'Cerrar',
  'Show a live dot where you are': 'Mostrar un punto en tu posición',
  'Where I am': 'Dónde estoy',
  'Following': 'Siguiéndote',
  'Re-centre': 'Volver a mí',
  'Locating…': 'Localizando…',
  'Not available': 'No disponible',
  'Permission denied': 'Permiso denegado',
  'Unknown': 'Sin dato',
  'Name': 'Nombre',
  'Region': 'Región',
  'Place': 'Lugar',
  'Year': 'Año',
  'have no coordinates and are only in the table.': 'no tienen coordenadas y solo están en la tabla.',
  'undated items are not on the timeline.': 'sin fecha no aparecen en la línea de tiempo.',
  'Nothing matches these filters.': 'Nada coincide con estos filtros.',
  'Show everything': 'Ver todo',
  'Nothing dated in this selection.': 'Nada con fecha en esta selección.',
  'Show on the map': 'Ver en el mapa',
  'Show more': 'Ver más',
  'Nothing with an image in this selection.': 'Nada con imagen en esta selección.',
  'have no image and are only in the table.': 'no tienen imagen y solo están en la tabla.',
  'Data built': 'Datos generados el',
  'retrieved': 'consultado el',
  'The data could not be loaded. Check your connection and reload the page.': 'No se pudieron cargar los datos. Comprueba la conexión y recarga la página.',
};

export const DICTS = { es: ES };
export const LANGS = ['en', 'es'];
const KEY = 'cuevas.lang';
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
