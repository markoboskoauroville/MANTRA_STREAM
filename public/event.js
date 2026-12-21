// The event page: the countdown "Live in" days · hours · minutes to the start (Europe/Zagreb is already in the start, an absolute time),
// Add to Calendar (Google Calendar, as MPA's countdown.js does), Share, and THE STREAM STARTS BY ITSELF, LIKE YOUTUBE (Marko, 13.12.2026:
// "if I start to stream ... the user needs to refresh the page to see the stream. That's stupid."):
// every 5 s, and at once when the tab or the phone comes back (visibilitychange, focus, pageshow, online), /api/event/<slug> says whether
// the relay path is on air (segments ready, functions/_onair.js). On air → the poster stage is swapped IN PLACE for the one player module
// (/player/ in an iframe: muted autoplay, its big TAP FOR SOUND), the pill turns LIVE. No reload. Off air twice in a row (a short drop of
// the encoder is not an end) → the player is taken away and the poster says "the stream has stopped, it will appear here by itself";
// it comes back by itself when the stream does. A status changed by the admin is followed the same way; only a new replay reloads.
(function () {
  var ev = JSON.parse(document.getElementById('ev').textContent), L = ev.l, pad = function (n) { return String(n).padStart(2, '0'); };
  function useLang(l) { if (ev.ls && ev.ls[l]) { L = ev.ls[l]; ev.title = (ev.titles || {})[l] || ev.title; ev.place = (ev.places || {})[l] || ev.place; } }   // the language switch (lang.js)
  useLang(document.documentElement.lang); window.addEventListener('ms-lang', function (e) { useLang(e.detail); tellPlayer(); });
  var $ = function (id) { return document.getElementById(id); };
  var cd = $('cd');
  function gcal(t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  if (cd && ev.start) {
    var cal = $('cal');
    var setCal = function () { if (cal) cal.href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates: gcal(ev.start) + '/' + gcal(ev.end || ev.start + 3 * 3600e3), details: location.origin + location.pathname, location: ev.place || location.origin + location.pathname }).toString(); };
    setCal();
    var draw = function () {
      var ms = ev.start - Date.now();
      if (ms <= 0) { cd.querySelector('.cdl').textContent = L.now; cd.querySelector('.cdn').hidden = true; cd.hidden = false; return; }   // the player comes when the stream does
      var m = Math.floor(ms / 6e4), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
      $('cdd').textContent = d; $('cdh').textContent = pad(h); $('cdm').textContent = pad(m % 60);
      cd.hidden = false;
    };
    draw(); setInterval(draw, 1000);
    window.addEventListener('ms-lang', function () { setCal(); draw(); });   // after a language switch: calendar text, and "Starting now" again
  }

  // ---- the stage: poster (hero) or player, swapped in place ----
  var stage = $('stage'), now = $('now'), hero = $('hero'), pill = $('pill'), msg = $('msg'), auto = $('auto');
  var view = ev.view, offs = 0, status = ev.status, seenLive = ev.onAir;
  function curLang() { return window.MSLang ? MSLang.get() : document.documentElement.lang; }
  function label(el, k) {   // a label in both languages, as the server writes them (lang.js swaps them on a switch)
    if (!el) return;
    if (!k) { el.hidden = true; return; }
    el.setAttribute('data-hr', ev.ls.hr[k]); el.setAttribute('data-en', ev.ls.en[k]); el.textContent = ev.ls[curLang()][k]; el.hidden = false;
  }
  function setPill(k) { if (!pill) return; pill.className = 'pill' + (k === 'live' ? ' live' : k === 'soon' ? ' soon' : ''); label(pill, k); }
  function frame() { return stage ? stage.querySelector('iframe') : null; }
  function tellPlayer() { var f = frame(); try { if (f && f.contentWindow && f.contentWindow.sbLang) f.contentWindow.sbLang(curLang()); } catch (e) {} }
  function goLive() {
    if (!stage) { location.reload(); return; }
    var f = frame(); if (f) f.remove();
    f = document.createElement('iframe'); f.className = 'fr'; f.title = ev.title; f.allowFullscreen = true;
    f.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture');
    f.src = '/player/?e=' + encodeURIComponent(ev.slug) + '&ui&noexit&lang=' + curLang() + (/[?&]dbg/.test(location.search) ? '&dbg' : '');   // &dbg: diagnostics on the picture (player/dbg.js)
    stage.appendChild(f);
    hero.hidden = true; stage.hidden = false; now.hidden = false; document.body.classList.add('playing');
    setPill('live'); view = 'live'; seenLive = true; offs = 0; setTimeout(function () { if (window.msVw) msVw(); }, 3000);
    var r = stage.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * 0.6) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function goWait(k) {   // the poster again, with a note (k: 'back' after a stream stopped, 'ended', 'waitLive', or none)
    var f = frame(); if (f) { try { f.src = 'about:blank'; } catch (e) {} f.remove(); }   // the player stops (its pagehide)
    stage.hidden = true; now.hidden = true; hero.hidden = false; document.body.classList.remove('playing');
    view = 'wait'; fitMode = 'closed'; fit(); if (vw) vw.hidden = true; label(msg, k); if (auto) auto.hidden = k === 'ended' || status === 'replay';
    setPill(status === 'ended' ? '' : status === 'replay' ? 'replay' : 'soon');
  }
  function apply(j) {
    if (!j || j.error) return;
    var newStatus = j.status !== status; status = j.status;
    if (j.onAir) { offs = 0; if (view !== 'live') goLive(); return; }
    if (status === 'replay' && j.replay && view !== 'replay') { if (view === 'live' && ++offs < 2) return; location.reload(); return; }   // a replay needs the server's frame
    if (view === 'live') { if (++offs >= 2) goWait(status === 'ended' ? 'ended' : 'back'); return; }
    if (view === 'replay' && status !== 'replay') { goWait(status === 'ended' ? 'ended' : ''); return; }
    if (view === 'wait' && newStatus) goWait(status === 'ended' ? 'ended' : status === 'live' ? 'waitLive' : seenLive ? 'back' : '');
  }
  var busy = false, last = 0;
  function poll(force) {
    if (busy || (!force && Date.now() - last < 1000)) return; busy = true; last = Date.now();
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    fetch('/api/event/' + encodeURIComponent(ev.slug), { cache: 'no-store', credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }).then(apply)
      .catch(function () {}).then(function () { clearTimeout(t); busy = false; });
  }
  setInterval(function () { poll(); }, 5000);   // a hidden tab is slowed by the browser; it catches up the moment it is seen again:
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(true); });
  window.addEventListener('focus', function () { poll(); }); window.addEventListener('online', function () { poll(true); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) poll(true); });   // back from the browser's page cache
  window.msStage = { poll: poll, view: function () { return view; } };   // for tests
  if (/[?&]dbg/.test(location.search)) { var f0 = frame(); if (f0 && !/[?&]dbg/.test(f0.src)) f0.src = f0.src + '&dbg'; }   // diagnostics in a frame the server wrote

  // ---- the chat beside / below the picture (13.12.2026): the player module (ui.js) tells its layout; the box around the frame grows so the
  // chat gets its own room: beside the picture on a wide screen (the picture keeps 16:9 in the rest), below it on a phone (the picture keeps its size)
  var fitMode = 'closed';
  function fit() {
    if (!stage) return; var box = stage.parentNode && stage.parentNode.classList.contains('screen') ? stage.parentNode : stage;
    if (fitMode === 'closed' || view !== 'live') { box.style.aspectRatio = ''; box.style.height = ''; return; }
    box.style.aspectRatio = 'auto';
    box.style.height = Math.round(fitMode === 'wide' ? (box.clientWidth - 360) * 9 / 16 : box.clientWidth * 9 / 16 + 320) + 'px';
  }
  window.addEventListener('message', function (e) { if (e.origin !== location.origin || !e.data || !e.data.sbChat) return; fitMode = e.data.sbChat; fit(); });
  window.addEventListener('resize', fit);

  // ---- "N watching", public (13.12.2026, Marko: "I want to see the number of viewers publicly. Everybody can see how many viewers
  // there are"): next to LIVE (on /test beside the tally), from /api/viewers (player heartbeats counted in a Durable Object, shared 5 s
  // at the edge), every 10 s while the stream is shown. Its own small element: a slow or failed answer only leaves the last number.
  var vw = null, vwBusy = false;
  function vwEl() {
    if (vw) return vw;
    var at = pill || document.querySelector('.tally'); if (!at) return null;
    vw = document.createElement('span'); vw.className = 'vw'; vw.hidden = true; vw.setAttribute('aria-live', 'off');
    vw.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><b></b> <i data-hr="gleda" data-en="watching"></i>';
    at.parentNode.insertBefore(vw, at.nextSibling); return vw;
  }
  function vwPoll() {
    var e = vwEl(); if (!e) return;
    if (view !== 'live') { e.hidden = true; return; }
    if (vwBusy || document.hidden) return; vwBusy = true;
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
    fetch('/api/viewers?slug=' + encodeURIComponent(ev.slug), { credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || typeof j.watching !== 'number' || view !== 'live') return;
        e.querySelector('b').textContent = j.watching; var i = e.querySelector('i'); i.textContent = i.getAttribute('data-' + (curLang() === 'en' ? 'en' : 'hr'));
        e.title = (curLang() === 'en' ? 'Watching now' : 'Gleda sada') + ': ' + j.watching; e.hidden = false;
      }).catch(function () {}).then(function () { clearTimeout(t); vwBusy = false; });
  }
  window.msVw = vwPoll; setInterval(vwPoll, 10000); setTimeout(vwPoll, 1500);
  window.addEventListener('ms-lang', function () { if (vw) { var i = vw.querySelector('i'); i.textContent = i.getAttribute('data-' + (curLang() === 'en' ? 'en' : 'hr')); } });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) vwPoll(); });

  var shares = document.querySelectorAll('[data-share]');
  Array.prototype.forEach.call(shares, function (sh) {
    sh.onclick = function () {
      var u = location.origin + location.pathname;
      if (navigator.share) { navigator.share({ title: ev.title, url: u }).catch(function () {}); return; }
      try { navigator.clipboard.writeText(u).then(function () { sh.textContent = L.copied; setTimeout(function () { sh.textContent = L.share; }, 2000); }); } catch (e) {}
    };
  });
})();
