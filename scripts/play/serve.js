// Dev-only: hands out the built page (scripts/play/build.js) at the address it's built for, as Caddy does (scripts/server/Caddyfile): the page at
// /play, its files under it, nothing else. For looking at it on this PC or, over the home network, on a phone.
//   node scripts/play/serve.js [--dir=.play] [--port=3033]
// Also required by the checks: const { serve } = require("../play/serve"); const s = await serve({ port: 0 }); s.url; s.asked; await s.close();
const fs = require("fs");
const http = require("http");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.join(__dirname, "..", "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };

function serve({ dir = path.join(ROOT, ".play"), port = 3033, base = "/play/" } = {}) {
  const asked = [];
  const server = http.createServer((req, res) => {
    const at = new URL(req.url, "http://x").pathname;
    asked.push({ method: req.method, path: at, cookie: req.headers.cookie ?? null });
    const file = at === base.slice(0, -1) || at === base ? "index.html" : at.startsWith(base) ? at.slice(base.length) : null;
    const full = file && path.join(dir, path.normalize(file));
    if (!full || !full.startsWith(dir) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
      res.writeHead(404, { "content-type": "text/plain" });
      return res.end("Not here\n");
    }
    const body = fs.readFileSync(full);
    const ext = path.extname(full);
    const small = /\.(html|js|svg|txt)$/.test(ext) && /gzip/.test(req.headers["accept-encoding"] ?? "");
    res.writeHead(200, { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": file === "index.html" ? "no-cache" : "public, max-age=31536000, immutable", ...(small ? { "content-encoding": "gzip" } : {}) });
    res.end(small ? zlib.gzipSync(body) : body);
  });
  return new Promise((ok) => server.listen(port, () => ok({ url: `http://localhost:${server.address().port}${base.slice(0, -1)}`, asked, close: () => new Promise((d) => (server.closeAllConnections?.(), server.close(d))) })));
}
module.exports = { serve };

if (require.main === module) {
  const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  serve({ dir: path.resolve(arg("dir", path.join(ROOT, ".play"))), port: Number(arg("port", "3033")) }).then((s) => console.log(s.url));
}
