// Two languages at birth. English is the source: every string in the code and in the page is
// written in English, and Spanish is a dictionary keyed by that English string, so a missing
// entry degrades to English instead of to a blank. scripts/i18n.test.mjs refuses a missing entry.
//
// Names of real things (people, places, works) are data, never dictionary entries.

const ES = {
  "Where does the drop go?": "¿A dónde va la gota?",
  "Every point of Spain and Portugal, followed downhill to the sea": "Cada punto de España y Portugal, cuesta abajo hasta el mar",
  "other interactive projects": "otros proyectos interactivos",
  "Version and last update": "Versión y última actualización",
  "Reload to the default view": "Volver a la vista inicial",
  "Language": "Idioma",
  "Layers": "Capas",
  "Close": "Cerrar",
  "Go to": "Ir a",
  "Peninsula": "Península",
  "Balearics": "Baleares",
  "Canaries": "Canarias",
  "Azores": "Azores",
  "Madeira": "Madeira",
  "Doubt": "Duda",
  "Follow a drop from where you are": "Seguir una gota desde donde estás",
  "From where I am": "Desde donde estoy",
  "Drag to resize": "Arrastra para cambiar el ancho",
  "Suggestions and corrections": "Sugerencias y correcciones",
  "If a drop falls here…": "Si cae una gota aquí…",
  "Click anywhere in Spain or Portugal. The drop runs down the slope to the first stream, and then down the rivers until it reaches the sea or disappears.": "Haz clic en cualquier punto de España o Portugal. La gota baja por la ladera hasta el primer cauce y después sigue los ríos hasta llegar al mar o desaparecer.",
  "Colours show where each drop ends. Orange marks the places where that is in doubt.": "Los colores dicen dónde acaba cada gota. El naranja marca los sitios donde eso está en duda.",
  "Following the drop…": "Siguiendo la gota…",
  "This map follows the drops that fall in Spain and Portugal.": "Este mapa sigue las gotas que caen en España y Portugal.",
  "This is the sea.": "Esto es el mar.",
  "runs down the slope for": "baja por la ladera durante",
  "unnamed stream": "arroyo sin nombre",
  "an unnamed stream": "un arroyo sin nombre",
  "across the border": "al otro lado de la frontera",
  "reaches the": "llega al",
  "runs straight into the": "cae directamente al",
  "disappears underground in a sink": "desaparece bajo tierra en un sumidero",
  "karst or a closed basin": "karst o cuenca cerrada",
  "goes on beyond the area": "sigue fuera de la zona calculada",
  "leaves the area down the slope": "sale de la zona calculada ladera abajo",
  "after": "tras",
  "Its last river in Spain or Portugal is the": "Su último río en España o Portugal es el",
  "Beyond the border the way is drawn from the terrain alone.": "Al otro lado de la frontera el camino sale solo del relieve.",
  "In all": "En las",
  "In": "En",
  "of": "de",
  "it would end": "acabaría",
  "simulations with the terrain perturbed by its own error, the drop ends in the same place.": "simulaciones con el relieve alterado según su propio error, la gota acaba en el mismo sitio.",
  "simulations with the terrain perturbed by its own error, the drop ends as shown. In": "simulaciones con el relieve alterado según su propio error, la gota acaba como se muestra. En",
  "straight into the sea": "directamente en el mar",
  "out of the area": "fuera de la zona calculada",
  "a sink": "un sumidero",
  "beyond the area": "fuera de la zona calculada",
  "Show the land that drains here": "Ver el terreno que vierte aquí",
  "Hide the land that drains here": "Ocultar el terreno que vierte aquí",
  "Working out the basin…": "Calculando la cuenca…",
  "There is no river within 400 m of this point.": "No hay ningún río a menos de 400 m de este punto.",
  "drain into": "vierten al",
  "above the yellow point.": "por encima del punto amarillo.",
  "Drawn on a 1 km grid.": "Dibujada sobre una rejilla de 1 km.",
  "Something wrong here? Tell me": "¿Algo mal aquí? Avísame",
  "Sea": "Mar",
  "Outside Spain and Portugal": "Fuera de España y Portugal",
  "Runs straight into the sea": "Cae directamente al mar",
  "Slope of": "Ladera de",
  "in doubt": "en duda",
  "Orange: the destination changes when the terrain is perturbed by its own error": "Naranja: el destino cambia al alterar el relieve según su propio error",
  "simulations": "simulaciones",
  "Grid of 90 m.": "Rejilla de 90 m.",
  "Rivers": "Ríos",
  "Terrain": "Relieve",
  "Borders": "Fronteras",
  "Loading the rivers…": "Cargando los ríos…",
  "Cantabrian Sea": "Mar Cantábrico",
  "Mediterranean Sea": "Mar Mediterráneo",
  "Atlantic Ocean": "Océano Atlántico",
  "The data could not be loaded. Check your connection and reload the page.": "No se pudieron cargar los datos. Comprueba la conexión y recarga la página.",
  "Preview: for now only the eastern Cantabrian basins (Biscay, Gipuzkoa, Álava, eastern Cantabria and northern Burgos) are calculated. The rest of Spain is on its way.": "Vista previa: por ahora solo están calculadas las cuencas del Cantábrico oriental (Bizkaia, Gipuzkoa, Álava, el este de Cantabria y el norte de Burgos). El resto de España está en camino.",
  "Basins": "Cuencas",
  "Colour the basins by": "Colorear las cuencas por",
  "by big river": "por gran río",
  "by sea": "por mar",
  "by mouth": "por desembocadura",
  "Sinks (karst or closed basins)": "Sumideros (karst o cuencas cerradas)",
  "Goes on beyond the calculated area": "Sigue fuera de la zona calculada",
  "Where the drops end": "Dónde acaban las gotas",
  "Big rivers": "Grandes ríos",
  "each river": "cada río",
  "Rivers in view": "Ríos a la vista",
  "water lost since 1980": "agua perdida desde 1980",
  "Water from 1980 to 2024, against 1940 to 2024": "Agua de 1980 a 2024, frente a 1940 a 2024",
  "Mean runoff of the land (SIMPA). All together:": "Escorrentía media de la tierra (SIMPA). En conjunto:",
  "below": "menos de",
  "over": "más de",
  "to": "a",
  "Since 1980 the mean is": "Desde 1980 la media es",
  "Portugal: its measured flow is in SNIRH (APA), which does not open to readers from outside Portugal, so it cannot be compared here.": "Portugal: su caudal medido está en el SNIRH (APA), que no se abre fuera de Portugal, así que aquí no se puede comparar.",
  "Portugal, no measured flow": "Portugal, sin caudal medido",
  "Mean of 1958 to 2024, without dams or withdrawals (TerraClimate, a world model at 4 km; not checked against gauges here).": "Media de 1958 a 2024, sin embalses ni extracciones (TerraClimate, un modelo mundial a 4 km; aquí sin contrastar con aforos).",
  "Mean of 1958 to 2024, without dams or withdrawals (TerraClimate, scaled to SIMPA where Spain has both; not checked against gauges here).": "Media de 1958 a 2024, sin embalses ni extracciones (TerraClimate, ajustado a SIMPA donde España tiene los dos; aquí sin contrastar con aforos).",
  "more; zoom in to see them": "más; acércate para verlos",
  "Gauges": "Aforos",
  "Gauges: measured / calculated": "Aforos: medido / calculado",
  "under half": "menos de la mitad",
  "less": "menos",
  "about the same": "parecido",
  "more": "más",
  "over double": "más del doble",
  "not matched": "sin emparejar",
  "Measured": "Medido",
  "years": "años",
  "Calculated, natural regime": "Calculado, régimen natural",
  "Measured / calculated": "Medido / calculado",
  "Not matched to a river of the map: its catchment does not agree with ours.": "Sin emparejar con un río del mapa: su cuenca no coincide con la nuestra.",
  "Regime": "Régimen",
  "natural": "natural",
  "altered": "alterado",
  "regulated": "regulado",
  "not stated": "sin dato",
  "Catchment": "Cuenca",
  "Flows": "Caudales",
  "the stream": "el arroyo",
  "Where the drop joins it,": "Donde la gota llega a él,",
  "carries on average": "lleva de media",
  "in natural regime": "en régimen natural",
  "Gauges in natural regime measure, eight times in ten, between": "Las estaciones de aforo en régimen natural miden, ocho de cada diez veces, entre",
  "and": "y",
  "Mean of 1940 to 2024, without dams or withdrawals (SIMPA, CEDEX).": "Media de 1940 a 2024, sin embalses ni extracciones (SIMPA, CEDEX).",
  "Rivers of Portugal and abroad": "Ríos de Portugal y de fuera",
  "Beyond the border the drop follows the rivers mapped in OpenStreetMap.": "Pasada la frontera, la gota sigue los ríos cartografiados en OpenStreetMap.",
  "Each river, one colour": "Cada río, un color",
  "The tint is the land that drains straight into that river. Unnamed streams count for the river they reach. Rivers that touch never share a colour.": "El tinte es la tierra que vierte directamente en ese río. Los arroyos sin nombre cuentan para el río al que llegan. Dos ríos que se tocan nunca comparten color.",
  "land in Spain and Portugal": "superficie en España y Portugal",
  "Land that runs straight to the sea, with no river": "Tierra que va directa al mar, sin río",
  "Each mouth or sink, one colour": "Cada desembocadura o sumidero, un color",
  "Neighbouring basins get different colours; sinks are brown.": "Las cuencas vecinas llevan colores distintos; los sumideros, marrón.",
  "runs over the land, where no channel is mapped, for": "sigue por el terreno, donde no hay cauce cartografiado, durante",
};

export const DICTS = { es: ES };
export const LANGS = ['en', 'es'];
const KEY = 'rios_de_espana.lang';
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
