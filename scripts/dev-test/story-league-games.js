// Dev-only: the league Games tab's story (docs/design-round/league-games-spec.md): one page of pictures at 390, today's tab beside the three ways, then the
// one picked all the way through. Its pictures are league-games-shots.js's and today's (league-looks-shots.js on friend-week-world.js's couch); its words
// and the cold readers' results are in .ui-atlas/league-games/story.json, so neither a real name nor a picture of ESPN's games is ever committed.
//   node scripts/dev-test/story-league-games.js        writes .ui-atlas/stories/league-games/{index.html,*.webp}, to publish as files
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const root = path.join(__dirname, "..", "..");
const SHOTS = path.join(root, ".ui-atlas", "league-games", "shots");
const OUT = path.join(root, ".ui-atlas", "stories", "league-games");
const story = JSON.parse(fs.readFileSync(path.join(root, ".ui-atlas", "league-games", "story.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[(.+?)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>');
const files = [];

/** A picture, kept once: 780 px wide for a 390 px phone. `crop`: [top, height] in the phone's own px. */
async function pic(name, crop) {
  const from = [path.join(SHOTS, `${name}.png`), path.join(root, ".ui-atlas", "league-games", `${name}.png`)].find((f) => fs.existsSync(f));
  if (!from) throw new Error(`no picture called ${name}`);
  const to = `${name}${crop ? `-${crop.join("-")}` : ""}.webp`;
  let img = sharp(from);
  const { width, height } = await img.metadata();
  const k = width / 390;
  if (crop) img = img.extract({ left: 0, top: Math.round(crop[0] * k), width, height: Math.min(Math.round(crop[1] * k), height - Math.round(crop[0] * k)) });
  if (!files.includes(to)) files.push(to);
  const info = await img.resize({ width: 780, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(OUT, to));
  return { to, w: 390, h: Math.round((info.height / info.width) * 390) };
}
async function shot(s) {
  const p = await pic(s.pic, s.crop);
  return `<figure class="shot">
<figcaption>${s.name ? `<b class="name">${esc(s.name)}</b>` : ""}${s.say ? `<span class="say">“${esc(s.say)}”</span>` : ""}</figcaption>
<img src="${p.to}" width="${p.w}" height="${p.h}" alt="${esc(s.alt ?? s.say ?? s.name ?? "")}"${s.eager ? "" : ' loading="lazy"'}>
${s.best ? `<p class="note"><b>Best at</b> ${rich(s.best)}</p>` : ""}${s.costs ? `<p class="note"><b>Costs</b> ${rich(s.costs)}</p>` : ""}${s.note ? `<p class="note">${rich(s.note)}</p>` : ""}
</figure>`;
}
async function part(x) {
  if (x.table) {
    const [head, ...rows] = x.table;
    return `<div class="table"><table><thead><tr>${head.map((c) => `<th scope="col">${rich(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${rich(c)}</td>` : `<th scope="row">${rich(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  if (x.row) return `<div class="row" tabindex="0" role="group" aria-label="${esc(x.label ?? "Pictures, side by side")}">${(await Promise.all(x.row.map(shot))).join("\n")}</div>`;
  if (x.list) return `<ol>${x.list.map((t) => `<li>${rich(t)}</li>`).join("")}</ol>`;
  if (x.button) return `<p><a class="button" href="${esc(x.button[1])}">${esc(x.button[0])}</a></p>`;
  if (x.h3) return `<h3>${rich(x.h3)}</h3>`;
  return `<p>${rich(x.p ?? x)}</p>`;
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const body = [];
  for (const s of story.sections) body.push(`<section>${s.title ? `<h2>${rich(s.title)}</h2>` : ""}\n${(await Promise.all(s.parts.map(part))).join("\n")}</section>`);
  fs.writeFileSync(
    path.join(OUT, "index.html"),
    `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(story.title)}</title>
<meta name="claude:search" content="${esc(story.search)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=swap">
<style>
/* One column of words, and rows of phones that slide past it. Dark only, the app's own colours. */
:root { color-scheme: dark; --ground: #06080c; --panel: #131824; --ink: #f3f6fb; --muted: #9aa4b8; --line: #212839; --yellow: #ffc531; --yellow-ink: #121018; --face: Archivo, system-ui, sans-serif; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--ground); color: var(--ink); font: 400 17px/1.5 var(--face); }
main { max-width: 760px; margin: 0 auto; padding: 40px 0 96px; }
h1, h2, h3, p, ol, .table { margin: 0; padding-inline: 20px; }
h1 { font: italic 900 46px/.95 var(--face); font-stretch: 62%; text-transform: uppercase; text-wrap: balance; word-spacing: .1em; }
h2 { font: italic 900 30px/1 var(--face); font-stretch: 62%; text-transform: uppercase; text-wrap: balance; word-spacing: .1em; }
h3 { font: 700 19px/1.3 var(--face); padding-top: 28px; }
section { padding-top: 64px; } section:first-of-type { padding-top: 0; }
section > * + * { margin-top: 16px; } h1 + p { font-size: 19px; }
p, li { max-width: 40em; } b { font-weight: 700; }
a { color: var(--ink); text-underline-offset: 3px; }
.button { display: flex; align-items: center; justify-content: center; min-height: 52px; max-width: 390px; padding: 8px 20px; border-radius: 3px; background: var(--yellow); color: var(--yellow-ink); font-weight: 700; text-decoration: none; }
ol { padding-left: 40px; } li + li { margin-top: 12px; }
.row { display: flex; gap: 20px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: 20px; padding: 8px 20px 12px; scrollbar-color: #2c3448 transparent; }
@media (min-width: 1100px) { .row { width: min(1660px, 100vw - 40px); margin-left: 50%; transform: translateX(-50%); } .row:has(> :nth-child(-n+3):last-child) { justify-content: center; } }
.shot { flex: none; width: min(390px, 86vw); margin: 0; scroll-snap-align: start; display: flex; flex-direction: column; }
.shot figcaption { min-height: 70px; display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; padding-bottom: 12px; }
.shot img { width: 100%; height: auto; display: block; border-radius: 10px; outline: 1px solid var(--line); background: var(--panel); }
.shot .note { padding: 0; margin-top: 10px; font-size: 15px; line-height: 1.45; color: var(--muted); } .shot .note b { color: var(--ink); }
.name { font: 800 13px/1 var(--face); letter-spacing: .02em; color: var(--muted); } .say { font: 700 19px/1.25 var(--face); text-wrap: balance; }
.table { overflow-x: auto; } table { border-collapse: collapse; width: 100%; min-width: 520px; font-size: 15px; line-height: 1.35; }
th, td { text-align: left; vertical-align: top; padding: 11px 12px 11px 0; border-top: 1px solid var(--line); font-variant-numeric: tabular-nums; } thead th { border-top: 0; color: var(--muted); font-weight: 600; } tbody th { font-weight: 700; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
</style>
</head>
<body>
<main>
${body.join("\n").replace("<h2>", "<h1>").replace("</h2>", "</h1>")}
</main>
</body>
</html>
`
  );
  fs.writeFileSync(path.join(OUT, "files.json"), JSON.stringify(["index.html", ...files]));
  const size = files.reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`${files.length} pictures, ${Math.round(size / 1024)} KB: ${path.relative(root, path.join(OUT, "index.html"))}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
