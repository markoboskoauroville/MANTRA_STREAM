// COPY of SANTOSHI_BAND_SITE/live/player.js v11 (15.11.2026) + 13.12.2026: a framed player never gives up (reconnects), frozen-picture watchdog, the one Santoshi player module, adapted for stream.mantraproduction.org
// (13.12.2026): the event comes from ?e=<slug>; /api/live?c=hls&e=<slug> answers; not live → a message (no /live/closed/).
// The Santoshi Band's own live player (15.11.2026). HLS ONLY for viewers (Marko, 15.11.2026: "I don't want to have low delay mode. Only HLS and
// high quality, nothing real time."): the relay's HLS plays through hls.js (native on Safari without Media Source), always the TOP rendition,
// a deep buffer (30 s) and a live edge 4 segments back, so quality and smoothness win over delay. No WebRTC/WHEP in the viewer.
// A failure only reloads HLS (retry 3 s, then 5, 8, 10 s). The relay address comes from /api/live (never written in this public file).
// Shown full view at /live/ and in the home page's / admin's iframe as /live/?p=santoshi&ui (ONE module, live/ui.js draws the controls).
// ?stats shows size and delay for tests; window.sbStats() returns them.
(function () {
  var v = document.getElementById('v'), msg = document.getElementById('msg'), sndB = document.getElementById('snd'), stB = document.getElementById('st');
  var q = location.search, framed = window.top !== window, embedded = framed && !/[?&]ui/.test(q), showStats = /[?&]stats/.test(q);
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  // &switch: an open page of the old player was moved to this one by /api/live (15.11.2026, the switch to HLS); the viewer had already
  // tapped for sound, so the full view tries to keep the sound (the browser may refuse: then the TAP FOR SOUND overlay comes back).
  var switched = /[?&]switch/.test(q);
  var muted = embedded ? /[?&]muted/.test(q) : !(switched && load('sb.muted') !== '1');
  if (switched) try { history.replaceState(null, '', location.pathname + q.replace(/[?&]switch\b/, function (m) { return m[0] === '?' ? '?' : ''; }).replace(/\?&/, '?').replace(/\?$/, '')); } catch (e) {}
    // Full view (opened by itself, not inside the banner): always starts silent, ui.js shows the centre TAP FOR SOUND, the round buttons and the exit.
  var chosen = null, hls = null, mode = '', cfg = null, retry = null, gotFrames = false, hlsWatch = null, fails = 0, stalls = [], vod = null;
  function announce() { try { window.dispatchEvent(new Event('sb-levels')); } catch (e) {} }
  function setMode(m) { mode = m; try { window.dispatchEvent(new CustomEvent('sb-mode', { detail: m })); } catch (e) {} }
  // the page's language (stream.mantraproduction.org, 13.12.2026): ?lang= from the event page, then the choice remembered (ms_lang); the
  // event page tells a switch through window.sbLang(l). The messages are written in English here and translated on the way out.
  var HR = { 'Connecting to the stream…': 'Povezivanje s prijenosom…', 'Reconnecting…': 'Ponovno povezivanje…', 'Waiting for the stream…': 'Čekamo prijenos…',
    'The stream has ended. Thank you for watching.': 'Prijenos je završio. Hvala što ste gledali.', 'Changing quality…': 'Mijenjam kvalitetu…', 'The recording is not reachable right now. Try again later.': 'Snimka trenutačno nije dostupna. Pokušajte malo kasnije.', 'Tap for sound': 'Dodirni za zvuk' };
  var lang = (q.match(/[?&]lang=(hr|en)/) || [])[1] || load('ms_lang') || 'hr', said = '';
  function tr(t) { return lang === 'hr' && HR[t] ? HR[t] : t; }
  function say(t) { said = t || ''; msg.textContent = tr(said); msg.hidden = !t; }
  window.sbLang = function (l) { lang = l === 'en' ? 'en' : 'hr'; if (said) msg.textContent = tr(said); sndB.textContent = tr('Tap for sound'); try { window.dispatchEvent(new CustomEvent('sb-lang', { detail: lang })); } catch (e) {} };
  window.sbLangNow = function () { return lang; };
  if (!msg.hidden) say(msg.textContent); sndB.textContent = tr('Tap for sound');
  function play() {
    v.muted = muted;
    var p = v.play();
    if (p && p.catch) p.catch(function (err) { if (err && err.name && err.name !== 'NotAllowedError') return;   // only a refused sound counts (a load in progress is not a refusal)
      if (!v.muted) { v.muted = true; muted = true; v.play().catch(function () {}); if (embedded) sndB.hidden = false; else window.dispatchEvent(new Event('sb-sound-blocked')); } });
  }
  sndB.onclick = function () { v.muted = false; muted = false; v.play().catch(function () {}); sndB.hidden = true; };
  function stop() {
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    vod = null;
    clearTimeout(hlsWatch);
    if (window.sbStudio) window.sbStudio.stop();   // the Studio ladder (studio.js)
    v.removeAttribute('src'); v.srcObject = null; mode = '';
    if (v.load && v.readyState) try { v.load(); } catch (e) {}
  }
  function later(fn, ms) { clearTimeout(retry); retry = setTimeout(fn, ms); }
  // A failed or silent HLS only reloads HLS: retry after 3 s, then 5, 8, 10 s (never another transport).
  function retryHls(why) {
    console.warn('player: ' + why + ', HLS again');
    stop(); say('Reconnecting…'); later(start, [3000, 5000, 8000, 10000][Math.min(fails++, 3)]);
  }
  function toHls() {
    stop(); setMode('hls'); gotFrames = false; chosen = null;
    hlsWatch = setTimeout(function () { if (mode === 'hls' && !gotFrames) retryHls('hls no picture in 20 s'); }, 20000);
    // Safari (and any browser without Media Source) plays HLS itself; every other browser through hls.js
    var hasMse = !!(window.MediaSource || window.ManagedMediaSource), apple = /Apple/.test(navigator.vendor || '');
    if (v.canPlayType('application/vnd.apple.mpegurl') && (apple || !hasMse)) { v.src = cfg.hls; play(); return; }
    function go() {
      if (mode !== 'hls') return;
      if (!window.Hls || !Hls.isSupported()) { if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = cfg.hls; play(); return; } retryHls('no HLS in this browser'); return; }
      // QUALITY FIRST: the top rendition from the first segment (capLevelToPlayerSize off), locked until the picture stalls 3 times in a minute,
      // then automatic switching takes over; 30 s of buffer ahead; the live edge 4 segments back (about 8 s) instead of 2.
      hls = new Hls({ lowLatencyMode: false, startLevel: 99, capLevelToPlayerSize: false, maxBufferLength: 30, maxMaxBufferLength: 60,
        liveSyncDurationCount: 4, liveMaxLatencyDurationCount: 10, backBufferLength: 10 });
      var media = 0, locked = false;
      // the viewer's choice (QUALITY in the gear, sb.q): 'auto' or a height; the default is the top rendition, locked
      hls.on(Hls.Events.MANIFEST_PARSED, function (e, d) {
        var top = d.levels.length - 1, pref = load('sb.q'), i = top;
        if (pref === 'auto') i = -1; else if (pref) { for (var k = 0; k < d.levels.length; k++) if (String(d.levels[k].height) === pref) i = k; }
        hls.startLevel = i < 0 ? top : i; hls.currentLevel = i; chosen = i; locked = i === top; announce();
      });
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, announce);
      hls.on(Hls.Events.ERROR, function (e, d) {
        if (d.details === 'bufferStalledError' && locked) {
          var n = Date.now(); stalls = stalls.filter(function (t) { return n - t < 60000; }); stalls.push(n);
          if (stalls.length >= 3 && hls.levels.length > 1) { locked = false; hls.currentLevel = -1; chosen = -1; announce(); console.warn('player: 3 stalls in a minute, automatic quality'); }
        }
        if (!d.fatal) return;
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR && media++ < 2) { hls.recoverMediaError(); return; }
        if (d.response && d.response.code === 404) { stop(); say('Waiting for the stream…'); later(start, 3000); return; }
        retryHls('hls ' + d.details);
      });
      hls.loadSource(cfg.hls); hls.attachMedia(v); play();
    }
    if (window.Hls) return go();
    var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js'; s.onload = go; s.onerror = function () { if (mode === 'hls') retryHls('hls.js did not load'); }; document.head.appendChild(s);
  }
  // Safari's own HLS player reports a failure on the element
  v.addEventListener('error', function () { if (mode === 'hls' && !hls && v.getAttribute('src')) retryHls('native hls error ' + (v.error ? v.error.code : '')); });
  v.addEventListener('playing', function () { gotFrames = true; fails = 0; say(''); });
  // 13.12.2026: a picture that stops moving while it should play (the stream restarted under the player, a decoder that gave up) is loaded
  // again after 15 s; a paused video (the viewer, or a refused autoplay) is left alone
  var lastT = -1, still = 0;
  setInterval(function () {
    if (mode !== 'hls' || !gotFrames || v.paused || v.ended || document.hidden) { still = 0; lastT = v.currentTime; return; }
    if (Math.abs(v.currentTime - lastT) < 0.01) { if (++still >= 3) { still = 0; retryHls('picture frozen 15 s'); } } else still = 0;
    lastT = v.currentTime;
  }, 5000);
  v.addEventListener('loadeddata', function () { gotFrames = true; say(''); });
  var force = /[?&]force/.test(q);   // tests: play the relay whatever the site's live flag says
  function check() {
    // c=hls: this page is the HLS player (an open page of the old player gets moved here, functions/api/live.js)
    var ev = (q.match(/[?&]e=([a-z0-9-]+)/) || [])[1] || '';
    return fetch('/api/live?c=hls&e=' + ev, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (force && j.relay) return { live: true, via: 'relay', whep: j.relay.whep, hls: j.relay.hls };
      if (/[?&]studio/.test(q) && j.studio) return { live: true, via: 'studio', studio: j.studio };   // tests: the Studio ladder
      // 13.12.2026 (stream.mantraproduction.org): inside the event page the PAGE decides that a stream ended (event.js removes this frame after
      // two off-air answers); a publisher reconnect of a few seconds made this frame say "ended" and never try again, a black picture until a
      // reload (seen on the Nothing phone: the Pixel reconnected five times in 15 min). So a framed player keeps waiting and tries again.
      if (!j.live) { if (j.wait) { if (mode) return null; say('Waiting for the stream…'); later(start, 5000); return null; } stop();
        if (framed && ev) { say('Waiting for the stream…'); later(start, 5000); return null; }
        if (!framed && ev) { location.replace('/' + ev); return null; } say('The stream has ended. Thank you for watching.'); return null; }
      if (j.via !== 'relay' && j.via !== 'studio' && j.via !== 'vod') { location.replace(j.view.replace(/&muted/g, '') + (muted ? '&muted' : '')); return null; }
      return j;
    });
  }
  // REPLAY (Marko, 21.12.2026: "Past events ... you open the same UI, which is like streaming, but you need to press replay"). The recording
  // comes from Google Drive through /vod/<slug>/<full|half|quarter>.mp4, three versions (full, 1/2, 1/4: "so like in YouTube one can
  // choose"). Nothing plays until REPLAY is pressed (vod.js draws it, with the seek bar); the gear lists Auto + the three versions.
  // Fable's review (21.12.2026) applied: the default is Auto (by the picture's height, looked at again on resize / full screen, one step
  // down after 2 stalls in 30 s); the replay's choice has its own key sb.vq (a replay choice never lowers a live stream); nothing is
  // fetched before the press (preload none, the length comes from the event); the poster goes at the first picture; a Drive failure is
  // tried 3 times (3, 8, 20 s) at the last good place, then one version lower once, then a message with TRY AGAIN.
  var QORD = { full: 0, half: 1, quarter: 2 }, vodTries = 0, vodDown = false, lastGood = 0, stallT = [], autoT = null;
  function vodIndex() {
    if (chosen >= 0) return chosen;
    var need = Math.max(v.clientHeight || 540, 270) * (window.devicePixelRatio || 1), best = 0;   // Auto: the smallest version that fills the picture
    vod.forEach(function (f, i) { if (f.h && f.h >= need * 0.85) best = i; });
    return Math.min(vod.length - 1, best + (vodAutoDown || 0));
  }
  var vodAutoDown = 0;
  function vodLoad(src, t, play_) {
    v.src = src;
    v.addEventListener('loadedmetadata', function f() { v.removeEventListener('loadedmetadata', f); try { if (t) v.currentTime = t; } catch (e) {} if (play_) v.play().catch(function () {}); });
  }
  function toVod(j) {
    stop(); vod = j.vod.slice().sort(function (a, b) { return (QORD[a.q] || 0) - (QORD[b.q] || 0); }); chosen = -1;
    var pref = load('sb.vq'); if (pref && pref !== 'auto') vod.forEach(function (f, i) { if (f.q === pref) chosen = i; });
    v.autoplay = false; v.removeAttribute('autoplay'); v.preload = 'none'; if (j.poster) v.poster = j.poster;
    window.sbVodInfo = { dur: j.dur || 0 };
    vodTries = 0; vodDown = false; lastGood = 0; vodAutoDown = 0;
    v.src = vod[vodIndex()].src; setMode('vod'); say(''); announce();
  }
  function vodSwitch(i) {
    if (!vod) return; chosen = i; var src = vod[vodIndex()].src; if (v.getAttribute('src') === src) return announce();
    say('Changing quality…'); var t = v.currentTime, paused = v.paused;
    vodLoad(src, t, !paused); v.addEventListener('playing', function f() { v.removeEventListener('playing', f); say(''); }); if (paused) v.addEventListener('seeked', function f() { v.removeEventListener('seeked', f); say(''); });
    announce();
  }
  window.sbVodRetry = function () { if (!vod) return; vodTries = 0; say(''); try { window.dispatchEvent(new Event('sb-vod-ok')); } catch (e) {} vodLoad(vod[vodIndex()].src, lastGood, true); };
  v.addEventListener('timeupdate', function () { if (mode === 'vod' && v.currentTime > 0) { lastGood = v.currentTime; if (vodTries && !v.paused) vodTries = 0; } });
  v.addEventListener('playing', function () { if (mode === 'vod') { v.removeAttribute('poster'); say(''); } });
  v.addEventListener('waiting', function () {   // Auto steps down one version after 2 stalls inside 30 s
    if (mode !== 'vod' || chosen >= 0 || !vod || v.seeking) return; var n = Date.now(); stallT = stallT.filter(function (x) { return n - x < 30000; }); stallT.push(n);
    if (stallT.length >= 2 && vodIndex() < vod.length - 1) { stallT = []; vodAutoDown++; var src = vod[vodIndex()].src; console.warn('player: replay stalls, Auto one step down'); vodLoad(src, v.currentTime, true); announce(); }
  });
  function autoAgain() { clearTimeout(autoT); autoT = setTimeout(function () { if (mode === 'vod' && vod && chosen < 0 && !vodAutoDown) { var src = vod[vodIndex()].src; if (v.getAttribute('src') !== src && v.currentTime > 0) vodLoad(src, v.currentTime, !v.paused); else if (v.getAttribute('src') !== src) v.src = src; announce(); } }, 600); }
  window.addEventListener('resize', autoAgain); document.addEventListener('fullscreenchange', autoAgain);
  v.addEventListener('error', function () {   // the Drive door failed: try the same place again, then lower, then a message
    if (mode !== 'vod' || !vod) return; var was = !v.paused || lastGood > 0, src = v.getAttribute('src');
    if (vodTries < 3) { var wait = [3000, 8000, 20000][vodTries++]; say('Reconnecting…'); later(function () { if (mode === 'vod' && vod) vodLoad(src, lastGood, was); }, wait); return; }
    if (!vodDown && vodIndex() < vod.length - 1) { vodDown = true; vodTries = 0; if (chosen >= 0) chosen++; else vodAutoDown++; announce(); say('Reconnecting…'); vodLoad(vod[vodIndex()].src, lastGood, was); return; }
    say('The recording is not reachable right now. Try again later.'); try { window.dispatchEvent(new Event('sb-vod-fail')); } catch (e) {}
  });
  function start() {
    check().then(function (j) {
      if (!j) return; cfg = j;
      if (j.via === 'vod') { if (mode !== 'vod') toVod(j); return; }   // a replay (21.12.2026): the three versions from Drive, waits for REPLAY
      // 15.11.2026: the HLS came through Cloudflare's cache (live.santoshiband.org, given up 17.11.2026: now the relay's door); after two failed
      // tries in a row the page reads the relay's own HLS door instead (j.hlsDirect), until a picture plays again (fails back to 0)
      if (fails >= 2 && j.hlsDirect) { console.warn('player: cached HLS failed twice, relay direct'); cfg.hls = j.hlsDirect; }
      // 15.11.2026, the Studio route: the Mac's master, the VM's quality ladder (HLS, 10-15 s), the gear (studio.js)
      if (j.via === 'studio' && window.sbStudio) { stop(); setMode('studio'); if (window.sbStudio.play(j, play)) return; }
      toHls();
    }).catch(function () { say('Reconnecting…'); later(start, 3000); });
  }
  setInterval(function () { check().catch(function () {}); }, 20000);
  // numbers for tests and the curious (?stats)
  var last = null;
  window.sbStats = function () {
    if (mode === 'studio' && window.sbStudio) return Promise.resolve(window.sbStudio.stats());
    var o = { mode: mode, width: v.videoWidth, height: v.videoHeight, muted: v.muted, time: v.currentTime };
    if (mode === 'hls') { o.behindLive = hls && hls.latency != null ? hls.latency : (v.seekable.length ? v.seekable.end(v.seekable.length - 1) - v.currentTime : null); return Promise.resolve(o); }
    return Promise.resolve(o);
  };
  if (showStats) { stB.hidden = false; setInterval(function () { window.sbStats().then(function (o) { stB.textContent = o.mode + ' ' + o.width + 'x' + o.height + (o.fps != null ? ' ' + o.fps + ' fps' : '') + (o.kbps ? ' ' + o.kbps + ' kb/s' : '') + (o.jitterBufferMs != null ? '\nbuffer ' + o.jitterBufferMs + ' ms' : '') + (o.rttMs != null ? ' rtt ' + o.rttMs + ' ms' : '') + (o.behindLive != null ? '\nbehind live ' + o.behindLive.toFixed(1) + ' s' : ''); }); }, 1000); }
  // hooks for ui.js (full view only)
  window.sbPlayer = { video: v, setMuted: function (m) { muted = !!m; v.muted = muted; if (!muted) v.play().catch(function () {}); }, embedded: embedded,
    mode: function () { return mode; }, switched: switched,
    // the gear (ui.js): the renditions the relay really sends and the audio tracks; setLevel(-1) = Auto
    levels: function () { if (mode === 'vod' && vod) return vod.map(function (f, i) { return { i: i, h: f.h, q: f.q, kbps: 0 }; }); return hls ? hls.levels.map(function (l, i) { return { i: i, h: l.height, kbps: Math.round((l.bitrate || 0) / 1000) }; }) : []; },
    vodNow: function () { return vod ? vodIndex() : -1; },
    level: function () { if (mode === 'vod' && vod) return chosen; return hls ? (chosen !== null ? chosen : hls.levels.length - 1) : -2; },   // the viewer's setting: -1 Auto, else a level index (the top one until chosen)
    setLevel: function (i) { if (mode === 'vod' && vod) { vodAutoDown = 0; vodSwitch(i); try { localStorage.setItem('sb.vq', i < 0 ? 'auto' : vod[i].q); } catch (e) {} return; } if (!hls) return; hls.currentLevel = i; chosen = i; try { localStorage.setItem('sb.q', i < 0 ? 'auto' : String(hls.levels[i].height)); } catch (e) {} announce(); },
    audioTracks: function () { return hls && hls.audioTracks ? hls.audioTracks.map(function (t, i) { return { i: i, name: t.name || t.lang || ('Audio ' + (i + 1)) }; }) : []; },
    audio: function () { return hls ? hls.audioTrack : -1; },
    setAudio: function (i) { if (hls) { hls.audioTrack = i; announce(); } } };
  window.addEventListener('pagehide', stop);
  // 13.12.2026, Firefox on ANDROID only: on the Nothing phone a new stream tab stayed black (no data, readyState 0) in 2 of 4 loads while
  // other Firefox tabs with this player kept playing in the background (all of Firefox's tabs share one media process and the phone's
  // hardware decoders). A tab that is not seen lets its player go and takes it up again when it is seen. Chrome and desktop: unchanged.
  var ffAndroid = /Android/.test(navigator.userAgent) && /Firefox\//.test(navigator.userAgent), parked = false;
  if (ffAndroid) document.addEventListener('visibilitychange', function () {
    if (mode === 'vod') return;   // a replay is a plain MP4: it keeps its place, nothing to release
    if (document.hidden) { if (mode || retry) { parked = true; clearTimeout(retry); stop(); } }
    else if (parked) { parked = false; start(); }
  });
  start();
})();
