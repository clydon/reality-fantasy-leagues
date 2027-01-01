// Dev-only: the salary cap somebody can play (src/new/dev/cap-play), as one page that opens by itself: no server, no database, no network. Its season is the one
// the drawing kept (src/new/dev/money-lab/season.json), its faces public/landing's, its type the app's own. Nothing it writes goes in the repo.
//
//   node scripts/dev-test/cap-play-page.js [--out=<folder>] [--from=2] [--people=3] [--fonts=<folder with archivo.woff2 and archivo-italic.woff2>]
//       (--people: how many are playing, you among them, to look at it with 2, 6 or 12; --doom=<n>: n more go home in the season's first two-person night, for a
//       night nobody's had yet: all three of yours at once.)
//       writes index.html, page.js, page.css (the type in it) and faces/*.webp. The fonts are fetched once (Google Fonts' Latin cut) where they aren't there yet.
//   `require("./cap-play-page").build({ out })` is the same, for cap-play-run.js.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const LAB = path.join(root, "src", "new", "dev", "cap-play");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const KEPT = path.join(root, ".ui-atlas", "cap-play");
const TITLE = "Salary cap, to play";
const ABOUT = "A short fantasy game on a phone: a salary cap played through a finished season of Survivor against bots. Three people for $100, each with a price tag, and you can change one each episode. What you paid comes back when you change somebody or they go home. Dark, with cast photos in one money bar as wide as they cost.";

async function fonts(to) {
  for (const [file, ital] of [["archivo.woff2", 0], ["archivo-italic.woff2", 1]]) {
    if (fs.existsSync(path.join(to, file))) continue;
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@${ital},62..125,400..900&display=block`, { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" } })).text();
    const at = css.match(/\/\* latin \*\/[^}]*url\((https:[^)]+\.woff2)\)/)?.[1];
    if (!at) throw new Error("no Latin cut of the font");
    fs.writeFileSync(path.join(to, file), Buffer.from(await (await fetch(at)).arrayBuffer()));
  }
}
/** The season it's played over. `doom`: that many more go home on the first night two do, the cheapest there are. */
function season({ from = 2, doom = 0 } = {}) {
  const s = JSON.parse(fs.readFileSync(path.join(root, "src", "new", "dev", "money-lab", "season.json"), "utf8"));
  const two = [...Array(s.episodes - 1).keys()].map((i) => i + 1).find((n) => n > from && s.cast.filter((c) => c.out === n).length > 1);
  const made = (c) => c.points.slice(0, two - 1).reduce((a, b) => a + b, 0);
  for (const c of doom ? s.cast.filter((c) => c.out > two).sort((a, b) => made(a) - made(b)).slice(0, doom) : []) c.out = two;
  return s;
}
async function build({ out, from = 2, people = 3, doom = 0, fontsAt = KEPT } = {}) {
  const esbuild = require("esbuild");
  const sharp = require("sharp");
  fs.mkdirSync(path.join(out, "faces"), { recursive: true });
  fs.mkdirSync(fontsAt, { recursive: true });
  await fonts(fontsAt);
  const kept = season({ from, doom });
  const cast = [];
  for (const c of kept.cast) {
    if (c.photo) await sharp(path.join(root, "public", c.photo)).resize(480, 480, { withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(out, "faces", `${c.id}.webp`));
    cast.push({ id: c.id, name: c.name, photo: c.photo ? `faces/${c.id}.webp` : null, out: c.out, points: c.points, why: c.why });
  }
  await esbuild.build({
    stdin: {
      contents: `import { createRoot } from "react-dom/client"; import { CapPlay } from "./page";
        createRoot(document.getElementById("root")).render(<CapPlay season={SEASON} from={FROM} people={PEOPLE} />);`,
      loader: "tsx",
      resolveDir: LAB,
    },
    bundle: true,
    minify: true,
    outfile: path.join(out, "page.js"),
    format: "iife",
    jsx: "automatic",
    alias: { "@": path.join(root, "src") },
    define: { "process.env.NODE_ENV": '"production"', SEASON: JSON.stringify({ episodes: kept.episodes, cast }), FROM: String(from), PEOPLE: String(people) },
    logLevel: "error",
  });
  // The app's own tokens and type, and only the classes this page uses.
  const src = fs.readFileSync(path.join(root, "src", "app", "globals.css"), "utf8").replace('@import "tailwindcss";', `@import "tailwindcss" source(none);\n@source "${path.relative(path.join(root, "src", "app"), LAB).replace(/\\/g, "/")}";\n@source "../new/ui/fit-line.tsx";`).replace(/@import "\.\.\/new\/sports[^;]+;/, "");
  // (The type's in the sheet itself: a frame with no address of its own may not load a font file.)
  const face = (file, style) => `@font-face{font-family:Archivo;font-style:${style};font-weight:400 900;font-stretch:62% 125%;font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(fontsAt, file)).toString("base64")}) format("woff2")}`;
  const css = await require("postcss")([require("@tailwindcss/postcss")({ optimize: { minify: true } })]).process(`${src}\n${fs.readFileSync(path.join(LAB, "page.css"), "utf8")}`, { from: path.join(root, "src", "app", "globals.css"), to: path.join(out, "page.css") });
  fs.writeFileSync(path.join(out, "page.css"), `${face("archivo.woff2", "normal")}${face("archivo-italic.woff2", "italic")}\n${css.css}`);
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
<meta charset="utf-8">
<title>${TITLE}</title>
<meta name="claude:search" content="${ABOUT}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<link rel="stylesheet" href="page.css">
</head>
<body>
<div class="nd" id="root"></div>
<script src="page.js"></script>
</body>
</html>
`
  );
  const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? size(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0);
  return { out, bytes: size(out) };
}
module.exports = { build, season };
if (require.main === module)
  build({ out: path.resolve(arg("out", path.join(KEPT, "page"))), from: Number(arg("from", "2")), people: Number(arg("people", "3")), doom: Number(arg("doom", "0")), fontsAt: path.resolve(arg("fonts", KEPT)) }).then(
    (r) => console.log(`${r.out}: ${(r.bytes / 1024 / 1024).toFixed(2)} MB`),
    (e) => {
      console.error(e);
      process.exit(1);
    }
  );
