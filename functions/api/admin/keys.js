// API keys (LEVEL 2): create (the key is shown ONCE), list, rename, revoke, rotate. Stored only as SHA-256: apikey:<hash>;
// keys:<user> holds the list {id, label, created, hash}. Managed only from the signed-in admin page (never with a key).
import { json, needAdmin, b64u, sha256 } from "../../_lib.js";
export async function onRequest({ request, env }) {
  const write = request.method !== "GET";
  const { s, err } = await needAdmin(request, env, { write }); if (err) return err;
  if (s.api) return json({ error: "Keys are managed in the admin page." }, 403);
  const lk = "keys:" + s.user, list = (await env.KV.get(lk, "json")) || [];
  if (!write) return json({ keys: list.map(({ hash, ...k }) => k) });
  let b; try { b = await request.json(); } catch (e) { return json({ error: "bad request" }, 400); }
  const make = async (label) => {
    const key = "ms_" + b64u(crypto.getRandomValues(new Uint8Array(32))), hash = await sha256(key);
    const k = { id: b64u(crypto.getRandomValues(new Uint8Array(6))), label: String(label || "API key").trim().slice(0, 60) || "API key", created: new Date().toISOString(), hash, tail: key.slice(-4) };
    await env.KV.put("apikey:" + hash, JSON.stringify({ id: k.id, user: s.user, label: k.label, created: k.created })); return { k, key };
  };
  if (b.action === "create") { const { k, key } = await make(b.label); list.push(k); await env.KV.put(lk, JSON.stringify(list)); return json({ ok: true, key, id: k.id }); }
  const i = list.findIndex((k) => k.id === b.id); if (i < 0) return json({ error: "no such key" }, 404);
  if (b.action === "rename") { list[i].label = String(b.label || "").trim().slice(0, 60) || list[i].label; await env.KV.put(lk, JSON.stringify(list)); return json({ ok: true }); }
  if (b.action === "revoke" || b.action === "rotate") {
    await env.KV.delete("apikey:" + list[i].hash); const old = list.splice(i, 1)[0];
    if (b.action === "rotate") { const { k, key } = await make(old.label); list.push(k); await env.KV.put(lk, JSON.stringify(list)); return json({ ok: true, key, id: k.id }); }
    await env.KV.put(lk, JSON.stringify(list)); return json({ ok: true });
  }
  return json({ error: "unknown action" }, 400);
}
