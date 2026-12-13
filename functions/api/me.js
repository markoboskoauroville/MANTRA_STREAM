import { json, readSession } from "../_lib.js";
export async function onRequestGet({ request, env }) {
  const s = await readSession(request, env);
  if (!s) return json({ error: "sign in" }, 401);
  const u = await env.KV.get("user:" + s.user, "json");
  return json({ user: s.user, role: s.role, name: s.name, csrf: s.csrf, mustChange: !!(u && u.mustChange) });
}
