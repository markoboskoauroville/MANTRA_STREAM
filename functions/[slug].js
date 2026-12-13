import { getEvent, readSession, RESERVED, SEC } from "./_lib.js";
import { eventHtml, notFound } from "./_page.js";
export async function onRequestGet(ctx) {
  const { request, env, params, next } = ctx, slug = String(params.slug || "");
  if (RESERVED.has(slug) || slug.includes(".")) return next();
  const lower = slug.toLowerCase();
  if (lower !== slug) return Response.redirect(new URL("/" + lower, request.url), 301);
  const e = await getEvent(env, slug), origin = new URL(request.url).origin;
  if (!e) { const to = await env.KV.get("moved:" + slug); return to ? Response.redirect(new URL("/" + to, request.url), 301) : notFound(origin); }
  let preview = false;
  if (e.visibility === "hidden") { const s = await readSession(request, env); if (!s || s.role !== "admin") return notFound(origin); preview = true; }
  return new Response(eventHtml(e, origin, preview), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=30", ...SEC } });
}
