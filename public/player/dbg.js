// Diagnostics for a phone where the picture stays black (13.12.2026, Firefox on Android): /player/?e=<slug>&ui&dbg shows on the picture what
// the video element and the browser say (events, errors, codec support, the player's own warnings). Does nothing without &dbg.
(function () {
  if (!/[?&]dbg/.test(location.search)) return;
  var box = document.createElement('pre'); box.style.cssText = 'position:fixed;left:4px;top:4px;right:4px;z-index:99;margin:0;font:11px/1.25 ui-monospace,monospace;color:#0f0;background:#000c;padding:4px;white-space:pre-wrap;max-height:60%;overflow:auto;pointer-events:none';
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(box); });
  var lines = [], t0 = Date.now();
  function log(s) { lines.push(((Date.now() - t0) / 1000).toFixed(1) + ' ' + s); if (lines.length > 40) lines.shift(); box.textContent = head() + '\n' + lines.join('\n'); }
  function head() {
    var v = document.getElementById('v'), MS = window.MediaSource || window.ManagedMediaSource, c = function (x) { try { return MS && MS.isTypeSupported(x) ? 'y' : 'n'; } catch (e) { return '?'; } };
    return navigator.userAgent.slice(0, 110) + '\nMSE ' + !!window.MediaSource + ' MMS ' + !!window.ManagedMediaSource + ' hls ' + c('video/mp4; codecs="avc1.64001f"') + c('video/mp4; codecs="avc1.42c01f"') + c('audio/mp4; codecs="mp4a.40.2"') + ' native ' + (v ? v.canPlayType('application/vnd.apple.mpegurl') : '') +
      (v ? '\nrs ' + v.readyState + ' ns ' + v.networkState + ' paused ' + v.paused + ' muted ' + v.muted + ' t ' + v.currentTime.toFixed(1) + ' ' + v.videoWidth + 'x' + v.videoHeight + ' err ' + (v.error ? v.error.code + ' ' + v.error.message : '-') + ' buf ' + (v.buffered.length ? v.buffered.start(0).toFixed(1) + '-' + v.buffered.end(v.buffered.length - 1).toFixed(1) : '-') + ' q ' + (v.getVideoPlaybackQuality ? JSON.stringify(v.getVideoPlaybackQuality()).replace(/"|creationTime[^,]*,/g, '') : '') : '');
  }
  var w = console.warn, e = console.error; console.warn = function () { log('W ' + [].join.call(arguments, ' ')); w.apply(console, arguments); }; console.error = function () { log('E ' + [].join.call(arguments, ' ')); e.apply(console, arguments); };
  window.addEventListener('error', function (x) { log('JS ' + x.message); });
  function hook() {
    var v = document.getElementById('v'); if (!v) return setTimeout(hook, 200);
    ['loadstart', 'loadedmetadata', 'loadeddata', 'canplay', 'playing', 'waiting', 'stalled', 'suspend', 'pause', 'error', 'emptied', 'resize', 'ended'].forEach(function (n) { v.addEventListener(n, function () { log(n); }); });
    var p = v.play; v.play = function () { var r = p.apply(v, arguments); if (r && r.catch) r.catch(function (x) { log('play() refused: ' + (x && x.name) + ' ' + (x && x.message)); }); return r; };
    setInterval(function () { box.textContent = head() + '\n' + lines.join('\n'); }, 1000);
  }
  hook();
  // hls.js errors, when hls.js is the player
  var iv = setInterval(function () { if (!window.Hls || window.Hls._dbg) return; window.Hls._dbg = 1; clearInterval(iv); var on = window.Hls.prototype.on;
    var orig = window.Hls.prototype.attachMedia; window.Hls.prototype.attachMedia = function (m) { var h = this; h.on(window.Hls.Events.ERROR, function (ev, d) { log('HLS ' + d.type + ' ' + d.details + (d.fatal ? ' FATAL' : '') + (d.reason ? ' ' + d.reason : '') + (d.error ? ' ' + d.error.message : '')); });
      h.on(window.Hls.Events.MANIFEST_PARSED, function (ev, d) { log('manifest ' + d.levels.map(function (l) { return l.height + ' ' + l.codecs; }).join(',')); });
      h.on(window.Hls.Events.BUFFER_CODECS, function (ev, d) { log('codecs ' + JSON.stringify(d).slice(0, 160)); });
      h.on(window.Hls.Events.FRAG_BUFFERED, function (ev, d) { if (d.frag.sn % 5 === 0) log('buffered sn ' + d.frag.sn + ' ' + d.frag.type); });
      return orig.call(this, m); }; }, 100);
})();
