// Dev-only: the face round's lab (src/new/dev/face-lab/) as one still page, with no dev server: the same React, the app's own Sheet and its
// compiled styles, bundled once, for a machine too short of memory to run `next dev` (as talk-lab-static.js does for the Talk round's).
//
//   node scripts/dev-test/face-lab-static.js         writes .ui-atlas/one-face/lab/{index.html,lab.js,lab.css,data.js,today/,photos/}
//   node scripts/dev-test/face-lab-static.js --try   ...and .ui-atlas/one-face/try/: the four taps, to tap through, with its files beside it
//
// Needs, on this machine only (none of it is committed): .ui-atlas/one-face/data/{mid-alex,mid-casey,mid-sam,end-alex,pre-alex}.json, the app's own
// reads of a made-up couch on Survivor 51 (tonight-round-world.js, then its stats, every-stat and games routes: in-process.js asks them with no
// server), five.json and five/ (five more shows the same way, on a copy with nothing in it past where each reader is), gibbs.json and nfl-players.json (/api/sports/league/player and /players), and today/*.png, pictures of what's live.
// Also a module: `const { build, serve } = require("./face-lab-static"); const s = await serve(); s.url; s.close()` (face-lab-shots.js uses it).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const base = path.join(root, ".ui-atlas", "one-face");
const out = path.join(base, "lab");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

/** The page to tap through: the four places the same face is tapped, and the list a tap chooses from. */
const TRY = `import { useState } from "react"; import { createRoot } from "react-dom/client"; import { FaceLab, TAPS } from "@/new/dev/face-lab/lab"; import { shows } from "@/new/dev/face-lab/world";
  const S51 = [...Object.entries(TAPS).map(([k, t]) => [k, t.says, { tap: k, shut: "1" }]), ["faces", "Picking", { pick: "faces" }]];
  const SHOWS = [["s51", "Survivor", S51], ...shows().map((s) => [s.key, s.show.replace("The ", ""), [["all", "Its faces", { show: s.key }], ["pick", "Picking", { show: s.key, pick: "1" }]]])];
  function Bar({ says, xs, at, onAt, top }) {
    return <div className={"try-bar" + (top ? " top" : "")} role="radiogroup" aria-label={says}>{xs.map(([k, l], i) => <button key={k} type="button" role="radio" data-try={k} aria-checked={at === i} onClick={() => onAt(i)}>{l}</button>)}</div>;
  }
  function Try() {
    const [show, setShow] = useState(0);
    const [at, setAt] = useState(0);
    const rows = SHOWS[show][2];
    const [k, , q] = rows[at];
    return <><Bar top says="The show" xs={SHOWS} at={show} onAt={(i) => (setShow(i), setAt(0))} /><Bar says="Where you are" xs={rows} at={at} onAt={setAt} />
      <p className="try-say">{k === "faces" || k === "pick" ? "Tap a face to pick it. Tap its i to see who it is." : show ? "Tap a face." : "Tap Jelly."}</p><FaceLab key={show + k} q={q} /></>;
  }
  document.documentElement.classList.add("dark");
  createRoot(document.getElementById("root")).render(<Try />);`;

