// Builds gameyourshow.com/play (src/play; docs/PLAN-guests.md, slice 1) as a folder of static files: one page with its styles in it, its code,
// the game that comes with it, two fonts and the animals. Nothing in it needs a server but to be handed out, by any (Caddy on the app's
// machine today: scripts/server/Caddyfile). scripts/server/build.sh runs this into the release.
// Beside it, front.html: gameyourshow.com for somebody who isn't signed in (src/front; docs/PLAN-front-door.md), of the same parts and with the
// same files, so Keep playing has nothing left to fetch. The app hands that one out (src/lib/server/front.ts), at its own address.
//
//   node scripts/play/build.js [--out=.play] [--base=/play/] [--front]     (--base: where it'll be, a slash at both ends)
//   --front: the front page too, while it's off (FRONT_PAGE, below): to look at, or for check-front.js
//   --report: what's in the code, biggest first;  --plain: its names left as they are, to find what threw
//   --rooms=<address>: where the rooms are, for a copy on this PC (http://localhost:8787); ROOMS below for the real ones
//   --site=<address>: where the app is beside it, for a copy on this PC (http://localhost:3141)
//   --fast=6: with rooms on this PC only, a live game whose breaks go by six times as fast (scripts/dev-test/watch-night.js): what the app counts in
//   minutes of a real afternoon is counted in as many of that one. What a person has to answer in is as it is
//
// party.html is the same page with the rooms open: the code first on the door, and one address more it may ask. Both are in every release, and which
// is handed out is a file on the server (scripts/server/Caddyfile, docs/RELEASE-ROOMS.md), so they're opened and shut without one.
// rooms.html is party.html again, for a room's own four letters (gameyourshow.com/KQRM), and tells a search engine to leave it alone: /play is for anybody
// to find, and somebody's private party never is. A page of its own so that it's said in the page, whatever the server in front of it says or doesn't.
//
// The calls' own code and the watch along's parts are the app's files, bundled as they are; four of them read what this page hasn't got (every
// sport, an account's face, a couch's pictures, the app's sheet), and a stand-in takes each one's place (src/play/stand-ins, src/play/sports.ts).
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const esbuild = require("esbuild");

const ROOT = path.join(__dirname, "..", "..");
const PLAY = path.join(ROOT, "src", "play");
const FRONT = path.join(ROOT, "src", "front");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.resolve(arg("out", path.join(ROOT, ".play")));
const BASE = arg("base", "/play/");
const REPORT = process.argv.includes("--report");
/** The party's rooms (rooms/). */
const ROOMS = arg("rooms", "https://room.gameyourshow.com").replace(/\/$/, "");
/** All the party's page may ask of our server (src/app/api/party): a night kept, your own games on the match-up, your couch's pictures of its teams, a GIF you're looking for, and this week's shows for the door. By its whole address, as the server's rule
 *  has it (scripts/server/Caddyfile), so it's that folder and nothing beside it. */
const OURS = `${arg("site", "https://www.gameyourshow.com").replace(/\/$/, "")}/api/party/`;
/** Whether a release has the front page (src/front2, "Yours": scripts/front/live.js; docs/RELEASE-FRONT-PAGE.md). The one switch: false, and the page from
 *  before it (/welcome/old) is what somebody signed out sees from the next release on. */
const FRONT_PAGE = true;
/** The one before this (src/front), off since 2026-12-23: only to look at, and for check-front.js. */
const WITH_FRONT = process.argv.includes("--front");
if (!/^\/([\w-]+\/)*$/.test(BASE)) throw new Error(`--base has a slash at both ends: ${BASE}`);

const FAST = Number(arg("fast", "1"));
if (FAST !== 1 && !ROOMS.startsWith("http://localhost")) throw new Error("--fast is for a night on this PC, with its own rooms");
/** The app's times that are a real game's, by the file they're in. */
const PACED = { "call-prompt.ts": ["PROMPT_GAP_MS", "AFTER_CALL_MS", "SAME_BREAK_MS"], "use-room.ts": ["EVERY_MS"] };

