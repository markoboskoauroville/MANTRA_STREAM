import { SEC } from "./_lib.js";
import { artistsHtml } from "./_page.js";
export function onRequestGet({ request }) {
  const u = new URL(request.url);
  return new Response(artistsHtml(u.origin, u.searchParams.get("lang") || ""), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", ...SEC } });
}
