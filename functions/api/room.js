// The live chat's door (13.12.2026, Marko: "a chat interface for viewers, like in YouTube ... Open the chat, put your name, and chat"):
// wss://stream.mantraproduction.org/api/room?e=<slug>. Public for public and unlisted events while the chat switch is on; a hidden event
// only for a signed-in admin. The room is the Durable Object in viewers/worker.js (one per relay path), reached only through the service
// binding VIEWERS; the parameters it trusts (on, chat, admin) are set here and nowhere else.
import { getEvent, json, readSession } from "../_lib.js";
import { onAir } from "../_onair.js";
export async function onRequest({ request, env }) {
  if (!env.VIEWERS) return json({ error: "chat not set up" }, 503);
  if ((request.headers.get("upgrade") || "").toLowerCase() !== "websocket") return json({ error: "websocket only" }, 426);
  const u = new URL(request.url), slug = u.searchParams.get("e") || "";
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return json({ error: "not found" }, 404);
  if (request.headers.get("origin") !== u.origin) return json({ error: "forbidden" }, 403);   // only this site's pages open a socket
  const e = await getEvent(env, slug);
  if (!e || !e.source) return json({ error: "not found" }, 404);
  const s = await readSession(request, env), admin = !!(s && s.role === "admin");
  if (e.visibility === "hidden" && !admin) return json({ error: "not found" }, 404);
  const h = new Headers();
  for (const [k, v] of request.headers) if (/^(upgrade|connection|sec-websocket-)/i.test(k)) h.set(k, v);
  const on = await onAir(env, e.source);
  return env.VIEWERS.fetch(`https://viewers/ws?path=${encodeURIComponent(e.source)}&on=${on ? 1 : 0}&chat=${e.chat === false ? 0 : 1}${admin ? "&admin=1" : ""}`, { headers: h });
}
