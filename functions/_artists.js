// /artists (Marko, 24.12.2026): the artists of the Christmas concert, each with the name, the description and a video.
// The words are Marko's, word for word: never rewritten or translated.
// TO PUT A VIDEO IN: publish it as a stream page of this site (admin form or tools/replay_publish.py, "unlisted" is fine) and write its
// address in `video`, for example  video: "/ivan-judas"  : VIDEO COMING SOON becomes the site's one shared player. Empty = coming soon.
export const ARTISTS = [
  { name: "Ivan Judaš",
    text: "A Croatian musician, self-taught handpan player, composer and educator, Ivan is one of the pioneers of the handpan in Croatia. Through his compositions, workshops and festivals, he explores emotions, silence, presence and human connection.",
    video: "" },
  { name: "Catarina Jović Alexio",
    text: "A singer-songwriter who writes and performs her own songs. Through music, she discovers her voice, explores her creativity and pushes her own boundaries.",
    video: "" },
  { name: "Nicolai Poplavsky",
    text: "A self-taught multi-instrumentalist who loves playing with silence and surprising people. Through his music, he hopes to bring a little more peace and joy into the present moment.",
    video: "" },
  { name: "Vasyl Ros",
    text: "Multi-instrumentalist with a deep passion for sound healing and the host of this musical gathering.",
    video: "" },
  { name: "Artur Pylypchuk",
    text: "A passionate creator and traveller who has spent nearly a decade exploring the handpan and playing across Europe. In recent years, he has dedicated himself to researching and crafting this extraordinary instrument.",
    video: "" },
];
// "/ivan-judas", "ivan-judas" or the whole https address of the stream page → "ivan-judas"
export const videoSlug = (v) => (/^(?:https:\/\/stream\.mantraproduction\.org)?\/?([a-z0-9-]{1,100})\/?$/.exec(String(v || "").trim()) || [])[1] || "";
