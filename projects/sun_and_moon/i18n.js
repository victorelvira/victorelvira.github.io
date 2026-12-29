// Two languages at birth. English is the source: every string in the code and in the page is
// written in English, and Spanish is a dictionary keyed by that English string, so a missing
// entry degrades to English instead of to a blank. scripts/i18n.test.mjs refuses a missing entry.
//
// Names of real things (people, places, works) are data, never dictionary entries.

const ES = {
  ["Sun and Moon"]: "Sol y luna",
  ["Where they rise and set, behind the terrain in front of you"]: "Por dónde salen y se ponen, con el relieve que tienes delante",
  'other interactive projects': 'otros proyectos interactivos',
  'Version and last update': 'Versión y última actualización',
  'Reload to the default view': 'Volver a la vista inicial',
  'Language': 'Idioma',
  'Suggestions and corrections': 'Sugerencias y correcciones',
  'Place': 'Lugar',
  'Place and date': 'Lugar y fecha',
  'A point of your own': 'Un punto elegido por ti',
  'Latitude, longitude': 'Latitud, longitud',
  'Eyes above the ground (m)': 'Ojos sobre el suelo (m)',
  'Time zone (automatic)': 'Zona horaria (automática)',
  'Date': 'Fecha',
  'Sunset': 'Puesta de sol',
  'Sunrise': 'Salida del sol',
  'Moonset': 'Puesta de luna',
  'Moonrise': 'Salida de la luna',
  'Now': 'Ahora',
  'Zoom in': 'Acercar',
  'Zoom out': 'Alejar',
  'Play the day': 'Animar el día',
  'Time': 'Hora',
  'Panorama of the horizon with the paths of the sun and the moon': 'Panorama del horizonte con el recorrido del sol y de la luna',
  'sun this day': 'sol este día',
  'moon this day': 'luna este día',
  'sun at the solstices': 'sol en los solsticios',
  'Drag to turn, two fingers to zoom and tilt, tap to choose a target. Altitudes are in degrees.': 'Arrastra para girar, dos dedos para acercar y subir o bajar la vista, toca para elegir un objetivo. Las alturas van en grados.',
  'One finger turns. Two fingers zoom and tilt.': 'Un dedo gira. Dos dedos acercan y suben o bajan.',
  'Here and now': 'Aquí y ahora',
  'Full screen': 'Pantalla completa',
  'Follow the phone': 'Seguir al móvil',
  'Point with the back of the phone. If it does not match, drag until a hill falls in its place.': 'Apunta con la parte de atrás del móvil. Si no coincide, arrastra hasta que un monte quede en su sitio.',
  'Without permission to read how the phone moves, the panorama cannot follow it. Drag it with your finger.': 'Sin permiso para leer cómo se mueve el móvil, el panorama no puede seguirlo. Muévelo con el dedo.',
  'This device does not say where it points. Drag the panorama with your finger.': 'Este dispositivo no dice hacia dónde apunta. Mueve el panorama con el dedo.',
  'Close': 'Cerrar',
  'Which days does it fall right there?': '¿Qué días cae justo ahí?',
  'Body': 'Astro',
  'Sun': 'Sol',
  'Moon': 'Luna',
  'Margin on each side': 'Margen a cada lado',
  'Only a nearly full moon (90 % or more)': 'Solo luna casi llena (90 % o más)',
  'Remove the target': 'Quitar el objetivo',
  'Your point and the directions': 'Tu punto y las direcciones',
  'What a tap on the map does': 'Qué hace tocar el mapa',
  'Move my point': 'Mover mi punto',
  'Choose a target': 'Elegir objetivo',
  'Map with the directions of rising and setting': 'Mapa con las direcciones de salida y puesta',
  'See it on the map': 'Ver en el mapa',
  'Kind of map': 'Tipo de mapa',
  'Streets': 'Calles',
  'Aerial photo': 'Foto aérea',
  'Relief': 'Relieve',
  'Back to my point': 'Volver a mi punto',
  'The red dot is your point: drag it, or tap the map, to put it in the exact spot. Each circle marks the land that covers the sun or the moon. A line with no circle ends over the sea.': 'El punto rojo es tu sitio: arrástralo, o toca el mapa, para ponerlo en el lugar exacto. Cada círculo marca el terreno que tapa el sol o la luna. Una línea sin círculo acaba sobre el mar.',
  'Bearing through the year': 'Rumbo a lo largo del año',
  'Time through the year': 'Hora a lo largo del año',
  'over the sea': 'sobre el mar',
  'behind the terrain': 'tras el relieve',
  'with a flat horizon': 'con horizonte plano',
  'Tap a day to open it.': 'Toca un día para abrirlo.',
  'In Spain the first 6 km are detailed, with the trees of the hills. Houses, and trees on flat ground, only count with their button. Nothing closer than 40 m is seen. Land below sea level counts as sea. The time zone is worked out from the point: next to a border, check it. Refraction changes with the weather: near the horizon the time can move by a couple of minutes.': 'En España los primeros 6 km son detallados, con los árboles de los montes. Las casas, y los árboles en terreno llano, solo cuentan con su botón. Lo que está a menos de 40 m no se ve. La tierra por debajo del nivel del mar cuenta como mar. La zona horaria se deduce del punto: junto a una frontera, compruébala. La refracción cambia con el tiempo que haga: cerca del horizonte la hora puede variar un par de minutos.',
  'Elevation: MDT05 and MDS05, CC BY 4.0 scne.es, in Spain; Terrain Tiles (Mapzen, AWS Open Data), with SRTM, EU-DEM, GMTED2010, ETOPO1 and other data. Photos: PNOA, CC BY 4.0 scne.es, in Spain; EOxCloudless 2016 by EOX (modified Copernicus Sentinel data), CC BY 4.0. Names: © OpenStreetMap contributors. Astronomy: algorithms by Jean Meeus, checked against JPL Horizons.': 'Elevación: MDT05 y MDS05, CC BY 4.0 scne.es, en España; Terrain Tiles (Mapzen, AWS Open Data), con datos de SRTM, EU-DEM, GMTED2010, ETOPO1 y otros. Fotos: PNOA, CC BY 4.0 scne.es, en España; EOxCloudless 2016 de EOX (con datos Copernicus Sentinel modificados), CC BY 4.0. Nombres: © colaboradores de OpenStreetMap. Astronomía: algoritmos de Jean Meeus, contrastados con JPL Horizons.',
  'Over the open <strong>sea</strong>, no land in front.': 'Sobre el <strong>mar</strong>, sin tierra delante.',
  'Behind the <strong>terrain</strong>: land {d} away, {h} m high.': 'Tras el <strong>relieve</strong>: terreno a {d}, a {h} m de altitud.',
  'Same time as with a flat horizon.': 'A la misma hora que con horizonte plano.',
  '{n} min before a flat horizon ({at}).': '{n} min antes que con horizonte plano ({at}).',
  '{n} min after a flat horizon ({at}).': '{n} min después que con horizonte plano ({at}).',
  'Bearing {az}° ({p}), {alt}° high.': 'Rumbo {az}° ({p}), a {alt}° de altura.',
  'new': 'nueva',
  'full': 'llena',
  'waxing': 'creciente',
  'waning': 'menguante',
  'It does not appear today.': 'Hoy no aparece.',
  'It does not hide today.': 'Hoy no se oculta.',
  'back at {at}': 'reaparece a las {at}',
  'hidden at {at}': 'se oculta a las {at}',
  'The sun, in between': 'El sol, además',
  'The terrain covers it for a while:': 'El relieve lo tapa a ratos:',
  'in sight': 'a la vista',
  'below the horizon': 'bajo el horizonte',
  '{name}: bearing {az}°, altitude {alt}°': '{name}: rumbo {az}°, altura {alt}°',
  'Target': 'Objetivo',
  'Sunset through the year': 'La puesta de sol a lo largo del año',
  'Sunrise through the year': 'La salida del sol a lo largo del año',
  'Computing the year…': 'Calculando el año…',
  'There is none this year.': 'Este año no hay ninguna.',
  'In {y} the sun sets over the sea on {sea} days and behind the terrain on {land}.': 'En {y} el sol se pone sobre el mar {sea} días y tras el relieve {land}.',
  'In {y} the sun rises over the sea on {sea} days and behind the terrain on {land}.': 'En {y} el sol sale sobre el mar {sea} días y tras el relieve {land}.',
  'Over the sea: {when}.': 'Sobre el mar: {when}.',
  'It goes from {a}° ({da}) to {b}° ({db}).': 'Va de {a}° ({da}) a {b}° ({db}).',
  'Bearing (degrees from north)': 'Rumbo (grados desde el norte)',
  'Local time': 'Hora local',
  'land {d} away': 'terreno a {d}',
  'That point is out of reach: choose one more than 40 m and less than 150 km away.': 'Ese punto está fuera de alcance: elige uno a más de 40 m y a menos de 150 km.',
  'Tap a hill, an island or a gap of sea in the panorama, or choose it on the map with "Choose a target".': 'Toca un monte, una isla o un hueco de mar en el panorama, o elígelo en el mapa con "Elegir objetivo".',
  'Target at bearing {az}° ({p}): sea horizon.': 'Objetivo a rumbo {az}° ({p}): horizonte de mar.',
  'Target at bearing {az}° ({p}): land {d} away, {h} m high.': 'Objetivo a rumbo {az}° ({p}): terreno a {d}, a {h} m de altitud.',
  'You cannot see it from here: the land {f} away covers it. The days are those of that direction.': 'Desde aquí no se ve: lo tapa el terreno que hay a {f}. Los días son los de esa dirección.',
  'Higher land shows behind it, {f} away. The body hides behind that one, in the same direction.': 'Detrás asoma terreno más alto, a {f}. El astro se oculta tras ese, en la misma dirección.',
  'daylight': 'de día',
  'golden hour': 'hora dorada',
  'blue hour': 'hora azul',
  'twilight': 'crepúsculo',
  'night': 'noche',
  'centred': 'centrado',
  '{n}° to the left': '{n}° a la izquierda',
  '{n}° to the right': '{n}° a la derecha',
  'Computing the next 12 months…': 'Calculando los próximos 12 meses…',
  'No day between {a} and {b}: it never appears or hides less than {m}° from there.': 'Ningún día entre el {a} y el {b}: nunca aparece ni se oculta a menos de {m}° de ahí.',
  'The sun never rises or sets there.': 'El sol nunca sale ni se pone por ahí.',
  'The moon never rises or sets there.': 'La luna nunca sale ni se pone por ahí.',
  'From this place it always rises between {a} and {b}, and sets between {c} and {d}. Try a hill in one of those stretches: they are marked on the skyline of the panorama.': 'Desde este sitio sale siempre entre el {a} y el {b}, y se pone entre el {c} y el {d}. Prueba con un monte de uno de esos tramos: están marcados en el horizonte del panorama.',
  'where the sun rises and sets through the year': 'por donde sale y se pone el sol en el año',
  'where the moon rises and sets through the year': 'por donde sale y se pone la luna en el año',
  'The closest: {d} at {at}, {side}.': 'Lo más cerca: el {d} a las {at}, {side}.',
  'Between {a} and {b}: days, {n}; passes, {p}. In yellow, the best centred of each pass. Tap a date to see it in the panorama.': 'Entre el {a} y el {b}: días, {n}; pasadas, {p}. En amarillo, el más centrado de cada pasada. Toca una fecha para verla en el panorama.',
  'Day': 'Día',
  'What it does': 'Qué hace',
  'From the target': 'Respecto al objetivo',
  'Lit': 'Iluminada',
  'Light': 'Luz',
  'appears': 'aparece',
  'hides': 'se oculta',
  'Computing the horizon…': 'Calculando el horizonte…',
  'The terrain could not be downloaded, and without it there is no real horizon. Check your connection and choose the place again.': 'No se ha podido descargar el relieve, y sin él no hay horizonte real. Comprueba la conexión y vuelve a elegir el lugar.',
  'skyline at {alt}°': 'horizonte a {alt}°',
  'sea': 'mar',
  'land {d} away, {h} m high': 'terreno a {d}, a {h} m de altitud',
  'Where I am': 'Dónde estoy',
  'Locating…': 'Localizando…',
  'Your position, give or take {d}.': 'Tu posición, con un margen de {d}.',
  'This browser cannot give your position here.': 'Este navegador no puede dar tu posición aquí.',
  'Latitudes beyond 80° are not covered.': 'Las latitudes de más de 80° no están cubiertas.',
  'You have not given permission to use your position. You can tap the map instead.': 'No has dado permiso para usar tu posición. También puedes tocar el mapa.',
  'Your position could not be found. Try again, or tap the map.': 'No se ha podido encontrar tu posición. Inténtalo otra vez o toca el mapa.',
  'Detailed terrain of Spain up to 6 km; the general one beyond.': 'Relieve detallado de España hasta 6 km; más allá, el general.',
  'The houses and trees close by count: they are the grey shapes.': 'Las casas y los árboles cercanos cuentan: son las siluetas grises.',
  'The houses and trees close by do not count: with the button they do.': 'Las casas y los árboles cercanos no cuentan: con el botón, sí.',
  'Houses and trees close by': 'Casas y árboles cercanos',
  'Light': 'Luz',
  'as the hour': 'según la hora',
  'day': 'de día',
  'night': 'de noche',
  'The detailed terrain of Spain did not answer, so this is the general one: a hill close by can be higher than it looks here.': 'El relieve detallado de España no ha respondido y este es el general: un monte cercano puede ser más alto de lo que se ve aquí.',
  'General terrain, without trees or buildings: a hill close by can be higher than it looks here.': 'Relieve general, sin árboles ni edificios: un monte cercano puede ser más alto de lo que se ve aquí.',
};

export const DICTS = { es: ES };
export const LANGS = ['en', 'es'];
const KEY = 'sun_and_moon.lang';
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
