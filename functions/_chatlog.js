// The chat log as a plain text file, Zoom style (13.12.2026, Marko: "Together with the stream ... in a text file, put the chat. Same is in
// Zoom"). Lines "HH:MM:SS  Name: text" in the event's time zone; the head says the zone and its UTC offset, the stream's times in both.
// Used by the admin download (functions/api/admin/chat.js) and the VM's recording upload (functions/api/relay/chat.js).
const parts = (ts, tz) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset" }).formatToParts(new Date(ts)).map((p) => [p.type, p.value]));
const hms = (p) => `${p.hour}:${p.minute}:${p.second}`;
const day = (p) => `${p.year}-${p.month}-${p.day}`;
const utc = (ts) => new Date(ts).toISOString().slice(11, 19);
export const room = (env, what, path, q = "") => env.VIEWERS.fetch(`https://viewers/${what}?path=${encodeURIComponent(path)}${q}`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json());
export function fileName(e, ts) { const p = parts(ts || Date.now(), e.tz || "Europe/Zagreb"); return `${String(e.title || e.slug).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim().slice(0, 100)} chat ${day(p)}.txt`; }
export function transcript(e, msgs, from, to, peak) {
  const tz = e.tz || "Europe/Zagreb", a = from || (msgs[0] && msgs[0].ts) || Date.now(), b = to || (msgs.length ? msgs[msgs.length - 1].ts : a);
  const pa = parts(a, tz), pb = parts(b, tz);
  const head = [
    `${e.title || e.slug} · chat`,
    `stream.mantraproduction.org/${e.slug}`,
    `Stream: ${day(pa)} ${hms(pa)} – ${day(pb) === day(pa) ? "" : day(pb) + " "}${hms(pb)} ${tz} (${pa.timeZoneName}) · ${utc(a)} – ${utc(b)} UTC`,
    `Messages: ${msgs.length}${peak ? " · most watching at once: " + peak : ""}`,
    `Times below: ${tz} (${pa.timeZoneName}).`,
    "",
  ];
  const lines = msgs.map((m) => `${hms(parts(m.ts, tz))}  ${m.name}: ${m.text}`);
  return head.concat(lines.length ? lines : ["(no messages)"]).join("\r\n") + "\r\n";
}
