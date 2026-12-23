// Dev-only: what a page makes a phone fetch and how long it takes to be there, on two builds side by side (made for the older design's end, December
// 2026: how much lighter every page is without it).
//
//   node scripts/dev-test/page-weight.js --db=restore_<name> --a=3136 --b=3036 [--times=5] [--paths=/home,...] [--fast]
//
// Without --paths: signed out, the front page and /signin; then as somebody on several games, Home, one show's Tonight and a game's page. Each load is
// a fresh browser on Lighthouse's phone (a slow 4G: 1.6 Mbit/s down, 150 ms there and back, and a processor four times slower; --fast: 10 Mbit/s,
// 40 ms and this processor). Scripts and styles are counted as they come over the wire (zipped, headers in) and unzipped; "first words" is the browser's
// own first contentful paint; "there" when the page's words stop changing. The middle of --times loads, the builds taking turns, after one each that
// warms them. Pictures from other sites are not fetched: they're the same on both, and slower than either.
//
// Needs both builds up (`next start`) on that local copy; its session goes when it ends.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");
const { open } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const db = arg("db", "");
if (!/^restore_\w+$/.test(db)) throw new Error("--db=restore_<name>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${db}`;
const ports = [arg("a", ""), arg("b", "")].filter(Boolean);
const TIMES = Number(arg("times", "5"));
const FAST = args.includes("--fast");
const NET = FAST ? { latency: 40, down: 10e6 / 8, up: 5e6 / 8, cpu: 1 } : { latency: 150, down: 1.6e6 / 8, up: 750e3 / 8, cpu: 4 };
const mid = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const kb = (n) => `${Math.round(n / 1024)} KB`;
const s = (ms) => `${(ms / 1000).toFixed(2)} s`;

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const token = crypto.randomBytes(24).toString("base64url");
  try {
    const played = "l.deleted_at IS NULL AND l.solo IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''";
    const me = (await q(`SELECT m.user_id AS id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE ${played} GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1`))[0].id;
    const game = (await q(
      `SELECT l.id, ss.id AS season FROM league_memberships m JOIN leagues l ON l.id = m.league_id JOIN shows s ON s.slug = l.settings->>'showId'
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE m.user_id = $1 AND ${played} AND s.slug NOT LIKE 'sport%' ORDER BY l.created_at DESC LIMIT 1`, [me]))[0];
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, me]);
    const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    const asked = arg("paths", "").split(",").filter(Boolean);
    const pages = asked.length
      ? asked.map((p) => [p, p, true])
      : [["the front page, signed out", "/", false], ["Sign in, signed out", "/signin", false], ["Home", "/home", true], ["Tonight", `/show/${game.season}/tonight`, true], ["a game's page", `/show/${game.season}/game/${game.id}`, true]];

    async function load(port, address, signedIn) {
      const at = `http://localhost:${port}`;
      const { page, close, quiet } = await open({ width: 390, height: 844, motion: "reduce" });
      try {
        await page.context().addCookies([{ name: "gys_tour", value: "off", url: at }, ...(signedIn ? [{ name: "better-auth.session_token", value: cookie, url: at }] : [])]);
        await page.route((u) => u.hostname !== "localhost", (r) => r.abort());
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: NET.latency, downloadThroughput: NET.down, uploadThroughput: NET.up });
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: NET.cpu });
        const kinds = new Map();
        const got = { js: 0, css: 0, open: 0, n: 0, all: 0 };
        cdp.on("Network.responseReceived", (e) => kinds.set(e.requestId, e.type));
        cdp.on("Network.dataReceived", (e) => { if (kinds.get(e.requestId) === "Script") got.open += e.dataLength; });
        cdp.on("Network.loadingFinished", (e) => {
          got.all += e.encodedDataLength;
          if (kinds.get(e.requestId) === "Script") { got.js += e.encodedDataLength; got.n++; }
          if (kinds.get(e.requestId) === "Stylesheet") got.css += e.encodedDataLength;
        });
        const from = Date.now();
        await page.goto(at + address, { waitUntil: "commit" });
        let last = "";
        let since = Date.now();
        while (Date.now() - since < 1500 && Date.now() - from < 60000) {
          const now = await page.evaluate(() => document.body?.innerText ?? "").catch(() => "");
          if (now !== last || now.trim().length < 60) { last = now; since = Date.now(); }
          await page.waitForTimeout(50);
        }
        const there = since - from;
        await quiet(500, 20000);
        const first = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0);
        return { ...got, there, first };
      } finally {
        await close();
      }
    }

    console.log(`${FAST ? "10 Mbit/s, 40 ms, this processor" : "Slow 4G (1.6 Mbit/s, 150 ms), a processor four times slower"}; the middle of ${TIMES}\n`);
    for (const [name, address, signedIn] of pages) {
      const got = ports.map(() => []);
      for (const port of ports) await load(port, address, signedIn);
      for (let i = 0; i < TIMES; i++) for (const [k, port] of ports.entries()) got[k].push(await load(port, address, signedIn));
      console.log(name);
      got.forEach((g, k) => {
        const m = (f) => mid(g.map((x) => x[f]));
        console.log(`  :${ports[k]}  scripts ${kb(m("js"))} in ${m("n")} files (${kb(m("open"))} unzipped), styles ${kb(m("css"))}, all ${kb(m("all"))}; first words ${s(m("first"))}, there ${s(m("there"))}`);
      });
    }
  } finally {
    await q("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
})();
