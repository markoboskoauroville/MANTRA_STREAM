// OBS / streaming software settings of one event (admin page section "OBS / softver za prijenos", and the API with a Bearer ms_ key).
// GET ?slug=<slug> → the server addresses and the event's own stream key (decrypted for the admin, so it can be copied at any time).
// POST {"action":"new","slug":"<slug>"} → a new random key; the old one stops on the relay at its next sync (about 15 s to a minute).
// A stream already running is not cut. No relay path yet → the key action sets it to ev-<slug>.
import { json, needAdmin, getEvent, OBS_PATH, newObsKey, sealObsKey, openObsKey, mtxHash, rebuildRelayKeys } from "../../_lib.js";
function info(env, e, key) {
  let host = "relay.ples-duse.org"; try { if (env.RELAY_HOST) host = new URL(env.RELAY_HOST).hostname; } catch (x) {}
  const path = e.source || "", has = !!key, ok = OBS_PATH.test(path);
  return {
    slug: e.slug, path, pathOk: ok, hasKey: has, created: (e.obs && e.obs.created) || null, host,
    rtmpServer: "rtmp://" + host + ":1935", rtmpsServer: "rtmps://" + host + ":1936",
    streamKey: has ? path + "?user=obs&pass=" + key : "", key: has ? key : "",
    srtUrl: has ? "srt://" + host + ":8890?streamid=publish:" + path + ":obs:" + key + "&pkt_size=1316" : "",
    whipUrl: "https://" + host + ":8889/" + path + "/whip", whipBearer: has ? "obs:" + key : "",
  };
}
export async function onRequest({ request, env }) {
  const write = request.method !== "GET";
  const { err } = await needAdmin(request, env, { write }); if (err) return err;
  if (!env.OBS_KEY_SECRET) return json({ error: "OBS keys are not set up on the server (OBS_KEY_SECRET)." }, 503);
  if (!write) {
    const e = await getEvent(env, new URL(request.url).searchParams.get("slug") || "");
    if (!e) return json({ error: "not found" }, 404);
    return json(info(env, e, e.obs ? await openObsKey(env, e.obs.sealed) : null));
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = await request.json(); } catch (x) { return json({ error: "bad request" }, 400); }
  if (b.action !== "new") return json({ error: "unknown action" }, 400);
  const e = await getEvent(env, String(b.slug || "")); if (!e) return json({ error: "not found" }, 404);
  if (!e.source) e.source = ("ev-" + e.slug).slice(0, 60).replace(/-+$/, "");
  if (!OBS_PATH.test(e.source)) return json({ error: "The relay path must look like ev-name (small letters, digits, hyphens) for an OBS key." }, 400);
  const key = newObsKey();
  e.obs = { sealed: await sealObsKey(env, key), hash: await mtxHash(key), created: new Date().toISOString() };
  await env.KV.put("event:" + e.slug, JSON.stringify(e));
  await rebuildRelayKeys(env, { [e.slug]: e });
  return json({ ok: true, ...info(env, e, key) });
}
