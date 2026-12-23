// Dev-only: the party's rooms as one page to look at (docs/RELEASE-ROOMS.md, "Looked at"): the films and stills two-phones.js and rooms-shots.js
// left in a folder, each with its line, everything in the one file.
//
//   node scripts/dev-test/story-rooms.js [--from=.ui-atlas/stories/rooms] [--out=<from>/story.html] [--part=first | --spec=<file.json>]
//
// PARTS below says what's on it, or a file of the same shape (--spec), for a story written about one night (watch-night.js). A row is a film, some
// pictures (each a name in --from, or a path from it with its ending), two pictures side by side (pairs: before and now, or two names of its own), who somebody is and what
// they'd say (person), or a list (list: [[what, why, size]]).
// A picture that isn't there is left out and named. Reads and writes only that folder.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const FROM = path.resolve(arg("from", path.join(__dirname, "../../.ui-atlas/stories/rooms")));
const OUT = path.resolve(arg("out", path.join(FROM, "story.html")));

const PARTS = {
  trivia: {
    title: "Waiting for Mo",
    lead: "The lobby’s trivia with four of you in it: Sam, Mo and Bea on the three phones, and Dee off the screen. Mo is slow every time.",
    say: "Which season numbers to ask about comes from ESPN, read by each phone, so no question is written and none can be wrong. Everybody’s grey till they’ve tapped. When the time’s up they run in the order they tapped, and the last goes alone.",
    rows: [
      { film: "trivia", wide: true, h: "The film", p: "Four questions, then Sam starts the game. Whoever had the most right wears the crown into it." },
      { shots: [["trivia-ask", "The question sits on its answers. It starts by itself once two of you are here."], ["trivia-waiting", "Three have tapped and are in colour. Nobody can see what they said."], ["trivia-run", "Time’s up, and they’re off to their sides."], ["trivia-over-0", "The answer, both numbers, and how many of you said it. The wrong half drops open."], ["trivia-table", "In the game the crown stays on for the night."]] },
    ],
  },
  first: {
    title: "Two Phones, One Drive",
    lead: "Two phones in one room, filmed as they are: Sam starts it, Mo types four letters, and they play the same drive.",
    say: "It’s all running on this PC so far, and it’s rough. The game is Sunday’s Broncos at Raiders, played back, so both phones can be shown at once. A live game runs the same way, with a question at each break.",
    rows: [
      { film: "drive", wide: true, h: "The film", p: "About a minute and a half. Sam is on the left. Both of them say something along the way, and both answer; one of them is right." },
      { shots: [["drive-found", "The fourth letter finds the room and says whose it is, before anything’s tapped."], ["drive-lobby", "Sam’s lobby. Mo has climbed on Sam, and what Mo typed is over them both."], ["drive-waiting", "Sam’s answered. It shuts as soon as Mo has too, so nobody waits out a clock."], ["drive-result", "Mo had it. Under it are the plays and the talk, in one column."], ["drive-table", "One table. Every phone works it out for itself, from the same list."]] },
    ],
  },
};

