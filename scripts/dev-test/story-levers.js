// Dev-only: the levers round's story (docs/design-round/replacements-shape.md) as a folder to publish as a private Artifact: index.html and its pictures. From
// levers-lab-shots.js's frames (now) and the live app's own, on a made-up couch (before: .ui-atlas/levers/before).
//
//   node scripts/dev-test/levers-lab-shots.js --build && node scripts/dev-test/story-levers.js [--out=<folder>]      writes .ui-atlas/levers/story/
//
// The words, and which picture goes where, are in story-levers.json, so a caption changes without touching the page. A block is one of: row (pictures side by
// side: a strip to swipe on a phone; pair: two that stay side by side), numbers, line, table, quote, list, ask, p. A picture's `cut` is [top, bottom] at 412 wide.
// **bold** and [words](address) work in any of them.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const base = path.join(__dirname, "..", "..", ".ui-atlas", "levers");
const OUT = (process.argv.find((a) => a.startsWith("--out=")) || "").slice(6) || path.join(base, "story");
const words = require("./story-levers.json");
// Typed plainly in the words file, set as a page sets them: ’ and “ ”.
const esc = (s) =>
  String(s)
    .replace(/(^|[\s(\[*])"/g, "$1“")
    .replace(/"/g, "”")
    .replace(/'/g, "’")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;");
const rich = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[(.+?)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
const made = new Map();

/** A picture, whole or a cut of it, into the folder; its size at 412 wide for the page. */
async function picture(name, cut) {
  const [dir, file] = name.startsWith("before/") ? [path.join(base, "before"), name.slice(7)] : name.startsWith("given/") ? [path.join(base, "given"), name.slice(6)] : [path.join(base, "shots"), name];
  const src = [`${file}.png`, `${file}.jpg`].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
  if (!src) throw new Error(`no picture ${name}`);
  const to = `${name.replace(/\//g, "-")}${cut ? `-${cut.join("-")}` : ""}.webp`;
  if (!made.has(to)) {
    let img = sharp(src);
    const { width, height } = await img.metadata();
    const x = width / 412;
    const top = cut ? Math.round(cut[0] * x) : 0;
    const tall = cut ? Math.min(height, Math.round(cut[1] * x)) - top : height;
    if (cut) img = img.extract({ left: 0, top, width, height: tall });
    if (width > 824) img = img.resize({ width: 824 });
    await img.webp({ quality: 84 }).toFile(path.join(OUT, to));
    made.set(to, Math.round(tall / x));
  }
  return { to, height: made.get(to) };
}

async function figure(f) {
  const p = await picture(f.shot, f.cut);
  const tag = f.tag ? `<span class="tag ${f.tag === "Now" ? "was" : "new"}">${esc(f.tag)}</span>` : "";
  return `<figure>${tag}<button type="button" class="open"><img src="${p.to}" width="412" height="${p.height}" alt="${esc(f.alt)}" loading="lazy"></button><figcaption>${rich(f.says)}</figcaption></figure>`;
}

async function block(b) {
  if (b.row || b.pair) {
    const all = (await Promise.all((b.row || b.pair).map(figure))).join("");
    return b.pair ? `<div class="pair">${all}</div>` : `<div class="strip n${b.row.length}" role="group" aria-label="${esc(b.name || "Pictures")}" tabindex="0">${all}</div>`;
  }
  if (b.numbers) return `<dl class="numbers">${b.numbers.map(([n, t]) => `<div><dt>${esc(n)}</dt><dd>${rich(t)}</dd></div>`).join("")}</dl>`;
  if (b.line) return `<p class="line">${rich(b.line)}</p>`;
  if (b.quote) return `<blockquote>${rich(b.quote)}</blockquote>`;
  if (b.ask) return `<p class="ask">${rich(b.ask)}</p>`;
  if (b.table)
    return `<ul class="fate">${b.table
      .map(([was, fate, why]) => `<li><b class="was-name">${esc(was)}</b><span class="v v-${esc(fate.split(" ")[0].toLowerCase())}">${esc(fate)}</span><span class="why">${rich(why)}</span></li>`)
      .join("")}</ul>`;
  if (b.list) return `<ul class="list">${b.list.map((x) => `<li>${rich(x)}</li>`).join("")}</ul>`;
  return `<p${b.quiet ? ' class="quiet"' : ""}>${rich(b.p ?? b.quiet)}</p>`;
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const sections = [];
  for (const s of words.sections) sections.push(`<section id="${s.id}"><h2>${esc(s.title)}</h2>${(await Promise.all(s.blocks.map(block))).join("")}</section>`);
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(words.title)}</title>
<meta name="claude:search" content="${esc(words.search)}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,75..100,400..900;1,75..100,800..900&display=swap">
<style>
/* Prime Time, the app's own look, dark only. A column of words; the pictures are a strip to swipe on a phone, the next one showing, and side by side on a wider screen. */
:root { --ground: #0b0e15; --plate: #1e2534; --card: #131824; --ink: #f3f6fb; --quiet: #9aa4b8; --edge: #2b3448; --new: #3fd69b; --on-new: #04130d; --side: 16px; color-scheme: dark; --read: Archivo, "Helvetica Neue", Arial, sans-serif; }
* { box-sizing: border-box; }
html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--ground); color: var(--ink); font: 400 17px/1.5 var(--read); padding: 36px var(--side) 72px; overflow-x: clip; }
main { max-width: 1000px; margin: 0 auto; display: grid; gap: 76px; }
section, header { display: grid; gap: 20px; min-width: 0; }
h1, h2 { font-stretch: 75%; text-transform: uppercase; font-style: italic; font-weight: 900; line-height: .95; margin: 0; text-wrap: balance; }
h1 { font-size: clamp(44px, 11vw, 76px); }
h2 { font-size: clamp(30px, 7.4vw, 42px); }
p, ul, blockquote { margin: 0; max-width: 60ch; }
a { color: var(--ink); text-underline-offset: 3px; text-decoration-thickness: 2px; text-decoration-color: var(--new); }
.lead { font-size: 20px; line-height: 1.4; }
.quiet, figcaption { color: var(--quiet); }
.line { font-weight: 700; font-size: clamp(27px, 6.6vw, 40px); line-height: 1.15; text-wrap: balance; max-width: 22ch; }
.strip { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: var(--side); margin-inline: calc(var(--side) * -1); padding-inline: var(--side); padding-block-end: 6px; align-items: start; scrollbar-width: thin; scrollbar-color: var(--edge) transparent; }
@media (hover: none) { .strip { scrollbar-width: none; } .strip::-webkit-scrollbar { display: none; } }
.strip:focus-visible { outline: 2px solid var(--new); outline-offset: 4px; }
.strip figure { flex: 0 0 min(312px, 77vw); scroll-snap-align: start; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; max-width: 660px; }
figure { margin: 0; min-width: 0; display: grid; gap: 8px; align-content: start; }
.open { all: unset; display: block; cursor: zoom-in; -webkit-tap-highlight-color: transparent; }
.open:focus-visible { outline: 3px solid var(--new); outline-offset: 3px; border-radius: 6px; }
img { display: block; width: 100%; height: auto; border-radius: 6px; outline: 1px solid var(--edge); outline-offset: -1px; background: var(--card); }
figcaption { font-size: 16px; line-height: 1.4; text-wrap: pretty; }
.pair figcaption { font-size: 15px; }
figcaption b, .quiet b { color: var(--ink); }
.tag { justify-self: start; font-stretch: 75%; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; font-size: 14px; line-height: 1.3; padding: 4px 18px 4px 9px; clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 100%, 0 100%); }
.was { background: var(--plate); }
.new { background: var(--new); color: var(--on-new); }
.numbers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 0; background: var(--edge); border-radius: 6px; overflow: hidden; }
.numbers div { background: var(--card); padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 6px; }
.numbers dt { font-stretch: 75%; font-style: italic; font-weight: 900; font-size: 46px; line-height: 1; font-variant-numeric: tabular-nums; }
.numbers dd { margin: 0; font-size: 15px; line-height: 1.35; color: var(--quiet); }
.numbers dd b { color: var(--ink); }
blockquote { background: var(--card); border-radius: 6px; padding: 14px 16px; color: var(--quiet); }
.fate { list-style: none; padding: 0; max-width: 760px; display: grid; background: var(--card); border-radius: 6px; }
.fate li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 14px; padding: 12px 16px; align-items: baseline; }
.fate li + li { border-top: 1px solid var(--edge); }
.was-name { font-weight: 600; }
.why { grid-column: 1 / -1; color: var(--quiet); font-size: 15px; line-height: 1.4; }
.why b { color: var(--ink); font-weight: 600; }
.v { font-weight: 800; font-size: 15px; white-space: nowrap; }
.v-keep { color: var(--new); }
.v-drop, .v-app { color: var(--quiet); }
.ask { font-size: clamp(22px, 5.4vw, 30px); line-height: 1.25; text-wrap: balance; max-width: 30ch; }
.list { display: grid; gap: 10px; padding-left: 1.1em; }
dialog { border: 0; padding: 0; margin: auto; background: transparent; width: min(420px, 100vw); max-width: 100vw; max-height: 100dvh; overflow: auto; cursor: zoom-out; }
dialog::backdrop { background: rgba(4, 6, 10, .92); }
@media (min-width: 900px) {
  body { padding-block: 64px 96px; }
  .strip { display: grid; gap: 32px 24px; overflow: visible; margin: 0; padding: 0; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .strip.n1, .strip.n2 { grid-template-columns: repeat(2, minmax(0, 317px)); }
  .strip.n4 { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px 20px; }
  .numbers { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .pair { gap: 24px; }
  .fate li { grid-template-columns: 250px 110px minmax(0, 1fr); }
  .why { grid-column: auto; }
}
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
</style></head><body>
<main>
<header><h1>${esc(words.title)}</h1>${words.lead.map((x, i) => `<p class="${i ? "quiet" : "lead"}">${rich(x)}</p>`).join("")}</header>
${sections.join("\n")}
</main>
<dialog aria-label="Full size"></dialog>
<script>
const big = document.querySelector("dialog");
document.querySelectorAll(".open").forEach((b) => b.addEventListener("click", () => { const i = b.firstElementChild.cloneNode(); i.loading = "eager"; big.replaceChildren(i); big.showModal(); big.scrollTop = 0; }));
big.addEventListener("click", () => big.close());
</script>
</body></html>`;
  fs.writeFileSync(path.join(OUT, "index.html"), html);
  const files = ["index.html", ...made.keys()];
  fs.writeFileSync(path.join(base, "story-files.json"), JSON.stringify(files.map((f) => ({ as: f, path: path.join(OUT, f) })), null, 1));
  console.log(`${files.length} files, ${(files.reduce((t, f) => t + fs.statSync(path.join(OUT, f)).size, 0) / 1e6).toFixed(1)} MB`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
