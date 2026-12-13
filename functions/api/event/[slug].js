// public: the state of an event (the page polls it to switch from "Coming soon" to the player)
import { getEvent, json } from "../../_lib.js";
import { onAir } from "../../_onair.js";
export async function onRequestGet({ env, params }) {
  const e = await getEvent(env, String(params.slug || ""));
  if (!e || e.visibility === "hidden") return json({ error: "not found" }, 404);
  return json({ slug: e.slug, status: e.status, onAir: e.source ? await onAir(env, e.source) : false, start: e.startUtc || null, updated: e.updated || null });
}
