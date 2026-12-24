// stream.mantraproduction.org: sessions, passwords, CSRF, throttle, events. Auth module taken from imk.mantraproduction.org
// (MANTRA_PRODUCTION_PRIVATE/sites/imk/functions/_lib.js, one module everywhere). No secret is in this file.
// Passwords: PBKDF2-SHA256, 100 000 iterations (the most Cloudflare Workers' WebCrypto allows), 16-byte random salt per user.
const enc = new TextEncoder();
export const b64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
export const SEC = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "SAMEORIGIN" };
export const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...SEC, ...extra } });
export const ITER = 100000;
export async function pbkdf2(password, saltB64u, iter = ITER) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unb64u(saltB64u), iterations: iter }, key, 256);
  return b64u(new Uint8Array(bits));
}
export function safeEqual(a, b) {
  a = String(a); b = String(b); if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
export async function hmac(secret, data) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data))));
}
export const newSalt = () => b64u(crypto.getRandomValues(new Uint8Array(16)));
// session = payload.signature; the payload carries the user, a random id and the time of the password it was made with
export async function makeSession(env, user, pwChanged, hours = 12) {
  const p = b64u(enc.encode(JSON.stringify({ u: user, n: newSalt(), c: pwChanged || "", e: Math.floor(Date.now() / 1000) + hours * 3600 })));
  return p + "." + (await hmac(env.SESSION_SECRET, p));
}
const sessCookie = (request) => { const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__Host-ms_session=([^;]+)/); return m ? m[1] : null; };
export async function readSession(request, env) {
  const c = sessCookie(request);
  if (!c || !env.SESSION_SECRET) return null;
  const [p, sig] = c.split(".");
  if (!p || !sig || !safeEqual(sig, await hmac(env.SESSION_SECRET, p))) return null;
  let d; try { d = JSON.parse(new TextDecoder().decode(unb64u(p))); } catch (e) { return null; }
  if (!d.e || d.e < Date.now() / 1000) return null;
  const u = await env.KV.get("user:" + d.u, "json");           // a disabled or removed user, or a changed password, ends the session at once
  if (!u || u.disabled || (u.changed || "") !== d.c) return null;
  return { user: d.u, role: u.role, name: u.name, csrf: await hmac(env.SESSION_SECRET, "csrf." + c) };
}
export const cookie = (v, maxAge) => `__Host-ms_session=${v}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
// state-changing requests: Origin must be this site (or absent with a same-site Referer), and the CSRF header must match the session
export const sameOrigin = (request) => {
  const host = new URL(request.url).host, o = request.headers.get("Origin"), r = request.headers.get("Referer");
  try { if (o) return new URL(o).host === host; if (r) return new URL(r).host === host; } catch (e) { return false; }
  return false;
};
// LEVEL 2, the API: "Authorization: Bearer ms_<key>" acts as the admin who made the key. Keys are 32 random bytes, stored only as
// SHA-256 (apikey:<hash> → {id, user, label, created}); no cookie is involved, so no CSRF check is needed for them.
export async function sha256(s) { return b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))); }
async function readApiKey(request, env) {
  const a = request.headers.get("Authorization") || ""; if (!a.startsWith("Bearer ms_")) return null;
  const k = await env.KV.get("apikey:" + (await sha256(a.slice(7))), "json"); if (!k) return null;
  const u = await env.KV.get("user:" + k.user, "json"); if (!u || u.disabled || u.role !== "admin") return null;
  return { user: k.user, role: u.role, name: u.name, api: k.id };
}
export async function needAdmin(request, env, { write = false } = {}) {
  const k = await readApiKey(request, env); if (k) return { s: k };
  if ((request.headers.get("Authorization") || "").startsWith("Bearer ")) return { err: json({ error: "bad api key" }, 401) };
  const s = await readSession(request, env);
  if (!s) return { err: json({ error: "sign in" }, 401) };
  if (s.role !== "admin") return { err: json({ error: "forbidden" }, 403) };
  if (write && (!sameOrigin(request) || !safeEqual(request.headers.get("X-CSRF") || "", s.csrf))) return { err: json({ error: "csrf" }, 403) };
  return { s };
}
// slug: lowercase ASCII, Croatian letters transliterated (č ć → c, š → s, ž → z, đ → dj), spaces → hyphens
export function slugify(t) {
  const map = { "č": "c", "ć": "c", "š": "s", "ž": "z", "đ": "dj", "Č": "c", "Ć": "c", "Š": "s", "Ž": "z", "Đ": "dj" };
  return String(t || "").replace(/[čćšžđČĆŠŽĐ]/g, (ch) => map[ch]).normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
export const RESERVED = new Set(["admin", "fonts", "api", "player", "poster", "favicon.ico", "favicon.svg", "favicon.png", "robots.txt", "sitemap.xml", "index.html", "apple-touch-icon.png", "site.css", "event.js", "room", "ovl", "vod", "artists"]);
// a replay: from Drive (replayFiles, three versions, /vod/), an HLS/MP4 address (replayUrl) or an embed (replayEmbed)
export const hasReplay = (e) => !!(e && (e.replayUrl || e.replayEmbed || (e.replayFiles || []).length));
export const QUALS = ["full", "half", "quarter"];
export const STATUSES = ["soon", "live", "ended", "replay"], VIS = ["public", "unlisted", "hidden"];
// "2026-12-20T18:00" in a time zone → epoch ms (two passes cover a DST edge)
export function zonedToUtc(local, tz) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(local || ""); if (!m) return null;
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const off = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t; };
  let t = want - off(want); t = want - off(t); return t;
}
export async function getEvent(env, slug) { return slug ? env.KV.get("event:" + slug, "json") : null; }
export async function eventIndex(env) { return (await env.KV.get("events:index", "json")) || []; }
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// the relay (MediaMTX on chromium-vm): its HLS reading door for a path; RELAY_HOST is a Pages secret, never in this public code
export const relayHls = (env, path) => { const h = String(env.RELAY_HOST || "").replace(/\/+$/, ""); return h && path ? h + ":8888/" + encodeURIComponent(path) + "/index.m3u8" : ""; };
// OBS / streaming software (Marko, 13.12.2026: "a streaming key so I can stream from OBS ... a random button to randomly generate a
// new key"). Each event has its own key: 24 random bytes, URL-safe (no ":" "?" "&" "=", so it fits an SRT streamid, a WHIP bearer
// "obs:<key>" and an RTMP "?user=obs&pass=<key>"). The admin must be able to copy it at any time, so it is stored ENCRYPTED in the event
// (AES-GCM, key from the Pages secret OBS_KEY_SECRET), plus the MediaMTX hash of it (sha256, standard base64) that the relay gets.
// The relay (chromium-vm) pulls only the hashes, every 15 s, from /api/relay/keys (Bearer RELAY_SYNC_SECRET) into its internal users.
export const OBS_PATH = /^ev-[a-z0-9-]{1,80}$/;
const b64std = (u8) => btoa(String.fromCharCode(...u8));
async function obsAes(env) {
  if (!env.OBS_KEY_SECRET) throw new Error("OBS_KEY_SECRET is not set");
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("obs-key-v1:" + env.OBS_KEY_SECRET));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export const newObsKey = () => b64u(crypto.getRandomValues(new Uint8Array(24)));
export async function sealObsKey(env, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await obsAes(env), enc.encode(key)));
  return "v1." + b64u(iv) + "." + b64u(ct);
}
export async function openObsKey(env, sealed) {
  const [v, iv, ct] = String(sealed || "").split("."); if (v !== "v1" || !iv || !ct) return null;
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64u(iv) }, await obsAes(env), unb64u(ct))); } catch (e) { return null; }
}
export async function mtxHash(key) { return "sha256:" + b64std(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(key)))); }
// what admins and the API see of an event: never the sealed key or its hash, only whether there is one
export const adminEvent = (e) => { if (!e) return e; const { obs, ...rest } = e; return { ...rest, obsKey: !!(obs && obs.sealed) }; };
// one small KV record the relay reads (one KV read per poll, however many events there are); rebuilt after any change that matters
// fresh: {slug: event|null} just written in this request (so a KV read-after-write delay cannot leave the old state in the record)
export async function rebuildRelayKeys(env, fresh = {}) {
  const idx = new Set([...(await eventIndex(env)), ...Object.keys(fresh)]);
  const list = (await Promise.all([...idx].map((x) => (x in fresh ? fresh[x] : getEvent(env, x))))).filter(Boolean);
  const keys = list.filter((e) => e.obs && e.obs.hash && OBS_PATH.test(e.source || "")).map((e) => ({ path: e.source, hash: e.obs.hash }));
  await env.KV.put("relay:keys", JSON.stringify({ keys, updated: new Date().toISOString() }));
  return keys.length;
}
