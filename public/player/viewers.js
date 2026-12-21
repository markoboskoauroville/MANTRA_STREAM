// "Watching now" heartbeat (13.12.2026) for stream.mantraproduction.org. Kept OUT of player.js so the Santoshi copy stays a copy
// (one-module-everywhere): it only reads window.sbPlayer.video. Every 20 s while the video PLAYS and the page is VISIBLE it posts
// {e: slug, id} to /api/viewers; the id is random per page load (nothing personal, nothing stored in the browser). When the video stops,
// the page is hidden or closed it says leave, so the count falls at once (and by itself within 45 s if that message is lost).
(function () {
  var ev = (location.search.match(/[?&]e=([a-z0-9-]+)/) || [])[1]; if (!ev || !window.fetch) return;
  var id = '', a = new Uint8Array(12); try { crypto.getRandomValues(a); } catch (e) { for (var k = 0; k < 12; k++) a[k] = Math.random() * 256; }
  for (var i = 0; i < a.length; i++) id += ('0' + a[i].toString(16)).slice(-2);
  var last = 0, in_ = false;
  function vid() { return window.sbPlayer && window.sbPlayer.video; }
  function playing() { var v = vid(); return !!v && !v.paused && !v.ended && v.readyState >= 2 && document.visibilityState === 'visible'; }
  function send(o, beacon) {
    var s = JSON.stringify(o);
    if (beacon && navigator.sendBeacon) { try { if (navigator.sendBeacon('/api/viewers', new Blob([s], { type: 'application/json' }))) return; } catch (e) {} }
    // fire and forget: never awaited, 5 s limit, a slow or failed count never touches the playback
    var c = window.AbortController ? new AbortController() : null; setTimeout(function () { if (c) c.abort(); }, 5000);
    fetch('/api/viewers', { method: 'POST', body: s, headers: { 'Content-Type': 'application/json' }, keepalive: true, credentials: 'omit', signal: c ? c.signal : undefined }).catch(function () {});
  }
  function beat() { if (!playing()) return; last = Date.now(); in_ = true; send({ e: ev, id: id }); }
  function leave() { if (!in_) return; in_ = false; send({ e: ev, id: id, leave: 1 }, true); }
  setInterval(beat, 20000);
  function hook() {
    var v = vid(); if (!v) return setTimeout(hook, 500);
    v.addEventListener('playing', function () { if (Date.now() - last > 5000) beat(); });
    v.addEventListener('pause', function () { setTimeout(function () { if (!playing()) leave(); }, 1500); });
    v.addEventListener('ended', leave);
  }
  hook();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') beat(); else leave(); });
  window.addEventListener('pagehide', leave);
})();
