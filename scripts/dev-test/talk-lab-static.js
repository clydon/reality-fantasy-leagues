// Dev-only: the talk round's lab (src/new/dev/talk-lab/) as one still page, with no dev server: the same React and the app's own compiled
// styles, bundled once, for a machine too short of memory to run `next dev` (as scoring-lab-static.js does for the Scoring round's).
//
//   node scripts/dev-test/talk-lab-static.js         writes .ui-atlas/talk/lab/{index.html,lab.js,lab.css}
//   node scripts/dev-test/talk-lab-static.js --try   ...and .ui-atlas/talk/try/: a page of its own to tap through (a switch for the way and
//                                                    the night), its pictures beside it, to publish
//
// Also a module: `const { build, serve } = require("./talk-lab-static"); const s = await serve(); s.url; s.close()` answers the page, its
// files and public/ on a port of its own (talk-lab-shots.js uses it). Its pictures: public/photos, and the hub round's local ones
// (public/test-art, never committed).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const base = path.join(root, ".ui-atlas", "talk");
const out = path.join(base, "lab");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

/** The page to tap through: the lab under a bar that says which way and which night. Everything in it works as it would. */
const TRY = `import { useState } from "react"; import { createRoot } from "react-dom/client"; import { TalkLab } from "@/new/dev/talk-lab/lab";
  const WAYS = [["a", "Each show"], ["b", "The episode"], ["c", "One chat"]];
  const NIGHTS = [
    ["few", "A quiet night, four lines"], ["caught", "Three of you, and Casey caught up"], ["twelve", "Twelve on the finale"], ["behind", "You're Casey, a day behind"],
    ["push", "Casey answers you"], ["live", "Watching it live"], ["later", "Watching it a day later"], ["off", "Live, with no signal"], ["sport", "A game day"], ["empty", "Nobody's said a word"], ["home", "Home"], ["tonight", "The show's Tonight"],
  ];
  const at = (way, n) => {
    const view = way === "b" ? "episode" : "chat";
    return { way, ...({
      few: { view, case: "few" }, caught: { view, case: "caught" }, twelve: { view, case: "twelve" }, behind: { view, case: "behind" },
      push: { view: "push", case: "caught" }, live: { view: "live", at: "1:21:40" }, later: { view: "later", case: "behind", at: "1:21:50" }, off: { view: "live", at: "1:22:20", off: "1" },
      sport: { view, case: "sport", ...(way === "c" ? {} : { night: "p15" }) }, empty: { view, case: "empty", ...(way === "c" ? { show: "challenge" } : {}) }, home: { view: "home", case: "caught" }, tonight: { view: "between", case: "caught" },
    })[n] };
  };
  function Try() {
    const [way, setWay] = useState("c"); const [n, setN] = useState("few");
    return <><div className="try-bar"><div role="radiogroup" aria-label="Where the talk lives">{WAYS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={way === k} onClick={() => setWay(k)}>{l}</button>)}</div>
      <select id="night" aria-label="Which night" value={n} onChange={(e) => setN(e.target.value)}>{NIGHTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <TalkLab key={way + n} q={at(way, n)} /></>;
  }
  document.documentElement.classList.add("dark");
  createRoot(document.getElementById("root")).render(<Try />);`;

const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block">';

async function build({ tryIt = false } = {}) {
  const esbuild = require("esbuild");
  const postcss = require("postcss");
  const tailwind = require("@tailwindcss/postcss");
  fs.mkdirSync(out, { recursive: true });
  const stub = {
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /^next\/(navigation|link|image|font.*)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
        contents: `const React = require("react"); const n = () => {}; module.exports = { __esModule: true, default: (p) => React.createElement("a", p), useRouter: () => ({ push: n, replace: n, back: n, prefetch: n }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(), useParams: () => ({}), redirect: n, notFound: n };`,
        resolveDir: root,
      }));
      b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: "nocss" }));
      b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
    },
  };
  const bundle = (contents, outfile, mode) =>
    esbuild.build({
      stdin: { contents, loader: "tsx", resolveDir: root },
      bundle: true,
      outfile,
      format: "iife",
      jsx: "automatic",
      alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
      define: { "process.env.NODE_ENV": `"${mode}"`, "process.env": "{}" },
      minify: mode === "production",
      loader: { ".js": "jsx" },
      plugins: [stub],
      logLevel: "error",
    });
  await bundle(
    `import { createRoot } from "react-dom/client"; import { TalkLab } from "@/new/dev/talk-lab/lab";
     createRoot(document.getElementById("root")).render(<TalkLab q={Object.fromEntries(new URLSearchParams(location.search))} />);`,
    path.join(out, "lab.js"),
    "development"
  );
  const globals = path.join(root, "src", "app", "globals.css");
  const css = (await postcss([tailwind()]).process(`${read("src/app/globals.css")}\n${read("src/app/(new)/new.css")}\n${read("src/new/dev/talk-lab/talk.css")}`, { from: globals, to: path.join(out, "lab.css") })).css;
  fs.writeFileSync(path.join(out, "lab.css"), css);
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Talk lab</title>
${FONTS}<link rel="stylesheet" href="lab.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="lab.js"></script></body></html>`
  );
  if (tryIt) await exportTry(bundle, css);
}

