// Two languages at birth. English is the source: every string in the code and in the page is
// written in English, and Spanish is a dictionary keyed by that English string, so a missing
// entry degrades to English instead of to a blank. scripts/i18n.test.mjs refuses a missing entry.
//
// Names of real things (people, places, works) are data, never dictionary entries.
// CHANGE ME (4 of 5): when you rename a column or add a sentence, add its Spanish here.

const ES = {
  ["La mecánica del caracol: an archive"]: "La mecánica del caracol: el archivo",
  ["The data of every located episode of Eva Caballero's daily science programme on Radio Euskadi. Unofficial. With the links to every audio found."]: "Los datos de todos los episodios localizados del programa diario de ciencia de Eva Caballero en Radio Euskadi. No oficial. Con los links a todos los audios encontrados.",
  'About': 'Acerca de',
  'Sources and dates of retrieval': 'Fuentes y fechas de consulta',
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
  'Show all topics': 'Ver todos los temas',
  'Show fewer': 'Ver menos',
  'picked': 'elegidos',
  'All': 'Todo',
  'more': 'más',
  'known only': 'solo con dato',
  'Hide what has no value here': 'Ocultar lo que no tiene este dato',
  'with no': 'sin',
  'pass that filter.': 'pasan ese filtro.',
  'only': 'solo',
  'hide': 'ocultar',
  'Experimental': 'Experimental',
  'What is this?': '¿Qué es esto?',
  'You can keep favourites with the heart and hide records with the cross. They are saved only in this browser: if you clear its data or cookies, or open the page in another browser or device, they are gone.': 'Puedes guardar favoritos con el corazón y ocultar registros con la cruz. Se guardan solo en este navegador: si borras sus datos o cookies, o abres la página en otro navegador o dispositivo, se pierden.',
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
  'Show all': 'Ver todas',
  'Corrected by hand': 'Corregido a mano',
  'Nothing with an image in this selection.': 'Nada con imagen en esta selección.',
  'have no image and are only in the table.': 'no tienen imagen y solo están en la tabla.',
  'Data built': 'Datos generados el',
  'retrieved': 'consultado el',
  'Calendar': "Calendario",
  'Title': "Título",
  'Date': "Fecha",
  'Season': "Temporada",
  'Where it was found': "Dónde se ha encontrado",
  'Sources': "Fuentes",
  'How sure the date is': "Seguridad de la fecha",
  'Broadcast slot': "Franja de emisión",
  'Episode number': "Número de episodio",
  'Minutes': "Minutos",
  'Summary': "Resumen",
  'Same title, another record': "Mismo título, otro registro",
  'Also dated this day': "Con la misma fecha",
  'seasons have nothing in this selection and are not drawn.': "temporadas no tienen nada en esta selección y no se dibujan.",
  'records': "registros",
  'days': "días",
  'Key': 'Leyenda',
  'a record outside your selection': 'hay registro, fuera de tu selección',
  'more than one record that day': 'más de un registro ese día',
  'nothing found that day': 'nada localizado ese día',
  'have no date and are in the table': "no tienen fecha y están en la tabla",
  'One square per day, Monday on top, each season from September to August. A coloured square is a day with a record, by where it was found; a dot marks more than one. A grey square is a day with nothing found, which does not mean there was no programme.': "Un cuadrado por día, con el lunes arriba y cada temporada de septiembre a agosto. Un cuadrado de color es un día con algún registro, según dónde se ha encontrado; un punto indica que hay más de uno. Un cuadrado gris es un día sin nada localizado, lo que no significa que no hubiera programa.",
  'No date in any source': "Sin fecha en ninguna fuente",
  'no.': "n.º",
  'may ask you to register': "puede pedir registro",
  'The season is worked out from the date, no source states it.': "La temporada se deduce de la fecha, ninguna fuente la indica.",
  'Joined by the date and a similar title, an inference of this catalogue and not a statement of either source': "Unido por la fecha y un título parecido, una inferencia de este catálogo y no una afirmación de ninguna de las fuentes",
  'days with a programme': "días con programa",
  'The only date is the last update of the page, which can be later than the broadcast.': "La única fecha es la última actualización de la página, que puede ser posterior a la emisión.",
  'Summary as published by': "Resumen tal como lo publica",
  'No summary in any source.': "Sin resumen en ninguna fuente.",
  'Where to listen': "Dónde escucharlo",
  'The date, source by source': "La fecha, fuente por fuente",
  'Shown': "Se muestra",
  'What each source gave': "Qué dio cada fuente",
  'EITB archive': "Archivo de EITB",
  'eitb.eus audio page': "Ficha de audio en eitb.eus",
  'eitb.eus text note': "Nota de texto en eitb.eus",
  'iVoox only': "Solo en iVoox",
  'Evening': "Noche",
  'Early morning': "Madrugada",
  'Two or more sources agree': "Dos o más fuentes coinciden",
  'One source': "Una sola fuente",
  'Sources differ': "Las fuentes no coinciden",
  'Last update only': "Solo fecha de actualización",
  'EITB schedule': "Parrilla de EITB",
  'eitb.eus page': "Página de eitb.eus",
  'eitb.eus file path': "Ruta del archivo en eitb.eus",
  '2011 podcast feed (Wayback Machine)': "Feed del pódcast de 2011 (Wayback Machine)",
  'iVoox (listener channel)': "iVoox (canal de un oyente)",
  'eitb.eus last update': "Última actualización en eitb.eus",
  'What this is': "Qué es esto",
  'Suggestions and corrections': "Sugerencias y correcciones",
  'Suggest a correction': "Sugerir una corrección",
  'An unofficial catalogue of La mecánica del caracol, the science programme Eva Caballero has presented on Radio Euskadi since 6 September 2010. It is not made by EITB and has no agreement with it.': "Un catálogo no oficial de La mecánica del caracol, el programa de ciencia que Eva Caballero presenta en Radio Euskadi desde el 6 de septiembre de 2010. No lo hace EITB ni hay acuerdo alguno con EITB.",
  'No audio is stored here. Every record links to the page where its owner publishes it: EITB Artxiboa, GUAU, eitb.eus or iVoox. Some of those players ask you to register.': "Aquí no se guarda ningún audio. Cada registro enlaza a la página donde lo publica su titular: EITB Artxiboa, GUAU, eitb.eus o iVoox. Algunos de esos reproductores piden registro.",
  'The count is what has been located, not how many programmes were broadcast. The first season, 2010-2011, is mostly missing, and so is part of 2024. A record that is not here has not been found yet: that does not mean it is lost.': "La cifra es lo que se ha localizado, no cuántos programas se emitieron. Falta casi toda la primera temporada, 2010-2011, y parte de 2024. Un registro que no está aquí aún no se ha encontrado: eso no significa que se haya perdido.",
  'Each record says which source gave its title, its date and its summary. When sources disagree on a date, all of them are shown. Records are joined only by an identifier or an identical title; a pairing made from the date and a similar title is marked as an inference.': "Cada registro dice qué fuente dio su título, su fecha y su resumen. Cuando las fuentes no coinciden en una fecha, se muestran todas. Los registros solo se unen por un identificador o por un título idéntico; una unión hecha por la fecha y un título parecido se marca como deducción.",
  'Person': "Persona",
  'People': "Personas",
  'Seasons': "Temporadas",
  'Layout': "Disposición",
  'Colour by': 'El color indica',
  'Source': 'Fuente',
  'Topic': 'Tema',
  'Regular voices': 'Voces habituales',
  'several that day: the mark is split': 'varios ese día: la marca se parte',
  'no topic': 'sin tema',
  'none of these ten': 'ninguna de estas diez',
  'Weeks': "Semanas",
  'Year in a line': "Año en línea",
  'One row per season, one mark per day, September on the left and August on the right. A coloured mark is a day with a record, by where it was found; the number is the records in that row. A gap is a day with nothing found, which does not mean there was no programme.': "Una fila por temporada y una marca por día, con septiembre a la izquierda y agosto a la derecha. Una marca de color es un día con algún registro, según dónde se ha encontrado; el número es el de registros de esa fila. Un hueco es un día sin nada localizado, lo que no significa que no hubiera programa.",
  'People named most': "Personas más nombradas",
  'Names are read out of titles and summaries by a program: some are missing, and a person named is not always a guest.': "Los nombres los saca un programa de los títulos y los resúmenes: faltan algunos, y una persona nombrada no siempre es una invitada.",
  'People named': "Personas nombradas",
  'Show only the records that name this person': "Ver solo los registros que nombran a esta persona",
  'The director is in every record and is left out of these bars.': 'La directora figura en todos los registros y no entra en estas barras.',
  'filed under every record for that role, whether or not the source names them.': 'figura en todos los registros por ese papel, la nombre o no la fuente.',
  'Read out of the title and the summary by a program, not stated as a list by any source.': "Sacadas del título y del resumen por un programa; ninguna fuente las da como lista.",
  'Search a topic or a person: volcanoes, Raúl Ibáñez…': "Busca un tema o una persona: volcanes, Raúl Ibáñez…",
  'Only a Basque summary was found.': 'Solo se ha encontrado un resumen en euskera.',
  'Topics': "Temas",
  'Records': "Registros",
  'First': "Primera",
  'Last': "Última",
  'No person is named in this selection.': "Ninguna persona aparece nombrada en esta selección.",
  'people named in': "personas nombradas en",
  'First and last are the dates of the first and the last record that names them, among those located.': "Primera y última son las fechas del primer y del último registro que las nombra, entre los localizados.",
  'Worked out by a program from the words of each part of the title and the summary: a guide, not a classification by the programme.': "Deducidos por un programa a partir de las palabras de cada parte del título y del resumen: una orientación, no una clasificación del propio programa.",
  'Fine topics (model)': "Temas finos (modelo)",
  'Found by a statistical model that groups sentences by the words they share; the names were given by hand. It misses much and is sometimes wrong.': "Hallados por un modelo estadístico que agrupa frases según las palabras que comparten; los nombres se pusieron a mano. Se deja mucho sin clasificar y a veces se equivoca.",
  'The data could not be loaded. Check your connection and reload the page.': 'No se pudieron cargar los datos. Comprueba la conexión y recarga la página.',
};

export const DICTS = { es: ES };
// Spanish only, by the author's decision (2026-12-04). The code keeps writing its strings in English and
// this dictionary says them; to bring English back, add 'en' here and the two buttons in the page.
export const LANGS = ['es'];
const KEY = 'caracol.lang';
const inBrowser = typeof document !== 'undefined';

// A language asked for in the address counts as chosen, so the link keeps saying it.
let asked = null;
export function chosen() { return LANGS.length > 1 ? (() => { try { return localStorage.getItem(KEY) || asked; } catch { return asked; } })() : null; }
// The address wins, then what this reader chose before, then the browser, then English.
function pick() {
  if (LANGS.length === 1) return LANGS[0];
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
