/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the app's API at an address, with no dev server: in-process.js's routes behind a plain HTTP server, in a few hundred MB instead of
// a few GB. For the half of a check that asks routes (its `--api`), on a busy machine; the stand-ins a check names by header (GIFs, Reddit, a
// sport) work, as they do under next dev.
//
//   node scripts/dev-test/serve-routes.js [--port=3033] [--pages=http://127.0.0.1:3142]
//   BASE=http://localhost:3033 node scripts/dev-test/check-new-watch-along.js <outDir> --api
//
// `--pages`: a built release (scripts/server/try-release.sh up) that anything but /api is handed on to, so a whole check runs, its browser half
// too: the pages as they're shipped, the routes from this checkout with their stand-ins. Build the release from the same code.
//
// Runs until it's stopped. Needs .env.local's local database, migrated. No push leaves, and nothing asks ESPN unless a check says where.
const fs = require("fs");
const http = require("http");
const path = require("path");
const opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const port = Number(opt("port", "3033"));
const pages = opt("pages", "") && new URL(opt("pages", ""));
require("dotenv").config({ path: ".env.local", quiet: true });
// Better Auth takes a sign-in only from the address it's told is the app's.
process.env.BETTER_AUTH_URL = `http://localhost:${port}`;
// A screen reads its parts one by one: as one call they'd be loaded over each other here.
process.env.SCREEN_CALLS = "off";
const a = require("./in-process").app({ whole: true });

/** A fixture's own picture (public/test-art), put there after the release was built. */
const ART = path.join(__dirname, "..", "..", "public", "test-art");

function handOn(req, res) {
  const art = /^\/test-art\/([\w-]+\.(webp|png|jpg))$/.exec(req.url.split("?")[0]);
  if (art && fs.existsSync(path.join(ART, art[1]))) return res.writeHead(200, { "content-type": `image/${art[2] === "jpg" ? "jpeg" : art[2]}` }).end(fs.readFileSync(path.join(ART, art[1])));
  const on = http.request({ host: pages.hostname, port: pages.port, method: req.method, path: req.url, headers: { ...req.headers, host: pages.host } }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  on.on("error", () => (res.headersSent ? res.end() : res.writeHead(502).end()));
  req.pipe(on);
}

http
  .createServer(async (req, res) => {
    if (pages && !req.url.startsWith("/api/")) return handOn(req, res);
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const text = Buffer.concat(chunks).toString("utf8");
    try {
      const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !["host", "connection", "content-length", "transfer-encoding"].includes(k)));
      const r = await a.ask(req.method, req.url, text ? JSON.parse(text) : undefined, headers);
      const out = Object.fromEntries([...r.headers].filter(([k]) => k !== "set-cookie"));
      const cookies = r.headers.getSetCookie();
      res.writeHead(r.status, { ...out, ...(cookies.length ? { "set-cookie": cookies } : {}) });
      res.end(r.text);
    } catch (e) {
      const none = /^no route for|has no /.test(e.message);
      if (!none) console.error(req.method, req.url, e);
      res.writeHead(none ? 404 : 500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    }
  })
  .listen(port, () => console.log(`the app's routes at http://localhost:${port}${pages ? `, its pages from ${pages.origin}` : ""}`));
