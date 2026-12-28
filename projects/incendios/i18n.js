// Two languages at birth. English is the source: every string in the code and in the page is
// written in English, and Spanish is a dictionary keyed by that English string, so a missing
// entry degrades to English instead of to a blank. scripts/i18n.test.mjs refuses a missing entry.
//
// Names of real things (people, places, works) are data, never dictionary entries.
// {name} marks a value the code fills in: t('...', { name }).

const ES = {
  'Forest fires in Spain': 'Incendios forestales en España',
  'Every week since 1968': 'Cada semana desde 1968',
  'other interactive projects': 'otros proyectos interactivos',
  'Version and last update': 'Versión y última actualización',
  'Reload to the default view': 'Volver a la vista inicial',
  'Language': 'Idioma',
  'Light or dark': 'Claro u oscuro',
  'About the data': 'Sobre los datos',
  'Filters': 'Filtros',
  'Province or municipality': 'Provincia o municipio',
  'Search a province or municipality': 'Buscar una provincia o un municipio',
  'Size': 'Tamaño',
  'Colour by': 'Color según',
  'Hectares': 'Hectáreas',
  'Number of fires': 'Número de incendios',
  'From 1 ha': 'Desde 1 ha',
  '100 ha or more': '100 ha o más',
  '500 ha or more': '500 ha o más',
  'Clear all': 'Quitar todo',
  'For example:': 'Por ejemplo:',
  'Galicia, October 2017': 'Galicia, octubre de 2017',
  'The year 2025': 'El año 2025',
  'October, 2010–2019': 'Octubre, 2010–2019',
  'Decades': 'Décadas',
  '{value} a year': '{value} al año',
  '{year} alone: {share}': 'solo {year}: {share}',
  '{n} of {all} years': '{n} de {all} años',
  'Share of the hectares of each period burnt in each month.': 'Parte de las hectáreas de cada periodo que se quemó en cada mes.',
  'Share of the fires of each period in each month.': 'Parte de los incendios de cada periodo que hubo en cada mes.',
  'Size of the fires': 'Tamaño de los incendios',
  'Share of the hectares burnt in fires of each size.': 'Parte de las hectáreas quemada en incendios de cada tamaño.',
  'Share of the fires of each size. In the first years few small ones were written down.': 'Parte de los incendios de cada tamaño. En los primeros años se anotaban pocos de los pequeños.',
  'Where the unknown part is large, the others are lower than they were. Touch a cause to see only its fires.': 'Donde la causa desconocida es grande, las demás salen más bajas de lo que fueron. Toca una causa para ver solo sus incendios.',
  '{n} fires': '{n} incendios',
  'July to September: {a} in {from}, {b} in {to}.': 'De julio a septiembre: {a} en {from}, {b} en {to}.',
  '500 ha or more: {a} in {from}, {b} in {to}.': 'De 500 ha o más: {a} en {from}, {b} en {to}.',
  'Years with provinces missing: {list}.': 'Años en que faltan provincias: {list}.',
  '2020–2023 is only four years, so one bad year weighs more. From 2024 there are no records yet, only totals without date or cause.': '2020–2023 son solo cuatro años, así que un año malo pesa más. Desde 2024 todavía no hay partes, solo totales sin fecha ni causa.',
  '{a} to {b} ha': 'de {a} a {b} ha',
  '{a} ha or more': '{a} ha o más',
  'Hectares burnt, by decade': 'Hectáreas quemadas por décadas',
  'Fires, by decade': 'Incendios por décadas',
  'Why other figures differ': 'Por qué otras cifras son distintas',
  'The worst year in the records is 1985, not 1994. The official series gives 484,476 ha for 1985; some summaries leave that year out.': 'El peor año de la estadística es 1985, no 1994. La serie oficial da 484.476 ha para 1985; algunos resúmenes se saltan ese año.',
  'The official totals include fires under 1 ha. The bars here do not, except in the provisional figures, so they are usually a little lower.': 'Los totales oficiales incluyen los incendios de menos de 1 ha. Las barras de esta página no, salvo en las cifras provisionales, y por eso suelen quedar algo por debajo.',
  'EFFIS, the European system, measures the burnt area from satellite images. The ministry adds up what the regions report, so the two do not match.': 'EFFIS, el sistema europeo, mide la superficie quemada con imágenes de satélite. El ministerio suma lo que comunican las comunidades, así que las dos cifras no coinciden.',
  'In two years the public records add up to less than the official series: about 3% in 1978 (439,526 ha in the series) and 5% in 1989 (426,693 ha). With the official figure, 1978 would be the second worst year, ahead of 1994. We do not know why.': 'En dos años los partes públicos suman menos que la serie oficial: cerca de un 3 % en 1978 (439.526 ha en la serie) y un 5 % en 1989 (426.693 ha). Con la cifra oficial, 1978 sería el segundo peor año, por delante de 1994. No sabemos el motivo.',
  'provisional, up to {date}': 'provisional, hasta el {date}',
  'partly provisional': 'en parte provisional',
  'The report of {year} gives no figures by region or province.': 'El avance de {year} no da cifras por comunidad ni por provincia.',
  'Provisional: total of Spain up to {date}. The report gives no figures by province.': 'Provisional: total de España hasta el {date}. El avance no da cifras por provincia.',
  'Provisional totals, without causes: {list}.': 'Totales provisionales, sin causas: {list}.',
  'The report does not name its largest fires.': 'El avance no nombra sus mayores incendios.',
  'no data': 'sin datos',
  'Each circle is a province; its area, the hectares.': 'Cada círculo es una provincia; su área, las hectáreas.',
  'Each circle is a province; its area, the number of fires.': 'Cada círculo es una provincia; su área, el número de incendios.',
  'provisional': 'provisional',
  'Provisional: totals per province from the ministry, without a record for each fire. The hectares include fires under 1 ha.': 'Provisional: totales por provincia del ministerio, sin el parte de cada incendio. Las hectáreas incluyen los incendios de menos de 1 ha.',
  'The provisional figures cannot be split by cause, size, month or municipality.': 'Los datos provisionales no se pueden separar por causa, tamaño, mes ni municipio.',
  'The provisional report does not give the causes.': 'El avance provisional no da las causas.',
  'The {n} of 500 ha or more in the report.': 'Los {n} de 500 ha o más que recoge el avance.',
  'The report lists its largest fires only for the whole of Spain.': 'La lista de los mayores incendios del avance se ve al elegir toda España.',
  'The records of 2024 and later are not public yet: the Series view takes the totals of 2024, 2025 and 2026 (up to 30 November, only for Spain) from the provisional reports, and from the one of 2023 the provinces that are missing. They differ a little from the final figures.': 'Los partes de 2024 en adelante todavía no son públicos: la vista Series toma los totales de 2024, 2025 y 2026 (hasta el 30 de noviembre y solo de España) de los avances provisionales, y del de 2023 las provincias que faltan. Varían un poco respecto a los definitivos.',
  'View': 'Vista',
  'Drawing': 'Dibujo',
  'Calendar': 'Calendario',
  'Series': 'Series',
  'Spain': 'España',
  'Share of the land burnt each year': 'Parte del territorio quemada cada año',
  'Hectares burnt each year': 'Hectáreas quemadas cada año',
  'Fires each year per 100 km²': 'Incendios al año por cada 100 km²',
  'Fires each year': 'Incendios al año',
  'comparison': 'comparación',
  'Mean of nine years.': 'Media de nueve años.',
  'mean of nine years': 'media de nueve años',
  'one year': 'un año',
  'Remove {name}': 'Quitar {name}',
  'The line stops where the source lacks too many years.': 'La línea se corta donde faltan demasiados años en la fuente.',
  'Highest year: {year}, {value}.': 'Año más alto: {year}, {value}.',
  'Mean: {value} a year.': 'Media: {value} al año.',
  'Half of the total is in {n} of the {all} years.': 'La mitad del total está en {n} de los {all} años.',
  'Regions': 'Comunidades',
  'Provinces': 'Provincias',
  'Municipalities': 'Municipios',
  'Places': 'Lugares',
  'Measure': 'Medida',
  'Total': 'Total',
  'By its area': 'Según su superficie',
  'Order': 'Orden',
  'Most first': 'De más a menos',
  'Least first': 'De menos a más',
  'Time of year': 'Época del año',
  'Whole year': 'Todo el año',
  'Mean of a year, over the years with records.': 'Media de un año, con los años que tienen partes.',
  'Year {year}.': 'Año {year}.',
  'Each small chart has its own scale. Touch up to four places to compare them.': 'Cada gráfico pequeño tiene su propia escala. Toca hasta cuatro lugares para compararlos.',
  'From 1983. A fire counts whole where it started, even if it burnt other municipalities.': 'Desde 1983. Un incendio cuenta entero donde empezó, aunque quemara otros municipios.',
  '{n} years': '{n} años',
  'Calendar: one row per year, one column per week': 'Calendario: una fila por año, una columna por semana',
  'Total of the year': 'Total del año',
  'Hectares burnt per week': 'Hectáreas quemadas por semana',
  'Fires per week': 'Incendios por semana',
  'from': 'desde',
  'no records': 'sin partes',
  'All years together': 'Todos los años juntos',
  'Previous': 'Anterior',
  'Next': 'Siguiente',
  'Remove the selection': 'Quitar la selección',
  'Close': 'Cerrar',
  'Suggestions and corrections': 'Sugerencias y correcciones',
  'Suggest a correction': 'Sugerir una corrección',
  'Source': 'Fuente',
  'Where': 'Dónde',
  'Causes': 'Causas',
  'Largest fires': 'Los mayores incendios',
  'Lightning': 'Rayo',
  'Negligence or accident': 'Negligencia o accidente',
  'Intentional': 'Intencionado',
  'Unknown cause': 'Causa desconocida',
  'Rekindled': 'Reproducido',
  'fires': 'incendios',
  'fire': 'incendio',
  '{a} to {b}': '{a} a {b}',
  '{a}–{b}': '{a} al {b}',
  'Week of {span}': 'Semana del {span}',
  '{span}, {year}': '{span} de {year}',
  '{month} of every year': '{month} de todos los años',
  '{month} {year}': '{month} de {year}',
  'every year, {a} to {b}': 'todos los años, del {a} al {b}',
  'Year {n} of {all} by hectares': 'Año {n} de {all} por hectáreas',
  'Year {n} of {all} by number of fires': 'Año {n} de {all} por número de incendios',
  'No records in the source for: {list}.': 'La fuente no tiene partes de: {list}.',
  'The source does not name municipalities before 1983.': 'La fuente no da el municipio antes de 1983.',
  'Each circle is a municipality; its area, the hectares.': 'Cada círculo es un municipio; su área, las hectáreas.',
  'Each circle is a municipality; its area, the number of fires.': 'Cada círculo es un municipio; su área, el número de incendios.',
  'Hollow: only the province is known.': 'Hueco: solo consta la provincia.',
  'The municipality with most: {name}, {value}.': 'El municipio con más: {name}, {value}.',
  'Without a place on the map: {n}.': 'Sin sitio en el mapa: {n}.',
  'provinces missing': 'faltan provincias',
  'Only here': 'Ver solo este lugar',
  'Municipality not recorded': 'Municipio sin anotar',
  'It came from another province': 'Vino de otra provincia',
  'It came from {place}': 'Vino de {place}',
  'Nothing in this selection.': 'Nada en esta selección.',
  'Show more': 'Ver más',
  'Detected': 'Detectado',
  'Put out': 'Extinguido',
  'With trees': 'Con árboles',
  'Without trees': 'Sin árboles',
  'Cause': 'Causa',
  'Reason': 'Motivo',
  'Near': 'Lugar',
  'Point of origin': 'Punto de inicio',
  'Record': 'Parte',
  'Share of the hectares and number of fires. Touch one to see only that cause.': 'Parte de las hectáreas y número de incendios. Toca una para ver solo esa causa.',
  'Region': 'Comunidad',
  'Province': 'Provincia',
  'Nothing with that name.': 'Nada con ese nombre.',
  'The data could not be loaded. Check your connection and reload the page.': 'No se pudieron cargar los datos. Comprueba la conexión y recarga la página.',
  'What is here': 'Qué hay aquí',
  'What cannot be compared': 'Qué no se puede comparar',
  'Records per year': 'Partes por año',
  '1 ha or more': 'de 1 ha o más',
  'under 1 ha': 'de menos de 1 ha',
  'The record that the regional services fill in for each forest fire, gathered by the ministry: {records} records from {first} to {last}. This page draws the {fires} of 1 hectare or more. The other {small} add {share} of the hectares and are only counted in the chart below.':
    'El parte que rellenan los servicios de cada comunidad por cada incendio forestal, reunido por el ministerio: {records} partes de {first} a {last}. Esta página dibuja los {fires} de 1 hectárea o más. Los otros {small} suman el {share} de las hectáreas y solo se cuentan en el gráfico de abajo.',
  'The number of small fires: in the first years few were written down. That is why the page starts at 1 hectare.':
    'El número de incendios pequeños: en los primeros años se anotaban pocos. Por eso la página empieza en 1 hectárea.',
  'Years with provinces missing: 12 in 1979 that do have records in 1978 and 1980; in 2023, Catalonia, the Canary Islands and Navarre. Navarre has no records before 1985, in 1988 or from 1995 to 2001.':
    'Los años en que faltan provincias: en 1979, 12 que sí tienen partes en 1978 y 1980; en 2023, Cataluña, Canarias y Navarra. Navarra no tiene partes antes de 1985, en 1988 ni de 1995 a 2001.',
  'The municipality, unknown before 1983. The exact point is missing in most fires up to 2000.':
    'El municipio, que no consta antes de 1983. El punto exacto falta en la mayoría de los incendios hasta 2000.',
  'The detailed causes: the list grew in 2005 and in 2016, so the page compares only the large groups. Rekindled fires are noted since 1998.':
    'Las causas detalladas: la lista creció en 2005 y en 2016, así que la página solo compara los grupos grandes. Los reproducidos se anotan desde 1998.',
  'A fire is filed under the municipality where it started, even if it burnt others. One that crossed into another province can have a record in each.':
    'Un incendio figura en el municipio donde empezó, aunque quemara otros. El que pasó a otra provincia puede tener un parte en cada una.',
  'General Statistics of Forest Fires (EGIF), Ministry for the Ecological Transition, with the regional governments': 'Estadística General de Incendios Forestales (EGIF), Ministerio para la Transición Ecológica, con las comunidades autónomas',
  'downloaded on': 'descargada el',
  'Municipalities: INE. Outlines: © EuroGeographics.': 'Municipios: INE. Contornos: © EuroGeographics.',
};

export const DICTS = { es: ES };
export const LANGS = ['en', 'es'];
const KEY = 'incendios.lang';
const inBrowser = typeof document !== 'undefined';

// A language asked for in the address counts as chosen, so the link keeps saying it.
let asked = null;
export function chosen() { try { return localStorage.getItem(KEY) || asked; } catch { return asked; } }
// The address wins, then what this reader chose before, then Spanish: the subject and most readers are Spanish.
function pick() {
  if (!inBrowser) return 'en';
  const inAddress = new URLSearchParams(location.search).get('lang');
  asked = LANGS.includes(inAddress) ? inAddress : null;
  return [asked, chosen()].find(l => LANGS.includes(l)) || 'es';
}
export let lang = pick();
export const t = (s, fill) => { const said = (DICTS[lang] && DICTS[lang][s]) || s; return fill ? said.replace(/\{(\w+)\}/g, (_, k) => fill[k]) : said; };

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
