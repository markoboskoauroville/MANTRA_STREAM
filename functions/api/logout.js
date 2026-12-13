import { json, cookie, sameOrigin } from "../_lib.js";
export async function onRequestPost({ request }) { if (!sameOrigin(request)) return json({ error: "origin" }, 403); return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) }); }
