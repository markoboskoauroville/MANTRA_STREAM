// For the VM only (Authorization: Bearer <RELAY_SYNC_SECRET>, else 404), used by stream_rec_assemble.py on chromium-vm:
//   GET  → { events: [{ slug, path, title, record, recordSince, start }] }   recordSince = when the switch went on   every event with a relay path, and its recording switch
//   POST { slug, recording: { state, file, link, duration, ok, note, pieces, at, ... } } → stored on the event (newest first, last 20),
//        shown in the admin as "Recorded · Snimljeno: <link>, <duration>, OK".
import { json, safeEqual, getEvent, eventIndex } from "../../_lib.js";
export async function onRequest({ request, env }) {
  const want = env.RELAY_SYNC_SECRET, got = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!want || !got || !safeEqual(got, want)) return json({ error: "not found" }, 404);
  if (request.method === "GET") {
    const all = (await Promise.all((await eventIndex(env)).map((s) => getEvent(env, s)))).filter((e) => e && e.source);
    return json({ events: all.map((e) => ({ slug: e.slug, path: e.source, title: e.title, record: !!e.record, recordSince: e.record ? e.recordChanged || null : null, start: e.start || "", tz: e.tz || "Europe/Zagreb" })) });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = await request.json(); } catch (x) { return json({ error: "bad request" }, 400); }
  const e = await getEvent(env, String(b.slug || "")); if (!e) return json({ error: "not found" }, 404);
  const r = b.recording && typeof b.recording === "object" ? b.recording : null; if (!r) return json({ error: "recording missing" }, 400);
  const clean = {}; for (const [k, v] of Object.entries(r)) if (/^[a-zA-Z]{1,20}$/.test(k) && ["string", "number", "boolean"].includes(typeof v)) clean[k] = typeof v === "string" ? v.slice(0, 600) : v;
  clean.at = clean.at || new Date().toISOString();
  const list = (e.recordings || []).filter((x) => !(clean.id && x.id === clean.id));   // the same recording (id) is updated in place
  e.recordings = [clean, ...list].slice(0, 20);
  await env.KV.put("event:" + e.slug, JSON.stringify(e));
  return json({ ok: true });
}
