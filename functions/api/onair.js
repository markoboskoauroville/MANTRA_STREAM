// public: which listed (public) streams are on air right now, for the home page's cards (public/home.js polls it every 5 s).
// The same answer for everybody: shared 3 s at the edge, never kept by the browser.
import { eventIndex, getEvent, SEC } from "../_lib.js";
import { onAir, edgeJson } from "../_onair.js";
export async function onRequestGet({ env }) {
  const body = await edgeJson("onair", 3, async () => {
    const all = (await Promise.all((await eventIndex(env)).map((s) => getEvent(env, s)))).filter((e) => e && e.visibility === "public");
    const live = []; await Promise.all(all.map(async (e) => { if (e.source && await onAir(env, e.source)) live.push(e.slug); }));
    return { live, status: Object.fromEntries(all.map((e) => [e.slug, e.status])) };
  });
  return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...SEC } });
}
