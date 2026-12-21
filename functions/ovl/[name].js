// /ovl/<slug>.<id>.png: an overlay picture (KV ovl:<slug>:<id>, its type in the metadata), only while that overlay is on.
import { getEvent } from "../_lib.js";
export async function onRequestGet({ env, params }) {
  const m = /^([a-z0-9-]{1,100})\.([0-9a-f]{8})\.png$/.exec(String(params.name || ""));
  if (!m) return new Response("not found", { status: 404 });
  const e = await getEvent(env, m[1]), o = e && (e.overlays || []).find((x) => x.id === m[2]);
  if (!o || o.kind !== "image") return new Response("not found", { status: 404 });
  const { value, metadata } = await env.KV.getWithMetadata("ovl:" + m[1] + ":" + m[2], "arrayBuffer");
  if (!value) return new Response("not found", { status: 404 });
  return new Response(value, { headers: { "Content-Type": (metadata && metadata.type) || "image/png", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
