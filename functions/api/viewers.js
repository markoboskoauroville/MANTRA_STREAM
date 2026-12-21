// "Watching now" (13.12.2026, Marko: "How many users are watching now on my streaming page? How many? I want to see that.").
// GET  /api/viewers?slug=<slug>  (or ?path=<relay path>) → { watching, peak, onAir, since, updated }. Public for public and unlisted
//      events, shared 5 s at the edge (the admin polls every 10 s, the Streamer Companion as it likes); a hidden event or a bare path:
//      signed-in admin or API key.
// POST /api/viewers {e: slug, id, leave?} → a beat of the player module (public/player/viewers.js): every 20 s while the video plays and
//      the tab is visible; leave=1 when it stops. The count lives in the Durable Object Worker viewers/ (service binding VIEWERS).
import { getEvent, eventIndex, json, needAdmin, SEC } from "../_lib.js";
import { onAir, edgeJson } from "../_onair.js";
const SLUG = /^[a-z0-9-]{1,100}$/, PATH = /^[A-Za-z0-9_-]{1,60}$/, ID = /^[A-Za-z0-9_-]{8,40}$/;
// the Worker is asked with a 4 s limit; if it is slow or down the answer is "unknown" (watching null), never an error for the page or the player
const room = (env, what, path, q = "") => env.VIEWERS.fetch(`https://viewers/${what}?path=${encodeURIComponent(path)}${q}`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json()).catch(() => ({ watching: null, peak: null, error: "count unavailable" }));
// slug → relay path and visibility, shared 30 s at the edge so beats cost no KV read each
const info = (env, slug) => edgeJson("vinfo/" + slug, 30, async () => { const e = await getEvent(env, slug); return e ? { source: e.source || "", vis: e.visibility } : { none: 1 }; }).then(JSON.parse);
export async function count(env, path) { return room(env, "count", path, "&on=" + ((await onAir(env, path)) ? 1 : 0)); }
export async function onRequestGet({ request, env }) {
  if (!env.VIEWERS) return json({ error: "viewers not set up" }, 503);
  const q = new URL(request.url).searchParams, slug = q.get("slug") || q.get("e") || "", path = q.get("path") || "";
  let src = "", open = false;
  if (slug) { if (!SLUG.test(slug)) return json({ error: "not found" }, 404); const i = await info(env, slug); if (i.none) return json({ error: "not found" }, 404); src = i.source; open = i.vis !== "hidden"; }
  else if (PATH.test(path)) {   // a relay path: public when a public or unlisted event uses it
    src = path;
    const all = (await Promise.all((await eventIndex(env)).map((s) => getEvent(env, s)))).filter((e) => e && e.source === path);
    open = all.some((e) => e.visibility !== "hidden");
  } else return json({ error: "give slug or path" }, 400);
  if (!open) { const { err } = await needAdmin(request, env); if (err) return err; }
  if (!src) return json({ watching: 0, peak: 0, onAir: false, since: null, updated: new Date().toISOString(), note: "no relay path" });
  let body;   // a failed count is answered but not kept at the edge
  try { body = await edgeJson("viewers/" + src, 5, async () => { const c = await count(env, src); if (c.error) throw c; return { path: open ? src : undefined, ...c }; }); }
  catch (c) { body = JSON.stringify({ watching: null, peak: null, error: "count unavailable" }); }
  return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": open ? "public, max-age=5" : "no-store", ...SEC } });
}
export async function onRequestPost({ request, env }) {
  if (!env.VIEWERS) return json({ ok: false }, 503);
  let b; try { b = JSON.parse((await request.text()).slice(0, 500)); } catch { return json({ ok: false }, 400); }
  const slug = String(b.e || ""), id = String(b.id || "");
  if (!SLUG.test(slug) || !ID.test(id)) return json({ ok: false }, 400);
  const i = await info(env, slug);
  if (i.none || !i.source) return json({ ok: false }, 404);
  const on = b.leave ? false : await onAir(env, i.source);
  const r = await room(env, "beat", i.source, "&id=" + id + "&on=" + (on ? 1 : 0) + (b.leave ? "&leave=1" : ""));
  return json({ ok: true, counted: on && !b.leave, watching: r.watching });
}
