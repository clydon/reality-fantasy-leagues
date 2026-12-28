/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page's three directions (docs/design-round/front-page-2.md), each built to run by itself: one page with its words, style and code in it, and
// its pictures and fonts beside it. Only what a page names is copied.
//
//   node scripts/front/build.js [cast couch yours try] [--serve=3033]
//        --inside     also site/<name>-inside: the same page with its pictures in it, a handful of files where there are hundreds, to publish by itself
//
// Reads src/front2/<name>/{page.html,style.css,main.js}, src/front2/kit and the pictures scripts/front/pictures.py made. Writes
// .ui-atlas/front2/site/<name>/ (index.html is what an Artifact takes, with no skeleton of its own; --serve puts one round it, as claude.ai does).
const fs = require("fs");
const http = require("http");
const path = require("path");
const zlib = require("zlib");
const esbuild = require("esbuild");
const { faceFile } = require("./faces");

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

/** One of the app's screens that a phone on the page has in it (scripts/front/screens.js), as short as it goes. */
const screen = (f) => { const m = /^a\/ph\/(\w+)\.json$/.exec(f); return m ? Buffer.from(JSON.stringify(JSON.parse(read("kit", "screens", `${m[1]}.json`)))) : null; };

/** The try-out stands on the page as it was live before the round it's for: its style goes over that one's (src/front2/try/pick.js, try/was). */
const OVER = { try: "try/was" };

/** A page before it's put together: its words, its code, its style and the shows it knows. (scripts/front/live.js makes the one that's handed out of it.)
 *  `first`: with the first screen that opens onto the lobbies (src/front2/first) in place of its own, and the rest of the page as it is under it. */
function parts(name, { first = false } = {}) {
  const js = esbuild.buildSync({ entryPoints: [path.join(SRC, first ? "first" : name, "main.js")], bundle: true, minify: !process.env.PLAIN, write: false, format: "iife", target: "es2020", loader: { ".json": "json", ".html": "text" } }).outputFiles[0].text;
  const css = esbuild.transformSync(read("kit", "kit.css") + read("kit", "pieces.css") + (OVER[name] ? read(OVER[name], "style.css") : "") + read(name, "style.css") + (first ? read("first", "style.css") : ""), { loader: "css", minify: true }).code;
  const bits = Object.fromEntries(fs.readdirSync(path.join(SRC, "kit")).filter((f) => f.endsWith(".html")).map((f) => [f.slice(0, -5), read("kit", f)]));
  // The small print is one string each, for every page that has it (src/lib/small-print.json).
  Object.assign(bits, JSON.parse(fs.readFileSync(path.join(ROOT, "src", "lib", "small-print.json"), "utf8")));
  const fill = (s) => s.replace(/\{\{([\w-]+)\}\}/g, (_, k) => fill(bits[k] ?? `(${k})`));
  return { html: fill(first ? opened(read(name, "page.html")) : read(name, "page.html")), js, css, words: JSON.stringify(JSON.parse(read("shows.json"))).replace(/</g, "\\u003c") };
}

/** That page with the other first screen: its own goes, whole, with the big name that stood behind it, and the way in along the foot of the rest is into a lobby. */
function opened(page) {
  const cut = (s, from, to, put) => {
    const [a, b] = [s.indexOf(from), s.indexOf(to, s.indexOf(from))];
    if (a < 0 || b < 0) throw new Error(`the front page's first screen isn't where it was: ${from}`);
    return s.slice(0, a) + put + s.slice(b + to.length);
  };
  let s = cut(page, '<section class="y-hero" id="hero">', "</section>", read("first", "hero.html").trim());
  s = cut(s, '<div class="heroes">', "</div></div></div></div>", '<div class="heroes"><div class="world"></div></div></div>');
  s = cut(s, "{{to", "p}}", read("first", "top.html").trim());
  s = cut(s, '<h1 class="k-sr">', "</h1>\n", "");
  return cut(s, '<a class="k-go" href="https://gameyourshow.com/start/1" data-door="start">{{start}}</a>\n  </div>\n</div>', "\n", '<a class="k-go" href="[[join-href]]" data-way="join">Join a lobby</a>\n  </div>\n</div>\n');
}

