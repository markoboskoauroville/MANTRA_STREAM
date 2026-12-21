// /poster/<slug>.jpg: the event's poster from KV (poster:<slug>, its type in the metadata). Not in the public repo.
// /poster/<slug>-replay.jpg: the replay's wide still (KV rposter:<slug>, written by tools/replay_publish.py, Fable 21.12.2026: a
// 16:9 picture in the 16:9 player before REPLAY, instead of the portrait poster between black bars).
import { getEvent } from "../_lib.js";
export async function onRequestGet({ env, params }) {
  let slug = String(params.name || "").replace(/\.(jpe?g|png|webp)$/i, ""), key = "poster:";
  let e = await getEvent(env, slug);
  if (!e && slug.endsWith("-replay")) { slug = slug.slice(0, -7); e = await getEvent(env, slug); key = "rposter:"; }
  if (!e || e.visibility === "hidden") return new Response("not found", { status: 404 });
  const { value, metadata } = await env.KV.getWithMetadata(key + slug, "arrayBuffer");
  if (!value) return new Response("not found", { status: 404 });
  return new Response(value, { headers: { "Content-Type": (metadata && metadata.type) || "image/jpeg", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
