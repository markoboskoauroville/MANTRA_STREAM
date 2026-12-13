// The admins: list; create (username, display name, role, password typed by the admin); change display name, role, password,
// "must change at next sign-in", disable / enable; delete. Nobody can lock themself out. (full-editing-first-version.md, kit user-admin)
import { json, needAdmin, pbkdf2, newSalt, ITER } from "../../_lib.js";
async function idx(env) { return (await env.KV.get("users:index", "json")) || []; }
export async function onRequest({ request, env }) {
  const write = request.method !== "GET";
  const { s, err } = await needAdmin(request, env, { write }); if (err) return err;
  if (s.api && write) return json({ error: "Users are managed in the admin page, not with an API key." }, 403);
  if (!write) {
    const out = [];
    for (const n of await idx(env)) { const u = await env.KV.get("user:" + n, "json"); if (u) out.push({ user: n, name: u.name, role: u.role, disabled: !!u.disabled, mustChange: !!u.mustChange, changed: u.changed || null, me: n === s.user }); }
    return json({ users: out });
  }
  let b; try { b = await request.json(); } catch (e) { return json({ error: "bad request" }, 400); }
  const name = String(b.user || "").trim().toLowerCase();
  const setPw = async (u, pw) => { u.salt = newSalt(); u.iter = ITER; u.hash = await pbkdf2(pw, u.salt, ITER); u.changed = new Date().toISOString(); };
  if (b.action === "create") {
    if (!/^[a-z0-9._-]{2,40}$/.test(name)) return json({ error: "Username: 2 to 40 characters (a-z, 0-9, . _ -)." }, 400);
    if (await env.KV.get("user:" + name)) return json({ error: "That username already exists." }, 409);
    const pw = String(b.password || ""); if (pw.length < 12 || pw.length > 200) return json({ error: "A password needs 12 to 200 characters." }, 400);
    const u = { name: String(b.display || name).trim().slice(0, 80) || name, role: "admin", disabled: false, mustChange: b.mustChange !== false };
    await setPw(u, pw); await env.KV.put("user:" + name, JSON.stringify(u));
    const i = await idx(env); if (!i.includes(name)) i.push(name); await env.KV.put("users:index", JSON.stringify(i));
    return json({ ok: true });
  }
  const u = await env.KV.get("user:" + name, "json"); if (!u) return json({ error: "no such user" }, 404);
  if (b.action === "delete") {
    if (name === s.user) return json({ error: "You cannot delete yourself." }, 400);
    await env.KV.delete("user:" + name); await env.KV.put("users:index", JSON.stringify((await idx(env)).filter((n) => n !== name))); return json({ ok: true });
  }
  if (typeof b.password === "string" && b.password !== "") {
    if (b.password.length < 12 || b.password.length > 200) return json({ error: "A password needs 12 to 200 characters." }, 400);
    await setPw(u, b.password);
  }
  if (typeof b.mustChange === "boolean") u.mustChange = b.mustChange;
  if (typeof b.disabled === "boolean") { if (name === s.user && b.disabled) return json({ error: "You cannot disable yourself." }, 400); u.disabled = b.disabled; }
  if (typeof b.display === "string" && b.display.trim()) u.name = b.display.trim().slice(0, 80);
  await env.KV.put("user:" + name, JSON.stringify(u));
  return json({ ok: true });
}
