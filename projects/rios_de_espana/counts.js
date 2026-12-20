// Usage counts: each kind of use once per visit, never what was typed or which item.
// The counters themselves load from the page (CONVENTIONS.md section 2f).
const page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
const counted = new Set();

export function track(what) {
  if (!what || counted.has(what)) return;
  counted.add(what);
  try { window.goatcounter?.count?.({ path: `${page}/${what}`, title: what, event: true }); } catch {}
  try { window.gtag?.('event', what, { event_category: page }); } catch {}
}

function usage(el) {
  const d = el.dataset;
  if (d.view) return `view-${d.view}`;
  if (d.lang) return `lang-${d.lang}`;
  if (d.mark) return 'mark';
  if (d.suggest !== undefined) return 'suggest';
  if (d.pinId) return 'pin';
  if (d.value !== undefined || d.min !== undefined) return 'filter';
  if (d.id || d.go) return 'card';
  return { 'only-hearts': 'my-list', clear: 'clear', reset: 'clear', 'show-on-map': 'show-on-map' }[el.id] || '';
}

document.addEventListener('click', e => {
  const el = e.target.closest('button, a, [data-id], [data-go], [data-min]');
  if (el && !el.dataset.goatcounterClick) track(usage(el));
}, true);
document.addEventListener('change', e => { if (e.target.closest('#filters')) track('filter'); }, true);
document.addEventListener('input', e => { if (e.target.id === 'q' && e.target.value.trim().length >= 2) track('search'); }, true);
