/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page as gameyourshow.com hands it out: one file, front.html, and its pictures beside gameyourshow.com/play's (scripts/play/build.js calls this
// while FRONT_PAGE is on; src/lib/server/front.ts hands it out and says who gets in). It asks our server for nothing but itself.
//
// Its pictures are the shows' own (TMDB, TVmaze, the networks), and the repo's public, so they aren't in it: they're in a folder on the PC that builds
// releases (~/.gys/front-page, FRONT_PICTURES to say another), and src/front2/pictures.json has each one's name and what's in it. A build with one missing or
// changed stops, rather than go out with a hole. Each release carries its own, so a rollback has the ones it was made with.
//
//   node scripts/front/live.js pack        the page's pictures as they're made now (scripts/front/build.js yours, link.js) into that folder, and the list
//   node scripts/front/live.js pack-screens  only what's in its phones (scripts/front/screens.js party, couch), the rest of the list as it was: no build of the page needed
//   node scripts/front/live.js pack-door   the same for what's in the phones on the door of /play (scripts/front/screens.js door-<what>): src/play/landing/pictures.json is its list
//   node scripts/front/live.js check       whether the folder has every one on both lists
const crypto = require("crypto");
const { faceFile } = require("./faces");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const LIST = path.join(ROOT, "src", "front2", "pictures.json");
/** The door of /play's own (src/play/landing/screens names them): in the same folder, on a list of its own. */
const DOOR = path.join(ROOT, "src", "play", "landing");
const STORE = process.env.FRONT_PICTURES || path.join(os.homedir(), ".gys", "front-page");
const sum = (buf) => crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
/** The app's own, in the repo: the lettering. */
const ours = (f) => [path.join(ROOT, "src", "play", "fonts", path.basename(f))].find((p) => fs.existsSync(p));

const SAYS = {
  title: "Game Your Show: turn any show into a game",
  // In the words somebody looks for it by ("survivor fantasy league"), and short enough that a search shows all of it.
  line: "Like a fantasy league, for any show: Survivor, Love Island, even sports. Guess what happens and see which friend was right, whenever you watch. Free.",
  shared: "Turn any show into a game",
  sharedLine: "Guess what happens. See which friend was right. Any show, any sport, whenever you watch.",
};
/** The one that opens onto the lobbies says what it is: somewhere to walk into. */
const SAYS_LOBBIES = {
  title: "Game Your Show: turn any show into a game",
  line: "Play along with the show you're watching: Survivor, Below Deck, Love Island, even football. Join a lobby or make one for friends, live or at your own pace, with no spoilers. Free.",
  shared: "Turn any show into a game",
  sharedLine: "Live, or at your own pace. No spoilers. Free, with no account needed to join.",
};

/** Every picture the page asks for, from the store, or why not. */
function stored(list = JSON.parse(fs.readFileSync(LIST, "utf8")).files) {
  const wrong = [];
  const files = Object.entries(list).map(([f, is]) => {
    const at = path.join(STORE, f);
    if (!fs.existsSync(at)) return wrong.push(`${f} isn't there`), null;
    const buf = fs.readFileSync(at);
    if (sum(buf) !== is) wrong.push(`${f} isn't the one on the list`);
    return [f, buf];
  });
  if (wrong.length) throw new Error(`The front page's pictures (${STORE}): ${wrong.slice(0, 5).join("; ")}${wrong.length > 5 ? `, and ${wrong.length - 5} more` : ""}. node scripts/front/live.js pack, on the PC that made them; or FRONT_PAGE off in scripts/play/build.js.`);
  return files;
}

/** What's in the phones on /play's door, by name: just made, if this folder's made them, else from the store. */
function doorFiles() {
  const list = JSON.parse(fs.readFileSync(path.join(DOOR, "pictures.json"), "utf8")).files;
  const kept = Object.entries(list).map(([f, is]) => [f, is, path.join(STORE, f)]);
  const wrong = kept.filter(([, is, at]) => !fs.existsSync(at) || sum(fs.readFileSync(at)) !== is);
  if (wrong.length) throw new Error(`The pictures in /play's phones (${STORE}): ${wrong.slice(0, 5).map(([f]) => f).join(", ")} ${wrong.length > 1 ? "aren't" : "isn't"} there as on the list. node scripts/front/live.js pack-door, on the PC that made them.`);
  const asked = doorAsks().filter((f) => !list[f]);
  if (asked.length) throw new Error(`/play's phones ask for ${asked.slice(0, 5).join(", ")}, which nobody's packed: node scripts/front/live.js pack-door`);
  return kept.map(([f, , at]) => [f, fs.readFileSync(at)]);
}
const doorAsks = () => [...new Set(fs.readdirSync(path.join(DOOR, "screens")).flatMap((f) => [...fs.readFileSync(path.join(DOOR, "screens", f), "utf8").matchAll(/\ba\/ph\/[\w-]+\.\w+/g)].map((m) => m[0])))].sort();

