/* eslint-disable */
// Draws the ways in (docs/PLAN-ways-in.md): screens.jsx, beside this file, as still pictures at 390 by 780, and the page that tells them (story.html)
// with its pictures beside it, to publish. No server and none of the app's code: the app's own styles, made-up people. A one-off for this round.
//
//   node docs/design-round/ways-in/draw.js build               .ui-atlas/ways-in/{frames.html,frames.css,art,cast,faces}
//   node docs/design-round/ways-in/draw.js shots [--only=a,b]  .ui-atlas/ways-in/shots/<id>.png, and what's cut off or too wide; then page, and a look at it:
//                                                              look/ has the story at 390 and at 1280, and the screens tapped through, every door
//   node docs/design-round/ways-in/draw.js page [--to=folder]  .ui-atlas/ways-in/page/: story.html as index.html, its pictures, and the screens to tap through
//                                                              (to publish it, a folder the session may publish from: its scratch folder)
//
// The pictures of shows, a stadium and a football field come from other sessions' folders (never committed); one that isn't there is a grey box.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..", "..");
const out = path.join(root, ".ui-atlas", "ways-in");
const [cmd = "build", ...args] = process.argv.slice(2);
const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
const pageAt = (args.find((a) => a.startsWith("--to=")) || "").slice(5) || path.join(out, "page");
const FONTS = '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block">';
const HUB = "C:/Users/conor/rfl-calls/public/test-art/hub-j";
const ART = {
  "stadium.webp": [path.join(root, "public/art/generated/league/football-night-v1-wide.webp"), { width: 900 }],
  "survivor.webp": [`${HUB}/survivor-far.webp`, { width: 900 }],
  "below-deck.webp": [`${HUB}/below-deck-far.webp`, { width: 420 }],
  "challenge.webp": [`${HUB}/the-challenge-far.webp`, { width: 420 }],
  "traitors.webp": [`${HUB}/the-traitors-far.webp`, { width: 420 }],
};

