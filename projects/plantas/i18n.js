// Two languages. English is the source: Spanish is a dictionary keyed by the English string, and
// scripts/i18n.test.mjs refuses a missing entry. Names of plants, places and families are data.

const ES = {
  "Zones": "Zonas",
  "Map, zones or table": "Mapa, zonas o tabla",
  "only here": "solo aquí",
  "of": "de",
  "Which colours": "Qué colores",
  "Blend": "Mezcla",
  "Borders": "Fronteras",
  "Each colour, squares with similar plants.": "Cada color, cuadrados con plantas parecidas.",
  "The more alike two colours, the more alike their plants: here you see one flora turn into another.": "Cuanto más se parecen dos colores, más se parecen sus plantas: aquí se ve cómo una flora se convierte en otra.",
  "Dark where the plants change in a few kilometres, pale where they stay the same.": "Oscuro donde las plantas cambian en pocos kilómetros, claro donde siguen igual.",
  "no change": "sin cambio",
  "some": "algo",
  "a great change": "mucho cambio",
  "Those that tell these 50 km from the rest of Spain. ×10: ten times more present here.": "Las que distinguen estos 50 km del resto de España. ×10: diez veces más presente aquí.",
  "Characteristic": "Características",
  "turning into": "en transición a",
  "All the zones": "Todas las zonas",
  "Its most characteristic plants": "Sus plantas más características",
  "×10: ten times more present here than in the rest of Spain.": "×10: diez veces más presente aquí que en el resto de España.",
  "All its plants in a table": "Todas sus plantas en una tabla",
  "Zones by their plants": "Zonas según sus plantas",
  "Nobody drew these zones: they come out of putting together the squares with similar plants.": "Nadie ha dibujado estas zonas: salen de juntar los cuadrados con plantas parecidas.",
  "The two great contrasts": "Los dos grandes contrastes",
  "Each dot is a square. Two close dots have similar plants, even if they are far apart on the map. Touch one.": "Cada punto es un cuadrado. Dos puntos cercanos tienen plantas parecidas, aunque en el mapa estén lejos. Toca uno.",
  "Dry Mediterranean": "Mediterráneo seco",
  "Wet north": "Norte húmedo",
  "Limestone": "Caliza",
  "Acid soils": "Suelos ácidos",
  "Between them they hold": "Entre los dos recogen un",
  "of the differences between squares (principal component analysis). The names of the ends are our reading of their plants.": "de las diferencias entre cuadrados (análisis de componentes principales). Los nombres de los extremos son nuestra lectura de sus plantas.",
  "Provinces": "Provincias",
  "How the zones are made": "Cómo salen las zonas",
  "Nobody has drawn them. A computer compares the plants of every square, read together with its neighbours, and puts the most alike together. That there are twelve, and their names, is our choice; the Canary Islands are kept apart.": "Nadie las ha dibujado. Un ordenador compara las plantas de cada cuadrado, leído junto con sus vecinos, y junta los que más se parecen. Que sean doce, y sus nombres, lo elegimos nosotros; Canarias va aparte.",
  "A plant is characteristic of a place when its share of the citations there is much larger than in the rest of Spain. So a place with many botanists does not win for that alone.": "Una planta es característica de un sitio cuando su parte de las citas allí es mucho mayor que en el resto de España. Así un sitio con muchos botánicos no gana solo por eso.",
  "Since 2000 are the observations that people share in iNaturalist, Observation.org and Pl@ntNet.": "Desde 2000 son las observaciones que comparte la gente en iNaturalist, Observation.org y Pl@ntNet.",
  "Threatened plants": "Plantas amenazadas",
  "Threatened or nearly so in the world, says the Red List.": "Amenazadas o casi en el mundo, según la Lista Roja.",
  "Doubtful": "Dudosa en",
  "doubtful here": "dudosa aquí",
  "only in books and more than 250 km from the rest. It may be an old name of another plant, or a mistake.": "solo en libros y a más de 250 km del resto. Puede ser el nombre antiguo de otra planta, o un error.",
  "Map or table": "Mapa o tabla",
  "Map": "Mapa",
  "Table": "Tabla",
  "Province": "Provincia",
  "All Spain": "Toda España",
  "Plant": "Planta",
  "Squares": "Cuadrados",
  "Month": "Mes",
  "See it on the map": "Verla en el mapa",
  "Different plants in each square": "Plantas distintas en cada cuadrado",
  "seen since 2000": "vista desde 2000",
  "only in books": "solo en libros",
  "in books": "en libros",
  "no data": "sin datos",
  "Which data": "Qué datos",
  "Books": "Libros",
  "Since 2000": "Desde 2000",
  "observations since 2000": "observaciones desde 2000",
  "in these 10 km": "en estos 10 km",
  "Nobody has noted any here.": "Nadie ha anotado ninguna aquí.",
  "In three squares or fewer.": "En tres cuadrados o menos.",
  "Critically endangered": "En peligro crítico",
  "Endangered": "En peligro",
  "Vulnerable": "Vulnerable",
  "Near threatened": "Casi amenazada",
  "in the world, says the Red List": "en el mundo, según la Lista Roja",
  "In books": "En libros",
  "Seen since 2000": "Vista desde 2000",
  "of them not in the books": "de ellos no están en los libros",
  "When people see it": "Cuándo la ve la gente",
  "Above all in": "Sobre todo en",
  "observations with a date, all over Spain": "observaciones con fecha, en toda España",
  "Vegetation": "Vegetación",
  "Threat": "Amenaza",
  "The books are Anthos and the Iberian vegetation database: their citations carry no date here. Garden plants that no book cites are left out.": "Los libros son Anthos y la base de la vegetación ibérica, y aquí sus citas no llevan fecha. Quedan fuera las plantas de jardín que ningún libro cita.",
  "Subspecies are counted within their species.": "Las subespecies se cuentan dentro de su especie.",
  "Each square is 10 km wide. Its colour says how many different plants have been noted there.": "Cada cuadrado mide 10 km de lado. Su color dice cuántas plantas distintas se han anotado allí.",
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
  "A plant missing from a square may well grow there: it only means that nobody cited it. Pale squares are often places that few botanists have visited.": "Que una planta falte en un cuadrado no quiere decir que no crezca allí, solo que nadie la ha citado. Los cuadrados claros suelen ser sitios por donde han pasado pocos botánicos.",
  "Where the data comes from": "De dónde salen los datos",
  "Other maps in this series": "Otros mapas de esta serie",
  "Suggestions and corrections": "Sugerencias y correcciones",
  "plant": "planta",
  "plants": "plantas",
  "square": "cuadrado",
  "squares": "cuadrados",
  "Plants of very few places": "Plantas de muy pocos sitios",
  "All the plants": "Todas las plantas",
  "more than": "más de",
  "to": "a",
  "Legend": "Leyenda",
  "Pale or empty can mean little studied, not poor.": "Claro o vacío puede querer decir poco estudiado, no pobre.",
  "Order by": "Ordenar por",
  "How common": "Frecuencia",
  "Name": "Nombre",
  "In alphabetical order": "Por orden alfabético",
  "From the most common to the rarest in Spain": "De la más común a la más rara en España",
  "From the rarest to the most common in Spain": "De la más rara a la más común en España",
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
  "of them in very few places of Spain": "de ellas en muy pocos sitios de España",
  "The darker the square, the more of them.": "Cuanto más oscuro el cuadrado, más hay.",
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
