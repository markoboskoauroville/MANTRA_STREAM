// The home page's cards follow the relay (Marko, 13.12.2026: "when a stream starts, it starts like in YouTube"): every 5 s, and at once
// when the tab comes back, /api/onair says which streams are on air; their card gets the red LIVE pill and moves to the front, without a
// reload. A stream that stops goes back to its own pill.
(function () {
  var grid = document.querySelector('.grid'); if (!grid) return;   // the first grid; Past events has its own (21.12.2026)
  var L = { hr: { live: 'Uživo', soon: 'Uskoro', replay: 'Snimka', studio: 'Stream test' }, en: { live: 'Live', soon: 'Coming soon', replay: 'Replay', studio: 'Stream test' } };
  function lang() { return window.MSLang ? MSLang.get() : (document.documentElement.lang === 'en' ? 'en' : 'hr'); }
  function setPill(p, k) {
    if (!p) return;
    if (!k) { p.hidden = true; return; }
    p.hidden = false; p.className = 'pill' + (k === 'live' ? ' live' : k === 'soon' ? ' soon' : k === 'studio' ? ' studio' : '');
    p.setAttribute('data-hr', L.hr[k]); p.setAttribute('data-en', L.en[k]); p.textContent = L[lang()][k];
  }
  var busy = false, last = 0;
  function poll() {
    if (busy || Date.now() - last < 1000) return; busy = true; last = Date.now();
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    fetch('/api/onair', { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) { return r.json(); }).then(function (j) {
      var on = {}; (j.live || []).forEach(function (s) { on[s] = 1; });
      var cards = document.querySelectorAll('.card[data-slug]');
      for (var i = cards.length - 1; i >= 0; i--) {
        var c = cards[i], s = c.getAttribute('data-slug'), st = (j.status || {})[s] || c.getAttribute('data-status');
        var k = on[s] ? 'live' : s === 'test' ? 'studio' : st === 'replay' ? 'replay' : st === 'ended' ? '' : 'soon';   // the stream test card: STREAM TEST, never a date or Coming soon
        if (c.getAttribute('data-k') !== k) { setPill(c.querySelector('.pill'), k); c.setAttribute('data-k', k); }
        if (on[s] && grid.firstElementChild !== c) grid.insertBefore(c, grid.firstElementChild);
      }
    }).catch(function () {}).then(function () { clearTimeout(t); busy = false; });
  }
  setInterval(poll, 5000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  window.addEventListener('focus', poll); window.addEventListener('online', poll);
  window.addEventListener('pageshow', function (e) { if (e.persisted) poll(); });
})();
