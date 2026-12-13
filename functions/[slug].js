import { getEvent, readSession, RESERVED, SEC } from "./_lib.js";
import { eventHtml, notFound } from "./_page.js";
import { onAir } from "./_onair.js";
export async function onRequestGet(ctx) {
  const { request, env, params, next } = ctx, slug = String(params.slug || "");
  if (RESERVED.has(slug) || slug.includes(".")) return next();
  const lower = slug.toLowerCase();
  if (lower !== slug) return Response.redirect(new URL("/" + lower, request.url), 301);
  const e = await getEvent(env, slug), origin = new URL(request.url).origin, lang = new URL(request.url).searchParams.get("lang") || "";
  if (!e) { const to = await env.KV.get("moved:" + slug); return to ? Response.redirect(new URL("/" + to, request.url), 301) : notFound(origin, lang); }
  let preview = false;
  if (e.visibility === "hidden") { const s = await readSession(request, env); if (!s || s.role !== "admin") return notFound(origin, lang); preview = true; }
  // a stream on the event's relay path takes the stage at any time, whatever the start time or the status (13.12.2026); the page
  // itself (public/event.js) then follows the relay every 5 s and swaps poster and player in place, so the HTML is never kept stale
  const shown = { ...e, onAir: !!(e.source && await onAir(env, e.source)) };
  return new Response(eventHtml(shown, origin, preview, lang), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", ...SEC } });
}
