// POST {current, password}: the signed-in admin changes the own password (current one required; 12 to 200 characters, NIST 800-63B:
// length, no composition rules). All other sessions end (the session carries the password's time).
import { json, needAdmin, pbkdf2, safeEqual, newSalt, makeSession, cookie, ITER } from "../../_lib.js";
export async function onRequestPost({ request, env }) {
  const { s, err } = await needAdmin(request, env, { write: true }); if (err) return err;
  if (s.api) return json({ error: "Passwords are changed in the admin page, not with an API key." }, 403);
  let b; try { b = await request.json(); } catch (e) { return json({ error: "bad request" }, 400); }
  const u = await env.KV.get("user:" + s.user, "json"); if (!u) return json({ error: "sign in" }, 401);
  if (!safeEqual(await pbkdf2(String(b.current || "").slice(0, 200), u.salt, u.iter), u.hash)) return json({ error: "The current password is not right." }, 403);
  const pw = String(b.password || ""); if (pw.length < 12 || pw.length > 200) return json({ error: "The new password needs 12 to 200 characters." }, 400);
  u.salt = newSalt(); u.iter = ITER; u.hash = await pbkdf2(pw, u.salt, ITER); u.changed = new Date().toISOString(); delete u.mustChange;
  await env.KV.put("user:" + s.user, JSON.stringify(u));
  return json({ ok: true }, 200, { "Set-Cookie": cookie(await makeSession(env, s.user, u.changed), 43200) });
}