/** The reads, in one file the page loads first; the athlete's places in the league worked out from everybody's numbers. */
function data({ tryIt = false } = {}) {
  const at = (f) => JSON.parse(fs.readFileSync(path.join(base, "data", f), "utf8"));
  // The page to tap through is on one person, midway: it carries nobody else's season, nor how it ends.
  const five = fs.existsSync(path.join(base, "data", "five.json")) ? at("five.json") : [];
  if (tryIt) return `globalThis.__FACE=${JSON.stringify({ five, mid: at("mid-alex.json") }).replaceAll('"/photos/s51/', '"photos/')};`;
  const nfl = at("nfl-players.json");
  const him = nfl.rows.find((r) => r.id === "4429795");
  const nth = (n) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;
  const ranks = Object.fromEntries(["RATT", "RYDS", "RTD", "REC", "RECYDS", "RECTD"].map((k) => [k, nth(nfl.rows.filter((r) => (r.stats[k] ?? 0) > (him.stats[k] ?? 0)).length + 1)]));
  return `globalThis.__FACE=${JSON.stringify({ five, mid: at("mid-alex.json"), casey: at("mid-casey.json"), sam: at("mid-sam.json"), end: at("end-alex.json"), pre: at("pre-alex.json"), athlete: { name: him.name, short: him.short, number: him.number, team: "Detroit", colour: him.tag.colour, photo: "/pics/gibbs.png", games: at("gibbs.json").games, ranks } }).replaceAll('"/photos/s51/', '"photos/').replaceAll('"/pics/', '"pics/')};`;
}
/** The pictures a page needs beside it: the season's faces, the athlete's, and the screens behind. */
async function pictures(to) {
  const sharp = require("sharp");
  const names = [];
  const put = async (f, make) => (fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true }), fs.writeFileSync(path.join(to, f), await make), names.push(f));
  for (const f of fs.readdirSync(path.join(root, "public", "photos", "s51"))) await put(`photos/${f}`, sharp(path.join(root, "public", "photos", "s51", f)).resize({ width: 420, withoutEnlargement: true }).toBuffer());
  await put("pics/gibbs.png", sharp(path.join(base, "pics", "gibbs.png")).toBuffer());
  for (const f of ["tonight", "cast", "episode", "stat"]) await put(`today/${f}.png`, sharp(path.join(base, "today", `${f}.png`)).resize({ width: 780, withoutEnlargement: true }).png({ palette: true }).toBuffer());
  // The five shows' (the second round): local too.
  const five = path.join(base, "five");
  for (const k of fs.existsSync(five) ? fs.readdirSync(five) : []) for (const f of fs.readdirSync(path.join(five, k))) await put(`five/${k}/${f}`, sharp(path.join(five, k, f)).toBuffer());
  return names;
}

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
    `import { createRoot } from "react-dom/client"; import { FaceLab } from "@/new/dev/face-lab/lab";
     createRoot(document.getElementById("root")).render(<FaceLab q={Object.fromEntries(new URLSearchParams(location.search))} />);`,
    path.join(out, "lab.js"),
    "development"
  );
  const globals = path.join(root, "src", "app", "globals.css");
  const css = (await postcss([tailwind()]).process(`${read("src/app/globals.css")}\n${read("src/app/(new)/new.css")}\n${""}`, { from: globals, to: path.join(out, "lab.css") })).css;
  fs.writeFileSync(path.join(out, "lab.css"), css);
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Face lab</title>
${FONTS}<link rel="stylesheet" href="lab.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="data.js"></script><script src="lab.js"></script></body></html>`
  );
  fs.writeFileSync(path.join(out, "data.js"), data());
  await pictures(out);
  if (tryIt) await exportTry(bundle, css);
}

async function exportTry(bundle, css) {
  const to = path.join(base, "try");
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  await bundle(TRY, path.join(to, "lab.js"), "production");
  fs.writeFileSync(path.join(to, "lab.css"), css);
  const files = ["lab.js", "lab.css", "data.js", ...(await pictures(to)).filter((f) => !f.startsWith("five/") && !f.startsWith("pics/"))];
  // The five shows' photos go inside the one file, once each: a hundred files is a lot to put up.
  const said = data({ tryIt: true });
  const inside = Object.fromEntries([...new Set([...said.matchAll(/"(five\/[^"]+\.jpg)"/g)].map((m) => m[1]))].map((f) => [f, `data:image/jpeg;base64,${fs.readFileSync(path.join(base, f)).toString("base64")}`]));
  fs.writeFileSync(path.join(to, "data.js"), `${said}
(function put(o,P){for(const k in o){if(typeof o[k]==="string")o[k]=P[o[k]]??o[k];else if(o[k]&&typeof o[k]==="object")put(o[k],P)}})(globalThis.__FACE.five,${JSON.stringify(inside)});`);
  fs.writeFileSync(
    path.join(to, "index.html"),
    `<title>One Card, to Tap Through</title>
${FONTS.replace("display=block", "display=swap")}<link rel="stylesheet" href="lab.css">
<style>:root{--font-archivo:"Archivo";color-scheme:dark}body{background:#06080c;color:#f3f6fb}
.try-bar{display:flex;gap:4px;max-width:390px;margin:auto;padding:8px 6px 4px;font:700 13px Archivo,system-ui,sans-serif}
.try-bar button{flex:1;min-width:0;min-height:44px;border-radius:3px;background:#131824;color:#c3cad8;border:0;padding:0 2px;font:inherit}
.try-bar button[aria-checked=true]{background:#2f3440;color:#f3f6fb}.try-bar :focus-visible{outline:2px solid #fff;outline-offset:1px}
.try-bar.top{display:grid;grid-template-columns:repeat(3,1fr);padding-bottom:0}.try-bar.top button{min-height:44px;font-size:14px}.try-bar.top+.try-bar button{background:none;color:#a6adbb;border-radius:0}.try-bar.top+.try-bar button[aria-checked=true]{background:none;color:#f3f6fb;box-shadow:inset 0 -2px #f3f6fb}
.try-say{max-width:390px;margin:auto;padding:4px 12px 10px;font:500 15px/1.4 Archivo,system-ui,sans-serif;color:#c3cad8}</style>
<div class="nd" id="root"></div><script src="data.js"></script><script src="lab.js"></script>`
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
