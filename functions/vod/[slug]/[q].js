// GET /vod/<slug>/<full|half|quarter>.mp4: the replay of an event, STREAMED FROM GOOGLE DRIVE (auroville.community, Marko 21.12.2026:
// "Video is streamed from the Google Drive"). Each replay has three versions (Marko, 21.12.2026: "always three resolutions: the highest,
// 1/2 and 1/4, so like in YouTube one can choose"): event.replayFiles = [{ q: "full"|"half"|"quarter", id: <Drive file id>, h: <height> }].
// This door passes the browser's Range request on to the Drive API and the answer (206, Content-Range) back, so the <video> seeks
// without downloading the whole file. The Drive file is shared "anyone with the link" and read through Drive's own download door
// (drive.usercontent.google.com, no key; tested 21.12.2026: Range → 206 video/mp4). With the Pages secret DRIVE_API_KEY (a key that
// may call the Drive API) the Drive API is used instead. The Drive id never reaches the page: the player only knows /vod/<slug>/<q>.mp4.
import { getEvent, readSession, SEC } from "../../_lib.js";
const PASS = ["content-length", "content-range", "accept-ranges", "etag", "last-modified"];
export async function onRequest({ request, env, params }) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("method", { status: 405 });
  const slug = String(params.slug || ""), q = String(params.q || "").replace(/\.mp4$/, "");
  if (!/^[a-z0-9-]{1,100}$/.test(slug) || !/^(full|half|quarter)$/.test(q)) return new Response("not found", { status: 404 });
  const e = await getEvent(env, slug);
  const f = e && (e.replayFiles || []).find((x) => x.q === q);
  if (!f) return new Response("not found", { status: 404 });
  if (e.visibility === "hidden") { const s = await readSession(request, env); if (!s || s.role !== "admin") return new Response("not found", { status: 404 }); }
  const h = new Headers(); const range = request.headers.get("Range"); if (range) h.set("Range", range);
  const id = encodeURIComponent(f.id);
  const src = env.DRIVE_API_KEY ? "https://www.googleapis.com/drive/v3/files/" + id + "?alt=media&supportsAllDrives=true&key=" + encodeURIComponent(env.DRIVE_API_KEY)
    : "https://drive.usercontent.google.com/download?id=" + id + "&export=download&confirm=t";
  const r = await fetch(src, { method: "GET", headers: h, redirect: "follow" });
  if (r.status === 416) return new Response(null, { status: 416, headers: { "Content-Range": r.headers.get("content-range") || "" } });   // asked past the end
  if (!r.ok || !/video|octet-stream/.test(r.headers.get("content-type") || "")) {   // an HTML page = Drive refused (not shared, quota)
   console.log("vod: drive answered", r.status, slug, q); return new Response("the recording is not reachable right now", { status: 502, headers: { "Cache-Control": "no-store" } }); }
  const out = new Headers({ "Content-Type": "video/mp4", "Cache-Control": "public, max-age=3600", ...SEC });
  for (const k of PASS) { const v = r.headers.get(k); if (v) out.set(k, v); }
  if (!out.has("accept-ranges")) out.set("Accept-Ranges", "bytes");
  if (request.method === "HEAD" && r.body) r.body.cancel();
  return new Response(request.method === "HEAD" ? null : r.body, { status: r.status, headers: out });
}