/** Writes front.html into `out` and its files under `out`/_/, named by what's in them. */
function build({ out, base }) {
  const { parts, screen } = require("./build");
  const files = stored();
  // Two of them, of the same pictures: today's, and the one that opens onto the lobbies (src/front2/first), which is gameyourshow.com (src/lib/server/front.ts). The first stands beside it, to go back to (docs/RELEASE-LOBBIES.md).
  const both = [["front.html", parts("yours")], ["lobbies.html", parts("yours", { first: true })]];
  const [page, js, css] = ["html", "js", "css"].map((k) => both.map(([, p]) => p[k]).join("\n"));
  const named = new Set([...files.map(([f]) => f), ...[...`${page}${js}${css}`.matchAll(/["'`(](a\/[\w./-]+\.(?:svg|woff2))/g)].map((m) => m[1]), ...["you", "maya", "dev", "riley", "sam"].map((x) => `a/face-${x}.svg`)]);
  // What's in the phones: the app's screens, each a file that's asked for once the first screen's up (src/front2/kit/phone.js), and whoever's in them.
  for (const [, f] of js.matchAll(/["'`](a\/ph\/\w+\.json)["'`]/g)) {
    named.add(f);
    for (const [, x] of screen(f).toString("utf8").matchAll(/\b(a\/[\w./-]+\.(?:svg|webp))/g)) named.add(x);
  }
  const all = [...named].map((f) => files.find((x) => x[0] === f) ?? [f, screen(f) ?? faceFile(f) ?? fs.readFileSync(ours(f) ?? (() => { throw new Error(`The front page asks for ${f}, which nobody has`); })())]);
  // One folder for the lot, named by all of it: a phone keeps it for good, and a new page never finds an old picture.
  const at = `${base}_/front-${sum(Buffer.concat(all.flatMap(([f, b]) => [Buffer.from(f), Buffer.from(sum(b))])))}/`;
  const dir = path.join(out, at.slice(base.length));
  for (const [f, buf] of all) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), buf);
  }
  const [one] = both.map(([file, p]) => written(file, p, { out, base, at }));
  return { html: one, files: all.length, bytes: all.reduce((n, [, b]) => n + b.length, 0), at };
}
/** One of them, put together and written down. */
function written(file, { html: page, js, css, words }, { out, base, at }) {
  const lobbies = file === "lobbies.html";
  const says = lobbies ? SAYS_LOBBIES : SAYS;
  const placed = (s) => s.replace(/(["'`]|url\()a\/(?=[\w$])/g, `$1${at}a/`).replace(/https:\/\/gameyourshow\.com\//g, "/");
  const code = placed(js).replace(/<\/script/g, "<\\/script");
  const list = placed(words);
  const body = placed(page).replace('data-files="a/"', `data-files="${at}"`).replace(/^<title>.*<\/title>\n/, "").replace(/<style>\/\*css\*\/<\/style>\n/, "");
  const [head, main] = [body.slice(0, body.indexOf("<noscript>")), body.slice(body.indexOf("<noscript>"))];
  const csp = ["default-src 'none'", `script-src 'sha256-${crypto.createHash("sha256").update(code).digest("base64")}'`, "style-src 'unsafe-inline'", "font-src 'self'", `img-src 'self' data:${lobbies ? " https://image.tmdb.org" : ""}`, "connect-src 'self' https://site.api.espn.com https://site.web.api.espn.com", "base-uri 'none'", "form-action 'none'"].join("; ");
  const e = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  // Whose site it is, for a search engine: the name it's listed under, and its mark. Nothing in it that isn't on the page. (Data, not code: the rule for scripts
  // above has nothing to say about it.)
  const home = "https://www.gameyourshow.com/";
  const who = JSON.stringify({ "@context": "https://schema.org", "@graph": [{ "@type": "WebSite", "@id": `${home}#site`, name: "Game Your Show", url: home, publisher: { "@id": `${home}#us` } }, { "@type": "Organization", "@id": `${home}#us`, name: "Game Your Show", url: home, logo: `https://www.gameyourshow.com${base}a/apple-icon.png` }] });
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${says.title}</title>
<meta name="description" content="${e(says.line)}">
<meta name="theme-color" content="#07080d">
<link rel="icon" href="${base}a/icon.png">
<link rel="apple-touch-icon" href="${base}a/apple-icon.png">
<link rel="canonical" href="https://www.gameyourshow.com/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Game Your Show">
<meta property="og:url" content="https://www.gameyourshow.com/">
<meta property="og:title" content="${e(says.shared)}">
<meta property="og:description" content="${e(says.sharedLine)}">
<meta property="og:image" content="https://www.gameyourshow.com${at}a/link.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Turn any show into a game, beside posters of a dozen shows and two sides' letters">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${who}</script>
${head.trim()}
<style>${placed(css)}</style>
${main.slice(0, main.indexOf("</noscript>") + 11)}
</head>
<body>
${main.slice(main.indexOf("</noscript>") + 11).trim().replace("/*shows*/", () => list).replace("/*js*/", () => code)}
</body>
</html>
`;
  fs.writeFileSync(path.join(out, file), html);
  return html;
}
module.exports = { build, stored, doorFiles, SAYS };

if (require.main === module) {
  const what = process.argv[2];
  if (what === "pack") {
    const made = path.join(ROOT, ".ui-atlas", "front2", "site", "yours", "a");
    const link = path.join(ROOT, ".ui-atlas", "front2", "link.jpg");
    if (!fs.existsSync(link)) throw new Error("no link.jpg: node scripts/front/link.js");
    const list = {};
    const put = (f, buf) => {
      fs.mkdirSync(path.dirname(path.join(STORE, f)), { recursive: true });
      fs.writeFileSync(path.join(STORE, f), buf);
      list[f] = sum(buf);
    };
    for (const f of fs.readdirSync(made, { recursive: true }).map((x) => `a/${x.replace(/\\/g, "/")}`).filter((x) => /\.webp$/.test(x)).sort()) put(f, fs.readFileSync(path.join(made, f.slice(2))));
    put("a/link.jpg", fs.readFileSync(link));
    // What an older list had and this one hasn't stays in the folder: a release being made from an older commit still finds it, unless it's another picture now.
    fs.writeFileSync(LIST, `${JSON.stringify({ files: list }, null, 0).replace(/","/g, '",\n"')}\n`);
    console.log(`${Object.keys(list).length} pictures in ${STORE}`);
  } else if (what === "pack-screens") {
    const list = JSON.parse(fs.readFileSync(LIST, "utf8")).files;
    const dir = path.join(ROOT, "src", "front2", "kit", "screens");
    const asks = new Set(["a/ph/tv.webp", ...fs.readdirSync(dir).flatMap((f) => [...fs.readFileSync(path.join(dir, f), "utf8").matchAll(/\ba\/ph\/[\w-]+\.webp/g)].map((m) => m[0]))]);
    for (const f of Object.keys(list)) if (/^a\/ph\//.test(f) && !asks.has(f)) delete list[f];
    for (const f of asks) {
      const [made, had] = [path.join(ROOT, ".ui-atlas", "front2", f), path.join(STORE, f)];
      if (fs.existsSync(made)) fs.mkdirSync(path.dirname(had), { recursive: true }), fs.copyFileSync(made, had);
      list[f] = sum(fs.readFileSync(had));
    }
    fs.writeFileSync(LIST, `${JSON.stringify({ files: Object.fromEntries(Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1))) }, null, 0).replace(/","/g, '",\n"')}\n`);
    console.log(`${asks.size} pictures of its phones in ${STORE}, ${Object.keys(list).length} in all`);
  } else if (what === "pack-door") {
    const list = {};
    for (const f of doorAsks()) {
      const [made, had] = [path.join(ROOT, ".ui-atlas", "front2", f), path.join(STORE, f)];
      if (fs.existsSync(made)) fs.mkdirSync(path.dirname(had), { recursive: true }), fs.copyFileSync(made, had);
      list[f] = sum(fs.readFileSync(had));
    }
    fs.writeFileSync(path.join(DOOR, "pictures.json"), `${JSON.stringify({ files: list }, null, 0).replace(/","/g, '",\n"')}\n`);
    console.log(`${Object.keys(list).length} pictures of /play's phones in ${STORE}`);
  } else if (what === "check") console.log(`${stored().length} pictures, and ${doorFiles().length} in /play's phones, all there (${STORE})`);
  else throw new Error("pack, pack-screens, pack-door or check");
}