const at = (f) => path.join(ROOT, "src", f);
const INSTEAD = new Map([
  [at("lib/sports/index.ts"), at("play/sports.ts")],
  [at("new/ui/bars.tsx"), at("play/stand-ins/bars.tsx")],
  [at("new/ui/team-pictures.tsx"), at("play/stand-ins/team-pictures.tsx")],
  [at("new/ui/sheet.tsx"), at("play/stand-ins/sheet.tsx")],
]);
/** What those same files also read for parts of theirs this page never draws (an account's reads, the app's own navigation): nothing at all. */
const NOTHING = ["new/data.ts", "new/nav.tsx", "new/show/people-look.tsx", "new/sports/scores.tsx", "new/sports/sheets.tsx", "new/ui/parts.tsx"].map(at);
/** The stand-ins, and that none of our files does anything by being imported: what the page doesn't use isn't in it. */
const ours = {
  name: "play",
  setup(b) {
    b.onResolve({ filter: /^(\.|@\/)/ }, async (a) => {
      if (a.pluginData === "asked" || !a.importer.startsWith(path.join(ROOT, "src"))) return;
      const to = await b.resolve(a.path, { importer: a.importer, resolveDir: a.resolveDir, kind: a.kind, pluginData: "asked" });
      if (to.errors.length) return to;
      if (NOTHING.includes(to.path)) return { path: to.path, namespace: "nothing", sideEffects: false };
      const instead = INSTEAD.get(to.path);
      return { ...to, path: instead && instead !== a.importer ? instead : to.path, sideEffects: ["main.tsx", "came-from.ts"].includes(path.basename(to.path)) };
    });
    b.onLoad({ filter: /./, namespace: "nothing" }, () => ({ contents: "module.exports = {};" }));
    if (FAST !== 1)
      b.onLoad({ filter: /[\\/](call-prompt|use-room)\.ts$/ }, (a) => ({
        loader: "ts",
        contents: PACED[path.basename(a.path)].reduce((s, name) => {
          const to = s.replace(new RegExp(`(const ${name} = )([^;]+);`), (_, set, n) => `${set}(${n}) / ${name === "EVERY_MS" ? 4 : FAST};`);
          if (to === s) throw new Error(`${name} isn't in ${a.path}`);
          return to;
        }, fs.readFileSync(a.path, "utf8")),
      }));
    // Where the app's own live scores are, which a phone here never asks (src/play/espn.ts does): not even its name.
    b.onLoad({ filter: /[\\/]lib[\\/]sports[\\/]live\.ts$/ }, (a) => ({ contents: fs.readFileSync(a.path, "utf8").replace('"/api/sports/live/site"', '""'), loader: "ts" }));
  },
};
const common = {
  bundle: true,
  absWorkingDir: ROOT,
  tsconfig: path.join(ROOT, "tsconfig.json"),
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"', __BASE__: JSON.stringify(BASE) },
  plugins: [ours],
  logLevel: "warning",
  legalComments: "none",
};
const hashed = (name, buf) => name.replace(/(\.\w+)$/, `-${crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10)}$1`);
/** The picture a link to /play shows, by its contents' name, so whoever's kept an old one asks for the new. */
const LINK = path.join(PLAY, "link.jpg");
const PICTURE = hashed("party.jpg", fs.readFileSync(LINK));
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).length;

/** The app's own stylesheet, its tokens and roles, over the page's files alone; then only the rules whose classes are in the page. */
async function styles(files, js, own) {
  const postcss = require("postcss");
  const tailwind = require("@tailwindcss/postcss");
  const from = path.join(ROOT, "src", "app", "globals.css");
  const read = (f) => fs.readFileSync(f, "utf8");
  // (The table's own, which globals.css brings in for the app, and where you are in a room's game: its own there.)
  const app = `${read(from).replace(/^@import .*$/gm, "")}\n${read(path.join(ROOT, "src", "new", "sports", "midgame", "table.css"))}\n${read(path.join(ROOT, "src", "new", "watch", "watch.css"))}`;
  const sources = files.map((f) => `@source "${f.replace(/\\/g, "/")}";`).join("\n");
  const css = `@import "tailwindcss" source(none);\n${sources}\n${app}\n${read(path.join(PLAY, "motion.css"))}\n${[path.join(PLAY, "play.css"), ...own].map(read).join("\n")}`;
  const out = await postcss([tailwind({ base: ROOT, optimize: { minify: true } })]).process(css, { from });
  const root = postcss.parse(out.css);
  const has = (cls) => js.includes(cls) || /^(dark|group)/.test(cls);
  const classes = (sel) => [...sel.matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\(.)/g, "$1"));
  root.walkRules((r) => {
    if (r.parent.type === "atrule" && /keyframes$/.test(r.parent.name)) return;
    const kept = r.selectors.filter((s) => classes(s).every(has));
    if (!kept.length) r.remove();
    else if (kept.length !== r.selectors.length) r.selectors = kept;
  });
  // A few lengths of what's left are only ever read by what's gone.
  for (let pass = 0; pass < 3; pass++) {
    const text = root.toString() + js;
    root.walkAtRules(/keyframes$/, (k) => void ((text.match(new RegExp(`\\b${k.params}\\b`, "g")) ?? []).length < 2 && k.remove()));
    root.walkDecls(/^--/, (d) => void (!text.includes(`var(${d.prop}`) && !js.includes(d.prop) && d.remove()));
    root.walkAtRules("property", (p) => void (!text.includes(`var(${p.params}`) && p.remove()));
    root.walk((n) => void ((n.type === "rule" || (n.type === "atrule" && n.nodes)) && !n.nodes.length && n.remove()));
  }
  return root.toString();
}

