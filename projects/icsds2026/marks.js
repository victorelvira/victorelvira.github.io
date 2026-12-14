// The reader's own hearts: the talks they want to attend. They live in this browser only
// (localStorage), keyed by talk id, which is built from date, time, room and speaker, so it stays
// put when the data is rebuilt from the same programme.
const KEY = 'icsds2026.marks';

function load() {
  try { return Object.entries(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return []; }
}
export const marks = new Map(load());

// A talk that changed room or time has a new id: its heart goes with it.
export function moveMarks(moved = {}) {
  let n = 0;
  for (const [from, to] of Object.entries(moved)) if (marks.has(from)) { marks.set(to, marks.get(from)); marks.delete(from); n++; }
  if (n) try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(marks))); } catch {}
}

export function toggleMark(id, kind = 'heart') {
  if (marks.get(id) === kind) marks.delete(id); else marks.set(id, kind);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(marks))); } catch {}
  return marks.get(id) || '';
}
