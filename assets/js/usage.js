// Usage counts for projects that are not built on the template (CONVENTIONS.md section 2f).
// Served once, from https://victorelvira.github.io/assets/js/usage.js, for every page.
// Each kind of use counts once per visit; never what was typed nor which record.
(function () {
  var page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
  var counted = {};
  function send(what, tries) {
    var gc = window.goatcounter;
    if (!(gc && gc.count) && tries < 20) return setTimeout(function () { send(what, tries + 1); }, 500);
    try { gc && gc.count && gc.count({ path: page + '/' + what, title: what, event: true }); } catch (e) {}
    try { window.gtag && window.gtag('event', what, { event_category: page }); } catch (e) {}
  }
  function track(what) {
    if (!what || counted[what]) return;
    counted[what] = true;
    send(what, 0);
  }
  window.trackUsage = track;
  function slug(s) {
    s = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return s.length && s.length <= 24 ? s : '';
  }
  function tabName(el) {
    var d = el.dataset || {};
    if (d.view) return d.view;
    if (d.tab) return d.tab;
    for (var k in d) if (k.indexOf('goatcounter') !== 0 && k.indexOf('i18n') !== 0 && d[k] && d[k].length <= 24) return d[k];
    return el.id || el.textContent;
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-lang], button[data-view], [data-tab], [role="tab"], button.tab, [data-suggest]');
    if (!el || el.hasAttribute('data-goatcounter-click')) return;
    if (el.hasAttribute('data-suggest')) return track('suggest');
    if (el.dataset.lang) return track('lang-' + slug(el.dataset.lang));
    var name = slug(tabName(el));
    if (name) track('tab-' + name);
  }, true);
  // Links: where people go. out-<site> for another site, file-<name> for a PDF or BibTeX file,
  // go-<page> for another page of this site. Not links inside the same page.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.hasAttribute('data-goatcounter-click')) return;
    var u;
    try { u = new URL(a.getAttribute('href'), location.href); } catch (err) { return; }
    if (!/^https?:$/.test(u.protocol)) return;
    var file = u.pathname.split('/').pop();
    if (/\.(pdf|bib|zip|pptx?|docx?)$/i.test(file)) return track('file-' + file.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 60));
    if (u.host !== location.host) return track('out-' + u.host.replace(/^www\./, ''));
    var to = (file || 'index').replace(/\.html$/, '');
    if (to !== page) track('go-' + (slug(to) || 'page'));
  }, true);
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.matches && (t.matches('input[type="search"]') || (t.matches('input[type="text"]') && !t.closest('form, dialog'))) && t.value.trim().length >= 2) track('search');
  }, true);
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches && t.matches('select, input[type="checkbox"], input[type="radio"], input[type="range"], input[type="number"], input[type="date"]')) track(/lang/i.test(t.id + ' ' + t.name) ? 'lang' : 'filter');
  }, true);
})();
