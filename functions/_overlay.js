// Overlays over the player (Marko, 13.12.2026: "in my admin control panel ... a PNG I can upload, and then I can put it somewhere on the
// screen as an overlay"). Per event, e.overlays = [ ... ], each one fully editable after creation (full-editing rule):
//   id     8 hex, never changes            kind  "image" (PNG/WebP/JPEG in KV ovl:<slug>:<id>) | "text" (a tag: text on a colour)
//   name   for the admin only               on    shown to viewers or not
//   text / textEn  the tag's words (HR / EN; EN empty = the same)     bg / fg  #rrggbb background and text colour
//   pos    tl tr bl br tc bc c  (anchor on the PICTURE, not the window)   x / y  distance from that anchor, % of the picture (0–100)
//   size   image: width, % of the picture (1–100); text: letter height, % of the picture height (1–30)    opacity 0–100
//   img    version of the uploaded picture (cache busting)
export const POS = ["tl", "tr", "bl", "br", "tc", "bc", "c", "full"];   // full = the whole picture (a frame PNG, transparent where the picture shows)
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 10) / 10)) : d; };
const col = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(String(v || "")) ? String(v).toLowerCase() : d);
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").slice(0, n);
export const newOvlId = () => [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, "0")).join("");
// merges the fields that were sent over the old overlay (or the defaults) and returns a clean one
export function cleanOverlay(b, old) {
  const o = old || { kind: b.kind === "text" ? "text" : "image", name: "", on: true, text: "", textEn: "", bg: "#d81f26", fg: "#ffffff", pos: "tl", x: 3, y: 4, size: b.kind === "text" ? 4.5 : 20, opacity: 100, img: 0 };
  const g = (k) => (k in b ? b[k] : o[k]);
  return { id: o.id || b.id, kind: o.kind, name: str(g("name"), 80), on: !!g("on"), text: str(g("text"), 120), textEn: str(g("textEn"), 120),
    bg: col(g("bg"), "#d81f26"), fg: col(g("fg"), "#ffffff"), pos: POS.includes(g("pos")) ? g("pos") : "tl",
    x: num(g("x"), 0, 100, 3), y: num(g("y"), 0, 100, 4), size: num(g("size"), 1, o.kind === "text" ? 30 : 100, o.kind === "text" ? 4.5 : 20),
    opacity: num(g("opacity"), 0, 100, 100), img: o.img || 0 };
}
// what every viewer gets (only the ones that are on; an image only once it has a picture)
export const publicOverlays = (e) => (e.overlays || []).filter((o) => o.on && (o.kind === "text" ? o.text : o.img))
  .map(({ name, ...o }) => (o.kind === "image" ? { ...o, src: "/ovl/" + e.slug + "." + o.id + ".png?v=" + o.img } : o));