/** What /play says of itself to a search, and to whoever's sent a link to it. Football alone, since that's all it plays (src/play/sports.ts). */
const PARTY = {
  url: "https://www.gameyourshow.com/play",
  title: "A game to play while watching football · Game Your Show",
  // With the rooms shut there's nobody to play but the bots, and it doesn't say there is.
  alone: "A free game to play while you watch NFL football. Call what happens next, against four bots. Nothing to sign up for.",
  line: "A free watch party game for NFL football. Call what happens next, against your friends or bots. Send four letters and they’re in, with nothing to sign up for.",
};
/** The same for a link to somebody's four letters, whose page is rooms.html. Our server puts what they are in its place, from the rooms (rooms/src/card.ts: which game, and its picture), for a chat
 *  that's reading it for somebody it's been sent to; not for a tap (`Sec-Fetch-User`), which has the file as it is, so nobody waits on it to play. With nothing said, late, or a server from before
 *  that rule (scripts/server/Caddyfile), it's these: written so that where they're not read they're only comments. */
const letters = (words) => ['<!--{{with (httpInclude (printf "/play/tags%s" .OriginalReq.URL.Path))}}{{printf "\\x2d\\x2d>%s<!\\x2d\\x2d" .}}{{else}}-->', ...words, "<!--{{end}}-->"];
/** What makes a page one to be found: its own address, a link's words and picture (scripts/play/link-cards.js), and what it is in a search engine's words. */
const found = (line) => [
  `<link rel="canonical" href="${PARTY.url}">`,
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="Game Your Show">',
  `<meta property="og:url" content="${PARTY.url}">`,
  '<meta property="og:title" content="Call what happens next in the football game">',
  `<meta property="og:description" content="${line}">`,
  `<meta property="og:image" content="https://www.gameyourshow.com${BASE}a/${PICTURE}">`,
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  '<meta property="og:image:alt" content="A touchdown on this drive? Seven people’s chips, four on Yes and three on No">',
  '<meta name="twitter:card" content="summary_large_image">',
  // (Data, not code: the page's rule for scripts has nothing to say about it.)
  `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "Game Your Show: the party game for football on TV", url: PARTY.url, description: line, applicationCategory: "GameApplication", operatingSystem: "Any", browserRequirements: "Requires JavaScript", isAccessibleForFree: true, isPartOf: { "@type": "WebSite", name: "Game Your Show", url: "https://www.gameyourshow.com/" } })}</script>`,
];
const ESPN_FIRST = '<link rel="preconnect" href="https://site.api.espn.com" crossorigin>';

