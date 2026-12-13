// The ONE recording switch of an event (Marko, 13.12.2026: "In all of my apps for streaming helpers, I need to have a toggle for
// recording ... my remote server virtual machine record on Google Drive the stream ... I want a one-piece file for the whole stream").
// On = after the stream the VM assembles the pieces into ONE file, checks it and puts it on Google Drive (vm-chromium
// santoshi-relay/stream_rec_assemble.py). Every helper app and the admin page read and flip the same value here.
//   GET  /api/admin/record?slug=<slug>            → { slug, path, record, recordings:[{state, file, link, duration, ok, note, at, ...}] }
//   POST /api/admin/record {"slug":"...","on":true|false}
// Who may: the signed-in admin (X-CSRF), an API key (Bearer ms_...), or the event's own stream key (header X-Event-Key: <the OBS key>,
// the same key the helper app streams with), which can only touch its own event.
import { json, needAdmin, getEvent, mtxHash, safeEqual } from "../../_lib.js";
const view = (e) => ({ slug: e.slug, path: e.source || "", record: !!e.record, recordings: e.recordings || [] });
export async function onRequest({ request, env }) {
  const write = request.method !== "GET", url = new URL(request.url);
  let b = {};
  if (write) { if (request.method !== "POST") return json({ error: "method" }, 405); try { b = await request.json(); } catch (x) { return json({ error: "bad request" }, 400); } }
  const slug = String(b.slug || url.searchParams.get("slug") || "");
  const ek = request.headers.get("X-Event-Key");
  let e;
  if (ek) {
    e = await getEvent(env, slug);
    if (!e || !e.obs || !e.obs.hash || !safeEqual(await mtxHash(ek.trim()), e.obs.hash)) return json({ error: "bad event key" }, 401);
  } else {
    const { err } = await needAdmin(request, env, { write }); if (err) return err;
    e = await getEvent(env, slug);
  }
  if (!e) return json({ error: "not found" }, 404);
  if (!write) return json(view(e));
  if (typeof b.on !== "boolean") return json({ error: "on must be true or false" }, 400);
  e.record = b.on; e.recordChanged = new Date().toISOString(); e.updated = e.recordChanged;
  await env.KV.put("event:" + e.slug, JSON.stringify(e));
  return json({ ok: true, ...view(e) });
}
