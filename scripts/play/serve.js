// Dev-only: hands out the built pages (scripts/play/build.js) at the addresses they're built for, as Caddy and the app do
// (scripts/server/Caddyfile, src/lib/server/front.ts): gameyourshow.com's front page at /, /play, their files under it, nothing else. For looking
// at them on this PC or, over the home network, on a phone.
//   node scripts/play/serve.js [--dir=.play] [--port=3033] [--signups=invites] [--rooms]     (--signups: who gets in, as the front page says it;
//     --rooms: with the rooms open, and gameyourshow.com/KQRM as the door with the letters in it)
// Also required by the checks: const { serve } = require("../play/serve"); const s = await serve({ port: 0 }); s.url; s.asked; await s.close();
const fs = require("fs");
const http = require("http");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.join(__dirname, "..", "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };

/** A room's four letters, as Caddy has them (scripts/server/Caddyfile). */
const LETTERS = /^\/[b-df-hj-np-rtwxz]{4}$/i;

function serve({ dir = path.join(ROOT, ".play"), port = 3033, base = "/play/", signups = "invites", rooms = false } = {}) {
  const asked = [];
  const server = http.createServer((req, res) => {
    const at = new URL(req.url, "http://x").pathname;
    asked.push({ method: req.method, path: at, cookie: req.headers.cookie ?? null });
    const file = at === "/" ? "front.html" : at === base.slice(0, -1) || at === base || (rooms && LETTERS.test(at)) ? (rooms ? "rooms.html" : "index.html") : at.startsWith(base) ? at.slice(base.length) : null;
    const full = file && path.join(dir, path.normalize(file));
    if (!full || !full.startsWith(dir) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
      res.writeHead(404, { "content-type": "text/plain" });
      return res.end("Not here\n");
    }
    const body = file === "front.html" ? Buffer.from(fs.readFileSync(full, "utf8").replace("<html ", `<html data-signups="${signups}" `)) : fs.readFileSync(full);
    const ext = path.extname(full);
    const small = /\.(html|js|svg|txt)$/.test(ext) && /gzip/.test(req.headers["accept-encoding"] ?? "");
    res.writeHead(200, { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": /^(index|rooms|front)\.html$/.test(file) ? "no-cache" : "public, max-age=31536000, immutable", ...(small ? { "content-encoding": "gzip" } : {}) });
    res.end(small ? zlib.gzipSync(body) : body);
  });
  return new Promise((ok) => server.listen(port, () => ok({ url: `http://localhost:${server.address().port}${base.slice(0, -1)}`, front: `http://localhost:${server.address().port}/`, asked, close: () => new Promise((d) => (server.closeAllConnections?.(), server.close(d))) })));
}
module.exports = { serve };

if (require.main === module) {
  const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  serve({ dir: path.resolve(arg("dir", path.join(ROOT, ".play"))), port: Number(arg("port", "3033")), signups: arg("signups", "invites"), rooms: process.argv.includes("--rooms") }).then((s) => console.log(s.front, s.url));
}
