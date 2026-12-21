// The broadcast test page (/test): the clocks of the control room. The viewer's local time in the header, and the timecode under the
// programme monitor (hours:minutes:seconds:frames, the same local time): the frames run all the time, one every 40 ms (25 a second),
// each tick timed to the next 40 ms boundary of the clock so every frame number 00..24 shows for the same length. (The local-time box
// of the strip is gone, Marko 21.12.2026: the timecode is the local time.) The stage is swapped by /event.js as on every event page.
(function () {
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var clocks = document.querySelectorAll('[data-clock]'), tc = document.querySelector('[data-tc]'), lastS = -1;
  function draw() {
    var d = new Date(), ms = d.getMilliseconds(), s = d.getSeconds(), hms = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(s);
    if (s !== lastS) { lastS = s; for (var i = 0; i < clocks.length; i++) clocks[i].textContent = hms; }
    if (tc) tc.textContent = hms + ':' + pad(Math.floor(ms / 40));
    setTimeout(draw, 40 - (ms % 40) + 1);   // wake just after the next frame boundary
  }
  draw();
})();
