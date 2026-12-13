// GET /api/live?c=hls&e=<slug>: what the player module (/player/, from the Santoshi site) plays for this event.
// live → the relay's HLS of the event's stream path; replay → the recording's HLS/MP4 address; otherwise not live.
import { getEvent, json, relayHls } from "../_lib.js";
import { onAir } from "../_onair.js";
export async function onRequestGet({ request, env }) {
  const e = await getEvent(env, new URL(request.url).searchParams.get("e") || "");
  if (!e || e.visibility === "hidden") return json({ live: false });
  const due = e.status === "soon" && e.startUtc && Date.now() >= e.startUtc;   // the countdown reached zero: the player takes the stage
  if (e.status === "live" || due || (e.source && await onAir(env, e.source))) {   // or anyone publishing on the path, at any time
    const h = relayHls(env, e.source); return h ? json({ live: true, via: "relay", hls: h, hlsDirect: h }) : json({ live: false, wait: true }); }
  if (e.status === "replay" && e.replayUrl) return json({ live: true, via: "relay", hls: e.replayUrl, replay: true });
  return json({ live: false, status: e.status });
}
