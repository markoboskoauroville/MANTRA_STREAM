// The chat of an event for the admin (13.12.2026): GET ?slug= → the chat switch, the streams of its relay path (start, end, peak, messages)
// and the last messages of the current (or ?sess=) stream; GET ?slug=&sess=&format=txt → the transcript "<title> chat <date>.txt";
// POST {slug, action: "delete", id} hides a message everywhere at once; POST {slug, action: "switch", on} opens or closes the chat.
import { json, needAdmin, getEvent } from "../../_lib.js";
import { room, transcript, fileName } from "../../_chatlog.js";
export async function onRequest({ request, env }) {
  const write = request.method !== "GET";
  const { err } = await needAdmin(request, env, { write }); if (err) return err;
  if (!env.VIEWERS) return json({ error: "chat not set up" }, 503);
  const q = new URL(request.url).searchParams;
  let b = {}; if (write) { try { b = await request.json(); } catch { return json({ error: "bad request" }, 400); } }
  const e = await getEvent(env, String((write ? b.slug : q.get("slug")) || ""));
  if (!e) return json({ error: "not found" }, 404);
  if (!e.source) return json({ chat: e.chat !== false, streams: [], msgs: [], note: "no relay path" });
  if (!write) {
    const sess = Number(q.get("sess")) || 0;
    if (q.get("format") === "txt") {
      const st = await room(env, "streams", e.source), s = sess || st.current || (st.streams[0] && st.streams[0].since);
      if (!s) return json({ error: "no stream yet" }, 404);
      const lg = await room(env, "log", e.source, "&sess=" + s), x = lg.stream || { since: s };
      return new Response(transcript(e, lg.msgs, x.since, x.last, x.peak), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="chat.txt"; filename*=UTF-8''${encodeURIComponent(fileName(e, x.since))}`, "X-Content-Type-Options": "nosniff" } });
    }
    const [st, ms] = await Promise.all([room(env, "streams", e.source), room(env, "msgs", e.source, sess ? "&sess=" + sess : "")]);
    return json({ chat: e.chat !== false, current: st.current, streams: st.streams, sess: ms.sess, msgs: ms.msgs });
  }
  if (b.action === "delete") { const id = Number(b.id); if (!id) return json({ error: "bad id" }, 400); await room(env, "del", e.source, "&id=" + id); return json({ ok: true }); }
  if (b.action === "switch") {
    e.chat = !!b.on; e.updated = new Date().toISOString();
    await env.KV.put("event:" + e.slug, JSON.stringify(e));
    await room(env, "count", e.source, "&chat=" + (e.chat ? 1 : 0)).catch(() => {});   // the room tells every open chat at once
    return json({ ok: true, chat: e.chat });
  }
  return json({ error: "unknown action" }, 400);
}
