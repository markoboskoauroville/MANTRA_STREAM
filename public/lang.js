// The language switch (HR | EN, top right of every page). Loaded in <head>, so the page is in the right language before it is
// drawn. Order: ?lang= in the address, then the choice remembered on this device, then the language the server wrote the page in.
// Every label carries both wordings (data-hr / data-en); a text that exists in both languages is two blocks (data-l), one hidden.
(function () {
  var root = document.documentElement, KEY = 'ms_lang', ok = function (l) { return l === 'hr' || l === 'en'; };
  var q = new URLSearchParams(location.search).get('lang'), saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var lang = ok(q) ? q : ok(saved) ? saved : ok(root.lang) ? root.lang : 'hr';
  if (ok(q)) { try { localStorage.setItem(KEY, q); } catch (e) {} }
  root.lang = lang;
  function apply() {
    var all = document.querySelectorAll('[data-' + lang + ']');
    for (var i = 0; i < all.length; i++) { var v = all[i].getAttribute('data-' + lang); if (all[i].textContent !== v) all[i].textContent = v; }
    var blocks = document.querySelectorAll('[data-l]');
    for (i = 0; i < blocks.length; i++) blocks[i].hidden = blocks[i].getAttribute('data-l') !== lang;
    var b = document.querySelectorAll('.lang button');
    for (i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', b[i].getAttribute('data-set') === lang ? 'true' : 'false');
  }
  function set(l) {
    if (!ok(l) || l === lang) return;
    lang = l; root.lang = l;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    if (ok(q)) { var u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null, '', u); }
    apply();
    try { window.dispatchEvent(new CustomEvent('ms-lang', { detail: l })); } catch (e) {}
  }
  window.MSLang = { get: function () { return lang; }, set: set };
  document.addEventListener('click', function (e) { var t = e.target && e.target.closest ? e.target.closest('.lang button') : null; if (t) set(t.getAttribute('data-set')); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
