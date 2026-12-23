/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page's three directions (docs/design-round/front-page-2.md), each built to run by itself: one page with its words, style and code in it, and
// its pictures and fonts beside it. Only what a page names is copied.
//
//   node scripts/front/build.js [cast couch yours] [--serve=3033]
//
// Reads src/front2/<name>/{page.html,style.css,main.js}, src/front2/kit and the pictures scripts/front/pictures.py made. Writes
// .ui-atlas/front2/site/<name>/ (index.html is what an Artifact takes, with no skeleton of its own; --serve puts one round it, as claude.ai does).
const fs = require("fs");
const http = require("http");
const path = require("path");
const zlib = require("zlib");
const esbuild = require("esbuild");

const ROOT = path.join(__dirname, "..", "..");
const SRC = path.join(ROOT, "src", "front2");
const MADE = path.join(ROOT, ".ui-atlas", "front2");
const SITE = path.join(MADE, "site");
const args = process.argv.slice(2);
const named = args.filter((a) => !a.startsWith("--"));
const NAMES = named.length ? named : ["cast", "couch", "yours"];
const port = Number((args.find((a) => a.startsWith("--serve=")) || "").slice(8));
/** (With one kind of line end, whichever this PC's git writes: what's built here and on Linux is the same.) */
const read = (...p) => fs.readFileSync(path.join(SRC, ...p), "utf8").replaceAll(String.fromCharCode(13), "");

/** Where a page's `a/...` comes from: a picture made for it, or one the app has already. */
const from = (f) => [path.join(MADE, f), path.join(ROOT, "public", "art", "faces", "animals-v1", path.basename(f)), path.join(ROOT, "src", "play", "fonts", path.basename(f))].find((p) => fs.existsSync(p));

/** A page before it's put together: its words, its code, its style and the shows it knows. (scripts/front/live.js makes the one that's handed out of it.) */
function parts(name) {
  const js = esbuild.buildSync({ entryPoints: [path.join(SRC, name, "main.js")], bundle: true, minify: !process.env.PLAIN, write: false, format: "iife", target: "es2020", loader: { ".json": "json", ".html": "text" } }).outputFiles[0].text;
  const css = esbuild.transformSync(read("kit", "kit.css") + read("kit", "pieces.css") + read(name, "style.css"), { loader: "css", minify: true }).code;
  const bits = Object.fromEntries(fs.readdirSync(path.join(SRC, "kit")).filter((f) => f.endsWith(".html")).map((f) => [f.slice(0, -5), read("kit", f)]));
  // The small print is one string each, for every page that has it (src/lib/small-print.json).
  Object.assign(bits, JSON.parse(fs.readFileSync(path.join(ROOT, "src", "lib", "small-print.json"), "utf8")));
  const fill = (s) => s.replace(/\{\{([\w-]+)\}\}/g, (_, k) => fill(bits[k] ?? `(${k})`));
  return { html: fill(read(name, "page.html")), js, css, words: JSON.stringify(JSON.parse(read("shows.json"))).replace(/</g, "\\u003c") };
}

function build(name) {
  if (!fs.existsSync(path.join(SRC, name, "page.html"))) return;
  const out = path.join(SITE, name);
  fs.mkdirSync(out, { recursive: true });
  const { html: page, js, css, words } = parts(name);
  const html = page.replace("/*shows*/", () => words).replace("/*css*/", () => css).replace("/*js*/", () => js.replace(/<\/script/g, "<\\/script"));
  const files = new Set([...html.matchAll(/\b(a\/[\w./-]+\.(?:webp|svg|woff2|jpg|json))/g)].map((m) => m[1]));
  // The couch, whose faces are put together by name.
  for (const f of ["owl", "fox", "bear", "penguin", "tiger"]) files.add(`a/${f}.svg`);
  // A cast is named by its folder: `a/cast/<season>/`.
  for (const m of html.matchAll(/a\/cast\/([\w-]+)\//g)) for (const f of fs.existsSync(path.join(MADE, "a", "cast", m[1])) ? fs.readdirSync(path.join(MADE, "a", "cast", m[1])).filter((n) => html.includes(n.slice(0, -5))) : []) files.add(`a/cast/${m[1]}/${f}`);
  // Shows, by name: what of each the page asks for.
  for (const m of html.matchAll(/data-shows="([^"]+)" data-of="([^"]+)"/g)) for (const s of m[1].split(" ")) for (const k of m[2].split(" ")) if (from(`a/${s}.${k}.webp`)) files.add(`a/${s}.${k}.webp`);
  fs.rmSync(path.join(out, "a"), { recursive: true, force: true });
  let bytes = 0;
  for (const f of files) {
    const src = from(f);
    // (One written as the PC ran out of memory is there, and empty.)
    if (!src || !fs.statSync(src).size) {
      console.log(`${name}: ${src ? "nothing in" : "no"} ${f}`);
      process.exitCode = 1;
      continue;
    }
    fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
    fs.copyFileSync(src, path.join(out, f));
    bytes += fs.statSync(src).size;
  }
  fs.writeFileSync(path.join(out, "index.html"), html);
  console.log(`${name}: ${(zlib.gzipSync(html).length / 1024).toFixed(0)} KB, and ${files.size} files of ${(bytes / 1024).toFixed(0)} KB`);
}

module.exports = { parts };
if (require.main === module) for (const n of NAMES) build(n);
if (require.main === module && port) {
  const TYPES = { html: "text/html; charset=utf-8", webp: "image/webp", svg: "image/svg+xml", woff2: "font/woff2", jpg: "image/jpeg", json: "application/json", webm: "video/webm", mp4: "video/mp4" };
  http
    .createServer((q, r) => {
      let p = decodeURIComponent(new URL(q.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(SITE, path.normalize(p));
      if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
      let body = fs.readFileSync(f);
      if (f.endsWith("index.html")) body = Buffer.from(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.5 system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${body}</body></html>`);
      const type = TYPES[f.split(".").pop()] || "application/octet-stream";
      if (/html/.test(type)) return r.writeHead(200, { "content-type": type, "content-encoding": "gzip" }).end(zlib.gzipSync(body));
      r.writeHead(200, { "content-type": type, "content-length": body.length }).end(body);
    })
    .listen(port, () => console.log(`http://localhost:${port}/ (process ${process.pid})`));
}
