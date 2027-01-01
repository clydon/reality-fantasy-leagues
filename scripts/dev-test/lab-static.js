// Dev-only: any design round's lab (src/new/dev/<lab>/lab.tsx, a component `Lab({ q })` that takes the address's query) as one still page, with no dev
// server and no database: the same React and the app's own compiled styles, bundled once, for a machine too short of memory to run `next dev`. The general
// form of talk-lab-static.js, scoring-lab-static.js and face-lab-static.js, which each bundle one lab and its own data.
//
//   node scripts/dev-test/lab-static.js <lab> [--art=<folder>]
//       writes .ui-atlas/<lab>/lab/{index.html,lab.js,lab.css}; `--art`: a folder of local show pictures, copied beside it as art/ (never committed)
//
// A lab that draws one of the app's own parts differently has a swap.json beside its lab.tsx ({ "src/new/sports/field-motion.js": "field.js" }): everything the lab uses of the app gets
// the lab's file in its place, and the app's isn't touched. A lab.css beside it goes after the app's styles. `build({ small: true })`: as the live site is made, for a page that's sent to somebody.
//
// Also a module: `const lab = require("./lab-static")("whos-won"); await lab.build({ art }); const s = await lab.serve(); s.url; s.close()` answers the page,
// its files and public/ on a port of its own (whos-won-shots.js uses it). Needs the internet for the app's font.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block">';
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };

/** Next's own modules and any stylesheet, standing in: a still page goes nowhere, but its own address is live, as the app's is (a page pushed over it with
 *  history.pushState, and Back). */
const stub = {
  name: "stubs",
  setup(b) {
    b.onResolve({ filter: /^next\/(navigation|link|image|font.*)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
      contents: `const React = require("react"); const n = () => {};
        const at = (window.__labAddress ??= (() => { const heard = new Set(); const tell = () => heard.forEach((l) => l());
          for (const k of ["pushState", "replaceState"]) { const was = history[k].bind(history); history[k] = (...a) => (was(...a), tell()); }
          addEventListener("popstate", tell); return { listen: (l) => (heard.add(l), () => heard.delete(l)) }; })());
        const useSearchParams = () => { const s = React.useSyncExternalStore(at.listen, () => location.search); return React.useMemo(() => new URLSearchParams(s), [s]); };
        module.exports = { __esModule: true, default: ({ prefetch, ...p }) => React.createElement("a", p), useRouter: () => ({ push: n, replace: n, back: n, prefetch: n }), usePathname: () => "/", useSearchParams, useParams: () => ({}), redirect: n, notFound: n };`,
      resolveDir: root,
    }));
    b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: "nocss" }));
    b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
  },
};

/** The app's parts a lab has its own of. */
const swaps = (name) => {
  const dir = path.join(root, "src", "new", "dev", name), list = path.join(dir, "swap.json");
  const own = fs.existsSync(list) ? Object.entries(JSON.parse(fs.readFileSync(list, "utf8"))).map(([from, to]) => [path.join(root, from), path.join(dir, to)]) : [];
  return {
    name: "swaps",
    setup(b) {
      for (const [from, to] of own) {
        const file = path.basename(from).replace(/\.\w+$/, "");
        b.onResolve({ filter: new RegExp(`(^|/)${file}(\\.\\w+)?$`) }, (a) => {
          const at = a.path.startsWith("@/") ? path.join(root, "src", a.path.slice(2)) : path.resolve(a.resolveDir, a.path);
          return at.replace(/\.\w+$/, "") === from.replace(/\.\w+$/, "") ? { path: to } : undefined;
        });
      }
    },
  };
};

module.exports = function labOf(name) {
  if (!fs.existsSync(path.join(root, "src", "new", "dev", name, "lab.tsx"))) throw new Error(`No lab at src/new/dev/${name}/lab.tsx`);
  const base = path.join(root, ".ui-atlas", name);
  const out = path.join(base, "lab");

  async function build({ art, small = false } = {}) {
    const esbuild = require("esbuild");
    const postcss = require("postcss");
    const tailwind = require("@tailwindcss/postcss");
    fs.mkdirSync(out, { recursive: true });
    await esbuild.build({
      stdin: {
        contents: `import { createRoot } from "react-dom/client"; import { Lab } from "@/new/dev/${name}/lab";
          createRoot(document.getElementById("root")).render(<Lab q={Object.fromEntries(new URLSearchParams(location.search))} />);`,
        loader: "tsx",
        resolveDir: root,
      },
      bundle: true,
      outfile: path.join(out, "lab.js"),
      format: "iife",
      jsx: "automatic",
      alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
      define: { "process.env.NODE_ENV": small ? '"production"' : '"development"', "process.env": "{}" },
      minify: small,
      loader: { ".js": "jsx" },
      plugins: [swaps(name), stub],
      logLevel: "error",
    });
    const own = path.join(root, "src", "new", "dev", name, "lab.css");
    const styles = fs.existsSync(own) ? fs.readFileSync(own, "utf8").replace(/@import "([^"]+)";/g, (_, f) => fs.readFileSync(path.join(path.dirname(own), f), "utf8")) : "";
    const css = await postcss([tailwind()]).process(`${read("src/app/globals.css")}\n${read("src/app/(new)/new.css").replaceAll("../../new/", "../new/")}\n${styles}`, { from: path.join(root, "src", "app", "globals.css"), to: path.join(out, "lab.css") });
    fs.writeFileSync(path.join(out, "lab.css"), css.css);
    fs.writeFileSync(
      path.join(out, "index.html"),
      `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title>
${FONTS}<link rel="stylesheet" href="lab.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="lab.js"></script></body></html>`
    );
    if (art) {
      const sharp = require("sharp");
      const to = path.join(out, "art");
      fs.mkdirSync(to, { recursive: true });
      for (const f of fs.readdirSync(art).filter((x) => /\.(jpg|png|webp)$/.test(x))) await sharp(path.join(art, f)).resize({ width: /back/.test(f) ? 1000 : 420, withoutEnlargement: true }).jpeg({ quality: 82 }).toFile(path.join(to, f.replace(/\.\w+$/, ".jpg")));
    }
  }

  async function serve(port = 0) {
    const pub = path.join(root, "public");
    const server = http.createServer((q, r) => {
      const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
      const file = [path.join(out, p === "/" ? "index.html" : p), path.join(pub, p)].find((f) => (f.startsWith(out) || f.startsWith(pub)) && fs.existsSync(f) && fs.statSync(f).isFile());
      if (!file) return r.writeHead(404).end();
      r.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      fs.createReadStream(file).pipe(r);
    });
    // (Any free port but the ones a browser refuses: the system handed out 1723 once.)
    if (port) await new Promise((ok) => server.listen(port, "127.0.0.1", ok));
    else await require("./listen")(server);
    return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((d) => (server.closeAllConnections(), server.close(d))) };
  }
  return { build, serve, base, out };
};

if (require.main === module) {
  const [name, ...args] = process.argv.slice(2);
  const arg = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || undefined;
  if (!name) {
    console.log("node scripts/dev-test/lab-static.js <lab> [--art=<folder>]");
    process.exit(1);
  }
  module.exports(name)
    .build({ art: arg("art") })
    .then(
      () => console.log(`built .ui-atlas/${name}/lab`),
      (e) => {
        console.log(e.message);
        process.exit(1);
      }
    );
}
