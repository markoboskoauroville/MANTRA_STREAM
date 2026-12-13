// The public event page (one per stream: stream.mantraproduction.org/<slug>), rendered on the server so a shared link shows the
// poster, title and text on WhatsApp / Facebook (Open Graph). The stage is the Santoshi player module (/player/, HLS only) when the
// event is live or has a replay; before that it is the poster with "Coming soon" and the start time.
import { esc } from "./_lib.js";
const L = {
  hr: { soon: "Uskoro", soonLong: "Prijenos uživo uskoro", starts: "Početak prijenosa", live: "UŽIVO", ended: "Prijenos je završio. Hvala što ste gledali.", replay: "Snimka", in: "za", d: "d", watch: "Gledaj", share: "Podijeli", copied: "Poveznica kopirana", place: "Mjesto", locale: "hr-HR", livein: "Uživo za", days: "dana", hours: "sati", mins: "minuta", cal: "Dodaj u kalendar", now: "Počinje sada" },
  en: { soon: "Coming soon", soonLong: "Live stream coming soon", starts: "Stream starts", live: "LIVE", ended: "The stream has ended. Thank you for watching.", replay: "Replay", in: "in", d: "d", watch: "Watch", share: "Share", copied: "Link copied", place: "Place", locale: "en-GB", livein: "Live in", days: "days", hours: "hours", mins: "minutes", cal: "Add to calendar", now: "Starting now" },
};
export const labels = (e) => L[e && e.lang === "en" ? "en" : "hr"];
export function when(e) {
  if (!e.startUtc) return "";
  const t = labels(e), o = { timeZone: e.tz || "Europe/Zagreb" };
  const day = new Intl.DateTimeFormat(t.locale, { ...o, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(e.startUtc));
  const hm = (x) => new Intl.DateTimeFormat(t.locale, { ...o, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(x));
  return day.charAt(0).toUpperCase() + day.slice(1) + ", " + hm(e.startUtc) + (e.endUtc ? "–" + hm(e.endUtc) : "");
}
// the text: the admin's text is plain with light marks (**bold**, links, @names); everything is escaped first, then marked up
export function richText(s) {
  return String(s || "").split(/\n{2,}/).map((para) => "<p>" + esc(para)
    .replace(/\*\*([^*\n]{1,200})\*\*/g, "<strong>$1</strong>")
    .replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)"']/g, (u) => `<a href="${u}" rel="noopener nofollow" target="_blank">${u}</a>`)
    .replace(/(^|[\s(])([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '$1<a href="mailto:$2">$2</a>')
    .replace(/(^|[\s(])@([A-Za-z0-9._]{2,30})/g, '$1<a href="https://www.instagram.com/$2/" rel="noopener nofollow" target="_blank">@$2</a>')
    .replace(/\n/g, "<br>") + "</p>").join("\n");
}
export function plain(s, n) { const t = String(s || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; }
const HEAD = (title, desc, url, img, extra = "") => `<!doctype html>
<html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}"><meta name="theme-color" content="#07080b">
<meta property="og:type" content="website"><meta property="og:site_name" content="Mantra Production · Stream">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
${img ? `<meta property="og:image" content="${esc(img)}"><meta property="og:image:secure_url" content="${esc(img)}"><meta property="og:image:type" content="image/jpeg"><meta name="twitter:image" content="${esc(img)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.png" type="image/png" sizes="64x64"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/site.css?v=3">${extra}</head>`;
export function eventHtml(e, origin, preview = false) {
  const t = labels(e), url = origin + "/" + e.slug, img = e.poster ? origin + "/poster/" + e.slug + ".jpg?v=" + e.poster : "";
  const desc = (when(e) ? when(e) + (e.place ? " · " + e.place : "") + ". " : "") + plain(e.text, 220);
  const playing = e.status === "live" || (e.status === "soon" && e.source && e.startUtc && Date.now() >= e.startUtc) || (e.status === "replay" && (e.replayUrl || e.replayEmbed));
  const state = JSON.stringify({ slug: e.slug, status: e.status, start: e.startUtc || null, end: e.endUtc || null, title: e.title, place: e.place || "", hasSource: !!e.source, l: t }).replace(/</g, "\\u003c");
  const badge = e.status === "live" ? `<span class="pill live">● ${t.live}</span>` : e.status === "replay" ? `<span class="pill">${t.replay}</span>` : e.status === "ended" ? "" : `<span class="pill soon">${t.soon}</span>`;
  const stage = playing
    ? (e.status === "replay" && e.replayEmbed && !e.replayUrl
        ? `<iframe class="fr" src="${esc(e.replayEmbed)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(e.title)}"></iframe>`
        : `<iframe class="fr" src="/player/?e=${encodeURIComponent(e.slug)}&ui&noexit" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(e.title)}"></iframe>`)
    : `<div class="soonbox">${img ? `<img class="bg" src="${esc(img)}" alt="" aria-hidden="true">` : ""}
      <div class="soonin"><div class="big">${e.status === "ended" ? esc(t.ended) : esc(t.soonLong)}</div>
      ${e.status !== "ended" && when(e) ? `<div class="when">${esc(t.starts)}: ${esc(when(e))}</div><div class="cd" id="cd" hidden><div class="cdl">${esc(t.livein)}</div><div class="cdn"><span><b id="cdd">0</b><i>${esc(t.days)}</i></span><span><b id="cdh">00</b><i>${esc(t.hours)}</i></span><span><b id="cdm">00</b><i>${esc(t.mins)}</i></span></div><a class="cal" id="cal" target="_blank" rel="noopener">${esc(t.cal)}</a></div>` : ""}</div></div>`;
  return HEAD(e.title, desc, url, img, preview ? '<meta name="robots" content="noindex">' : (e.visibility === "public" ? "" : '<meta name="robots" content="noindex">')) + `
<body><header class="top"><a class="brand" href="/">MANTRA PRODUCTION <span>STREAM</span></a>${badge}</header>
<main class="ev">
  <section class="stage" id="stage">${stage}</section>
  <section class="info">
    <div class="poster">${img ? `<img src="${esc(img)}" alt="${esc(e.title)}" width="1080" height="1350">` : ""}</div>
    <div class="txt">
      <h1>${esc(e.title)}</h1>
      ${when(e) ? `<p class="meta">${esc(when(e))}${e.place ? ` · ${esc(e.place)}` : ""}</p>` : ""}
      <p class="link"><button id="share" type="button">${esc(t.share)}</button> <span class="url">${esc(url.replace(/^https:\/\//, ""))}</span></p>
      <div class="body">${richText(e.text)}</div>
    </div>
  </section>
</main>
<footer class="foot">Mantra Production · stream.mantraproduction.org</footer>
<script id="ev" type="application/json">${state}</script><script src="/event.js?v=2"></script></body></html>`;
}
export function homeHtml(list, origin) {
  const items = list.map((e) => `<a class="card" href="/${esc(e.slug)}">${e.poster ? `<img src="/poster/${esc(e.slug)}.jpg?v=${e.poster}" alt="" loading="lazy">` : "<div class=\"noimg\"></div>"}
    <span class="ct">${esc(e.title)}</span><span class="cw">${esc(when(e))}</span>${e.status === "live" ? '<span class="pill live">● LIVE</span>' : ""}</a>`).join("\n");
  return HEAD("Mantra Production · Stream", "Live streams by Mantra Production.", origin + "/", "") + `
<body><header class="top"><a class="brand" href="/">MANTRA PRODUCTION <span>STREAM</span></a></header>
<main class="home">${items || '<p class="empty">No streams right now.</p>'}</main>
<footer class="foot">Mantra Production · stream.mantraproduction.org</footer></body></html>`;
}
export const notFound = (origin) => new Response(HEAD("Not found · Mantra Production Stream", "", origin + "/", "", '<meta name="robots" content="noindex">') +
  `<body><header class="top"><a class="brand" href="/">MANTRA PRODUCTION <span>STREAM</span></a></header><main class="home"><p class="empty">This stream does not exist.</p></main></body></html>`,
  { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
