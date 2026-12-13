// The broadcast test page (/test): the clocks of the control room. Local time of the viewer in the header and the strip, and a timecode
// under the programme monitor (hours:minutes:seconds:frames at 25 frames a second, from the same clock). Nothing here touches the
// stream: the stage is swapped by /event.js as on every event page; the tally and the signal line follow body.playing in control.css.
(function () {
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var clocks = document.querySelectorAll('[data-clock]'), tc = document.querySelector('[data-tc]');
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, lastS = -1, lastF = -1;
  function draw() {
    var d = new Date(), s = d.getSeconds(), hms = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(s);
    if (s !== lastS) { lastS = s; for (var i = 0; i < clocks.length; i++) clocks[i].textContent = hms; }
    if (tc) { var f = calm ? 0 : Math.floor(d.getMilliseconds() / 40); if (f !== lastF || calm) { lastF = f; tc.textContent = hms + ':' + pad(f); } }
  }
  draw();
  if (calm || !window.requestAnimationFrame) { setInterval(draw, 250); return; }
  (function loop() { if (!document.hidden) draw(); requestAnimationFrame(loop); })();
  setInterval(draw, 1000);   // a hidden tab still keeps its clock when it comes back
})();
