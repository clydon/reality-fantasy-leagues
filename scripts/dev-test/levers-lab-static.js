// Dev-only: the levers round's lab (src/new/dev/levers-lab/: somebody's out, pick someone new; a game's rules and every setting) as one still page, with no dev
// server: the same React and the app's own compiled styles, bundled once, for a machine too short of memory to run `next dev` (as scoring-lab-static.js does).
//
//   node scripts/dev-test/levers-lab-world.js          (once: .ui-atlas/levers/world.json and the show's picture)
//   node scripts/dev-test/levers-lab-static.js         writes .ui-atlas/levers/lab/{index.html,lab.js,lab.css}
//
// Also a module: `const { build, serve } = require("./levers-lab-static"); const s = await serve(); s.url; s.close()` answers the page, its files and public/ on
// a port of its own (levers-lab-shots.js uses it). Next's navigation is stood in for: the lab goes nowhere.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const base = path.join(root, ".ui-atlas", "levers");
const out = path.join(base, "lab");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

const NAV = `const React = require("react"); const n = () => {}; module.exports = { __esModule: true, default: (p) => { const { prefetch, ...rest } = p; return React.createElement("a", rest); }, useRouter: () => ({ push: n, replace: n, back: n, prefetch: n }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(location.search), useParams: () => ({}), redirect: n, notFound: n };`;

async function build({ css = true } = {}) {
  const esbuild = require("esbuild");
  fs.mkdirSync(out, { recursive: true });
  const stubs = {
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /^next\/(navigation|link|image|font.*)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: NAV, resolveDir: root }));
      b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: "nocss" }));
      b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
    },
  };
  await esbuild.build({
    stdin: {
      contents: `import { createRoot } from "react-dom/client"; import { LeversLab } from "@/new/dev/levers-lab/lab";
        document.documentElement.classList.add("dark");
        fetch("world.json").then((r) => r.json()).then((world) => createRoot(document.getElementById("root")).render(<LeversLab world={world} q={Object.fromEntries(new URLSearchParams(location.search))} />));`,
      loader: "tsx",
      resolveDir: root,
    },
    bundle: true, outfile: path.join(out, "lab.js"), format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, minify: true, loader: { ".js": "jsx" }, plugins: [stubs], logLevel: "error",
  });
  if (css) {
    const postcss = require("postcss");
    const tailwind = require("@tailwindcss/postcss");
    const globals = path.join(root, "src", "app", "globals.css");
    const done = await postcss([tailwind()]).process(`${fs.readFileSync(globals, "utf8")}\n${read("src/app/(new)/new.css").replace(/@import\s+"([^"]+)";?/g, (_, f) => read(path.join("src/app/(new)", f)))}`, { from: globals, to: path.join(out, "lab.css") });
    fs.writeFileSync(path.join(out, "lab.css"), done.css);
  }
  fs.copyFileSync(path.join(base, "world.json"), path.join(out, "world.json"));
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Levers lab</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block"><link rel="stylesheet" href="lab.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="lab.js"></script></body></html>`
  );
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
/** The lab, public/, and the round's own pictures (/levers/...). */
function serve(port = 0) {
  const roots = [out, path.join(root, "public")];
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    const at = p.startsWith("/levers/") ? [path.join(base, p.slice(8))] : roots.map((d) => path.join(d, p === "/" ? "index.html" : p));
    const file = at.find((f) => (f.startsWith(base) || f.startsWith(roots[1])) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(r);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((d) => (server.closeAllConnections(), server.close(d))) })));
}
module.exports = { build, serve };
if (require.main === module)
  build({ css: !process.argv.includes("--js") }).then(
    () => console.log(`built ${path.relative(root, out)}`),
    (e) => {
      console.log(e.message);
      process.exit(1);
    }
  );
