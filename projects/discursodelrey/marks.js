// The reader's own marks: a heart for what they want, a cross for what they have ruled out.
// They live in this browser only (localStorage), keyed by item id, so ids must be stable: a
// source id or a slug of the name, never a row number that a rebuild would hand to another item.
const KEY = 'discursodelrey.marks';

function load() {
  try { return Object.entries(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return []; }
}
export const marks = new Map(load());

// Marking twice with the same sign removes it; the other sign replaces it.
export function toggleMark(id, kind) {
  if (marks.get(id) === kind) marks.delete(id); else marks.set(id, kind);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(marks))); } catch {}
  return marks.get(id) || '';
}
