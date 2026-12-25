// Dev-only: a tab left open while a release goes up. One address in front of two builds on the same database: the page opens on the one from
// before, the address is then answered by the new one, and the tab carries on. Made for the older design's end (December 2026, docs/
// RELEASE-OLD-DESIGN-OUT.md); the second half works for any release.
//
//   node scripts/dev-test/check-stale-tab.js --db=restore_<name> --before=3136 --after=3036 [--at=3140] [--shots=<dir>] [--app] [--pages=</a>,</b>]
//
// --app: only the app's own pages, for a release with nothing of the older design's in it. --pages: more of them to leave open, by address ({season} and
// {game} fill in). Each of those is left past a minute, so it reads itself again from the new build, whose answers may not be shaped as it knew them. A
// release taken back is the same check with --before and --after the other way round.
//
// For somebody on several games there: the older design's scoreboard, an episode and a chat, and the app's Home and a game's page. For each: left
// alone after the release (the older design's asks for its game every 15 seconds, which the new service worker answers by loading the page
// again); a link tapped instead of waiting; and a gone route asked straight, which says to reload. A browser looks for a new service worker at
// most a day after the last look, or on a push or a fresh page; here it's told to look (registration.update()).
//
// Needs both builds up (`next start`, not a dev server: only a built app registers the service worker) on a local copy. Pictures of a copy stay
// on this machine. Exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { Client } = require("pg");
const { open } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const db = arg("db", "");
if (!/^restore_\w+$/.test(db)) throw new Error("--db=restore_<name>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${db}`;
const PORT = Number(arg("at", "3140"));
const AT = `http://localhost:${PORT}`;
const SHOTS = arg("shots", "");
const [before, after] = [Number(arg("before", "3136")), Number(arg("after", "3036"))];
const APP = args.includes("--app");
let live = before;
/** What the open page has asked the new build for. */
let asked = [];
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); };
const short = (s) => s.replace(AT, "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "#");

const proxy = http.createServer((req, res) => {
  if (live === after && req.url.startsWith("/api/")) asked.push(short(req.url));
  const up = http.request({ port: live, path: req.url, method: req.method, headers: req.headers }, (r) => {
    const h = { ...r.headers };
    if (h.location) h.location = h.location.replace(/^http:\/\/localhost:\d+/, AT);
    res.writeHead(r.statusCode, h);
    r.pipe(res);
  });
  up.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  req.pipe(up);
});

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const tokens = [];
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  await new Promise((ok) => proxy.listen(PORT, ok));
  try {
    const played = "l.deleted_at IS NULL AND l.solo IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''";
    const me = (await q(`SELECT m.user_id AS id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE ${played} GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1`))[0].id;
    const game = (await q(
      `SELECT l.id, ss.id AS season FROM league_memberships m JOIN leagues l ON l.id = m.league_id JOIN shows s ON s.slug = l.settings->>'showId'
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE m.user_id = $1 AND ${played} AND s.slug NOT LIKE 'sport%' ORDER BY l.created_at DESC LIMIT 1`, [me]))[0];
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, me]);
    tokens.push(token);
    const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);

    /** A phone with `address` open on the build from before, then the release. */
    async function left(address) {
      live = before;
      const b = await open({ width: 390, height: 844, motion: "reduce" });
      await b.page.context().addCookies([{ name: "better-auth.session_token", value: cookie, url: AT }, { name: "gys_tour", value: "off", url: AT }, { name: "gys_beside", value: "off", url: AT }]);
      await b.page.goto(AT + address, { waitUntil: "load" });
      await b.page.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
      await b.quiet(600, 20000);
      await b.page.waitForTimeout(1500);
      const was = b.page.url();
      live = after;
      asked = [];
      b.errors.length = 0;
      return { ...b, was };
    }
    /** Drawn, by the new build, with nothing gone wrong. */
    async function fine(b, name, want) {
      await b.page.waitForLoadState("load").catch(() => {});
      await b.page.waitForFunction(() => document.body.innerText.trim().length > 90, null, { timeout: 25000 }).catch(() => {});
      await b.quiet(600, 20000);
      if (SHOTS) await b.page.screenshot({ path: path.join(SHOTS, `${name.replace(/\W+/g, "-")}.png`) });
      const at = short(b.page.url());
      const words = await b.page.evaluate(() => document.body.innerText);
      const lost = /isn't here|not found|could not be found|application error|Request failed/i.test(words);
      say(want.test(at) && words.trim().length > 90 && !lost, `${name}: ${at}${lost ? `, saying ${JSON.stringify(words.slice(0, 120))}` : ""}`);
    }
    const told = (page) => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1));

    // The older design's pages, left alone.
    for (const [name, address, want] of APP ? [] : [
      ["its scoreboard, left open", `/scoreboard?league=${game.id}`, /^\/show\/#\/game\/#/],
      ["its Episode 2, left open", `/episodes/2?league=${game.id}`, /^\/show\/#\/episodes/],
      ["its chat, left open", `/chat?league=${game.id}`, /^\/show\/#\/chat/],
    ]) {
      const b = await left(address);
      await told(b.page);
      const moved = await b.page.waitForURL((u) => /^\/(show|home)/.test(u.pathname), { timeout: 40000 }).then(() => true, () => false);
      if (!moved) say(false, `${name}: still at ${short(b.page.url())} after 40 s`);
      else await fine(b, name, want);
      await b.close();
    }

    // The older design's, a link tapped before anything told it (its service worker is the old one still).
    if (!APP) {
      const b = await left(`/scoreboard?league=${game.id}`);
      await b.page.getByText("Episodes", { exact: true }).locator("visible=true").last().click({ timeout: 10000 });
      await b.page.waitForURL((u) => /^\/(show|home)/.test(u.pathname), { timeout: 20000 }).catch(() => {});
      await fine(b, `its scoreboard, then its Episodes tapped`, /^\/(show\/#\/episodes|home)/);
      await b.close();
    }

    // What a gone route says to whoever asks it.
    if (!APP) {
      const r = await fetch(`${AT}/api/leagues/${game.id}/draft/pick`, { method: "POST", headers: { cookie: `better-auth.session_token=${cookie}`, "content-type": "application/json" }, body: "{}" });
      const body = await r.json().catch(() => null);
      say(r.status === 404 && /Reload the page/.test(body?.error ?? ""), `a gone route: ${r.status}, ${JSON.stringify(body?.error ?? null)}`);
    }

    // The app's own pages from before: they stay where they are, and the next page is the new build's.
    const more = arg("pages", "").split(",").filter(Boolean).map((a) => a.replaceAll("{season}", game.season).replaceAll("{game}", game.id));
    for (const [name, address] of [["Home from before", "/home"], ["a game's page from before", `/show/${game.season}/game/${game.id}`], ...more.map((a) => [`${short(a)} from before`, a])]) {
      const b = await left(address);
      await told(b.page);
      await b.page.waitForTimeout(20000);
      say(b.page.url() === b.was, `${name}: stays where it is (${short(b.page.url())})`);
      if (more.includes(address) || address === "/home") {
        // Come back to after a minute: every answer on it is old enough to be asked for again.
        await b.page.waitForTimeout(45000);
        await b.page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
        await b.page.waitForTimeout(2500);
        await fine(b, `${name}, read again`, /./);
        const broke = b.errors.filter((e) => /TypeError|ReferenceError|Cannot read|is not (a function|iterable)|Minified React/.test(e));
        say(asked.length > 0 && !broke.length, `${name}: ${asked.length} of its reads answered by the new build, nothing broken${broke.length ? ` (${broke[0].slice(0, 200)})` : ""}`);
      }
      const link = b.page.locator(address === "/home" ? 'a[href*="/show/"]:visible' : "header button:visible, header a:visible").first();
      const tapped = await link.click({ timeout: 10000 }).then(() => true, () => false);
      await b.page.waitForTimeout(3000);
      await fine(b, `${name}, then ${tapped ? "a tap on" : "nothing to tap, so still there"}`, /^\/(show\/#|home|games|league|settings)/);
      await b.close();
    }
  } finally {
    if (tokens.length) await q("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await c.end();
    proxy.close();
    proxy.closeAllConnections?.();
  }
  console.log(bad ? `${bad} finding${bad === 1 ? "" : "s"}` : "all good");
  process.exitCode = bad ? 1 : 0;
})();
