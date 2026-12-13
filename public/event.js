// The event page: the countdown "Live in" days · hours · minutes to the start (Europe/Zagreb is already in the start, an absolute time),
// Add to Calendar (Google Calendar, as MPA's countdown.js does), Share, and the switch to the player when the event goes live
// (polls /api/event/<slug> every 10 s, and a stream arriving on the relay path switches it at any time; at zero the page reloads and the server puts the player on the stage).
(function () {
  var ev = JSON.parse(document.getElementById('ev').textContent), L = ev.l, pad = function (n) { return String(n).padStart(2, '0'); };
  function useLang(l) { if (ev.ls && ev.ls[l]) { L = ev.ls[l]; ev.title = (ev.titles || {})[l] || ev.title; ev.place = (ev.places || {})[l] || ev.place; } }   // the language switch (lang.js)
  useLang(document.documentElement.lang); window.addEventListener('ms-lang', function (e) { useLang(e.detail); });
  var cd = document.getElementById('cd');
  function gcal(t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  if (cd && ev.start) {
    var cal = document.getElementById('cal');
    var setCal = function () { if (cal) cal.href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates: gcal(ev.start) + '/' + gcal(ev.end || ev.start + 3 * 3600e3), details: location.origin + location.pathname, location: ev.place || location.origin + location.pathname }).toString(); };
    setCal();
    var draw = function () {
      var ms = ev.start - Date.now();
      if (ms <= 0) { cd.querySelector('.cdl').textContent = L.now; cd.querySelector('.cdn').hidden = true; if (ev.hasSource && ev.status === 'soon' && !draw.done) { draw.done = 1; setTimeout(function () { location.reload(); }, 1500); } return; }
      var m = Math.floor(ms / 6e4), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
      document.getElementById('cdd').textContent = d; document.getElementById('cdh').textContent = pad(h); document.getElementById('cdm').textContent = pad(m % 60);
      cd.hidden = false;
    };
    draw(); setInterval(draw, 1000);
    window.addEventListener('ms-lang', function () { setCal(); draw(); });   // after a language switch: calendar text, and "Starting now" again
  }
  // status changed by the admin (soon → live, live → ended, replay) → reload once
  setInterval(function () {
    fetch('/api/event/' + encodeURIComponent(ev.slug), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var now = j.onAir ? 'live' : j.status;   // a stream on the relay path is "live" whatever the set status (13.12.2026)
      if (now && now !== ev.status) location.reload();
    }).catch(function () {});
  }, 10000);
  var sh = document.getElementById('share');
  if (sh) sh.onclick = function () {
    var u = location.origin + location.pathname;
    if (navigator.share) { navigator.share({ title: ev.title, url: u }).catch(function () {}); return; }
    try { navigator.clipboard.writeText(u).then(function () { sh.textContent = L.copied; setTimeout(function () { sh.textContent = L.share; }, 2000); }); } catch (e) {}
  };
})();
