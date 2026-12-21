// Overlays of an event (functions/_overlay.js). Admin session (CSRF) or Bearer ms_ key.
//   GET  ?slug=                                   → {slug, overlays}
//   POST {slug, action:"create", kind:"image"|"text", ...fields}   → {ok, overlay, overlays}
//   POST {slug, action:"update", id, ...fields}   (any field, any time)      POST {slug, action:"delete", id}
//   POST {slug, action:"order", ids:[...]}        (drawing order: later = on top)
//   PUT  ?slug=&id=  body = the picture (PNG / WebP / JPEG, max 4 MB; type read from its own bytes) → sets or replaces it
import { json, needAdmin, getEvent } from "../../_lib.js";
import { cleanOverlay, newOvlId } from "../../_overlay.js";
function sniff(u8) {
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return "image/png";
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50) return "image/webp";
  if (u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) return "image/jpeg";
  return null;
}
const save = async (env, e) => { e.updated = new Date().toISOString(); await env.KV.put("event:" + e.slug, JSON.stringify(e)); };
export async function onRequest({ request, env }) {
  const write = request.method !== "GET";
  const { err } = await needAdmin(request, env, { write }); if (err) return err;
  const u = new URL(request.url);
  let b = {};
  if (request.method === "POST") { try { b = await request.json(); } catch (x) { return json({ error: "bad json" }, 400); } }
  const slug = String(b.slug || u.searchParams.get("slug") || ""), e = await getEvent(env, slug);
  if (!e) return json({ error: "not found" }, 404);
  e.overlays = e.overlays || [];
  if (request.method === "GET") return json({ slug, overlays: e.overlays });
  if (request.method === "PUT") {
    const id = u.searchParams.get("id") || "", o = e.overlays.find((x) => x.id === id);
    if (!o || o.kind !== "image") return json({ error: "no such picture overlay" }, 404);
    const buf = await request.arrayBuffer();
    if (buf.byteLength > 4 * 1024 * 1024) return json({ error: "The picture is bigger than 4 MB." }, 413);
    const type = sniff(new Uint8Array(buf.slice(0, 12)));
    if (!type) return json({ error: "The overlay must be a PNG (transparent is fine), WebP or JPEG picture." }, 415);
    await env.KV.put("ovl:" + slug + ":" + id, buf, { metadata: { type } });
    o.img = (o.img || 0) + 1; await save(env, e); return json({ ok: true, overlay: o, overlays: e.overlays });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const i = e.overlays.findIndex((x) => x.id === b.id);
  if (b.action === "create") {
    if (e.overlays.length >= 12) return json({ error: "At most 12 overlays per stream." }, 400);
    const o = cleanOverlay({ ...b, id: newOvlId() }); e.overlays.push(o); await save(env, e);
    return json({ ok: true, overlay: o, overlays: e.overlays });
  }
  if (b.action === "update") {
    if (i < 0) return json({ error: "no such overlay" }, 404);
    e.overlays[i] = cleanOverlay(b, e.overlays[i]); await save(env, e); return json({ ok: true, overlay: e.overlays[i], overlays: e.overlays });
  }
  if (b.action === "delete") {
    if (i < 0) return json({ error: "no such overlay" }, 404);
    const [o] = e.overlays.splice(i, 1); if (o.kind === "image") await env.KV.delete("ovl:" + slug + ":" + o.id);
    await save(env, e); return json({ ok: true, overlays: e.overlays });
  }
  if (b.action === "order" && Array.isArray(b.ids)) {
    const by = Object.fromEntries(e.overlays.map((o) => [o.id, o]));
    e.overlays = [...b.ids.filter((x) => by[x]).map((x) => by[x]), ...e.overlays.filter((o) => !b.ids.includes(o.id))];
    await save(env, e); return json({ ok: true, overlays: e.overlays });
  }
  return json({ error: "unknown action" }, 400);
}
