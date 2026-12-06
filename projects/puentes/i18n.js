// Two languages at birth. English is the source: every string in the code and in the page is
// written in English, and Spanish is a dictionary keyed by that English string, so a missing
// entry degrades to English instead of to a blank. scripts/i18n.test.mjs refuses a missing entry.
//
// Names of real things (people, places, works) are data, never dictionary entries.

const ES = {
  "Language Bridges": "Puentes entre idiomas",
  "What to learn next, given the languages you already know": "Qué aprender primero, según los idiomas que ya sabes",
  "other interactive projects": "otros proyectos interactivos",
  "Version and last update": "Versión y última actualización",
  "Reload to the default view": "Volver a la vista inicial",
  "Language": "Idioma",
  "View": "Vista",
  "Close": "Cerrar",
  "Suggestions and corrections": "Sugerencias y correcciones",
  "Suggest a correction": "Sugerir una corrección",
  "The data could not be loaded. Check your connection and reload the page.": "No se pudieron cargar los datos. Comprueba la conexión y recarga la página.",
  "Study guide": "Guía de estudio",
  "Histograms": "Histogramas",
  "Transport": "Transporte",
  "Tuples": "Tuplas",
  "What you know": "Lo que sabes",
  "Several languages": "Varios idiomas",
  "add up": "se suman",
  "only the closest counts": "solo cuenta el más parecido",
  "Spanish": "Español",
  "French": "Francés",
  "English": "Inglés",
  "none": "nada",
  "A, beginner": "A, inicial",
  "B, intermediate": "B, intermedio",
  "C, advanced": "C, avanzado",
  "native": "nativo",
  "False friend": "Falso amigo",
  "looks like nothing you know": "no se parece a nada que sepas",
  "What to learn first": "Qué aprender primero",
  "The words that add most understanding for the effort they take, given what you know. Tick the ones you have learned.": "Las palabras que más comprensión añaden por el esfuerzo que cuestan, según lo que sabes. Marca las que ya hayas aprendido.",
  "Lesson": "Lección",
  "after it you understand": "al acabarla entiendes el",
  "Learned": "Aprendida",
  "More lessons": "Más lecciones",
  "words": "palabras",
  "probability that you understand the word without studying it, %": "probabilidad de entender la palabra sin estudiarla, %",
  "of a text": "de un texto",
  "understood": "entendido",
  "Understood": "Se entiende",
  "How much of a text you understand": "Cuánto entiendes de un texto",
  "Each bar is the share of the words in a text. Those on the left are the ones to learn. Press a bar to see its words.": "Cada barra es la parte de las palabras de un texto. Las de la izquierda son las que hay que aprender. Pulsa una barra para ver sus palabras.",
  "The 60 commonest words": "Las 60 palabras más frecuentes",
  "Length: how often the word appears. The dark part is what you would miss.": "Longitud: cuánto aparece la palabra. La parte oscura es lo que te perderías.",
  "missing": "falta",
  "From what you know to Italian": "De lo que sabes al italiano",
  "Each Italian word is reached from the closest word you know. The coloured part is how far that word takes you, the thickness is how often the Italian word appears. Grey is the distance left to learn.": "A cada palabra italiana se llega desde la más parecida que sabes. La parte de color es hasta dónde te lleva, y el grosor, cuánto aparece la palabra italiana. El gris es la distancia que falta por aprender.",
  "Frequent tuples you would miss": "Tuplas frecuentes que te perderías",
  "Sequences of two or three words, from written Italian. The chance of understanding one is the product of its words, so set phrases with easy words look easier than they are. Underlined: the words that hold you back.": "Secuencias de dos o tres palabras, del italiano escrito. La probabilidad de entender una es el producto de sus palabras, así que las frases hechas con palabras fáciles parecen más fáciles de lo que son. Subrayadas: las palabras que te frenan.",
  "Tuple": "Tupla",
  "no data, average used": "sin dato, se usa la media",
  "recognised": "se reconoce",
  "by its likeness to": "por su parecido con",
  "Frequency": "Frecuencia",
  "number": "número",
  "of the words in an Italian text, understood today": "de las palabras de un texto italiano, entendidas hoy",
  "Data": "Datos",
  // the Course view (course.js)
  "Course": "Curso",
  "Loading…": "Cargando…",
  "What to study first, measured": "Qué estudiar primero, medido",
  "The order that brings your reading closest to a native speaker’s, compared with the usual order by frequency. Measured on 4.4 million subtitle lines.": "El orden que más acerca tu lectura a la de un nativo, comparado con el orden habitual por frecuencia. Medido en 4,4 millones de frases de subtítulos.",
  "Who learns": "Quién aprende",
  "Spanish → Italian": "Español → italiano",
  "Italian → Spanish": "Italiano → español",
  "of an Italian text a Spanish speaker understands before studying, by the toy reader": "de un texto en italiano entiende un hispanohablante antes de estudiar, según el lector de juguete",
  "of a Spanish text an Italian speaker understands before studying, by the toy reader": "de un texto en español entiende un italiano antes de estudiar, según el lector de juguete",
  "after 150 steps in this order. By frequency:": "tras 150 pasos en este orden. Por frecuencia:",
  "Difference, 95 % interval:": "Diferencia, intervalo del 95 %:",
  "to": "a",
  "points": "puntos",
  "steps": "pasos",
  "to close half of what you are missing. By frequency:": "para cerrar la mitad de lo que te falta. Por frecuencia:",
  "to close 90 % of it. By frequency:": "para cerrar el 90 %. Por frecuencia:",
  "more than 1,500": "más de 1.500",
  "How much of a text you understand, step by step": "Cuánto de un texto entiendes, paso a paso",
  "What is left to correct, in bits per word": "Lo que queda por corregir, en bits por palabra",
  "Share of the words of a text whose idea you get right. The horizontal scale is stretched at the start, where each step is worth more.": "Parte de las palabras de un texto cuya idea aciertas. La escala horizontal se estira al principio, donde cada paso vale más.",
  "Divergence between what each word means and what you take it for, in bits per word of text. It is what the order tries to lower.": "Divergencia entre lo que significa cada palabra y lo que tú entiendes, en bits por palabra de texto. Es lo que el orden intenta bajar.",
  "Measure": "Medida",
  "Text understood": "Texto entendido",
  "Divergence": "Divergencia",
  "this order": "este orden",
  "by frequency": "por frecuencia",
  "shaded: 95 % interval": "sombreado: intervalo del 95 %",
  "study steps": "pasos de estudio",
  "a rule counts as": "una regla cuenta como",
  "See the figures in a table": "Ver las cifras en una tabla",
  "Steps": "Pasos",
  "This order": "Este orden",
  "By frequency": "Por frecuencia",
  "Difference (95 %)": "Diferencia (95 %)",
  "The list, in order": "La lista, en orden",
  "Each step is a word (its main idea), the second idea of a word that has two, or a spelling rule that changes how you read every word not yet studied. A rule takes as much effort as three words.": "Cada paso es una palabra (su idea principal), la segunda idea de una palabra que tiene dos, o una regla de escritura que cambia cómo lees todas las palabras que aún no has estudiado. Una regla cuesta el esfuerzo de tres palabras.",
  "What to show": "Qué mostrar",
  "All": "Todo",
  "Words": "Palabras",
  "Second ideas": "Segundas ideas",
  "Rules": "Reglas",
  "Print": "Imprimir",
  "word": "palabra",
  "second idea": "segunda idea",
  "rule": "regla",
  "Step": "Paso",
  "What to learn": "Qué aprender",
  "Adds": "Suma",
  "Points of text understood this step adds": "Puntos de texto entendido que suma este paso",
  "So far": "Llevas",
  "Text understood after this step": "Texto entendido tras este paso",
  "Watch out": "Ojo",
  "looks like": "parece",
  "at the start of a sentence it means": "al empezar la frase significa",
  "at the end of a sentence it means": "al final de la frase significa",
  "means": "significa",
  "has another, rarer idea": "tiene otra idea, menos usada",
  "changes how you read the words still to learn": "cambia cómo lees las palabras que te quedan",
  "also": "también",
  "of the time": "de las veces",
  "Show 150 more": "Ver 150 más",
  "How it is computed": "Cómo se calcula",
  "For each word, translated subtitles show how often it carries each of its ideas. A toy reader predicts what someone who has not studied the language takes it for, from spelling alone. Studying a word brings that guess to its meaning. At each step the order picks what lowers the divergence between the two the most for the effort, and works everything out again after each rule.": "Para cada palabra, los subtítulos traducidos dicen con qué frecuencia lleva cada una de sus ideas. Un lector de juguete predice qué entiende alguien que no ha estudiado el idioma, solo por la escritura. Estudiar una palabra acerca eso a lo que significa. En cada paso el orden elige lo que más baja la divergencia entre las dos cosas por el esfuerzo que cuesta, y vuelve a calcularlo todo tras cada regla.",
  "Only words with measured senses count, 89 % of a text. Intervals are 95 %, drawing the words again 200 times. The reader’s parameters are invented: the figures before studying are a guide, the comparison between orders is firmer.": "Solo cuentan las palabras con sentidos medidos, el 89 % de un texto. Los intervalos son del 95 %, sorteando las palabras 200 veces. Los parámetros del lector son inventados: las cifras antes de estudiar son orientativas; la comparación entre órdenes es más firme.",
};

export const DICTS = { es: ES };
export const LANGS = ['en', 'es'];
const KEY = 'puentes.lang';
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
