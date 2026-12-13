import { eventIndex, getEvent, SEC } from "./_lib.js";
import { homeHtml } from "./_page.js";
export async function onRequestGet({ request, env }) {
  const all = (await Promise.all((await eventIndex(env)).map((s) => getEvent(env, s)))).filter((e) => e && e.visibility === "public");
  all.sort((a, b) => (a.status === "live" ? -1 : 0) - (b.status === "live" ? -1 : 0) || (b.startUtc || 0) - (a.startUtc || 0));
  return new Response(homeHtml(all, new URL(request.url).origin, new URL(request.url).searchParams.get("lang") || ""), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=30", ...SEC } });
}
