// The public event page (one per stream: stream.mantraproduction.org/<slug>), rendered on the server so a shared link shows the
// poster, title and text on WhatsApp / Facebook (Open Graph). The stage is the Santoshi player module (/player/, HLS only) when the
// event is live or has a replay; before that it is the poster with "Coming soon" and the start time.
import { esc } from "./_lib.js";
const L = {
  hr: { soon: "Uskoro", soonLong: "Prijenos uživo uskoro", starts: "Početak prijenosa", live: "Uživo", ended: "Prijenos je završio. Hvala što ste gledali.", replay: "Snimka", in: "za", d: "d", watch: "Gledaj", share: "Podijeli", copied: "Poveznica kopirana", place: "Mjesto", locale: "hr-HR", livein: "Uživo za", days: "dana", hours: "sati", mins: "minuta", cal: "Dodaj u kalendar", now: "Počinje sada", stream: "Prijenos uživo", streamShort: "Prijenos", replayOf: "Snimka prijenosa", fDate: "Datum", fTime: "Vrijeme" },
  en: { soon: "Coming soon", soonLong: "Live stream coming soon", starts: "Stream starts", live: "Live", ended: "The stream has ended. Thank you for watching.", replay: "Replay", in: "in", d: "d", watch: "Watch", share: "Share", copied: "Link copied", place: "Place", locale: "en-GB", livein: "Live in", days: "days", hours: "hours", mins: "minutes", cal: "Add to calendar", now: "Starting now", stream: "Live stream", streamShort: "Stream", replayOf: "Replay of the stream", fDate: "Date", fTime: "Time" },
};
export const labels = (e) => L[e && e.lang === "en" ? "en" : "hr"];
// the day and the hours of an event, as two strings (the hero shows them on two lines, the facts in two rows)
export function whenParts(e) {
  if (!e.startUtc) return { day: "", hours: "" };
  const t = labels(e), o = { timeZone: e.tz || "Europe/Zagreb" };
  const day = new Intl.DateTimeFormat(t.locale, { ...o, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(e.startUtc));
  const hm = (x) => new Intl.DateTimeFormat(t.locale, { ...o, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(x));
  return { day: day.charAt(0).toUpperCase() + day.slice(1), hours: hm(e.startUtc) + (e.endUtc ? "–" + hm(e.endUtc) : "") };
}
export function when(e) { const w = whenParts(e); return w.day ? w.day + ", " + w.hours : ""; }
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
const OM = '<svg viewBox="-37 -954 962 962" aria-hidden="true"><path transform="scale(1,-1)" d="M502 816Q502 837 516.5 851.5Q531 866 552 866Q572 866 587.0 851.5Q602 837 602 816Q602 795 587.0 780.5Q572 766 552 766Q531 766 516.5 780.5Q502 795 502 816ZM759 833Q736 732 682.5 690.5Q629 649 553 649Q481 649 427.0 693.5Q373 738 339 833L408 856Q434 786 468.0 751.0Q502 716 555 716Q613 716 641.5 753.5Q670 791 686 858ZM470 218Q470 148 424.5 114.0Q379 80 312 80Q226 80 159.0 144.0Q92 208 29 356L100 382Q143 276 193.0 214.5Q243 153 305 153Q343 153 367.0 170.5Q391 188 391 227Q391 264 370.5 293.0Q350 322 318 347Q291 342 260 341L255 411Q323 413 351.5 435.0Q380 457 380 494Q380 530 356.5 546.0Q333 562 302 562Q265 562 235.0 552.0Q205 542 171 525L146 594Q172 608 210.5 620.0Q249 632 298 632Q376 632 417.5 593.0Q459 554 459 495Q459 455 440.5 423.0Q422 391 385 370Q401 356 415.5 350.0Q430 344 446 344Q466 344 482.0 355.5Q498 367 516 396L546 443Q581 499 616.0 523.0Q651 547 705 547Q743 547 778.0 528.5Q813 510 835.5 470.5Q858 431 858 368Q858 287 810.5 239.0Q763 191 683 191Q637 191 603.0 208.5Q569 226 537 254L586 307Q609 286 632.0 274.0Q655 262 686 262Q721 262 749.5 288.5Q778 315 778 369Q778 421 756.5 448.5Q735 476 702 476Q674 476 654.0 459.0Q634 442 610 401L583 357Q561 320 532.5 297.0Q504 274 457 274Q470 246 470 218Z"/></svg>';
const HEAD = (title, desc, url, img, extra = "", lang = "hr") => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}"><meta name="theme-color" content="#0f0d0b">
<meta property="og:type" content="website"><meta property="og:site_name" content="Mantra Production · Stream">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
${img ? `<meta property="og:image" content="${esc(img)}"><meta property="og:image:secure_url" content="${esc(img)}"><meta property="og:image:type" content="image/jpeg"><meta name="twitter:image" content="${esc(img)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" type="image/png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/hanken-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css?v=5">${extra}</head>`;
const TOP = (pill = "") => `<header class="top"><a class="brand" href="/" aria-label="Mantra Production Stream">${OM}<b>MANTRA PRODUCTION</b><span>Stream</span></a>${pill}</header>`;
const FOOT = `<footer class="foot">${OM}<b>Mantra Production</b><a href="https://mantraproduction.org">mantraproduction.org</a></footer>`;
export function eventHtml(e, origin, preview = false) {
  const t = labels(e), w = whenParts(e), url = origin + "/" + e.slug, img = e.poster ? origin + "/poster/" + e.slug + ".jpg?v=" + e.poster : "";
  const desc = (when(e) ? when(e) + (e.place ? " · " + e.place : "") + ". " : "") + plain(e.text, 220);
  const playing = e.status === "live" || (e.status === "soon" && e.source && e.startUtc && Date.now() >= e.startUtc) || (e.status === "replay" && (e.replayUrl || e.replayEmbed));
  const state = JSON.stringify({ slug: e.slug, status: e.status, start: e.startUtc || null, end: e.endUtc || null, title: e.title, place: e.place || "", hasSource: !!e.source, l: t }).replace(/</g, "\\u003c");
  const badge = e.status === "live" ? `<span class="pill live">${t.live}</span>` : e.status === "replay" ? `<span class="pill">${t.replay}</span>` : e.status === "ended" ? "" : `<span class="pill soon">${t.soon}</span>`;
  const poster = img ? `<figure class="poster"><img src="${esc(img)}" alt="${esc(e.title)}" width="1080" height="1350"></figure>` : "";
  const share = `<button class="btn" id="share" type="button">${esc(t.share)}</button>`;
  const head = (eyebrow) => `<p class="eyebrow caps">${esc(eyebrow)}</p><h1>${esc(e.title)}</h1>
      ${w.day ? `<p class="date">${esc(w.day)}</p>` : ""}${w.hours || e.place ? `<p class="where">${esc(w.hours)}${w.hours && e.place ? "<i>·</i>" : ""}${esc(e.place || "")}</p>` : ""}`;
  // the first screen: while it plays, the player module (its frame keeps 16:9; the module docks its own chat); before and after, the poster
  const first = playing
    ? `<section class="stage" id="stage">${e.status === "replay" && e.replayEmbed && !e.replayUrl
        ? `<iframe class="fr" src="${esc(e.replayEmbed)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(e.title)}"></iframe>`
        : `<iframe class="fr" src="/player/?e=${encodeURIComponent(e.slug)}&ui&noexit" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(e.title)}"></iframe>`}</section>
  <section class="now"><div>${head(e.status === "replay" ? t.replayOf : t.stream)}</div><div class="acts">${share}</div></section>`
    : `<section class="hero${poster ? "" : " noposter"}">${poster}
    <div class="txt">${head(e.status === "ended" || e.status === "replay" ? t.streamShort : t.stream)}
      ${e.status === "ended" ? `<p class="done">${esc(t.ended)}</p>` : e.status === "soon" && w.day ? `<div class="cd" id="cd" hidden><div class="cdl caps">${esc(t.livein)}</div><div class="cdn"><span><b id="cdd">0</b><i>${esc(t.days)}</i></span><span><b id="cdh">00</b><i>${esc(t.hours)}</i></span><span><b id="cdm">00</b><i>${esc(t.mins)}</i></span></div></div>` : ""}
      <div class="acts">${e.status === "soon" && w.day ? `<a class="btn p" id="cal" target="_blank" rel="noopener">${esc(t.cal)}</a>` : ""}${share}</div>
      <span class="url">${esc(url.replace(/^https:\/\//, ""))}</span></div></section>`;
  const facts = [[t.fDate, w.day], [t.fTime, w.hours], [t.place, e.place]].filter((x) => x[1]).map((x) => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join("");
  return HEAD(e.title, desc, url, img, preview ? '<meta name="robots" content="noindex">' : (e.visibility === "public" ? "" : '<meta name="robots" content="noindex">'), e.lang === "en" ? "en" : "hr") + `
<body${playing ? ' class="playing"' : ""}>${img ? `<div class="glow" aria-hidden="true"><img src="${esc(img)}" alt=""></div>` : ""}${TOP(badge)}
<main class="ev">
  ${first}
  <section class="about">
    <aside class="facts">${playing ? poster : ""}${facts ? `<dl>${facts}</dl>` : ""}</aside>
    <div class="body">${richText(e.text)}</div>
  </section>
</main>
${FOOT}
<script id="ev" type="application/json">${state}</script><script src="/event.js?v=2"></script></body></html>`;
}
export function homeHtml(list, origin) {
  const items = list.map((e) => `<a class="card" href="/${esc(e.slug)}">${e.poster ? `<img src="/poster/${esc(e.slug)}.jpg?v=${e.poster}" alt="" loading="lazy" width="1080" height="1350">` : "<div class=\"noimg\"></div>"}
    ${e.status === "live" ? `<span class="pill live">${labels(e).live}</span>` : e.status === "replay" ? `<span class="pill">${labels(e).replay}</span>` : e.status === "soon" ? `<span class="pill soon">${labels(e).soon}</span>` : ""}
    <span class="ct">${esc(e.title)}</span><span class="cw">${esc(when(e))}</span></a>`).join("\n");
  return HEAD("Mantra Production · Stream", "Live streams by Mantra Production.", origin + "/", "") + `
<body>${TOP()}<main class="home"><h1 class="small">Prijenosi uživo</h1>${items ? `<div class="grid">${items}</div>` : '<p class="empty">Trenutačno nema najavljenih prijenosa.</p>'}</main>
${FOOT}</body></html>`;
}
export const notFound = (origin) => new Response(HEAD("Not found · Mantra Production Stream", "", origin + "/", "", '<meta name="robots" content="noindex">') +
  `<body>${TOP()}<main class="home"><h1 class="small">404</h1><p class="empty">Ovaj prijenos ne postoji. This stream does not exist.</p></main>${FOOT}</body></html>`,
  { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