async function exportTry(bundle, css) {
  const to = path.join(base, "try");
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  await bundle(TRY, path.join(to, "lab.js"), "production");
  let js = fs.readFileSync(path.join(to, "lab.js"), "utf8");
  const files = ["lab.js", "lab.css"];
  const keep = (at, bytes) => {
    fs.mkdirSync(path.dirname(path.join(to, at)), { recursive: true });
    fs.writeFileSync(path.join(to, at), bytes);
    if (!files.includes(at)) files.push(at);
  };
  // Its pictures go with it, a published page loads nothing from outside: the cast's, the people's, the shows' made small, and the GIFs.
  const world = read("src/new/dev/talk-lab/world.ts");
  for (const [, f] of world.matchAll(/P\("\w+", "([\w-]+)"/g)) keep(`faces/${f}.svg`, fs.readFileSync(path.join(root, "public", "art", "faces", "animals-v1", `${f}.svg`)));
  js = js.replaceAll("/art/faces/animals-v1/", "faces/");
  for (const [, n] of world.matchAll(/face\("(\w+)"\)/g)) keep(`cast/${n}.jpg`, fs.readFileSync(path.join(root, "public", "photos", "s51", `${n}.jpg`)));
  js = js.replaceAll("/photos/s51/", "cast/");
  const sharp = require("sharp");
  for (const [, n, ext] of world.matchAll(/\$\{ART\}\/([\w-]+)\.(jpg|png)/g))
    keep(`art/${n}.${ext}`, await sharp(path.join(root, "public", "test-art", "hub-r3", `${n}.${ext}`)).resize({ width: /back/.test(n) ? 900 : 200, withoutEnlargement: true }).toBuffer());
  js = js.replaceAll("/test-art/hub-r3", "art");
  for (const id of new Set([...world.matchAll(/G\("(\w+)"\)/g)].map((m) => m[1]))) {
    const r = await fetch(`https://media.giphy.com/media/${id}/200w.gif`).catch(() => null);
    if (r?.ok) keep(`gif/${id}.gif`, Buffer.from(await r.arrayBuffer()));
    else console.log(`no GIF ${id}`);
  }
  js = js.replaceAll("https://media.giphy.com/media/", "gif/").replaceAll("/200w.gif", ".gif");
  fs.writeFileSync(path.join(to, "lab.js"), js);
  fs.writeFileSync(path.join(to, "lab.css"), css);
  fs.writeFileSync(
    path.join(to, "index.html"),
    `<title>Talk, to Tap Through</title>
${FONTS.replace("display=block", "display=swap")}<link rel="stylesheet" href="lab.css">
<style>:root{--font-archivo:"Archivo";--tl-top:98px;color-scheme:dark}body{background:#06080c;color:#f3f6fb}
.try-bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:40;display:grid;gap:6px;height:98px;box-sizing:border-box;padding:7px 10px;background:#080a10;border-bottom:1px solid #212839;font:700 13px Archivo,system-ui,sans-serif}
.try-bar>div{display:flex;gap:6px}.try-bar button,.try-bar select{flex:1;min-width:0;height:39px;border-radius:3px;background:#131824;color:#c3cad8;font:inherit;border:0;padding:0 8px}
.try-bar button[aria-checked=true]{background:#2f3440;color:#f3f6fb;box-shadow:inset 0 2px 0 #f3f6fb}.try-bar :focus-visible{outline:2px solid #fff;outline-offset:1px}</style>
<div class="nd" id="root"></div><script src="lab.js"></script>`
  );
  fs.writeFileSync(path.join(to, "files.json"), JSON.stringify(files));
  console.log(`try: ${files.length} files`);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png", ".gif": "image/gif" };
function serve(port = 0, from = out) {
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    const pub = path.join(root, "public");
    const file = [path.join(from, p === "/" ? "index.html" : p), path.join(pub, p)].find((f) => (f.startsWith(from) || f.startsWith(pub)) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) return r.writeHead(404).end();
    // The page to publish has no head of its own: it's given the one it'll have there.
    if (file === path.join(from, "index.html") && !/^<!doctype/i.test(fs.readFileSync(file, "utf8").slice(0, 20)))
      return r.writeHead(200, { "content-type": "text/html" }).end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>body{margin:0}</style>${fs.readFileSync(file, "utf8")}`);
    r.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(r);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((d) => (server.closeAllConnections(), server.close(d))) })));
}
module.exports = { build, serve, TRY_DIR: path.join(base, "try") };
if (require.main === module)
  build({ tryIt: process.argv.includes("--try") }).then(
    () => console.log(`built ${path.relative(root, out)}`),
    (e) => {
      console.log(e.message);
      process.exit(1);
    }
  );
