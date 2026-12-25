// Dev-only: a release walked on a local copy of a backup, as each person on its biggest couch, at 390 px: what home-copy.js `same` (Home, a show's five
// tabs and a game's page, beside another build) doesn't reach. The NFL's tabs and its first matchup, that game's live view opened, a watch along opened
// and started and its close, and every page of Settings, Games and About. Each: drawn (something to read), nothing wider than the phone, no error on the
// page, nothing the server refused or failed at, never "not found".
//
//   node scripts/dev-test/release-walk.js --db=restore_<name> --port=3142 [--who=1,2,3] [--shots=<dir>]
//
// The release up on that copy: TRY_DB=restore_<name> TRY_HOST=localhost bash scripts/server/try-release.sh up <the release> 3142. It starts a watch along,
// so it writes to the copy. People by number; the pictures are of real people and stay on this machine. Exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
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
const AT = `http://localhost:${arg("port", "3142")}`;
const SHOTS = arg("shots", ".ui-atlas/release-walk");
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); };
const short = (s) => s.replace(AT, "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "#").slice(0, 160);
// A show's colour is read from a picture the page may already hold without leave to read it: known (home-copy.js).
const known = (e) => /blocked by CORS policy|net::ERR_FAILED https:\/\/image\.tmdb\.org/.test(e);

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const tokens = [];
  fs.mkdirSync(SHOTS, { recursive: true });
  try {
    const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 1"))[0].id;
    const people = await q(`SELECT u.id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 ORDER BY u."createdAt"`, [couch]);
    for (const n of arg("who", "1,2,3").split(",").map(Number)) {
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, people[n - 1].id]);
      tokens.push(token);
      const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
      const ask = async (u) => (await fetch(AT + u, { headers: { cookie: `better-auth.session_token=${value}` } })).json();
      const b = await open({ width: 390, height: 844 });
      const { page } = b;
      await page.context().addCookies([{ name: "better-auth.session_token", value, url: AT }, { name: "gys_tour", value: "off", url: AT }]);
      const refused = [];
      page.on("response", (r) => r.url().startsWith(AT) && r.status() >= 400 && refused.push(`${r.status()} ${short(r.url())}`));
      let shot = 0;
      /** What's on the phone now, said and kept. */
      const look = async (what) => {
        await b.quiet(700, 20000);
        await page.waitForTimeout(600);
        // A block that stands for what's coming, on the page or over it: ten seconds and it's a finding.
        const waits = () => page.evaluate(() => [...document.querySelectorAll(".animate-pulse")].filter((x) => { const r = x.getBoundingClientRect(); return r.height > 60 && r.width > 120 && r.top < innerHeight && r.bottom > 0 && document.elementsFromPoint(r.left + r.width / 2, Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2)))[0]?.closest(".animate-pulse"); }).length);
        const t0 = Date.now();
        while ((await waits()) && Date.now() - t0 < 10000) await page.waitForTimeout(250);
        const stuck = await waits(), took = Date.now() - t0;
        const text = await page.evaluate(() => document.body.innerText);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        const errors = b.errors.splice(0).filter((e) => !known(e));
        const no = refused.splice(0);
        const wrong = [stuck && "still loading after ten seconds", text.trim().length < 60 && "nothing to read", wide > 1 && `${wide} px wider`, errors[0] && `error: ${short(errors[0])}`, no[0] && `refused: ${no.slice(0, 3).join(", ")}`, /page (isn’t|isn't|could not be|not) (here|found)/i.test(text) && "not found"].filter(Boolean);
        say(!wrong.length, `person ${n}: ${what}${wrong.length ? `: ${wrong.join("; ")}` : took > 1500 ? `, loading ${(took / 1000).toFixed(1)} s more` : ""}`);
        await page.screenshot({ path: path.join(SHOTS, `p${n}-${String(++shot).padStart(2, "0")}-${what.replace(/\W+/g, "-")}.png`) });
      };
      const to = async (u, what) => { await page.goto(AT + u, { waitUntil: "load" }); await look(what); };

      await to("/games", "Games");
      for (const p of ["", "notifications", "privacy", "yours", "account", "reddit", "help", "record"]) await to(`/settings${p ? `?page=${p}` : ""}`, `Settings${p ? `, ${p}` : ""}`);
      await to("/about", "About");

      for (const tab of ["schedule", "games", "players", "chat"]) await to(`/league/football/nfl/${tab}`, `the NFL, ${tab}`);
      await page.goto(`${AT}/league/football/nfl/schedule`, { waitUntil: "load" });
      const event = arg("event", "") || (await page.locator("[data-game-card]").first().getAttribute("data-game-card", { timeout: 20000 }).catch(() => null));
      refused.splice(0);
      if (event) {
        await to(`/league/football/nfl/game/${event}`, "an NFL matchup");
        await to(`/league/football/nfl/schedule?page=live&league=football%2Fnfl&event=${event}`, "its live view");
      } else say(false, `person ${n}: no NFL game to open (--event=)`);

      const home = await ask("/api/me/home");
      for (const s of home.shows.slice(0, 3)) {
        const id = s.seasonId ?? s.id, i = home.shows.indexOf(s) + 1;
        await to(`/show/${id}/tonight?page=watch`, `show ${i}, its watch along`);
        const start = page.locator("button[data-start]").first();
        if (!(await start.count())) { console.log(`      (person ${n}, show ${i}: nothing to start)`); continue; }
        const way = await start.getAttribute("data-start");
        await start.click();
        await page.waitForTimeout(2500);
        await look(`show ${i}, its watch along started (${way})`);
        await page.goBack();
        await look(`show ${i}, back out of it`);
      }
      await b.close();
    }
  } finally {
    await q("DELETE FROM session WHERE token = ANY($1)", [tokens]).catch(() => {});
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "every one as it should be");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
