// Overlays over the picture (one module, every page that shows the player of an event: the event pages, /test, full screen too).
// The admin places them (Admin → stream → Overlays; functions/_overlay.js); this file reads /api/event/<slug> (ov) every 10 s and
// draws them on the PICTURE's own rectangle (the video is object-fit: contain, so the layer follows the letterbox), never on the bars.
// They never fade with the controls and take no clicks.
(function () {
  var slug = new URLSearchParams(location.search).get('e'); if (!slug || !/^[a-z0-9-]{1,100}$/.test(slug)) return;
  var stage = document.getElementById('stage'), v = document.getElementById('v'), layer = document.createElement('div'), list = [], sig = '';
  layer.id = 'ovl'; layer.setAttribute('aria-hidden', 'true'); stage.appendChild(layer);
  var css = document.createElement('style');
  css.textContent = '@font-face{font-family:"Hanken Grotesk";src:url(/fonts/hanken-grotesk-latin.woff2) format("woff2");font-weight:100 900;font-display:swap}' +
    '#ovl{position:absolute;pointer-events:none;z-index:6;overflow:hidden}#ovl>*{position:absolute;pointer-events:none}' +
    '#ovl img{display:block;height:auto}#ovl .ot{font:700 1em/1 "Hanken Grotesk",system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;padding:.5em .8em .45em;white-space:nowrap;border-radius:.12em}';
  document.head.appendChild(css);
  function lang() { return window.sbLangNow ? window.sbLangNow() : 'hr'; }
  function rect() {   // the picture's rectangle inside the stage
    var W = stage.clientWidth, H = stage.clientHeight, vw = v.videoWidth || 16, vh = v.videoHeight || 9, s = Math.min(W / vw, H / vh), w = vw * s, h = vh * s;
    return { l: (W - w) / 2, t: (H - h) / 2, w: w, h: h };
  }
  function place(n, o, r) {
    var X = o.x / 100 * r.w, Y = o.y / 100 * r.h, p = o.pos, st = n.style;
    st.width = st.height = ''; st.left = st.right = st.top = st.bottom = ''; st.transform = '';
    if (p === 'tl' || p === 'bl') st.left = X + 'px'; if (p === 'tr' || p === 'br') st.right = X + 'px';
    if (p === 'tl' || p === 'tr' || p === 'tc') st.top = Y + 'px'; if (p === 'bl' || p === 'br' || p === 'bc') st.bottom = Y + 'px';
    if (p === 'tc' || p === 'bc') { st.left = '50%'; st.transform = 'translateX(-50%)'; }
    if (p === 'c') { st.left = '50%'; st.top = '50%'; st.transform = 'translate(-50%,-50%)'; }
    if (p === 'full') { st.left = st.top = '0'; st.width = r.w + 'px'; st.height = r.h + 'px'; st.opacity = o.opacity / 100; if (o.kind === 'image') { n.style.objectFit = 'fill'; } else { st.width = st.height = ''; st.fontSize = (o.size / 100 * r.h) + 'px'; } return; }
    st.opacity = o.opacity / 100;
    if (o.kind === 'image') n.style.width = (o.size / 100 * r.w) + 'px'; else n.style.fontSize = (o.size / 100 * r.h) + 'px';
  }
  function draw() {
    var r = rect(), s = layer.style; s.left = r.l + 'px'; s.top = r.t + 'px'; s.width = r.w + 'px'; s.height = r.h + 'px';
    layer.textContent = '';
    list.forEach(function (o) {
      var n;
      if (o.kind === 'image') { n = document.createElement('img'); n.alt = ''; n.src = o.src; }
      else { n = document.createElement('div'); n.className = 'ot'; n.textContent = lang() === 'en' && o.textEn ? o.textEn : o.text; n.style.background = o.bg; n.style.color = o.fg; }
      layer.appendChild(n); place(n, o, r);
    });
  }
  function poll() {
    fetch('/api/event/' + slug, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return; var ov = j.ov || [], k = JSON.stringify(ov); if (k !== sig) { sig = k; list = ov; draw(); }
    }).catch(function () {});
  }
  window.addEventListener('resize', draw); v.addEventListener('loadedmetadata', draw); v.addEventListener('resize', draw);
  window.addEventListener('sb-lang', draw); document.addEventListener('fullscreenchange', draw);
  if (window.ResizeObserver) new ResizeObserver(draw).observe(stage);
  poll(); setInterval(poll, 10000);
  window.msOverlay = { poll: poll, list: function () { return list; } };
})();
