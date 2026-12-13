// /poster/<slug>.jpg: the event's poster from KV (poster:<slug>, its type in the metadata). Not in the public repo.
import { getEvent } from "../_lib.js";
export async function onRequestGet({ env, params }) {
  const slug = String(params.name || "").replace(/\.(jpe?g|png|webp)$/i, "");
  const e = await getEvent(env, slug);
  if (!e || e.visibility === "hidden") return new Response("not found", { status: 404 });
  const { value, metadata } = await env.KV.getWithMetadata("poster:" + slug, "arrayBuffer");
  if (!value) return new Response("not found", { status: 404 });
  return new Response(value, { headers: { "Content-Type": (metadata && metadata.type) || "image/jpeg", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
