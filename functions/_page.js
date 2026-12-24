// The public event page (one per stream: stream.mantraproduction.org/<slug>), rendered on the server so a shared link shows the
// poster, title and text on WhatsApp / Facebook (Open Graph). The stage is the Santoshi player module (/player/, HLS only) when the
// event is live or has a replay; before that it is the poster with "Coming soon" and the start time.
import { esc, hasReplay } from "./_lib.js";
export const L = {
  hr: { artists: "Izvođači", artistsDesc: "Izvođači božićnog koncerta, Mantra Production.", videoSoon: "Video uskoro", soon: "Uskoro", soonLong: "Prijenos uživo uskoro", starts: "Početak prijenosa", live: "Uživo", ended: "Prijenos je završio. Hvala što ste gledali.", replay: "Snimka", in: "za", d: "d", watch: "Gledaj", share: "Podijeli", copied: "Poveznica kopirana", place: "Mjesto", locale: "hr-HR", livein: "Uživo za", days: "dana", hours: "sati", mins: "minuta", cal: "Dodaj u kalendar", now: "Počinje sada", stream: "Prijenos uživo", streamShort: "Prijenos", replayOf: "Snimka prijenosa", fDate: "Datum", fTime: "Vrijeme", home: "Prijenosi uživo", studio: "Stream test", past: "Prošli događaji", pastNote: "Snimke prijenosa. Otvori i pritisni Pokreni snimku.", none: "Trenutačno nema najavljenih prijenosa.", missing: "Ovaj prijenos ne postoji.", homeDesc: "Prijenosi uživo, Mantra Production.", back: "Prijenos je prekinut. Kad se nastavi, slika će se ovdje pojaviti sama.", waitLive: "Prijenos počinje za koji trenutak. Slika će se ovdje pojaviti sama.", auto: "Kad prijenos počne, pokrenut će se ovdje sam. Stranicu ne treba osvježavati." },
  en: { artists: "Artists", artistsDesc: "The artists of the Christmas concert, Mantra Production.", videoSoon: "Video coming soon", soon: "Coming soon", soonLong: "Live stream coming soon", starts: "Stream starts", live: "Live", ended: "The stream has ended. Thank you for watching.", replay: "Replay", in: "in", d: "d", watch: "Watch", share: "Share", copied: "Link copied", place: "Place", locale: "en-GB", livein: "Live in", days: "days", hours: "hours", mins: "minutes", cal: "Add to calendar", now: "Starting now", stream: "Live stream", streamShort: "Stream", replayOf: "Replay of the stream", fDate: "Date", fTime: "Time", home: "Live streams", studio: "Stream test", past: "Past events", pastNote: "Recordings of the streams. Open one and press Replay.", none: "No streams announced right now.", missing: "This stream does not exist.", homeDesc: "Live streams by Mantra Production.", back: "The stream has stopped. When it continues, the picture will appear here by itself.", waitLive: "The stream starts in a moment. The picture will appear here by itself.", auto: "When the stream starts, it plays right here by itself. No need to refresh the page." },
};
const LANGS = ["hr", "en"];
// TWO LANGUAGES ON EVERY PAGE (13.12.2026): the switch HR | EN sits at the top right. The server writes the page in one language
// (?lang=, else the event's own) and puts both wordings on every label (data-hr / data-en); /lang.js swaps them at once on a tap,
// remembers the choice and sets <html lang>. What the admin typed stays as typed, unless the event has its English fields
// (titleEn, textEn, placeEn): then English shows those.
export const pickLang = (e, q) => (LANGS.includes(q) ? q : e && e.lang === "en" ? "en" : "hr");
export const labels = (e, lang) => L[lang || (e && e.lang === "en" ? "en" : "hr")];
export const two = (hr, en, lang) => ` data-hr="${esc(hr)}" data-en="${esc(en)}">${esc(lang === "en" ? en : hr)}`;   // closes the opening tag
export const lab = (k, lang) => two(L.hr[k], L.en[k], lang);
export const inLang = (e, lang) => ({ title: (lang === "en" && e.titleEn) || e.title, text: (lang === "en" && e.textEn) || e.text, place: (lang === "en" && e.placeEn) || e.place || "" });
// the day and the hours of an event, as two strings (the hero shows them on two lines, the facts in two rows)
export function whenParts(e, lang) {
  if (!e.startUtc) return { day: "", hours: "" };
  const t = labels(e, lang), o = { timeZone: e.tz || "Europe/Zagreb" };
  const day = new Intl.DateTimeFormat(t.locale, { ...o, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(e.startUtc));
  const hm = (x) => new Intl.DateTimeFormat(t.locale, { ...o, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(x));
  return { day: day.charAt(0).toUpperCase() + day.slice(1), hours: hm(e.startUtc) + (e.endUtc ? "–" + hm(e.endUtc) : "") };
}
export function when(e, lang) { const w = whenParts(e, lang); return w.day ? w.day + ", " + w.hours : ""; }
// the text: the admin's text is plain with light marks (**bold**, links, @names); everything is escaped first, then marked up.
// Typography (design v3, 13.12.2026): a one-line paragraph in CAPITALS is a section heading (its emoji are not shown; the first one
// is the title of the text and the paragraph after it the lead); a line "18:00 – something" is a row of the programme.
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]+/gu;
const inline = (para) => esc(para)
  .replace(/\*\*([^*\n]{1,200})\*\*/g, "<strong>$1</strong>")
  .replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)"']/g, (u) => `<a href="${u}" rel="noopener nofollow" target="_blank">${u}</a>`)
  .replace(/(^|[\s(])([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '$1<a href="mailto:$2">$2</a>')
  .replace(/(^|[\s(])@([A-Za-z0-9._]{2,30})/g, '$1<a href="https://www.instagram.com/$2/" rel="noopener nofollow" target="_blank">@$2</a>')
  .replace(/\n/g, "<br>");
export function richText(s) {
  const out = []; let heads = 0;
  for (const para of String(s || "").trim().split(/\n{2,}/)) {
    if (!para.trim()) continue;
    const one = !para.includes("\n"), bare = para.replace(EMOJI, "").replace(/\*\*/g, "").trim();
    if (one && bare.length <= 80 && (bare.match(/\p{L}/gu) || []).length >= 3 && bare === bare.toUpperCase() && bare !== bare.toLowerCase()) {
      out.push(`<h2>${esc(heads++ || out.length ? bare : bare.charAt(0) + bare.slice(1).toLowerCase())}</h2>`); continue;
    }
    const m = one && para.match(/^(\d{1,2}[:.]\d{2}(?:\s*[–-]\s*\d{1,2}[:.]\d{2})?)\s*[–-]\s*(\S.*)$/);
    if (m) { out.push(`<p class="row"><time>${esc(m[1].replace(/\s*[–-]\s*/, "–"))}</time><span>${inline(m[2])}</span></p>`); continue; }
    out.push(`<p${out.length === 1 && heads === 1 ? ' class="lead"' : ""}>${inline(para)}</p>`);
  }
  return out.join("\n");
}
export function plain(s, n) { const t = String(s || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; }
// the Om of Mantra Production (the mark of mantraproduction.org), drawn in the page's gold
export const OM = '<svg viewBox="-37 -954 962 962" aria-hidden="true"><path transform="scale(1,-1)" d="M502 816Q502 837 516.5 851.5Q531 866 552 866Q572 866 587.0 851.5Q602 837 602 816Q602 795 587.0 780.5Q572 766 552 766Q531 766 516.5 780.5Q502 795 502 816ZM759 833Q736 732 682.5 690.5Q629 649 553 649Q481 649 427.0 693.5Q373 738 339 833L408 856Q434 786 468.0 751.0Q502 716 555 716Q613 716 641.5 753.5Q670 791 686 858ZM470 218Q470 148 424.5 114.0Q379 80 312 80Q226 80 159.0 144.0Q92 208 29 356L100 382Q143 276 193.0 214.5Q243 153 305 153Q343 153 367.0 170.5Q391 188 391 227Q391 264 370.5 293.0Q350 322 318 347Q291 342 260 341L255 411Q323 413 351.5 435.0Q380 457 380 494Q380 530 356.5 546.0Q333 562 302 562Q265 562 235.0 552.0Q205 542 171 525L146 594Q172 608 210.5 620.0Q249 632 298 632Q376 632 417.5 593.0Q459 554 459 495Q459 455 440.5 423.0Q422 391 385 370Q401 356 415.5 350.0Q430 344 446 344Q466 344 482.0 355.5Q498 367 516 396L546 443Q581 499 616.0 523.0Q651 547 705 547Q743 547 778.0 528.5Q813 510 835.5 470.5Q858 431 858 368Q858 287 810.5 239.0Q763 191 683 191Q637 191 603.0 208.5Q569 226 537 254L586 307Q609 286 632.0 274.0Q655 262 686 262Q721 262 749.5 288.5Q778 315 778 369Q778 421 756.5 448.5Q735 476 702 476Q674 476 654.0 459.0Q634 442 610 401L583 357Q561 320 532.5 297.0Q504 274 457 274Q470 246 470 218Z"/></svg>';
export const HEAD = (title, desc, url, img, extra = "", lang = "hr", titles = null) => `<!doctype html>
<html lang="${lang}" data-default="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title${titles ? ` data-hr="${esc(titles.hr)}" data-en="${esc(titles.en)}"` : ""}>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}"><meta name="theme-color" content="#0f0d0b">
<meta property="og:type" content="website"><meta property="og:site_name" content="Mantra Production · Stream">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
${img ? `<meta property="og:image" content="${esc(img)}"><meta property="og:image:secure_url" content="${esc(img)}"><meta property="og:image:type" content="image/jpeg"><meta name="twitter:image" content="${esc(img)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" type="image/png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/hanken-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css?v=12"><script src="/lang.js?v=1"></script>${extra}</head>`;
// the switch: two buttons, the current one pressed; one tap changes every label on the page (lang.js)
export const SWITCH = (lang) => `<div class="lang" role="group" aria-label="Jezik / Language">${LANGS.map((l) => `<button type="button" data-set="${l}" lang="${l}" aria-pressed="${l === lang}" aria-label="${l === "hr" ? "Hrvatski" : "English"}">${l.toUpperCase()}</button>`).join("<i aria-hidden=\"true\"></i>")}</div>`;
// STUDIO (Marko, 21.12.2026): "this part which is stream test should be at the top line. Link, only link ... the last link at the top,
// and then it will open this stream test page" (the virtual studio, /test). Last item of the top line on every page.
const TOP = (lang, pill = "") => `<header class="top"><a class="brand" href="/" aria-label="Mantra Production Stream">${OM}<b>MANTRA PRODUCTION</b><span>Stream</span></a><div class="tr">${pill}${SWITCH(lang)}<a class="studio-link" href="/studio">Studio</a></div></header>`;
const FOOT = `<footer class="foot">${OM}<b>Mantra Production</b><a href="https://mantraproduction.org">mantraproduction.org</a></footer>`;
import { controlHtml } from "./_control.js";
import { ARTISTS, videoSlug } from "./_artists.js";
// a page with its own look (functions/_control.js): the broadcast test page, a TV control room on launch night (Marko, 13.12.2026)
const THEMED = { studio: (...a) => controlHtml(...a), test: (...a) => controlHtml(...a) };   // /test became /studio 21.12.2026 (old address 301s)
export function eventHtml(e, origin, preview = false, q = "") {
  if (THEMED[e.slug]) return THEMED[e.slug](e, origin, preview, q);
  const lang = pickLang(e, q), t = labels(e, lang), url = origin + "/" + e.slug, img = e.poster ? origin + "/poster/" + e.slug + ".jpg?v=" + e.poster : "";
  const W = { hr: whenParts(e, "hr"), en: whenParts(e, "en") }, C = { hr: inLang(e, "hr"), en: inLang(e, "en") }, w = W[lang], c = C[lang];
  const desc = (when(e, lang) ? when(e, lang) + (c.place ? " · " + c.place : "") + ". " : "") + plain(c.text, 220);
  // LIKE YOUTUBE (Marko, 13.12.2026): the player is on the stage only while the stream really is on air (e.onAir, from the relay, set by
  // [slug].js) or a replay is set; otherwise the poster. Both are always in the page (one hidden), and public/event.js swaps them in place
  // when the stream starts or stops: no reload, nothing for the viewer to refresh.
  const onAir = !!e.onAir, rep = !onAir && e.status === "replay" && hasReplay(e), playing = onAir || rep;
  const msgKey = e.status === "ended" ? "ended" : e.status === "live" ? "waitLive" : "";
  const state = JSON.stringify({ slug: e.slug, status: e.status, onAir, view: onAir ? "live" : rep ? "replay" : "wait", start: e.startUtc || null, end: e.endUtc || null, title: c.title, place: c.place, hasSource: !!e.source, l: t,
    ls: L, titles: { hr: C.hr.title, en: C.en.title }, places: { hr: C.hr.place, en: C.en.place } }).replace(/</g, "\\u003c");
  const badge = onAir ? `<span class="pill live" id="pill"${lab("live", lang)}</span>` : rep ? `<span class="pill" id="pill"${lab("replay", lang)}</span>` : e.status === "ended" ? `<span class="pill" id="pill" hidden></span>` : `<span class="pill soon" id="pill"${lab("soon", lang)}</span>`;
  const poster = img ? `<figure class="poster"><img src="${esc(img)}" alt="${esc(c.title)}" width="1080" height="1350"></figure>` : "";
  const share = `<button class="btn" data-share type="button"${lab("share", lang)}</button>`;
  const head = (k) => `<p class="eyebrow caps"${lab(k, lang)}</p><h1${two(C.hr.title, C.en.title, lang)}</h1>
      ${w.day ? `<p class="date"${two(W.hr.day, W.en.day, lang)}</p>` : ""}${w.hours || c.place ? `<p class="where">${esc(w.hours)}${w.hours && c.place ? "<i>·</i>" : ""}<span${two(C.hr.place, C.en.place, lang)}</span></p>` : ""}`;
  // the first screen: while it plays, the player module (its frame keeps 16:9); before and after, the poster with the countdown or a note
  const player = rep && e.replayEmbed && !e.replayUrl && !(e.replayFiles || []).length
    ? `<iframe class="fr" src="${esc(e.replayEmbed)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(c.title)}"></iframe>`
    : playing ? `<iframe class="fr" src="/player/?e=${encodeURIComponent(e.slug)}&ui&noexit" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(c.title)}"></iframe>` : "";
  const msg = `<p class="done" id="msg"${msgKey ? lab(msgKey, lang) : " hidden>"}</p>`;
  const auto = e.source && e.status !== "ended" && e.status !== "replay" ? `<p class="auto" id="auto"${lab("auto", lang)}</p>` : "";
  const first = `<section class="stage" id="stage"${playing ? "" : " hidden"}>${player}</section>
  <section class="now" id="now"${playing ? "" : " hidden"}><div>${head(rep ? "replayOf" : "stream")}</div><div class="acts">${share}</div></section>
  <section class="hero${poster ? "" : " noposter"}" id="hero"${playing ? " hidden" : ""}>${poster}
    <div class="txt">${head(e.status === "ended" || e.status === "replay" ? "streamShort" : "stream")}
      ${msg}${e.status === "soon" && w.day ? `<div class="cd" id="cd" hidden><div class="cdl caps"${lab("livein", lang)}</div><div class="cdn"><span><b id="cdd">0</b><i${lab("days", lang)}</i></span><span><b id="cdh">00</b><i${lab("hours", lang)}</i></span><span><b id="cdm">00</b><i${lab("mins", lang)}</i></span></div></div>` : ""}
      ${auto}<div class="acts">${e.status === "soon" && w.day ? `<a class="btn p" id="cal" target="_blank" rel="noopener"${lab("cal", lang)}</a>` : ""}${share}</div>
      <span class="url">${esc(url.replace(/^https:\/\//, ""))}</span></div></section>`;
  const facts = [["fDate", W.hr.day, W.en.day], ["fTime", w.hours, w.hours], ["place", C.hr.place, C.en.place]].filter((x) => x[1]).map((x) => `<dt${lab(x[0], lang)}</dt><dd${two(x[1], x[2], lang)}</dd>`).join("");
  // the text: one block when there is no English text, two (one hidden) when there is
  const body = e.textEn ? LANGS.map((l) => `<div class="body" data-l="${l}" lang="${l}"${l === lang ? "" : " hidden"}>${richText(C[l].text)}</div>`).join("\n    ") : `<div class="body">${richText(e.text)}</div>`;
  const tit = (l) => C[l].title;
  return HEAD(c.title, desc, url, img, preview ? '<meta name="robots" content="noindex">' : (e.visibility === "public" ? "" : '<meta name="robots" content="noindex">'), lang, { hr: tit("hr"), en: tit("en") }) + `
<body${playing ? ' class="playing"' : ""}>${img ? `<div class="glow" aria-hidden="true"><img src="${esc(img)}" alt=""></div>` : ""}${TOP(lang, badge)}
<main class="ev">
  ${first}
  <section class="about">
    <aside class="facts">${poster}${facts ? `<dl>${facts}</dl>` : ""}</aside>
    ${body}
  </section>
</main>
${FOOT}
<script id="ev" type="application/json">${state}</script><script src="/event.js?v=8"></script></body></html>`;
}
export function homeHtml(list, origin, q = "") {
  const lang = pickLang(null, q);
  // THE LIST OF EVENTS (Marko, 21.12.2026): "First thing when people land in the site, they need to see the list of the events, past events ...
  // make it without any image so people click on the link and they come to the Restream page or stream page, whatever is available."
  // Text rows, no posters: the name, the date, and on the right LIVE / Coming soon / Replay. The stream test is not in the list: it is the
  // Studio link in the top line. /home.js keeps the pills current and moves a row that goes on air to the top (every 5 s).
  const rows = list.filter((e) => e.slug !== "studio" && e.slug !== "test");
  const pill = (e) => e.onAir ? `<span class="pill live"${lab("live", lang)}</span>` : e.status === "replay" ? `<span class="pill"${lab("replay", lang)}</span>` : e.status === "ended" ? `<span class="pill" hidden></span>` : `<span class="pill soon"${lab("soon", lang)}</span>`;
  const items = (arr) => arr.map((e) => `<a class="card evrow" href="/${esc(e.slug)}" data-slug="${esc(e.slug)}" data-status="${esc(e.status)}"><span class="cw"${two(when(e, "hr"), when(e, "en"), lang)}</span><span class="ct"${two(e.title, e.titleEn || e.title, lang)}</span>${pill(e)}</a>`).join("\n");
  const isPast = (e) => !e.onAir && (e.status === "replay" || e.status === "ended");
  const up = rows.filter((e) => !isPast(e)), past = rows.filter(isPast);
  const block = (key, arr, id) => arr.length ? `<section class="evlist" aria-labelledby="${id}"><h2 class="small" id="${id}"${lab(key, lang)}</h2><div class="grid list">${items(arr)}</div></section>` : "";
  return HEAD("Mantra Production · Stream", L[lang].homeDesc, origin + "/", "", "", lang) + `
<body>${TOP(lang)}<main class="home">${block("home", up, "upH")}${block("past", past, "pastH")}${rows.length ? "" : `<p class="empty"${lab("none", lang)}</p>`}</main>
${FOOT}${rows.length ? '<script src="/home.js?v=4"></script>' : ""}</body></html>`;
}
// /artists (24.12.2026): the words and the videos are in _artists.js. The descriptions are English, so the page opens in English.
export function artistsHtml(origin, q = "") {
  const lang = pickLang({ lang: "en" }, q), url = origin + "/artists", tit = (l) => L[l].artists + " · Mantra Production";
  const row = (a) => { const v = videoSlug(a.video);
    return `<article class="artist"><div class="words"><h2>${esc(a.name)}</h2><p lang="en">${esc(a.text)}</p></div>
  <div class="stage">${v ? `<iframe class="fr" src="/player/?e=${v}&ui&noexit" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(a.name)}"></iframe>` : `<p class="wait caps"${lab("videoSoon", lang)}</p>`}</div></article>`; };
  return HEAD(tit(lang), L[lang].artistsDesc, url, "", "", lang, { hr: tit("hr"), en: tit("en") }) + `
<body>${TOP(lang)}<main class="home artists"><h1 class="small"${lab("artists", lang)}</h1>
${ARTISTS.map(row).join("\n")}
</main>
${FOOT}</body></html>`;
}
export const notFound = (origin, q = "") => { const lang = pickLang(null, q); return new Response(HEAD("404 · Mantra Production Stream", "", origin + "/", "", '<meta name="robots" content="noindex">', lang) +
  `<body>${TOP(lang)}<main class="home"><h1 class="small">404</h1><p class="empty"${lab("missing", lang)}</p></main>${FOOT}</body></html>`,
  { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }); };
