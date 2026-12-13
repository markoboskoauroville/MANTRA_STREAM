// GET /api/relay/keys: for the relay on chromium-vm only (Authorization: Bearer <RELAY_SYNC_SECRET>). Answers the OBS key HASHES per
// relay path ({keys:[{path, hash}]}); never a key itself. The VM's relay-keys-sync puts them into MediaMTX's internal users.
import { json, safeEqual } from "../../_lib.js";
export async function onRequestGet({ request, env }) {
  const want = env.RELAY_SYNC_SECRET, got = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!want || !got || !safeEqual(got, want)) return json({ error: "not found" }, 404);
  const d = (await env.KV.get("relay:keys", "json", { cacheTtl: 30 })) || { keys: [] };
  return json(d);
}
