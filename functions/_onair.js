// Is the event's relay path publishing right now, with picture ready to play? (Marko, 13.12.2026: "When any stream comes, the countdown
// is gone because I can stream anytime" and "when a stream starts, it starts like in YouTube".) MediaMTX answers the HLS playlist of a
// path with 200 only while someone publishes on it (404 otherwise); its cookie check is passed by sending the cookie. "On air" also
// needs the media playlist to list at least 2 segments, so a page that swaps to the player never meets an empty playlist (player error).
// The answer is cached 3 s at the edge so many viewers make few relay calls.
import { relayHls } from "./_lib.js";
const CK = { Cookie: "cookieCheck=1" };
// the media playlist answers only inside the HLS session the multivariant playlist opened (cookie hlsSession)
const get = (u, cookie = "") => fetch(u + (u.includes("?") ? "&" : "?") + "cookieCheck=1", { headers: { Cookie: CK.Cookie + (cookie ? "; " + cookie : "") }, redirect: "manual", signal: AbortSignal.timeout(5000) });
export async function onAir(env, path) {
  const u = relayHls(env, path);
  if (!u) return false;
  const key = new Request("https://onair.cache/v2/" + encodeURIComponent(path));
  try { const c = await caches.default.match(key); if (c) return (await c.text()) === "1"; } catch {}
  let on = false;
  try {
    const r = await get(u);
    if (r.status === 200) {
      const t = await r.text(), v = t.split("\n").map((s) => s.trim()).find((s) => s && !s.startsWith("#"));
      const sess = ((r.headers.get("set-cookie") || "").match(/hlsSession=[^;,\s]+/) || [""])[0];
      // the publisher is there (200). "Not yet" only when the media playlist really answers with fewer than 2 segments; a slow or failed
      // media answer keeps it ON AIR (13.12.2026: a 5-minute false "stopped" during the Pixel's concert test came from that check)
      on = true;
      try {
        const m = v ? await get(new URL(v, u).href, sess) : null;
        if (m && m.status === 200) on = ((await m.text()).match(/#EXTINF/g) || []).length >= 2;
        else if (!v) on = (t.match(/#EXTINF/g) || []).length >= 2;
      } catch {}
    }
  } catch {}
  try { await caches.default.put(key, new Response(on ? "1" : "0", { headers: { "Cache-Control": "max-age=3" } })); } catch {}
  return on;
}
// A small public JSON answer shared by every viewer for a few seconds (the pages poll every 5 s: without this each poll of each viewer
// would be a KV read). Only for answers that are the same for everybody.
export async function edgeJson(key, ttl, make) {
  const k = new Request("https://edge.cache/" + key);
  try { const c = await caches.default.match(k); if (c) return c.text(); } catch {}
  const body = JSON.stringify(await make());
  try { await caches.default.put(k, new Response(body, { headers: { "Cache-Control": "max-age=" + ttl } })); } catch {}
  return body;
}
