// THE BROADCAST TEST PAGE (/test), Marko, 13.12.2026: "an official test page for streaming ... It looks like we are in a control room of
// some huge TV station ... and we are testing the stream ... people going to see the stream tonight will have a feeling we are launching
// a new project. Put my branding there." One page with its own look, on the SAME machinery as every event page: the same state JSON,
// the same public/event.js (follows the relay every 5 s, swaps slate and player in place, no reload), the same player module in an iframe.
// What is different is only the dress: the room behind (an illustration, said so in the credits), a programme monitor with a slate,
// a tally light, a timecode and the local clock (public/control.js), the signal line WAITING FOR SIGNAL → ON AIR (CSS on body.playing).
// Title and text are the event's own (admin form / API), so Marko can change every word; the labels of the room are here.
import { esc } from "./_lib.js";
import { L, OM, HEAD, SWITCH, two, lab, inLang, pickLang, richText, plain } from "./_page.js";
const C = {
  tonight: ["Lansiramo večeras", "Launching tonight"], launch: ["Novi projekt · prijenosi uživo", "New project · live streaming"],
  room: ["Kontrolna soba", "Control room"], pgm: ["Program", "Programme"], onair: ["U eteru", "On air"],
  wait: ["Čekamo signal", "Waiting for signal"], sigOk: ["Signal stabilan", "Signal locked"], standby: ["Pripravnost", "Standby"],
  slate: ["Probni signal", "Test signal"], signal: ["Signal", "Signal"], clock: ["Lokalno vrijeme", "Local time"], source: ["Izvor", "Source"],
  sourceV: ["Kontrolna soba 1", "Control room 1"], chain: ["Lanac", "Chain"], chainV: ["Kamera · režija · relej · vi", "Camera · gallery · relay · you"],
  tc: ["TC", "TC"], credit: ["Pozadina je ilustracija kontrolne sobe (generirana slika), nije fotografija stvarnog studija.", "The background is an illustration of a control room (a generated picture), not a photograph of a real studio."],
};
const c2 = (k, lang) => two(C[k][0], C[k][1], lang);
export function controlHtml(e, origin, preview = false, q = "") {
  const lang = pickLang(e, q), t = L[lang], url = origin + "/" + e.slug, img = e.poster ? origin + "/poster/" + e.slug + ".jpg?v=" + e.poster : "";
  const T = { hr: inLang(e, "hr"), en: inLang(e, "en") }, c = T[lang];
  const onAir = !!e.onAir, rep = !onAir && e.status === "replay" && !!(e.replayUrl || e.replayEmbed), playing = onAir || rep;
  const msgKey = e.status === "ended" ? "ended" : e.status === "live" ? "waitLive" : "";
  // "tonight" only on the day of the launch (the event's start day in its own time zone); after that the page says what it is
  const day = (x) => new Intl.DateTimeFormat("en-CA", { timeZone: e.tz || "Europe/Zagreb" }).format(new Date(x));
  const eyebrow = e.startUtc && day(e.startUtc) === day(Date.now()) ? "tonight" : "launch";
  const state = JSON.stringify({ slug: e.slug, status: e.status, onAir, view: onAir ? "live" : rep ? "replay" : "wait", start: e.startUtc || null, end: e.endUtc || null, title: c.title, place: c.place, hasSource: !!e.source, l: t,
    ls: L, titles: { hr: T.hr.title, en: T.en.title }, places: { hr: T.hr.place, en: T.en.place } }).replace(/</g, "\\u003c");
  const player = rep && e.replayEmbed && !e.replayUrl
    ? `<iframe class="fr" src="${esc(e.replayEmbed)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(c.title)}"></iframe>`
    : playing ? `<iframe class="fr" src="/player/?e=${encodeURIComponent(e.slug)}&ui&noexit" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(c.title)}"></iframe>` : "";
  const body = e.textEn ? ["hr", "en"].map((l) => `<div class="body" data-l="${l}" lang="${l}"${l === lang ? "" : " hidden"}>${richText(T[l].text)}</div>`).join("") : `<div class="body">${richText(e.text)}</div>`;
  const desc = plain(c.text, 220);
  const head = HEAD(c.title + " · Mantra Production", desc, url, img, `<link rel="stylesheet" href="/control.css?v=3">` + (preview || e.visibility !== "public" ? '<meta name="robots" content="noindex">' : ""), lang,
    { hr: T.hr.title + " · Mantra Production", en: T.en.title + " · Mantra Production" });
  return head + `
<body class="cr${playing ? " playing" : ""}">
<div class="room" aria-hidden="true"><picture><source media="(max-width:760px)" srcset="/room/control-room-phone.webp?v=1"><img src="/room/control-room-desktop.webp?v=1" alt=""></picture></div>
<header class="top"><a class="brand" href="/" aria-label="Mantra Production Stream">${OM}<b>MANTRA PRODUCTION</b><span>Stream</span></a>
  <div class="tr"><span class="room-clock caps" aria-hidden="true"><i${c2("room", lang)}</i><b data-clock>--:--:--</b></span>${SWITCH(lang)}</div></header>
<main class="desk">
  <div class="intro">
    <div><p class="eyebrow caps"${c2(eyebrow, lang)}</p><h1${two(T.hr.title, T.en.title, lang)}</h1></div>
    <p class="by"><span${c2("room", lang)}</span><i>·</i>Mantra Production</p>
  </div>
  <section class="mon" aria-label="${esc(c.title)}">
    <div class="bar barT"><span class="lbl"><b>PGM 1</b><i${c2("pgm", lang)}</i></span><span class="tally"><i></i><b${c2("onair", lang)}</b></span></div>
    <div class="screen">
      <section class="stage" id="stage"${playing ? "" : " hidden"}>${player}</section>
      <section class="slate" id="hero"${playing ? " hidden" : ""}>
        <div class="card" aria-hidden="true"><i class="ring"></i><i class="ch"></i><i class="cv"></i><i class="k k1"></i><i class="k k2"></i><i class="k k3"></i><i class="k k4"></i></div>
        <div class="id">${OM}<b>MANTRA PRODUCTION</b><span${c2("slate", lang)}</span></div>
        <div class="note"><p class="waiting caps"><i></i><span${c2("wait", lang)}</span></p>
          <p class="done" id="msg"${msgKey ? lab(msgKey, lang) : " hidden>"}</p>
          ${e.source && e.status !== "ended" && e.status !== "replay" ? `<p class="auto" id="auto"${lab("auto", lang)}</p>` : ""}</div>
        <div class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </section>
    </div>
    <div class="bar barB"><span class="tc"><i${c2("tc", lang)}</i><b data-tc>--:--:--:--</b></span><span class="sig"><i></i><b class="s-wait"${c2("wait", lang)}</b><b class="s-ok"${c2("sigOk", lang)}</b></span><span class="fmt">HD · HLS</span></div>
  </section>
  <i id="now" hidden></i>
  <dl class="strip">
    <div><dt${c2("signal", lang)}</dt><dd><b class="s-wait"${c2("standby", lang)}</b><b class="s-ok"${c2("onair", lang)}</b></dd></div>
    <div><dt${c2("clock", lang)}</dt><dd data-clock>--:--:--</dd></div>
    <div><dt${c2("source", lang)}</dt><dd${c2("sourceV", lang)}</dd></div>
    <div class="wide"><dt${c2("chain", lang)}</dt><dd${c2("chainV", lang)}</dd></div>
  </dl>
  <section class="launch">
    ${body}
    <div class="acts"><button class="btn p" data-share type="button"${lab("share", lang)}</button><span class="url">${esc(url.replace(/^https:\/\//, ""))}</span></div>
  </section>
</main>
<footer class="foot">${OM}<b>Mantra Production</b><a href="https://mantraproduction.org">mantraproduction.org</a><small${c2("credit", lang)}</small></footer>
<script id="ev" type="application/json">${state}</script><script src="/event.js?v=5"></script><script src="/control.js?v=1"></script></body></html>`;
}