const uri = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString("base64")}`;
(async () => {
  const spec = arg("spec", null);
  const part = spec ? JSON.parse(fs.readFileSync(path.resolve(spec), "utf8")) : PARTS[arg("part", "first")];
  const missing = [];
  const pic = async (name) => {
    const file = path.join(FROM, /\.\w{3,4}$/.test(name) ? name : `${name}.png`);
    if (!fs.existsSync(file)) return missing.push(name), null;
    return `data:image/jpeg;base64,${(await sharp(file).resize({ width: part.wide ?? 780, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer()).toString("base64")}`;
  };
  const rows = [];
  for (const r of part.rows) {
    let face = "";
    if (r.face) face = `<img class="face" alt="" style="background:${r.colour}" src="${uri(path.join(__dirname, "../../public/art/faces/animals-v1", `${r.face}.svg`), "image/svg+xml")}">`;
    const head = r.h ? `<div class="words${face ? " who" : ""}">${face}<div><h2>${r.h}</h2>${r.p ? `<p>${r.p}</p>` : ""}${r.said ? `<blockquote>${r.said}</blockquote>` : ""}</div></div>` : "";
    if (r.big) {
      rows.push(`<section class="big"><h2>${r.big}</h2>${r.p ? `<p>${r.p}</p>` : ""}</section>`);
      continue;
    }
    if (r.list) {
      rows.push(`<section>${head}<ol class="list">${r.list.map(([a, b, c]) => `<li><b>${a}</b>${c ? `<i>${c}</i>` : ""}<p>${b}</p></li>`).join("")}</ol></section>`);
      continue;
    }
    if (r.table) {
      rows.push(`<section>${head}<div class="scroll"><table><thead><tr>${r.table[0].map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${r.table.slice(1).map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`);
      continue;
    }
    if (r.pairs) {
      const two = [];
      for (const [a, b, line, was = "Before", is = "Now"] of r.pairs) {
        const [x, y] = [await pic(a), await pic(b)];
        if (x && y) two.push(`<figure class="pair"><div><span><img src="${x}" alt="" loading="lazy"><em>${was}</em></span><span><img src="${y}" alt="" loading="lazy"><em>${is}</em></span></div><figcaption>${line}</figcaption></figure>`);
      }
      rows.push(`<section>${head}<div class="pairs">${two.join("")}</div></section>`);
      continue;
    }
    if (r.film) {
      const file = path.join(FROM, `${r.film}.webm`);
      if (!fs.existsSync(file)) {
        missing.push(`${r.film}.webm`);
        continue;
      }
      const first = path.join(FROM, `${r.film}.jpg`);
      rows.push(`<section>${head}<video class="${r.wide ? "wide" : "one"}" controls muted playsinline loop preload="metadata"${fs.existsSync(first) ? ` poster="${uri(first, "image/jpeg")}"` : ""} src="${uri(file, "video/webm")}"></video></section>`);
      continue;
    }
    const figs = [];
    for (const [name, line] of r.shots ?? []) {
      const src = await pic(name);
      if (src) figs.push(`<figure><img src="${src}" alt="" loading="lazy"><figcaption>${line}</figcaption></figure>`);
    }
    rows.push(`<section>${head}${figs.length ? `<div class="shots">${figs.join("")}</div>` : ""}</section>`);
  }
  const html = `<title>${part.title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,400..900;1,62..125,400..900&display=swap">
<style>
/* The app's own dark ground and type; phones in rows, a line under each. */
:root { color-scheme: dark; --ground: #06080c; --plate: #151a24; --ink: #f3f6fb; --quiet: #a9b4c6; --yellow: #ffc930; --face: Archivo, "Arial Narrow", Arial, sans-serif; }
body { background: var(--ground); color: var(--ink); font: 400 17px/1.5 var(--face); }
main { max-width: 1180px; margin: 0 auto; padding-block: 40px 72px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 48px; }
h1 { font: italic 900 clamp(40px, 9vw, 84px)/.92 var(--face); font-stretch: 75%; text-transform: uppercase; margin: 0; text-wrap: balance; }
h2 { font: 800 26px/1.15 var(--face); font-stretch: 85%; margin: 0; text-wrap: balance; }
p { margin: 0; max-width: 64ch; }
header { display: grid; gap: 16px; }
header p:first-of-type { font-size: 21px; font-weight: 600; line-height: 1.35; }
header p + p, .words p, figcaption { color: var(--quiet); }
section { display: grid; gap: 18px; min-width: 0; }
.words { display: grid; gap: 6px; }
video { display: block; width: 100%; background: var(--plate); border-radius: 12px; }
video.wide { max-width: 880px; }
video.one { max-width: 390px; }
.shots { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 28px 20px; }
figure { margin: 0; display: grid; gap: 10px; align-content: start; min-width: 0; }
figure img { display: block; width: 100%; border-radius: 14px; box-shadow: 0 0 0 1px #2b3447; }
figcaption { font-size: 15.5px; line-height: 1.4; }
.who { grid-template-columns: 64px 1fr; gap: 16px; align-items: start; }
.who > div { display: grid; gap: 6px; }
.face { width: 64px; height: 64px; border-radius: 4px; }
blockquote { margin: 6px 0 0; font-size: 21px; font-weight: 600; line-height: 1.35; max-width: 48ch; }
.big { gap: 10px; padding-top: 12px; }
.big h2 { font: italic 900 clamp(30px, 6vw, 48px)/.95 var(--face); font-stretch: 75%; text-transform: uppercase; }
.big p { color: var(--quiet); }
.list { margin: 0; padding: 0; list-style: none; display: grid; gap: 18px; max-width: 74ch; }
.list li { display: grid; grid-template-columns: 1fr auto; gap: 4px 16px; align-items: baseline; }
.list b { font-weight: 700; }
.list i { font-style: normal; font-size: 14px; color: var(--quiet); white-space: nowrap; }
.list p { grid-column: 1 / -1; color: var(--quiet); }
.pairs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 460px), 1fr)); gap: 32px 28px; }
.pair div { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pair span { display: grid; gap: 6px; align-content: start; }
.pair em { font-style: normal; font-size: 14px; font-weight: 700; color: var(--quiet); }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: 15.5px; }
th, td { text-align: left; padding: 8px 18px 8px 0; border-bottom: 1px solid #2b3447; vertical-align: top; }
th { color: var(--quiet); font-weight: 600; }
video:focus-visible { outline: 3px solid var(--yellow); outline-offset: 3px; }
</style>
<main>
<header><h1>${part.title}</h1><p>${part.lead}</p><p>${part.say}</p></header>
${rows.join("\n")}
</main>
`;
  fs.writeFileSync(OUT, html);
  console.log(`${OUT}: ${(html.length / 1048576).toFixed(1)} MB${missing.length ? `; not there: ${missing.join(", ")}` : ""}`);
})();