/** One that's published by itself, as a document of its own: what it is, for whoever looks for it. */
const WHOLE = {
  try: "The front page of Game Your Show for somebody who isn't signed in, to try on a phone: any TV show or sport becomes a game between friends. Letters at the foot of the screen flip five of its parts between how they are now and other ways they could be: the games, sports, the football game against bots, and playing at your own pace. Dark, big condensed lettering, posters and cast photos.",
  yours: "The front page of Game Your Show for somebody who isn't signed in, to go through on a phone: any TV show or sport becomes a game between friends. One swipe is one page of its story: any show, what scores, five kinds of game and what can be changed about them, sports, a watch party for tonight's game, playing at your own pace, watching along with the comments. Dark, big condensed lettering, posters and cast photos.",
};
const whole = (html, about) => {
  const at = html.indexOf("<script>");
  const [head, body] = [html.slice(0, at), html.slice(at)];
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head.replace("</title>", `</title>\n<meta name="claude:search" content="${about.replace(/"/g, "&quot;")}">`).trim()}
</head>
<body>
${body.trim()}
</body>
</html>
`;
};

function build(name) {
  if (!fs.existsSync(path.join(SRC, name, "page.html"))) return;
  const out = path.join(SITE, name);
  fs.mkdirSync(out, { recursive: true });
  const { html: page, js, css, words } = parts(name);
  const html = page.replace("/*shows*/", () => words).replace("/*css*/", () => css).replace("/*js*/", () => js.replace(/<\/script/g, "<\\/script"));
  const NAMED = /\b(a\/[\w./-]+\.(?:webp|svg|woff2|jpg|json))/g;
  const files = new Set([...html.matchAll(NAMED)].map((m) => m[1]));
  // And what's in a phone's own.
  for (const f of [...files]) if (screen(f)) for (const m of screen(f).toString("utf8").matchAll(NAMED)) files.add(m[1]);
  // The couch, whose faces are put together by name.
  for (const f of ["you", "maya", "dev", "riley", "sam"]) files.add(`a/face-${f}.svg`);
  // A cast is named by its folder: `a/cast/<season>/`.
  for (const m of html.matchAll(/a\/cast\/([\w-]+)\//g)) for (const f of fs.existsSync(path.join(MADE, "a", "cast", m[1])) ? fs.readdirSync(path.join(MADE, "a", "cast", m[1])).filter((n) => html.includes(n.slice(0, -5))) : []) files.add(`a/cast/${m[1]}/${f}`);
  // Shows, by name: what of each the page asks for.
  for (const m of html.matchAll(/data-shows="([^"]+)" data-of="([^"]+)"/g)) for (const s of m[1].split(" ")) for (const k of m[2].split(" ")) if (from(`a/${s}.${k}.webp`)) files.add(`a/${s}.${k}.webp`);
  fs.rmSync(path.join(out, "a"), { recursive: true, force: true });
  let bytes = 0;
  for (const f of files) {
    const drawn = faceFile(f) ?? screen(f);
    if (drawn) {
      fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
      fs.writeFileSync(path.join(out, f), drawn);
      bytes += drawn.length;
      continue;
    }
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
  fs.writeFileSync(path.join(out, "index.html"), WHOLE[name] ? whole(html, WHOLE[name]) : html);
  console.log(`${name}: ${(zlib.gzipSync(html).length / 1024).toFixed(0)} KB, and ${files.size} files of ${(bytes / 1024).toFixed(0)} KB`);
}

/** The page with its pictures in it: a few files of code that hold them, the first screens' first, each a picture's address in this phone's memory by the time
 *  the page asks for it. One that's asked for before it's here is put in its place when it comes. */
const PUT = `(() => {
  const at = {};
  const NONE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  const known = (s) => (typeof s === "string" ? s.replace(/((?:data-)?src=")?\\b(a\\/[\\w.\\/-]+\\.(?:webp|svg))/g, (_, tag, f) => (at[f] ? (tag ?? "") + at[f] : tag ? 'data-wait="' + f + '" src="' + NONE : f)) : s);
  const html = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
  Object.defineProperty(Element.prototype, "innerHTML", { ...html, set(v) { html.set.call(this, known(v)); } });
  const beside = Element.prototype.insertAdjacentHTML;
  Element.prototype.insertAdjacentHTML = function (where, v) { return beside.call(this, where, known(v)); };
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  Object.defineProperty(HTMLImageElement.prototype, "src", { ...src, set(v) {
    const f = String(v);
    if (/^a\\//.test(f) && !at[f]) return void this.setAttribute("data-wait", f);
    src.set.call(this, at[f] ?? f);
  } });
  self.pictures = (l) => {
    for (const [f, type, b] of l) {
      const raw = atob(b);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      at[f] = URL.createObjectURL(new Blob([bytes], { type }));
    }
    document.querySelectorAll("[data-wait]").forEach((x) => {
      const u = at[x.dataset.wait];
      if (!u) return;
      x.removeAttribute("data-wait");
      src.set.call(x, u);
    });
  };
})();`;
function inside(name) {
  const [from, to] = [path.join(SITE, name), path.join(SITE, `${name}-inside`)];
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  const all = fs.readdirSync(path.join(from, "a"), { recursive: true }).map((f) => `a/${f.replace(/\\/g, "/")}`).filter((f) => /\.(webp|svg)$/.test(f));
  const FIRST = /^a\/(bigbrother|amazingrace|survivor|dwts|challenge|traitors)\.(far|near)\.|\.svg$|night-football/;
  const NEXT = /\.small\.|\.(far|near|near\.s|scene)\.webp$|cast\/(bigbrother-28|amazingrace-39|dwts-35|survivor-51)\//;
  const rank = (f) => (FIRST.test(f) ? 0 : NEXT.test(f) ? 1 : 2);
  // (The page itself is shown as it goes out: who gets in is said, and friends’ rooms are shut till they’re open.)
  let page = fs.readFileSync(path.join(from, "index.html"), "utf8").replace('<html lang="en">', `<html lang="en"${name === "yours" ? ' data-signups="invites"' : ""}>`);
  const files = [0, 1, 2].map((r) => {
    const l = all.filter((f) => rank(f) === r).map((f) => [f, f.endsWith("svg") ? "image/svg+xml" : "image/webp", fs.readFileSync(path.join(from, f)).toString("base64")]);
    fs.writeFileSync(path.join(to, `pictures-${r + 1}.js`), `pictures(${JSON.stringify(l)});\n`);
    return l.length;
  });
  for (const f of ["archivo.woff2", "archivo-italic.woff2"]) fs.copyFileSync(path.join(from, "a", f), path.join(to, f));
  page = page.replace(/\ba\/(archivo[\w-]*\.woff2)/g, "$1");
  const last = page.lastIndexOf("<script>");
  page = `${page.slice(0, last)}<script>${PUT}</script>\n<script src="pictures-1.js"></script>\n${page.slice(last).replace("</body>", '<script async src="pictures-2.js"></script>\n<script async src="pictures-3.js"></script>\n</body>')}`;
  fs.writeFileSync(path.join(to, "index.html"), page);
  console.log(`${name}-inside: ${fs.readdirSync(to).map((f) => `${f} ${(fs.statSync(path.join(to, f)).size / 1024).toFixed(0)} KB`).join(", ")} (${files.join(" + ")} pictures)`);
}

module.exports = { parts, screen };
if (require.main === module) for (const n of NAMES) build(n), args.includes("--inside") && inside(n);
if (require.main === module && port) {
  const TYPES = { html: "text/html; charset=utf-8", webp: "image/webp", svg: "image/svg+xml", woff2: "font/woff2", jpg: "image/jpeg", json: "application/json", webm: "video/webm", mp4: "video/mp4" };
  http
    .createServer((q, r) => {
      let p = decodeURIComponent(new URL(q.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(SITE, path.normalize(p));
      if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
      let body = fs.readFileSync(f);
      if (f.endsWith("index.html") && !/^<!doctype/i.test(body.subarray(0, 20).toString())) body = Buffer.from(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.5 system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${body}</body></html>`);
      const type = TYPES[f.split(".").pop()] || "application/octet-stream";
      if (/html/.test(type)) return r.writeHead(200, { "content-type": type, "content-encoding": "gzip" }).end(zlib.gzipSync(body));
      r.writeHead(200, { "content-type": type, "content-length": body.length }).end(body);
    })
    .listen(port, () => console.log(`http://localhost:${port}/ (process ${process.pid})`));
}
