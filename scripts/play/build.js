// Builds gameyourshow.com/play (src/play; docs/PLAN-guests.md, slice 1) as a folder of static files: one page with its styles in it, its code,
// the game that comes with it, two fonts and the animals. Nothing in it needs a server but to be handed out, by any (Caddy on the app's
// machine today: scripts/server/Caddyfile). scripts/server/build.sh runs this into the release.
//
//   node scripts/play/build.js [--out=.play] [--base=/play/]     (--base: where it'll be, a slash at both ends)
//   --report: what's in the code, biggest first
//
// The calls' own code and the watch along's parts are the app's files, bundled as they are; three of them read what this page hasn't got (every
// sport, an account's face, a couch's pictures), and a stand-in takes each one's place (src/play/stand-ins, src/play/sports.ts).
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const esbuild = require("esbuild");

const ROOT = path.join(__dirname, "..", "..");
const PLAY = path.join(ROOT, "src", "play");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.resolve(arg("out", path.join(ROOT, ".play")));
const BASE = arg("base", "/play/");
const REPORT = process.argv.includes("--report");
if (!/^\/([\w-]+\/)*$/.test(BASE)) throw new Error(`--base has a slash at both ends: ${BASE}`);

const at = (f) => path.join(ROOT, "src", f);
const INSTEAD = new Map([
  [at("lib/sports/index.ts"), at("play/sports.ts")],
  [at("new/ui/bars.tsx"), at("play/stand-ins/bars.tsx")],
  [at("new/ui/team-pictures.tsx"), at("play/stand-ins/team-pictures.tsx")],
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
      return { ...to, path: instead && instead !== a.importer ? instead : to.path, sideEffects: to.path === path.join(PLAY, "main.tsx") };
    });
    b.onLoad({ filter: /./, namespace: "nothing" }, () => ({ contents: "module.exports = {};" }));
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
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).length;

/** The app's own stylesheet, its tokens and roles, over the page's files alone; then only the rules whose classes are in the page. */
async function styles(files, js) {
  const postcss = require("postcss");
  const tailwind = require("@tailwindcss/postcss");
  const from = path.join(ROOT, "src", "app", "globals.css");
  const read = (f) => fs.readFileSync(f, "utf8");
  const app = read(from).replace(/^@import .*$/gm, "");
  const sources = files.map((f) => `@source "${f.replace(/\\/g, "/")}";`).join("\n");
  const css = `@import "tailwindcss" source(none);\n${sources}\n${app}\n${read(path.join(PLAY, "motion.css"))}\n${read(path.join(PLAY, "play.css"))}`;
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

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, "_"), { recursive: true });
  const code = await esbuild.build({ ...common, entryPoints: { play: path.join(PLAY, "main.tsx") }, outdir: path.join(OUT, "_"), format: "esm", splitting: true, minify: true, target: ["es2021", "safari16.4"], entryNames: "[name]-[hash]", chunkNames: "[name]-[hash]", metafile: true, publicPath: `${BASE}_/` });
  const outs = Object.entries(code.metafile.outputs);
  const entry = outs.find(([, o]) => o.entryPoint?.endsWith("main.tsx"));
  const js = outs.map(([f]) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  const used = [...new Set(outs.flatMap(([, o]) => Object.entries(o.inputs).filter(([f, i]) => i.bytesInOutput > 0 && /^src\/.*\.(tsx|js)$/.test(f)).map(([f]) => path.join(ROOT, f))))];
  let css = await styles(used, js);

  // The fonts, by their contents' name, so a phone keeps them for good.
  const fonts = [];
  css = css.replace(/url\(["']?\.?\/?fonts\/([\w-]+\.woff2)["']?\)/g, (_, f) => {
    const buf = fs.readFileSync(path.join(PLAY, "fonts", f));
    const name = hashed(f, buf);
    if (!fonts.includes(name)) fonts.push(name);
    fs.writeFileSync(path.join(OUT, "_", name), buf);
    return `url(${BASE}_/${name})`;
  });
  const faces = path.join(ROOT, "public", "art", "faces", "animals-v1");
  fs.cpSync(faces, path.join(OUT, "a"), { recursive: true });
  fs.copyFileSync(at("app/icon1.png"), path.join(OUT, "a", "icon.png"));
  fs.copyFileSync(at("app/apple-icon.png"), path.join(OUT, "a", "apple-icon.png"));

  // The page before anything's arrived: the door, drawn here once.
  const ssr = path.join(OUT, "server.cjs");
  await esbuild.build({ ...common, entryPoints: [path.join(PLAY, "server.tsx")], outfile: ssr, format: "cjs", platform: "node" });
  const body = require(ssr).html();
  fs.rmSync(ssr);

  const src = `${BASE}_/${path.basename(entry[0])}`;
  // Where the page may ask anything of anyone: ESPN, and its own folder's files. Our own API isn't on it, wherever the page is.
  const csp = ["default-src 'none'", "script-src 'self'", "style-src 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: https://a.espncdn.com", "connect-src https://site.api.espn.com https://site.web.api.espn.com", "base-uri 'none'", "form-action 'none'"].join("; ");
  const page = `<!doctype html>
<html lang="en" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>Play · Game Your Show</title>
<meta name="description" content="Call what happens next in tonight’s game. Two answers, 200 points, nothing to sign up for.">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#06080c">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="${BASE}a/icon.png">
<link rel="apple-touch-icon" href="${BASE}a/apple-icon.png">
<link rel="modulepreload" href="${src}">
${fonts.map((f) => `<link rel="preload" href="${BASE}_/${f}" as="font" type="font/woff2" crossorigin>`).join("\n")}
<link rel="preconnect" href="https://site.api.espn.com" crossorigin>
<style>${css}</style>
</head>
<body>
<div id="play">${body}</div>
<noscript><p style="padding:16px;color:#fff;font:16px sans-serif">This page needs JavaScript to play.</p></noscript>
<script type="module" src="${src}"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, "index.html"), page);

  const size = (f) => gz(fs.readFileSync(f));
  const codeSize = size(path.join(ROOT, entry[0]));
  const rest = outs.filter(([f]) => f !== entry[0]).map(([f]) => [path.basename(f), size(path.join(ROOT, f))]);
  console.log(`${path.relative(process.cwd(), OUT) || "."}: the page ${kb(gz(page))} (its styles ${kb(gz(css))}), its code ${kb(codeSize)}, fonts ${kb(fonts.reduce((n, f) => n + fs.statSync(path.join(OUT, "_", f)).size, 0))}, compressed; later: ${rest.map(([f, n]) => `${f} ${kb(n)}`).join(", ")}`);
  if (REPORT) {
    const by = {};
    for (const [f, i] of Object.entries(entry[1].inputs)) by[f.replace(/^node_modules\/((@[^/]+\/)?[^/]+)\/.*/, "$1")] = (by[f.replace(/^node_modules\/((@[^/]+\/)?[^/]+)\/.*/, "$1")] ?? 0) + i.bytesInOutput;
    for (const [f, n] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(`  ${kb(n).padStart(10)}  ${f}`);
  }
})().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
