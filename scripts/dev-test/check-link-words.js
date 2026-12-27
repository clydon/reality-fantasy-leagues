// Dev-only: what a chat reads at gameyourshow.com/KQRM (scripts/server/Caddyfile, rooms/src/card.ts), through the server's own Caddyfile in Caddy itself: which game it is, put in the page; and with the
// rooms slow, down, saying no or saying nothing, the page with its own words, straight away. Nothing of whoever's asking goes on to the rooms but their address.
//
//   node scripts/play/build.js --out=.play-lobby      once (any address for the rooms)
//   node scripts/dev-test/check-link-words.js [--dir=.play-lobby] [--port=3396] [--cpus=0.25: how much of one of this PC's processors Caddy has, for what a rush costs]
//
// Needs Docker, and its caddy:2. A stand-in is asked in the rooms' place. Reads and writes nothing of the app's.
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DIR = path.resolve(arg("dir", path.join(ROOT, ".play-lobby")));
const PORT = Number(arg("port", "3396"));
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  WRONG  ${what}${more !== "" ? `: ${more}` : ""}`);
};
const run = (...a) => execFileSync("docker", a, { encoding: "utf8", env: { ...process.env, MSYS_NO_PATHCONV: "1" } }).trim();

(async () => {
  let mode = "ok";
  let got = [];
  const asked = http.createServer((req, res) => {
    got.push({ url: req.url, headers: req.headers });
    if (mode === "slow") return void setTimeout(() => res.end("<meta late>"), 6_000);
    if (mode === "no") return res.writeHead(404).end("<h1>not here</h1>");
    if (mode === "broken") return res.writeHead(500).end("<h1>oh dear</h1>");
    if (mode === "nothing") return res.writeHead(200).end("");
    res.writeHead(200, { "content-type": "text/html" }).end('<meta property="og:title" content="Bills at Patriots: call what happens next">');
  });
  await new Promise((r) => asked.listen(PORT + 1, "0.0.0.0", r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gys-caddy-"));
  const file = fs.readFileSync(path.join(ROOT, "scripts/server/Caddyfile"), "utf8").replace(/\r/g, "");
  // The same file, at an address of this PC's and with the stand-in where the rooms are.
  fs.writeFileSync(path.join(dir, "Caddyfile"), file.replace(/^www\.gameyourshow\.com \{/m, "http://:8080 {").replace(/^gameyourshow\.com \{/m, "http://:8081 {").replace("reverse_proxy https://room.gameyourshow.com {", `reverse_proxy http://host.docker.internal:${PORT + 1} {`));
  fs.writeFileSync(path.join(dir, "rooms-on"), "");
  const c = run("run", "-d", "--rm", "--memory=200m", `--cpus=${arg("cpus", "0.25")}`, "-p", `127.0.0.1:${PORT}:8080`, "-v", `${dir}:/etc/caddy:ro`, "-v", `${path.join(dir, "rooms-on")}:/opt/gys/rooms-on:ro`, "-v", `${DIR}:/opt/gys/current/play:ro`, "caddy:2");
  const get = async (at, headers = {}) => {
    // (By hand: fetch says a few things of its own, how it was tapped among them.)
    const t = Date.now();
    const r = await new Promise((ok, no) => http.get({ host: "127.0.0.1", port: PORT, path: at, headers, agent: false }, ok).on("error", no));
    let text = "";
    for await (const x of r.setEncoding("utf8")) text += x;
    return { status: r.statusCode, text, ms: Date.now() - t, headers: r.headers };
  };
  try {
    for (let i = 0; i < 40 && !(await fetch(`http://127.0.0.1:${PORT}/play`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 250));
    const own = /content="Watch the game with me"/;
    const whole = (x) => x.status === 200 && x.text.startsWith("<!doctype html>") && x.text.trimEnd().endsWith("</html>") && x.text.includes("noindex") && !/\{\{|%s<|x2d/.test(x.text.replace(/<!--[^]*?-->/g, ""));
    let x = await get("/KQRM", { "x-for": "6.6.6.6", "x-gys-for": "6.6.6.6", cookie: "session=secret", authorization: "Bearer secret" });
    ok(whole(x) && /Bills at Patriots/.test(x.text) && !own.test(x.text), "which game it is is in the page, in place of its own words", x.text.slice(0, 1500));
    const head = x.text.slice(0, x.text.indexOf("<style>"));
    ok(head.indexOf("Bills at Patriots") < 6_000, "near enough its start", String(head.indexOf("Bills at Patriots")));
    ok(got.length === 1 && got[0].url === "/tags/KQRM", "asked once, for those letters", JSON.stringify(got.map((g) => g.url)));
    ok(got[0].headers["x-for"] && !/6\.6\.6\.6/.test(JSON.stringify(got[0].headers)) && !/secret/.test(JSON.stringify(got[0].headers)), "who's asking is the server's word, and nothing of theirs goes on", JSON.stringify(got[0].headers));
    ok((await get("/kqrm")).text.includes("Bills at Patriots"), "small letters too");
    got = [];
    x = await get("/KQRM", { "sec-fetch-user": "?1" });
    ok(whole(x) && own.test(x.text) && got.length === 0, "somebody tapping it isn't kept waiting: nobody's asked");
    // A link in a busy group: a hundred taps at once, then a hundred chats reading it at once; beside /play, which nothing's put in.
    const rush = async (at, headers) => {
      const t = Date.now();
      const all = await Promise.all(Array.from({ length: 100 }, () => get(at, { "accept-encoding": "gzip", ...headers })));
      return { ms: Date.now() - t, good: all.filter((r) => r.status === 200).length };
    };
    await rush("/play", {});
    const [plain, taps, chats] = [await rush("/play", { "sec-fetch-user": "?1" }), await rush("/KQRM", { "sec-fetch-user": "?1" }), await rush("/KQRM", {})];
    ok([plain, taps, chats].every((r) => r.good === 100), "a hundred at once all have it", JSON.stringify([plain, taps, chats]));
    console.log(`  a hundred at once, on ${arg("cpus", "0.25")} of a processor: /play ${plain.ms} ms, a room's letters tapped ${taps.ms}, read by chats ${chats.ms}`);
    for (const m of ["slow", "no", "broken", "nothing"]) {
      mode = m;
      x = await get("/KQRM");
      ok(whole(x) && own.test(x.text) && !/not here<|oh dear|<meta late/.test(x.text) && x.ms < 2_600, `${m}: the page's own words, and soon`, `${x.status}, ${x.ms} ms`);
    }
    ok((await get("/play/tags/KQRM")).status !== 200 || !/Bills/.test((await get("/play/tags/KQRM")).text), "from outside there's no such address");
    await new Promise((r) => asked.close(r) || asked.closeAllConnections());
    x = await get("/KQRM");
    ok(whole(x) && own.test(x.text) && x.ms < 2_600, "down: the same", `${x.status}, ${x.ms} ms`);
    x = await get("/play");
    ok(x.status === 200 && x.headers.etag && !/\{\{/.test(x.text), "/play's as it was, kept by a browser too");
    x = await get("/home");
    ok(x.status === 502, "and what the app has to answer still says so when it can't", String(x.status));
  } finally {
    if (failed) console.log(run("logs", "--tail", "15", c).slice(0, 4_000));
    run("stop", "-t", "1", c);
    asked.closeAllConnections?.();
    asked.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(`${passed} right, ${failed} wrong`);
  process.exit(failed ? 1 : 0);
})();