/** What each page is, and who it may ask anything of: /play, ESPN, its own folder and two things of ours (OURS); the front page, its own folder alone. */
const PAGES = [
  {
    file: "index.html",
    dir: PLAY,
    id: "play",
    title: PARTY.title,
    line: PARTY.alone,
    head: [...found(PARTY.alone), ESPN_FIRST],
    img: "'self' data: https://a.espncdn.com https://static.klipy.com",
    connect: `https://site.api.espn.com https://site.web.api.espn.com ${OURS}`,
    without: "This page needs JavaScript to play.",
    css: [path.join(PLAY, "landing", "landing.css")],
    ahead: [],
  },
  {
    file: "party.html",
    rooms: ROOMS,
    line: PARTY.line,
    head: [...found(PARTY.line), ESPN_FIRST],
  },
  {
    file: "rooms.html",
    rooms: ROOMS,
    title: "Play · Game Your Show",
    line: "Watch the game with your friends: four letters and they're in. Call what happens next, or play on your own.",
    head: [
      '<meta name="robots" content="noindex, nofollow">',
      ...letters([
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Game Your Show">',
        '<meta property="og:title" content="Watch the game with me">',
        '<meta property="og:description" content="Call what happens next, together. The same question on every phone, at the same moment. Free, no account.">',
        `<meta property="og:image" content="https://www.gameyourshow.com${BASE}a/${PICTURE}">`,
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta name="twitter:card" content="summary_large_image">',
      ]),
      ESPN_FIRST,
    ],
  },
  {
    file: "front.html",
    dir: FRONT,
    id: "front",
    title: "Game Your Show: make a game of anything on TV",
    line: "Any show, any sport, with your friends or on your own. Call what happens next, pick who goes home, play a whole season. Free, on any phone.",
    // What a link to it shows in a text: its own first screen (scripts/play/link-picture.js).
    head: [
      '<link rel="canonical" href="https://www.gameyourshow.com/">',
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="Game Your Show">',
      '<meta property="og:url" content="https://www.gameyourshow.com/">',
      '<meta property="og:title" content="Make a game of anything on TV">',
      '<meta property="og:description" content="Any show or sport, with friends or just you. There’s a question waiting.">',
      `<meta property="og:image" content="https://www.gameyourshow.com${BASE}a/link.jpg?v=${fs.existsSync(at("app/opengraph-image.jpg")) ? hashed("v.jpg", fs.readFileSync(at("app/opengraph-image.jpg"))).slice(2, 12) : ""}">`,
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta property="og:image:alt" content="A football game two minutes from halftime, and a question: a touchdown before halftime?">',
      '<meta name="twitter:card" content="summary_large_image">',
    ],
    img: "'self' data:",
    connect: "'none'",
    without: "This page needs JavaScript to play. You can still <a href='/signin' style='color:#fff'>sign in</a>.",
    css: [path.join(FRONT, "front.css")],
    // Its question's own game: asked for with the code, not after it.
    ahead: [/^kept-game-/],
  },
].filter((p) => p.id !== "front" || WITH_FRONT);
// Playing alone's page, whole, and the rooms' address with it.
for (const p of PAGES.filter((x) => x.rooms)) Object.assign(p, { ...PAGES[0], ...p, connect: `${PAGES[0].connect} ${ROOMS} ${ROOMS.replace(/^http/, "ws")}` });

/** One page: the code it starts with, its styles, itself as it stands before any of that code has come, and the lot written down. */
async function write(page, all) {
  const entry = Object.keys(all).find((f) => all[f].entryPoint && path.join(ROOT, all[f].entryPoint) === path.join(page.dir, "main.tsx"));
  const reach = (from, kinds, seen = new Set()) => {
    if (seen.has(from)) return seen;
    seen.add(from);
    for (const x of all[from].imports) if (!x.external && kinds.includes(x.kind)) reach(x.path, kinds, seen);
    return seen;
  };
  const whole = [...reach(entry, ["import-statement", "dynamic-import"])];
  const first = [...reach(entry, ["import-statement"]), ...whole.filter((f) => page.ahead.some((a) => a.test(path.basename(f))))];
  const js = whole.map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  const used = [...new Set(whole.flatMap((f) => Object.entries(all[f].inputs).filter(([x, i]) => i.bytesInOutput > 0 && /^(src|rooms\/src)\/.*\.(tsx|js)$|^src\/front\/season\.json$/.test(x)).map(([x]) => path.join(ROOT, x))))];
  let css = await styles(used, js, page.css);

  // The fonts, by their contents' name, so a phone keeps them for good.
  const fonts = [];
  css = css.replace(/url\(["']?\.?\/?fonts\/([\w-]+\.woff2)["']?\)/g, (_, f) => {
    const buf = fs.readFileSync(path.join(PLAY, "fonts", f));
    const name = hashed(f, buf);
    if (!fonts.includes(name)) fonts.push(name);
    fs.writeFileSync(path.join(OUT, "_", name), buf);
    return `url(${BASE}_/${name})`;
  });

  // The page before anything's arrived, drawn here once.
  const ssr = path.join(OUT, `${page.file}-server.cjs`);
  await esbuild.build({ ...common, entryPoints: [path.join(page.dir, "server.tsx")], outfile: ssr, format: "cjs", platform: "node" });
  const drawn = require(ssr);
  const body = drawn.html(page.rooms ?? null);
  fs.rmSync(ssr);
  // A line of its own before the code, where a page has one (a tap that comes first): the page's rule for scripts names it by its hash.
  const line = drawn.TAPS ?? "";
  const sha = line && ` 'sha256-${crypto.createHash("sha256").update(line).digest("base64")}'`;

  const src = `${BASE}_/${path.basename(entry)}`;
  const csp = ["default-src 'none'", `script-src 'self'${sha}`, "style-src 'unsafe-inline'", "font-src 'self'", `img-src ${page.img}`, `connect-src ${page.connect}`, "base-uri 'none'", "form-action 'none'"].join("; ");
  const html = `<!doctype html>
<html lang="en" class="dark"${page.rooms ? ` data-rooms="${page.rooms}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${page.title}</title>
<meta name="description" content="${page.line}">
<meta name="theme-color" content="#06080c">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="${BASE}a/icon.png">
<link rel="apple-touch-icon" href="${BASE}a/apple-icon.png">
${first.map((f) => `<link rel="modulepreload" href="${BASE}_/${path.basename(f)}">`).join("\n")}
${fonts.map((f) => `<link rel="preload" href="${BASE}_/${f}" as="font" type="font/woff2" crossorigin>`).join("\n")}
${page.head.join("\n")}
<style>${css}</style>
</head>
<body>
<div id="${page.id}">${body}</div>
<noscript><p style="padding:16px;color:#fff;font:16px sans-serif">${page.without}</p></noscript>
${line ? `<script>${line}</script>\n` : ""}<script type="module" src="${src}"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, page.file), html);
  return { file: page.file, html, css, fonts, first, later: whole.filter((f) => !first.includes(f)) };
}

