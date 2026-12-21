// The REPLAY layer of the one player module (Marko, 21.12.2026: "you open the same UI, which is like streaming, but you need to press
// replay, and everything looks like streaming only"). Only in replay mode (player.js mode 'vod', the recording from Google Drive):
// 1. a round REPLAY button in the middle (the live player has no centre button; the replay waits for this press, which also gives sound),
//    and WATCH AGAIN at the end;
// 2. a seek row just above the round buttons: play/pause, time, the bar, the length. It comes and goes WITH the round buttons (5 s).
// Keys: space or K play/pause, arrows 10 s back/forward. The quality (full, 1/2, 1/4) is in the gear, as for a live stream.
(function () {
  var P = window.sbPlayer; if (!P) return;
  var v = P.video, stage = document.getElementById('stage'), bar = document.getElementById('bar'), built = false, failed = false, dragging = false, ov, big, sk, pp, rg, tc, td;
  var T = { hr: { replay: 'POKRENI SNIMKU', again: 'POGLEDAJ PONOVO', retry: 'POKUŠAJ PONOVO', play: 'Pokreni', pause: 'Pauza', seek: 'Položaj u snimci' },
            en: { replay: 'REPLAY', again: 'WATCH AGAIN', retry: 'TRY AGAIN', play: 'Play', pause: 'Pause', seek: 'Position in the recording' } };
  function lg() { return window.sbLangNow ? window.sbLangNow() : 'hr'; }
  var ICON = { replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/><path d="M10 9l5 3-5 3z" fill="#fff"/>',
               play: '<path d="M8 5.5v13l10.5-6.5z" fill="#fff"/>', pause: '<path d="M8 5v14M16 5v14"/>' };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>'; }
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function css() {
    var st = document.createElement('style'); st.textContent =
      '#sk{position:absolute;z-index:4;left:calc(16px + env(safe-area-inset-left));right:calc(16px + env(safe-area-inset-right));bottom:calc(16px + 56px + 14px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:12px;padding:6px 16px 6px 6px;border-radius:28px;border:1px solid var(--edge);background:var(--disc);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 2px 10px rgba(0,0,0,.45);transition:opacity .3s,visibility 0s;font:600 13px system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}' +
      '#sk.off{opacity:0;visibility:hidden;pointer-events:none;transition:opacity .3s,visibility 0s .3s}' +
      '#sk .rb{width:44px;height:44px;box-shadow:none}#sk .rb svg{width:22px;height:22px}' +
      '#sk input{flex:1;min-width:60px;height:44px;margin:0;background:transparent;accent-color:var(--amber);cursor:pointer;-webkit-appearance:none;appearance:none}' +
      '#sk input::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--amber) var(--p,0%),rgba(255,255,255,.28) var(--p,0%))}' +
      '#sk input::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;margin-top:-6px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #000a}' +
      '#sk input::-moz-range-track{height:4px;border-radius:2px;background:rgba(255,255,255,.28)}#sk input::-moz-range-progress{height:4px;border-radius:2px;background:var(--amber)}' +
      '#sk input::-moz-range-thumb{width:16px;height:16px;border:0;border-radius:50%;background:#fff}' +
      '#sk input:focus-visible{outline:2px solid var(--amber);outline-offset:2px;border-radius:4px}' +
      '#ov.rp #big{width:176px;height:176px;font-size:13px}' +
      '@media (max-width:440px){#sk{bottom:calc(16px + 44px + 12px + env(safe-area-inset-bottom));left:8px;right:8px;gap:8px;padding-right:12px}#ov.rp #big{width:132px;height:132px;font-size:11px}#ov.rp #big svg{width:44px;height:44px}}' +
      '#bar:has(.dr:not([hidden]))~#sk{visibility:hidden}' +
      'body.vodwait #bar{visibility:hidden}body.vod #b-chat{display:none}' +   /* Fable 21.12.2026: no round buttons under the REPLAY circle; no chat on a replay */
      '@media (max-height:360px){.ql{display:grid!important;grid-template-columns:1fr 1fr;gap:6px!important;min-width:0!important;max-height:calc(100vh - 32px)!important;overflow:auto}.ql .qh{grid-column:1/-1}.ql .vm.opt{height:38px;font-size:13px;padding:0 10px}}' +   /* a drawer open (quality, sound, zoom): the seek row steps aside */
      '@media (max-height:360px){#sk{bottom:calc(16px + 44px + 8px + env(safe-area-inset-bottom));padding:2px 12px 2px 2px;gap:8px;font-size:12px}#sk .rb{width:34px!important;height:34px!important}#sk .rb svg{width:18px!important;height:18px!important}#sk input{height:34px}}' +
      '@media (max-height:360px){#ov.rp #big{width:112px;height:112px;font-size:10px;gap:4px}#ov.rp #big svg{width:36px;height:36px}}';
    document.head.appendChild(st);
  }
  function label() {
    var t = T[lg()]; big.lastChild.textContent = failed ? t.retry : v.ended ? t.again : t.replay; big.setAttribute('aria-label', big.lastChild.textContent);
    pp.title = v.paused ? t.play : t.pause; pp.setAttribute('aria-label', pp.title); rg.setAttribute('aria-label', t.seek);
  }
  function syncSk() { var wait = !!ov && !ov.classList.contains('gone'); document.body.classList.toggle('vodwait', wait); if (sk && bar) sk.classList.toggle('off', bar.classList.contains('off') || wait); }
  function draw() {
    var d = isFinite(v.duration) && v.duration ? v.duration : ((window.sbVodInfo || {}).dur || 0), c = dragging ? +rg.value : (v.currentTime || 0);
    rg.max = Math.max(1, Math.round(d)); if (!dragging) rg.value = Math.round(c);
    rg.style.setProperty('--p', (d ? Math.min(100, c / d * 100) : 0) + '%'); tc.textContent = fmt(c); td.textContent = fmt(d);
    rg.setAttribute('aria-valuetext', fmt(c) + ' / ' + fmt(d));
  }
  function go() { failed = false; v.preload = 'auto'; ov.classList.add('gone'); P.setMuted(false); v.play().catch(function () {}); syncSk(); if (window.sbShowBar) window.sbShowBar(); }
  function build() {
    if (built) return; built = true; css();
    ov = document.createElement('div'); ov.id = 'ov'; ov.className = 'rp';
    big = document.createElement('button'); big.id = 'big'; big.type = 'button'; big.innerHTML = svg('replay') + '<span></span>'; ov.appendChild(big); stage.appendChild(ov);
    big.onclick = function () { if (failed) { failed = false; ov.classList.add('gone'); syncSk(); label(); if (window.sbVodRetry) window.sbVodRetry(); return; } if (v.ended) try { v.currentTime = 0; } catch (e) {} go(); };
    window.addEventListener('sb-vod-fail', function () { failed = true; label(); ov.classList.remove('gone'); syncSk(); });
    sk = document.createElement('div'); sk.id = 'sk'; sk.className = 'off';
    pp = document.createElement('button'); pp.type = 'button'; pp.className = 'rb'; pp.innerHTML = svg('play');
    tc = document.createElement('span'); td = document.createElement('span');
    rg = document.createElement('input'); rg.type = 'range'; rg.min = 0; rg.max = 1; rg.step = 1; rg.value = 0;
    sk.appendChild(pp); sk.appendChild(tc); sk.appendChild(rg); sk.appendChild(td); stage.appendChild(sk);
    pp.onclick = function () { if (v.paused) v.play().catch(function () {}); else v.pause(); if (window.sbShowBar) window.sbShowBar(); };
    // Fable 21.12.2026: while the finger moves only the time is drawn; the video seeks once, on release (each seek is a Drive read)
    rg.addEventListener('input', function () { dragging = true; draw(); if (window.sbShowBar) window.sbShowBar(); });
    rg.addEventListener('change', function () { dragging = false; try { v.currentTime = +rg.value; } catch (e) {} draw(); if (v.paused && ov.classList.contains('gone')) v.play().catch(function () {}); });
    rg.addEventListener('pointerup', function () { if (dragging) rg.dispatchEvent(new Event('change')); });
    sk.addEventListener('pointerdown', function () { if (window.sbShowBar) window.sbShowBar(); });
    ['timeupdate', 'durationchange', 'loadedmetadata', 'seeked'].forEach(function (k) { v.addEventListener(k, draw); });
    v.addEventListener('play', function () { pp.innerHTML = svg('pause'); label(); if (!ov.classList.contains('gone')) { ov.classList.add('gone'); syncSk(); } });
    v.addEventListener('pause', function () { pp.innerHTML = svg('play'); label(); });
    v.addEventListener('ended', function () { label(); ov.classList.remove('gone'); syncSk(); });
    if (bar) new MutationObserver(syncSk).observe(bar, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('sb-lang', label);
    document.addEventListener('keydown', function (e) {
      if (P.mode() !== 'vod' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '') && e.target !== rg) return;
      if (e.key === ' ' || e.key === 'k' || e.key === 'K') { e.preventDefault(); if (!ov.classList.contains('gone')) go(); else if (v.paused) v.play().catch(function () {}); else v.pause(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (e.target === rg) return; e.preventDefault(); v.currentTime = Math.max(0, Math.min((v.duration || 0) - 0.5, v.currentTime + (e.key === 'ArrowLeft' ? -10 : 10))); }
      else return;
      if (window.sbShowBar) window.sbShowBar();
    });
    label(); draw(); syncSk();
  }
  function onMode() { var m = P.mode(); document.body.classList.toggle('vod', m === 'vod'); if (m === 'vod') { build(); ov.hidden = false; if (v.paused && !v.currentTime) ov.classList.remove('gone'); syncSk(); } else if (built) { ov.hidden = true; sk.classList.add('off'); document.body.classList.remove('vodwait'); } }
  window.addEventListener('sb-mode', onMode); if (P.mode() === 'vod') onMode();
})();
