// GET /api/live?c=hls&e=<slug>: what the player module (/player/, from the Santoshi site) plays for this event.
// live → the relay's HLS of the event's stream path; replay → the recording's HLS/MP4 address; otherwise not live.
// The same answer for every viewer: shared 3 s at the edge (each open player asks every 20 s). A hidden event: only a signed-in admin.
import { getEvent, json, relayHls, readSession, SEC } from "../_lib.js";
import { onAir, edgeJson } from "../_onair.js";
async function answer(env, e) {
  if (!e) return { live: false };
  const due = e.status === "soon" && e.startUtc && Date.now() >= e.startUtc;   // the countdown reached zero: the player takes the stage
  if (e.status === "live" || due || (e.source && await onAir(env, e.source))) {   // or anyone publishing on the path, at any time
    const h = relayHls(env, e.source); return h ? { live: true, via: "relay", hls: h, hlsDirect: h } : { live: false, wait: true }; }
  // a replay from Drive: the three versions through /vod/ (functions/vod/[slug]/[q].js); the player shows REPLAY and waits for a press
  if (e.status === "replay" && (e.replayFiles || []).length) return { live: true, via: "vod", replay: true,
    vod: e.replayFiles.map((f) => ({ q: f.q, h: f.h || 0, src: "/vod/" + e.slug + "/" + f.q + ".mp4" })), dur: Math.max(0, ...e.replayFiles.map((f) => f.dur || 0)), poster: e.replayPoster ? "/poster/" + e.slug + "-replay.jpg?v=" + e.replayPoster : e.poster ? "/poster/" + e.slug + ".jpg?v=" + e.poster : "" };
  if (e.status === "replay" && e.replayUrl) return { live: true, via: "relay", hls: e.replayUrl, replay: true };
  return { live: false, status: e.status };
}
export async function onRequestGet({ request, env }) {
  const slug = new URL(request.url).searchParams.get("e") || "";
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return json({ live: false });
  const body = await edgeJson("live/" + slug, 3, async () => { const e = await getEvent(env, slug); return e && e.visibility === "hidden" ? { live: false, hidden: true } : answer(env, e); });
  if (body.includes('"hidden":true')) {
    const s = await readSession(request, env);
    return json(s && s.role === "admin" ? await answer(env, await getEvent(env, slug)) : { live: false });
  }
  return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...SEC } });
}
