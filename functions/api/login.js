// POST {user, password}: OWASP: one answer for every failure (no user enumeration), the hash is always derived (same time for unknown
// names), 5 failures per address + name and 30 per address lock for 15 minutes, a fresh session id on every sign-in.
import { json, pbkdf2, safeEqual, makeSession, cookie, sameOrigin, ITER } from "../_lib.js";
const DUMMY_SALT = "AAAAAAAAAAAAAAAAAAAAAA";
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  let b; try { b = await request.json(); } catch (e) { return json({ error: "bad request" }, 400); }
  const name = String(b.user || "").trim().toLowerCase().slice(0, 64), pw = String(b.password || "").slice(0, 200);
  const ip = request.headers.get("CF-Connecting-IP") || "?", fk = "fail:" + ip + ":" + name, ik = "failip:" + ip;
  const [fails, ipFails] = await Promise.all([env.KV.get(fk), env.KV.get(ik)]).then((a) => a.map((x) => parseInt(x || "0", 10)));
  if (fails >= 5 || ipFails >= 30) return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  const u = name ? await env.KV.get("user:" + name, "json") : null;
  const hash = await pbkdf2(pw, u ? u.salt : DUMMY_SALT, u ? u.iter : ITER);
  if (!u || u.disabled || !safeEqual(hash, u.hash)) {
    await Promise.all([env.KV.put(fk, String(fails + 1), { expirationTtl: 900 }), env.KV.put(ik, String(ipFails + 1), { expirationTtl: 900 })]);
    return json({ error: "Wrong username or password." }, 401);
  }
  await env.KV.delete(fk);
  return json({ ok: true, name: u.name, mustChange: !!u.mustChange }, 200, { "Set-Cookie": cookie(await makeSession(env, name, u.changed), 43200) });
}
