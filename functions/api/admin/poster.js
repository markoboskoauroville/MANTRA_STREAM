// POST /api/admin/poster?slug=<slug> with the image as the body (image/jpeg | image/png | image/webp, max 8 MB); DELETE removes it.
// The type is checked from the file's own first bytes, not from the header.
import { json, needAdmin, getEvent } from "../../_lib.js";
function sniff(u8) {
  if (u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) return "image/jpeg";
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return "image/png";
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50) return "image/webp";
  return null;
}
export async function onRequest({ request, env }) {
  const { err } = await needAdmin(request, env, { write: true }); if (err) return err;
  const slug = new URL(request.url).searchParams.get("slug") || "", e = await getEvent(env, slug);
  if (!e) return json({ error: "not found" }, 404);
  if (request.method === "DELETE") { await env.KV.delete("poster:" + slug); delete e.poster; await env.KV.put("event:" + slug, JSON.stringify(e)); return json({ ok: true }); }
  if (request.method !== "POST" && request.method !== "PUT") return json({ error: "method" }, 405);
  const buf = await request.arrayBuffer();
  if (buf.byteLength > 8 * 1024 * 1024) return json({ error: "The poster is bigger than 8 MB." }, 413);
  const type = sniff(new Uint8Array(buf.slice(0, 12)));
  if (!type) return json({ error: "The poster must be a JPEG, PNG or WebP picture." }, 415);
  await env.KV.put("poster:" + slug, buf, { metadata: { type } });
  e.poster = (e.poster || 0) + 1; e.updated = new Date().toISOString(); await env.KV.put("event:" + slug, JSON.stringify(e));
  return json({ ok: true, poster: "/poster/" + slug + ".jpg?v=" + e.poster });
}