async function build() {
  const esbuild = require("esbuild");
  const sharp = require("sharp");
  fs.mkdirSync(path.join(out, "art"), { recursive: true });
  fs.mkdirSync(path.join(out, "cast"), { recursive: true });
  fs.mkdirSync(path.join(out, "faces"), { recursive: true });
  const src = fs.readFileSync(path.join(__dirname, "screens.jsx"), "utf8");
  const js = path.join(out, "screens.cjs");
  await esbuild.build({ entryPoints: [path.join(__dirname, "screens.jsx")], bundle: true, platform: "node", format: "cjs", outfile: js, jsx: "automatic", external: ["react", "react/jsx-runtime", "lucide-react"], logLevel: "error" });
  delete require.cache[js];
  const { All, SCREENS, OTHERS } = require(js);
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const html = renderToStaticMarkup(React.createElement(All));
  fs.writeFileSync(path.join(out, "frames.html"), `<!doctype html><html class="dark"><head><meta charset="utf-8"><title>Ways in</title>${FONTS}<link rel="stylesheet" href="frames.css"></head><body>${html}</body></html>`);
  fs.writeFileSync(path.join(out, "screens.json"), JSON.stringify([...SCREENS, ...OTHERS].map((S) => renderToStaticMarkup(React.createElement(S)))));
  // The app's own styles, only what the screens use.
  const postcss = require("postcss");
  const tailwind = require("@tailwindcss/postcss");
  const from = path.join(root, "src", "app", "globals.css");
  const css = fs.readFileSync(from, "utf8").replace('@import "tailwindcss";', '@import "tailwindcss" source(none);\n@source "../../.ui-atlas/ways-in/frames.html";').replace('@import "tw-animate-css";', "");
  const done = await postcss([tailwind()]).process(css, { from, to: path.join(out, "frames.css") });
  fs.writeFileSync(path.join(out, "frames.css"), `:root{--font-archivo:"Archivo";--font-plex-mono:monospace}\n${done.css}`);
  for (const [, a] of src.matchAll(/ a: "([\w-]+)"/g)) fs.copyFileSync(path.join(root, "public/art/faces/animals-v1", `${a}.svg`), path.join(out, "faces", `${a}.svg`));
  for (const n of new Set([...src.matchAll(/\[("[a-z_]+"(?:, "[a-z_]+"){4})\]/g)].flatMap((m) => JSON.parse(`[${m[1]}]`)))) {
    const f = path.join(root, "public/photos/s51", `${n}.jpg`);
    if (fs.existsSync(f)) await sharp(f).resize(160, 160, { position: "top" }).webp({ quality: 80 }).toFile(path.join(out, "cast", `${n}.webp`));
  }
  for (const [to, [f, size]] of Object.entries(ART)) {
    if (fs.existsSync(f)) await sharp(f).resize({ ...size, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(out, "art", to));
    else console.log(`no picture: ${f}`);
  }
  // A real play's field, off a picture of a room as it's built (rfl-calls, night-ask at 390).
  const room = "C:/Users/conor/rfl-calls/.ui-atlas/rooms-shots/after/night-ask-390x844.png";
  if (fs.existsSync(room)) {
    const field = await sharp(room).extract({ left: 0, top: 336, width: 780, height: 272 }).png().toBuffer();
    // The player's name comes out of it (nobody real is named), and his team's mark moves over to the words.
    const mark = await sharp(field).extract({ left: 433, top: 36, width: 58, height: 34 }).png().toBuffer();
    const blank = { create: { width: 182, height: 36, channels: 3, background: { r: 10, g: 10, b: 15 } } };
    await sharp(field).composite([{ input: blank, left: 430, top: 35 }, { input: mark, left: 548, top: 36 }]).webp({ quality: 88 }).toFile(path.join(out, "art", "field.webp"));
  }
  console.log(`${SCREENS.length} screens, ${Math.round(fs.statSync(path.join(out, "frames.css")).size / 1024)} KB of styles`);
}

async function shots() {
  const { open } = require(path.join(root, "scripts/dev-test/browser"));
  const { pathToFileURL } = require("url");
  fs.mkdirSync(path.join(out, "shots"), { recursive: true });
  const b = await open({ width: 1300, height: 900 });
  try {
    await b.page.goto(pathToFileURL(path.join(out, "frames.html")).href, { waitUntil: "load" });
    await b.page.evaluate(() => document.fonts.ready);
    await b.page.waitForTimeout(600);
    const found = await b.page.evaluate(() =>
      [...document.querySelectorAll("[data-shot]")].map((s) => {
        const at = s.getBoundingClientRect();
        const bad = [];
        for (const e of s.querySelectorAll("*")) {
          const r = e.getBoundingClientRect();
          const words = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (words && r.width && (r.right > at.right + 1 || r.left < at.left - 1)) bad.push(`off the side: ${e.textContent.trim().slice(0, 40)}`);
          if (words && r.width && r.top < at.bottom && r.bottom > at.bottom + 1 && !e.closest("[class*=opacity]")) bad.push(`off the foot: ${e.textContent.trim().slice(0, 40)}`);
          if (words && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden") bad.push(`cut: ${e.textContent.trim().slice(0, 40)}`);
        }
        for (const i of s.querySelectorAll("img")) if (i.complete && !i.naturalWidth) bad.push(`no picture: ${i.getAttribute("src")}`);
        return [s.id, [...new Set(bad)]];
      })
    );
    for (const [id, bad] of found) {
      if (only.length && !only.includes(id)) continue;
      await b.page.locator(`#${id}`).screenshot({ path: path.join(out, "shots", `${id}.png`) });
      console.log(`${id}${bad.length ? `  ${bad.slice(0, 5).join(" | ")}` : ""}`);
    }
    await page();
    await look(b, pathToFileURL);
  } finally {
    await b.close();
  }
}

/** The page as it'll be read, and every door in the one to tap through opened. */
async function look(b, pathToFileURL) {
  const to = path.join(out, "look");
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  const at = (f) => pathToFileURL(path.join(pageAt, f)).href;
  const wide = async (say) => {
    const w = await b.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (w > 1) console.log(`${say}: ${w}px too wide`);
  };
  for (const width of [390, 1280]) {
    await b.page.setViewportSize({ width, height: 844 });
    await b.page.goto(at("index.html"), { waitUntil: "load" });
    await b.page.evaluate(async () => {
      for (const i of document.images) i.loading = "eager";
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    });
    await b.page.waitForTimeout(400);
    await wide(`story ${width}`);
    await b.page.screenshot({ path: path.join(to, `story-${width}.png`), fullPage: true });
    const gone = await b.page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src")));
    if (gone.length) console.log(`story ${width}: no picture ${gone.join(", ")}`);
  }
  for (const [w, h] of [[390, 660], [360, 560]]) {
    await b.page.setViewportSize({ width: w, height: h });
    await b.page.goto(at("try.html"), { waitUntil: "load" });
    await b.page.evaluate(() => document.fonts.ready);
    const walked = [];
    const walk = async (way, doors) => {
      await b.page.locator(`[data-way=${way}]`).click();
      for (const [k, d] of doors.entries()) {
        await b.page.locator(`[data-shot].on [data-go="${d}"], [data-shot].on[data-go="${d}"]`).first().click({ timeout: 4000 });
        const on = await b.page.locator("[data-shot].on").getAttribute("id");
        walked.push(on);
        if (on !== d) console.log(`try ${w}: ${d} went to ${on}`);
        await b.page.waitForTimeout(150);
        await wide(`try ${w}, ${d}`);
        await b.page.screenshot({ path: path.join(to, `try-${w}-${way}-${k + 1}-${d}.png`) });
      }
    };
    await walk("picks", ["send-on", "send-after", "link-after", "name-after-hou", "in-after-hou", "home-day1-hou", "ask-riley", "dad-seat", "home-next"]);
    await walk("party", ["party-lobby", "ask-couch", "ask-guest"]);
    console.log(`try ${w}x${h}: ${walked.length} doors`);
  }
}

/** The screens the page to tap through has (try.html): Dad's way in, sending it, and a party. */
const TRY = ["send-after", "send-on", "link-today", "link-after", "name-after", "name-after-hou", "in-after", "in-after-hou", "home-day1", "home-day1-hou", "home-today", "home-next", "ask-riley", "dad-seat", "wa-party", "party-lobby", "ask-couch", "ask-guest"];

async function page() {
  const sharp = require("sharp");
  const to = pageAt;
  // Only ever a folder this made (it has its own list of files), or a new one.
  if (fs.existsSync(to) && fs.readdirSync(to).length && !fs.existsSync(path.join(to, "files.json"))) throw new Error(`${to} has something else in it`);
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(path.join(to, "shots"), { recursive: true });
  const story = fs.readFileSync(path.join(__dirname, "story.html"), "utf8");
  const files = [];
  const keep = (at, bytes) => {
    fs.mkdirSync(path.dirname(path.join(to, at)), { recursive: true });
    fs.writeFileSync(path.join(to, at), bytes);
    files.push(at);
  };
  keep("index.html", story);
  for (const id of new Set([...story.matchAll(/shots\/([\w-]+)\.webp/g)].map((m) => m[1]))) keep(`shots/${id}.webp`, await sharp(path.join(out, "shots", `${id}.png`)).webp({ quality: 82 }).toBuffer());
  const screens = JSON.parse(fs.readFileSync(path.join(out, "screens.json"), "utf8")).filter((s) => TRY.some((id) => s.includes(`id="${id}"`)));
  const live = fs.readFileSync(path.join(__dirname, "try.html"), "utf8").replace("<!--SCREENS-->", screens.join("\n"));
  keep("try.html", live);
  keep("frames.css", (await require("esbuild").transform(fs.readFileSync(path.join(out, "frames.css"), "utf8"), { loader: "css", minify: true })).code);
  for (const f of new Set([...`${story}${live}`.matchAll(/(?:art|faces|cast)\/[\w-]+\.(?:webp|svg)/g)].map((m) => m[0]))) keep(f, fs.readFileSync(path.join(out, f)));
  fs.writeFileSync(path.join(to, "files.json"), JSON.stringify(files));
  const size = files.reduce((n, f) => n + fs.statSync(path.join(to, f)).size, 0);
  console.log(`${files.length} files, ${Math.round(size / 1024)} KB`);
}

const run = { build, shots, page }[cmd];
if (!run) throw new Error("build, shots or page");
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
