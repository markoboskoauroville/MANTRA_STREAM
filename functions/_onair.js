// Is the event's relay path publishing right now? (Marko, 13.12.2026: "When any stream comes, the countdown is gone because I can
// stream anytime.") MediaMTX answers the HLS playlist of a path with 200 only while someone publishes on it (404 otherwise).
// Its cookie check is passed by sending the cookie. The answer is cached 5 s at the edge so many viewers make few relay calls.
import { relayHls } from "./_lib.js";
export async function onAir(env, path) {
  const u = relayHls(env, path);
  if (!u) return false;
  const key = new Request("https://onair.cache/" + encodeURIComponent(path));
  try { const c = await caches.default.match(key); if (c) return (await c.text()) === "1"; } catch {}
  let on = false;
  try {
    const r = await fetch(u + "?cookieCheck=1", { headers: { Cookie: "cookieCheck=1" }, redirect: "manual", signal: AbortSignal.timeout(3000) });
    on = r.status === 200;
  } catch {}
  try { await caches.default.put(key, new Response(on ? "1" : "0", { headers: { "Cache-Control": "max-age=5" } })); } catch {}
  return on;
}
