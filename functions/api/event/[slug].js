// public: the state of an event. The page polls it every 5 s (public/event.js) and swaps the poster for the player IN PLACE the moment
// the stream is on air, and back to "ended / will be back" when it stops (Marko, 13.12.2026: "it starts like in YouTube").
// onAir = the relay path publishes with segments ready (functions/_onair.js). Never cached by the browser; shared 2 s at the edge.
// A hidden event answers only a signed-in admin (the admin's preview goes live too).
import { getEvent, json, readSession, SEC, hasReplay } from "../../_lib.js";
import { onAir, edgeJson } from "../../_onair.js";
import { publicOverlays } from "../../_overlay.js";
const state = async (env, e) => ({ slug: e.slug, status: e.status, onAir: e.source ? await onAir(env, e.source) : false, replay: hasReplay(e),
  start: e.startUtc || null, updated: e.updated || null, ov: publicOverlays(e) });
export async function onRequestGet({ request, env, params }) {
  const slug = String(params.slug || "");
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return json({ error: "not found" }, 404);
  const body = await edgeJson("event/" + slug, 2, async () => { const e = await getEvent(env, slug); return !e || e.visibility === "hidden" ? { error: "not found" } : state(env, e); });
  if (!body.includes('"error"')) return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...SEC } });
  const e = await getEvent(env, slug), s = e && e.visibility === "hidden" ? await readSession(request, env) : null;
  if (e && s && s.role === "admin") return json(await state(env, e));
  return json({ error: "not found" }, 404);
}