/** The front page's pictures: its night's three people at the size they're drawn (the show's own cast photos, from where the app has them; the small
 *  ones in the repo where that can't be reached), and two of our own drawn scenes (public/art/generated). Kept from one build to the next. */
async function pictures() {
  const sharp = require("sharp");
  const kept = path.join(ROOT, "node_modules", ".cache", "gys-front");
  fs.mkdirSync(kept, { recursive: true });
  for (const [id, at] of Object.entries(require("../../src/front/photos.json"))) {
    const own = path.join(kept, `${id}${path.extname(at)}`);
    if (!fs.existsSync(own)) {
      const r = await fetch(`https://image.tmdb.org/t/p/original${at}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
      if (r?.ok) fs.writeFileSync(own, Buffer.from(await r.arrayBuffer()));
      else console.log(`  ${id}: its large photo couldn't be had, so the page has the small one (build again before a release)`);
    }
    if (fs.existsSync(own)) await sharp(own).resize(512, 768, { fit: "cover", position: "top" }).jpeg({ quality: 74, mozjpeg: true }).toFile(path.join(OUT, "a", "s49", `${id}.jpg`));
  }
  for (const [from, to] of [["island-night-v1", "night-island"], ["football-night-v1", "night-football"]]) await sharp(path.join(ROOT, "public", "art", "generated", `${from}.png`)).webp({ quality: 74 }).toFile(path.join(OUT, "a", `${to}.webp`));
}

/** The door's shows (src/play/landing/acts.ts): the front page's own pictures of them, no larger than they're drawn, from where those are kept (scripts/front/live.js: the shows'
 *  own, so they aren't in the repo). */
async function showPictures() {
  const sharp = require("sharp");
  const from = path.join(process.env.FRONT_PICTURES || path.join(require("os").homedir(), ".gys", "front-page"), "a");
  const to = path.join(OUT, "a", "tv");
  fs.mkdirSync(to, { recursive: true });
  for (const k of ["survivor", "challenge", "bigbrother", "traitors"]) {
    await sharp(path.join(from, `${k}.near.s.webp`)).resize({ height: 520 }).webp({ quality: 74 }).toFile(path.join(to, `${k}-near.webp`));
    await sharp(path.join(from, `${k}.far.webp`)).resize({ height: 460 }).webp({ quality: 62 }).toFile(path.join(to, `${k}-far.webp`));
  }
  // What's coming up, under the games: any of the front page's own list may be (src/lib/server/party-shows.ts), so each has its poster here. A phone asks for the six it's shown.
  for (const { key, art } of require("../../src/front2/shows.json").shows) if (art?.poster) await sharp(path.join(from, "..", art.poster)).resize({ width: 170 }).webp({ quality: 66 }).toFile(path.join(to, `${key}-poster.webp`));
  // And what's in the phones there (scripts/front/screens.js door-<what>, then scripts/front/live.js pack-door), each held to its list.
  fs.mkdirSync(path.join(OUT, "a", "ph"), { recursive: true });
  for (const [f, buf] of require("../front/live").doorFiles()) fs.writeFileSync(path.join(OUT, f), buf);
}

/** Nothing else of the app's is asked for from here, so nothing here may know how: no other route of ours by name, and no file of the server's or an account's. */
function locked(meta, out) {
  const wrong = [];
  const dirs = fs.readdirSync(at("app/api"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  for (const f of fs.readdirSync(path.join(out, "_")).filter((x) => x.endsWith(".js"))) {
    const js = fs.readFileSync(path.join(out, "_", f), "utf8");
    for (const m of js.matchAll(/["'`]\/?api\/([\w-]*)/g)) if (m[1] !== "party") wrong.push(`${f} names ${m[0].slice(1)}`);
    for (const d of dirs) if (d !== "party" && js.includes(`/api/${d}`)) wrong.push(`${f} names /api/${d}`);
  }
  for (const f of Object.keys(meta.inputs)) if (/^src\/(app\/|lib\/(server|auth|db)\b|proxy)|^db\/|better-auth/.test(f)) wrong.push(`${f} is in it`);
  if (wrong.length) throw new Error(`the page can't have the app's own routes in it:\n  ${[...new Set(wrong)].join("\n  ")}`);
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, "_"), { recursive: true });
  // Which games have numbers behind them (scripts/play/numbers.js writes the rest): none, till it's been.
  fs.writeFileSync(path.join(OUT, "_", "n-all.js"), "export default [];\n");
  const code = await esbuild.build({ ...common, entryPoints: Object.fromEntries(PAGES.map((p) => [p.id, path.join(p.dir, "main.tsx")])), outdir: path.join(OUT, "_"), format: "esm", splitting: true, minify: !process.argv.includes("--plain"), target: ["es2021", "safari16.4"], entryNames: "[name]-[hash]", chunkNames: "[name]-[hash]", metafile: true, publicPath: `${BASE}_/` });
  const all = code.metafile.outputs;
  locked(code.metafile, OUT);

  const faces = path.join(ROOT, "public", "art", "faces", "animals-v1");
  fs.cpSync(faces, path.join(OUT, "a"), { recursive: true });
  if (WITH_FRONT) {
    // The cast the landing has always shown (public/landing): the front page's one night of a show.
    fs.cpSync(path.join(ROOT, "public", "landing", "survivor-49"), path.join(OUT, "a", "s49"), { recursive: true });
    await pictures();
    if (fs.existsSync(at("app/opengraph-image.jpg"))) fs.copyFileSync(at("app/opengraph-image.jpg"), path.join(OUT, "a", "link.jpg"));
  }
  await showPictures();
  fs.copyFileSync(LINK, path.join(OUT, "a", PICTURE));
  fs.copyFileSync(at("app/icon1.png"), path.join(OUT, "a", "icon.png"));
  fs.copyFileSync(at("app/apple-icon.png"), path.join(OUT, "a", "apple-icon.png"));

  const made = [];
  for (const page of PAGES) made.push(await write(page, all));

  if (FRONT_PAGE && !WITH_FRONT) {
    const { html, files, bytes } = require("../front/live").build({ out: OUT, base: BASE });
    console.log(`${path.relative(process.cwd(), OUT) || "."}/front.html: the page ${kb(gz(html))} compressed, and ${files} pictures of ${(bytes / 1048576).toFixed(1)} MB (a phone asks for the ones it comes to)`);
  }
  const size = (f) => gz(fs.readFileSync(path.join(ROOT, f)));
  const sum = (xs) => xs.reduce((n, x) => n + x, 0);
  for (const m of made) console.log(`${path.relative(process.cwd(), OUT) || "."}/${m.file}: the page ${kb(gz(m.html))} (its styles ${kb(gz(m.css))}), its code ${kb(sum(m.first.map(size)))}, fonts ${kb(sum(m.fonts.map((f) => fs.statSync(path.join(OUT, "_", f)).size)))}, compressed; later: ${m.later.map((f) => `${path.basename(f)} ${kb(size(f))}`).join(", ") || "nothing"}`);
  if (REPORT) {
    const by = {};
    const whose = (f) => f.replace(/^node_modules\/((@[^/]+\/)?[^/]+)\/.*/, "$1");
    for (const f of new Set(made.flatMap((m) => m.first))) for (const [x, i] of Object.entries(all[f].inputs)) by[whose(x)] = (by[whose(x)] ?? 0) + i.bytesInOutput;
    for (const [f, n] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(`  ${kb(n).padStart(10)}  ${f}`);
  }
})().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
