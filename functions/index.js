import { eventIndex, getEvent, SEC } from "./_lib.js";
import { homeHtml } from "./_page.js";
import { onAir } from "./_onair.js";
export async function onRequestGet({ request, env }) {
  const all = (await Promise.all((await eventIndex(env)).map((s) => getEvent(env, s)))).filter((e) => e && e.visibility === "public");
  await Promise.all(all.map(async (e) => { e.onAir = !!(e.source && await onAir(env, e.source)); }));   // LIVE = really on air (13.12.2026)
  all.sort((a, b) => (b.onAir ? 1 : 0) - (a.onAir ? 1 : 0) || (b.startUtc || 0) - (a.startUtc || 0));
  return new Response(homeHtml(all, new URL(request.url).origin, new URL(request.url).searchParams.get("lang") || ""), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", ...SEC } });
}
