// Two languages. English is the source: Spanish is a dictionary keyed by the English string, and
// scripts/i18n.test.mjs refuses a missing entry. Names of plants, places and families are data.

const ES = {
  "Plants": "Plantas",
  "Which plants have been found in each place of Spain": "Qué plantas se han encontrado en cada sitio de España",
  "other interactive projects": "otros proyectos interactivos",
  "About": "Acerca de",
  "Language": "Idioma",
  "Version and last update": "Versión y última actualización",
  "Reload to the default view": "Volver a la vista inicial",
  "Find a plant or a town": "Busca una planta o un pueblo",
  "Plant or town": "Planta o pueblo",
  "All": "Todas",
  "Cancel": "Cancelar",
  "Kind of plant": "Tipo de planta",
  "Which plants have been found where I am": "Qué plantas se han encontrado donde estoy",
  "Where I am": "Dónde estoy",
  "Drag to resize": "Arrastra para cambiar el ancho",
  "Close": "Cerrar",
  "Show more or less": "Ver más o menos",
  "About this map": "Sobre este mapa",
  "Each square is 10 km wide. Its colour says how many different plants botanists have cited there, in publications gathered by the Royal Botanic Garden of Madrid (CSIC).": "Cada cuadrado mide 10 km de lado. Su color dice cuántas plantas distintas han citado allí los botánicos, en publicaciones reunidas por el Real Jardín Botánico de Madrid (CSIC).",
  "A plant missing from a square may well grow there: it only means that nobody cited it. Pale squares are often places that few botanists have visited.": "Que una planta falte en un cuadrado no quiere decir que no crezca allí, solo que nadie la ha citado. Los cuadrados claros suelen ser sitios por donde han pasado pocos botánicos.",
  "The citations carry no date. Subspecies are counted within their species.": "Las citas no llevan fecha. Las subespecies se cuentan dentro de su especie.",
  "Where the data comes from": "De dónde salen los datos",
  "Other maps in this series": "Otros mapas de esta serie",
  "Suggestions and corrections": "Sugerencias y correcciones",
  "plant": "planta",
  "plants": "plantas",
  "square": "cuadrado",
  "squares": "cuadrados",
  "Plants of very few places": "Plantas de muy pocos sitios",
  "All the plants": "Todas las plantas",
  "cited here": "citada aquí",
  "not cited here": "sin citar aquí",
  "more than": "más de",
  "to": "a",
  "Different plants cited in each square": "Plantas distintas citadas en cada cuadrado",
  "Legend": "Leyenda",
  "Pale or empty can mean little studied, not poor.": "Claro o vacío puede querer decir poco estudiado, no pobre.",
  "Common": "Comunes",
  "Rare": "Raras",
  "A to Z": "A a Z",
  "Order": "Orden",
  "Show more": "Ver más",
  "Close (Esc)": "Cerrar (Esc)",
  "see all the plants": "ver todas las plantas",
  "Tap the map and see which plants grow there": "Toca el mapa y mira qué plantas crecen allí",
  "What grows here?": "¿Qué crece aquí?",
  "Click a square of the map to see the plants cited in it, or look for a plant to see where it grows.": "Pincha un cuadrado del mapa para ver las plantas citadas en él, o busca una planta para ver dónde crece.",
  "citations": "citas",
  "Where are…": "¿Dónde hay…?",
  "Some to start with": "Algunas para empezar",
  "cited in these 10 km": "citadas en estos 10 km",
  "of them in very few places of Spain": "de ellas en muy pocos sitios de España",
  "None of these plants has been cited here.": "Ninguna de estas plantas se ha citado aquí.",
  "Cited in three squares or fewer.": "Citadas en tres cuadrados o menos.",
  "The darker the square, the more of them.": "Cuanto más oscuro el cuadrado, más hay.",
  "Cited in": "Citada en",
  "all in": "todos en",
  "above all in": "sobre todo en",
  "No free photo of this plant yet.": "Aún no hay foto libre de esta planta.",
  "Also called": "También llamada",
  "Family": "Familia",
  "Name accepted today": "Nombre aceptado hoy",
  "Subspecies cited": "Subespecies citadas",
  "By province": "Por provincia",
  "Squares with a citation": "Cuadrados con alguna cita",
  "and": "y",
  "more provinces": "provincias más",
  "Usually in the same places": "Suelen estar en los mismos sitios",
  "Suggest a correction": "Proponer una corrección",
  "No plant or town with that name": "Ninguna planta ni pueblo con ese nombre",
  "No plant has been cited in that square.": "No hay ninguna planta citada en ese cuadrado.",
  "This browser does not give your position.": "Este navegador no da tu posición.",
  "You are outside the squares of this map.": "Estás fuera de los cuadrados de este mapa.",
  "Your position could not be read. Check the permission of the browser.": "No se ha podido leer tu posición. Revisa el permiso del navegador.",
  "Plants and squares": "Plantas y cuadrados",
  "version": "versión",
  "through": "a través de",
  "Adapted here: joined into squares of 10 km.": "Adaptado aquí: agrupado en cuadrados de 10 km.",
  "Common names and pages": "Nombres comunes y páginas",
  "Photos": "Fotos",
  "each with its author and licence": "cada una con su autor y su licencia",
  "Towns": "Pueblos",
  "Where does the drop go?": "¿A dónde va la gota?",
  "every point, followed downhill to the sea": "cada punto, cuesta abajo hasta el mar",
  "Forests": "Bosques",
  "which tree grows where in the Basque Country and Cantabria": "qué árbol crece en cada sitio de Euskadi y Cantabria",
  "Hollow Cantabria": "Cantabria hueca",
  "the rock that dissolves, the caves and the animals that live in the dark": "la roca que se disuelve, las cuevas y los animales que viven a oscuras",
  "Loading the plants…": "Cargando las plantas…",
  "The data could not be loaded. Check your connection and reload the page.": "No se han podido cargar los datos. Revisa la conexión y recarga la página.",
};
export const DICTS = { es: ES };
export const LANGS = ['en', 'es'];
const KEY = 'plantas.lang';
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
