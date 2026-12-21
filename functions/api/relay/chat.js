// For the VM only (Authorization: Bearer <RELAY_SYNC_SECRET>, else 404), used by stream_rec_assemble.py on chromium-vm (13.12.2026): the
// chat of an event between two times (the recording's start and end, ISO or ms) as the Zoom-style text file that goes beside the recording
// on Drive. GET ?slug=&from=&to= → 200 text/plain (header X-Chat-Messages: N, X-Chat-File: the file name), or 204 when nobody wrote.
import { json, safeEqual, getEvent } from "../../_lib.js";
import { room, transcript, fileName } from "../../_chatlog.js";
const ms = (v) => (/^\d+$/.test(v || "") ? Number(v) : Date.parse(v || "")) || 0;
export async function onRequestGet({ request, env }) {
  const want = env.RELAY_SYNC_SECRET, got = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!want || !got || !safeEqual(got, want)) return json({ error: "not found" }, 404);
  const q = new URL(request.url).searchParams, e = await getEvent(env, q.get("slug") || "");
  if (!e || !e.source || !env.VIEWERS) return json({ error: "not found" }, 404);
  const from = ms(q.get("from")), to = ms(q.get("to")) || Date.now();
  if (!from) return json({ error: "from missing" }, 400);
  const lg = await room(env, "log", e.source, `&from=${from - 60000}&to=${to + 120000}`);   // a minute before, two after (the picture runs ~10 s behind)
  if (!lg.msgs.length) return new Response(null, { status: 204 });
  return new Response(transcript(e, lg.msgs, from, to), { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Chat-Messages": String(lg.msgs.length), "X-Chat-File": encodeURIComponent(fileName(e, from)) } });
}
