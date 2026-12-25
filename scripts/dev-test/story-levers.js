// Dev-only: the levers round's story (docs/design-round/replacements-shape.md) as a folder to publish as a private Artifact: index.html and its pictures. From
// levers-lab-shots.js's frames (now) and the live app's own, on a made-up couch (before: .ui-atlas/levers/before).
//
//   node scripts/dev-test/levers-lab-shots.js --build && node scripts/dev-test/story-levers.js      writes .ui-atlas/levers/story/
//
// The words are in story-levers.json beside the pictures' list below, so a caption changes without touching the page.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const base = path.join(__dirname, "..", "..", ".ui-atlas", "levers");
const OUT = path.join(base, "story");
const words = require("./story-levers.json");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
// **bold** in a caption or a paragraph.
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const made = new Set();

/** A picture at a phone's size or its whole page, into the folder; its own size in the page. */
async function picture(name) {
  const [dir, file] = name.startsWith("before/") ? [path.join(base, "before"), name.slice(7)] : name.startsWith("given/") ? [path.join(base, "given"), name.slice(6)] : [path.join(base, "shots"), name];
  const src = [`${file}.png`, `${file}.jpg`].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
  if (!src) throw new Error(`no picture ${name}`);
  const to = `${name.replace(/\//g, "-")}.webp`;
  const img = sharp(src);
  const { width, height } = await img.metadata();
  if (!made.has(to)) await img.webp({ quality: 84 }).toFile(path.join(OUT, to));
  made.add(to);
  return { to, width: Math.round((width / 824) * 412) || 412, height: Math.round(height * (412 / width)) };
}

async function figure(f) {
  const p = await picture(f.shot);
  return `<figure${f.wide ? ' class="wide"' : ""}>${f.tag ? `<span class="tag ${f.tag === "Now" ? "was" : "new"}">${esc(f.tag)}</span>` : ""}<button type="button" class="open" aria-label="See it full size"><img src="${p.to}" width="412" height="${p.height}" alt="${esc(f.alt)}" loading="lazy"></button><figcaption>${rich(f.says)}</figcaption></figure>`;
}

async function block(b) {
  if (b.row) return `<div class="row n${b.row.length}">${(await Promise.all(b.row.map(figure))).join("")}</div>`;
  if (b.numbers) return `<dl class="numbers">${b.numbers.map(([n, t]) => `<div><dt>${esc(n)}</dt><dd>${rich(t)}</dd></div>`).join("")}</dl>`;
  if (b.line) return `<p class="line">${rich(b.line)}</p>`;
  if (b.table) return `<div class="scroll"><table><thead><tr>${b.table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.table.rows.map((r) => `<tr>${r.map((c, i) => `<td${i === 1 ? ` class="v v-${esc(String(c).split(" ")[0].toLowerCase())}"` : ""}>${rich(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  if (b.push) return `<div class="push"><b>${esc(b.push[0])}</b><span>${esc(b.push[1])}</span></div>`;
  if (b.list) return `<ul class="list">${b.list.map((x) => `<li>${rich(x)}</li>`).join("")}</ul>`;
  return `<p${b.quiet ? ' class="quiet"' : ""}>${rich(b.p)}</p>`;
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
/* Prime Time, the app's own look, dark only. A column of words, the pictures side by side under them, two or three across. */
:root { --ground: #0b0e15; --plate: #1e2534; --card: #131824; --ink: #f3f6fb; --quiet: #9aa4b8; --edge: #2b3448; --new: #3fd69b; --on-new: #04130d; color-scheme: dark; --read: Archivo, "Helvetica Neue", Arial, sans-serif; }
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--ground); color: var(--ink); font: 400 17px/1.55 var(--read); padding: 40px max(16px, env(safe-area-inset-right, 0px)) 80px max(16px, env(safe-area-inset-left, 0px)); }
main { max-width: 1000px; margin: 0 auto; display: grid; gap: 72px; }
section, header { display: grid; gap: 20px; min-width: 0; }
h1, h2 { font-stretch: 75%; text-transform: uppercase; font-style: italic; font-weight: 900; line-height: .95; margin: 0; text-wrap: balance; }
h1 { font-size: clamp(42px, 10vw, 76px); }
h2 { font-size: clamp(28px, 6vw, 40px); }
p, ul { margin: 0; max-width: 64ch; }
.lead { font-size: 20px; line-height: 1.45; }
.quiet, figcaption { color: var(--quiet); }
.line { font-weight: 700; font-size: clamp(24px, 5.4vw, 36px); line-height: 1.2; text-wrap: balance; max-width: 24ch; }
.row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; align-items: start; }
.row.n1 { grid-template-columns: minmax(0, 412px); }
figure { margin: 0; min-width: 0; display: grid; gap: 8px; align-content: start; }
.open { all: unset; display: block; cursor: zoom-in; }
.open:focus-visible { outline: 3px solid var(--new); outline-offset: 3px; border-radius: 6px; }
img { display: block; width: 100%; height: auto; border-radius: 6px; outline: 1px solid var(--edge); outline-offset: -1px; background: var(--card); }
figcaption { font-size: 15px; line-height: 1.4; }
figcaption b, .quiet b { color: var(--ink); }
.tag { justify-self: start; font-stretch: 75%; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; font-size: 14px; line-height: 1.3; padding: 4px 18px 4px 9px; clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 100%, 0 100%); }
.was { background: var(--plate); }
.new { background: var(--new); color: var(--on-new); }
.numbers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 0; background: var(--edge); border-radius: 6px; overflow: hidden; }
.numbers div { background: var(--card); padding: 16px; display: flex; flex-direction: column; gap: 6px; }
.numbers dt { font-stretch: 75%; font-style: italic; font-weight: 900; font-size: 44px; line-height: 1; font-variant-numeric: tabular-nums; }
.numbers dd { margin: 0; font-size: 15px; line-height: 1.35; color: var(--quiet); }
.push { max-width: 412px; background: var(--plate); border-radius: 14px; padding: 12px 16px; display: grid; gap: 2px; font-size: 15px; line-height: 1.4; }
.push span { color: var(--quiet); }
.scroll { overflow-x: auto; min-width: 0; }
table { border-collapse: collapse; width: 100%; min-width: 620px; font-size: 15px; line-height: 1.4; }
th { text-align: left; font-weight: 600; color: var(--quiet); padding: 0 14px 8px 0; }
td { border-top: 1px solid var(--edge); padding: 12px 14px 12px 0; vertical-align: top; }
td.v { font-weight: 800; white-space: nowrap; }
td.v-keep { color: var(--new); }
td.v-drop { color: var(--quiet); }
.list { display: grid; gap: 10px; padding-left: 1.1em; }
dialog { border: 0; padding: 0; margin: auto; background: transparent; width: min(420px, 100vw); max-width: 100vw; max-height: 100dvh; overflow: auto; cursor: zoom-out; }
dialog::backdrop { background: rgba(4, 6, 10, .9); }
@media (min-width: 720px) { .row { gap: 28px 24px; } .row.n3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } .numbers { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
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
  const files = ["index.html", ...made];
  fs.writeFileSync(path.join(base, "story-files.json"), JSON.stringify(files.map((f) => ({ as: f, path: path.join(OUT, f) })), null, 1));
  console.log(`${files.length} files, ${(files.reduce((t, f) => t + fs.statSync(path.join(OUT, f)).size, 0) / 1e6).toFixed(1)} MB`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
