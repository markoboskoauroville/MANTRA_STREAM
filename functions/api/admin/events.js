// LEVEL 1 (the admin form) and LEVEL 2 (the API, Bearer key) both use this: GET the list (or ?slug= one), POST {action}:
// create | update | delete | duplicate. Every field can be changed after creation, the slug too (the old address then 301s).
import { QUALS, json, needAdmin, slugify, RESERVED, STATUSES, VIS, zonedToUtc, getEvent, eventIndex, adminEvent, rebuildRelayKeys } from "../../_lib.js";
const FIELDS = ["title", "text", "place", "start", "end", "tz", "status", "source", "visibility", "lang", "replayUrl", "replayEmbed", "driveFolder", "titleEn", "textEn", "placeEn"];
function clean(b, old = {}) {
  const e = { ...old };
  for (const f of FIELDS) if (b[f] !== undefined && b[f] !== null) e[f] = String(b[f]);
  e.title = (e.title || "").trim().slice(0, 160); e.text = (e.text || "").slice(0, 20000); e.place = (e.place || "").trim().slice(0, 200);
  e.titleEn = (e.titleEn || "").trim().slice(0, 160); e.textEn = (e.textEn || "").slice(0, 20000); e.placeEn = (e.placeEn || "").trim().slice(0, 200);   // optional English (shown when the visitor picks EN)
  e.tz = /^[A-Za-z_]+\/[A-Za-z_]+$/.test(e.tz || "") ? e.tz : "Europe/Zagreb";
  e.status = STATUSES.includes(e.status) ? e.status : "soon"; e.visibility = VIS.includes(e.visibility) ? e.visibility : "public";
  e.lang = e.lang === "en" ? "en" : "hr"; e.source = (e.source || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
  for (const k of ["replayUrl", "replayEmbed"]) { const v = (e[k] || "").trim(); e[k] = /^https:\/\/[^\s"'<>]+$/.test(v) ? v.slice(0, 600) : ""; }
  e.driveFolder = (e.driveFolder || "").trim().slice(0, 300);
  // the replay's three versions on Drive (full, half, quarter): a Drive link or a bare id each; the height stays when the file stays
  if (Array.isArray(b.replayFiles)) {
    const was = Object.fromEntries((old.replayFiles || []).map((f) => [f.q, f]));
    e.replayFiles = b.replayFiles.map((f) => {
      const q = String((f && f.q) || ""), raw = String((f && (f.id || f.link)) || "").trim();
      const id = (raw.match(/\/d\/([A-Za-z0-9_-]{20,})/) || raw.match(/[?&]id=([A-Za-z0-9_-]{20,})/) || raw.match(/^([A-Za-z0-9_-]{20,})$/) || [])[1];
      if (!QUALS.includes(q) || !id) return null;
      const h = parseInt(f.h, 10) || (was[q] && was[q].id === id ? was[q].h : 0) || 0;
      const dur = was[q] && was[q].id === id ? was[q].dur || 0 : 0;
      return { q, id, h: h > 0 && h < 10000 ? h : 0, dur };
    }).filter(Boolean).filter((f, i, a) => a.findIndex((x) => x.q === f.q) === i);
  }
  if (typeof b.record === "boolean") e.record = b.record;
  if (typeof b.chat === "boolean") e.chat = b.chat;   // the live chat switch (also /api/admin/chat)   // the recording switch (also /api/admin/record)
  e.start = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.start || "") ? e.start : ""; e.end = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.end || "") ? e.end : "";
  e.startUtc = e.start ? zonedToUtc(e.start, e.tz) : null; e.endUtc = e.end ? zonedToUtc(e.end, e.tz) : null;
  return e;
}
const okSlug = (s) => /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(s) && !RESERVED.has(s);
async function saveIndex(env, fn) { const i = await eventIndex(env); const n = fn(i); await env.KV.put("events:index", JSON.stringify([...new Set(n)])); }
export async function onRequest({ request, env }) {
  const write = request.method !== "GET";
  const { s, err } = await needAdmin(request, env, { write }); if (err) return err;
  if (!write) {
    const one = new URL(request.url).searchParams.get("slug");
    if (one) { const e = await getEvent(env, one); return e ? json({ event: adminEvent(e) }) : json({ error: "not found" }, 404); }
    const list = (await Promise.all((await eventIndex(env)).map((x) => getEvent(env, x)))).filter(Boolean);
    list.sort((a, b) => (b.startUtc || 0) - (a.startUtc || 0));
    return json({ events: list.map(adminEvent) });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = await request.json(); } catch (e) { return json({ error: "bad request" }, 400); }
  const now = new Date().toISOString(), who = s.user + (s.api ? " (api)" : "");
  if (b.action === "create" || b.action === "duplicate") {
    const src = b.action === "duplicate" ? await getEvent(env, String(b.slug || "")) : {};
    if (!src) return json({ error: "not found" }, 404);
    const e = clean(b.action === "duplicate" ? { ...src, ...b, status: "soon" } : b, b.action === "duplicate" ? { ...src, poster: undefined, obs: undefined, recordings: undefined, overlays: undefined } : {});
    delete e.obs;
    if (!e.title) return json({ error: "The stream needs a name." }, 400);
    const slug = slugify(b.newSlug || (b.action === "create" ? b.slug : "") || e.title + (b.action === "duplicate" ? "-copy" : ""));
    if (!okSlug(slug)) return json({ error: "That address cannot be used." }, 400);
    if (await getEvent(env, slug)) return json({ error: "stream.mantraproduction.org/" + slug + " already exists." }, 409);
    e.slug = slug; e.created = now; e.updated = now; e.by = who;
    if (b.action === "duplicate" && src.poster) { const p = await env.KV.getWithMetadata("poster:" + src.slug, "arrayBuffer"); if (p.value) { await env.KV.put("poster:" + slug, p.value, { metadata: p.metadata }); e.poster = 1; } }
    await env.KV.put("event:" + slug, JSON.stringify(e)); await saveIndex(env, (i) => [...i, slug]);
    return json({ ok: true, event: adminEvent(e) });
  }
  const slug = String(b.slug || ""), old = await getEvent(env, slug);
  if (!old) return json({ error: "not found" }, 404);
  if (b.action === "delete") {
    await Promise.all([env.KV.delete("event:" + slug), env.KV.delete("poster:" + slug), ...(old.overlays || []).map((o) => env.KV.delete("ovl:" + slug + ":" + o.id))]); await saveIndex(env, (i) => i.filter((x) => x !== slug));
    if (old.obs) await rebuildRelayKeys(env, { [slug]: null });
    return json({ ok: true });
  }
  if (b.action !== "update") return json({ error: "unknown action" }, 400);
  const e = clean(b, old); if (!e.title) return json({ error: "The stream needs a name." }, 400);
  e.updated = now; e.by = who;
  const ns = b.newSlug !== undefined ? slugify(b.newSlug) : slug;
  if (ns !== slug) {
    if (!okSlug(ns)) return json({ error: "That address cannot be used." }, 400);
    if (await getEvent(env, ns)) return json({ error: "stream.mantraproduction.org/" + ns + " already exists." }, 409);
    e.slug = ns; const p = await env.KV.getWithMetadata("poster:" + slug, "arrayBuffer");
    if (p.value) await env.KV.put("poster:" + ns, p.value, { metadata: p.metadata });
    for (const o of e.overlays || []) { const q = await env.KV.getWithMetadata("ovl:" + slug + ":" + o.id, "arrayBuffer"); if (q.value) { await env.KV.put("ovl:" + ns + ":" + o.id, q.value, { metadata: q.metadata }); await env.KV.delete("ovl:" + slug + ":" + o.id); } }
    await env.KV.put("event:" + ns, JSON.stringify(e)); await env.KV.put("moved:" + slug, ns);
    await Promise.all([env.KV.delete("event:" + slug), env.KV.delete("poster:" + slug)]); await saveIndex(env, (i) => i.map((x) => (x === slug ? ns : x)));
    if (e.obs) await rebuildRelayKeys(env, { [slug]: null, [ns]: e });
    return json({ ok: true, event: adminEvent(e) });
  }
  await env.KV.put("event:" + slug, JSON.stringify(e));
  if (e.obs && e.source !== old.source) await rebuildRelayKeys(env, { [slug]: e });   // the key follows the event's relay path
  return json({ ok: true, event: adminEvent(e) });
}
