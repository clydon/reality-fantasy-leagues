// Dev-only: a finished season walked as somebody watching it for the first time (docs/PLAN-back-seasons.md, A3), on a built release over a local
// copy that has it (library.js try <name> --go --db=restore_<name>): each page at each mark, whole, at 390.
//
//   TRY_DB=restore_<name> TRY_HOST=localhost bash scripts/server/try-release.sh up <release.tgz> 3134
//   node scripts/dev-test/back-season-walk.js --db=restore_<name> --port=3134 --season=survivor:48 --shots=<dir> [--marks=0,1,7,end] [--game=outlast]
//        [--pages=tonight,episodes,episode,cast,stats,person,games,how] [--add=<words typed in Add a show>|<more>] [--draw=<a script run on that page: an idea drawn over the real screen>]
//
// A newcomer of its own (zt_back, with a couch of two) follows the season; at each mark every page is opened, and what's said is searched for what
// it mustn't say: somebody out after where they are, named as gone. With --game, one is started at Episode 1 and caught up to each mark.
// Prints PASS/FAIL and counts, never a name: the season's results are somebody else's to find out. Its rows go when it ends; pictures stay out of
// the repo. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { onScreen, open } = require("./browser");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db", ""))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db", "")}`;
const AT = `http://localhost:${arg("port", "3134")}`;
const SHOTS = arg("shots", "");
if (!SHOTS) throw new Error("--shots=<a folder outside the repo>");
const [slug, number] = arg("season", "survivor:48").split(":");
let bad = 0;
const say = (ok, what) => (ok || bad++, console.log(`${ok ? "PASS" : "FAIL"}  ${what}`));

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  fs.mkdirSync(SHOTS, { recursive: true });
  const season = (await q("SELECT ss.id, ss.episode_count AS eps FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(number)]))[0];
  if (!season) throw new Error(`no ${slug} ${number} here`);
  const marks = arg("marks", `0,1,7,${season.eps}`).split(",").map((x) => (x === "end" ? season.eps : Number(x)));
  const out = await q("SELECT castaway_name AS name, min(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted' GROUP BY 1", [season.id]);
  const down = async () => {
    await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE name = 'ZT back couch')");
    await q("DELETE FROM couches WHERE name = 'ZT back couch'");
    await q(`DELETE FROM "user" WHERE id LIKE 'zt_back%'`);
  };
  await down();
  let b;
  try {
    for (const [id, name] of [["zt_back", "Alex"], ["zt_back2", "Riley"]]) await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [id, name]);
    const couch = (await q("INSERT INTO couches (name, created_by) VALUES ('ZT back couch', 'zt_back') RETURNING id"))[0].id;
    for (const id of ["zt_back", "zt_back2"]) await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, id]);
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, 'zt_back', now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token]);
    const signed = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    b = await open({ width: 390, height: 844, keep: true });
    onScreen(b.page);
    const { page, quiet } = b;
    await page.context().addCookies([{ name: "better-auth.session_token", value: signed, url: AT }, { name: "gys_tour", value: "off", url: AT }]);
    const settled = async () => {
      await quiet(700, 25000);
      let last = "";
      for (let since = Date.now(), t0 = since; Date.now() - since < 1200 && Date.now() - t0 < 20000; await page.waitForTimeout(150)) {
        const now = await page.evaluate(() => document.body.innerText + [...document.images].filter((i) => !i.complete).length);
        if (now !== last) [last, since] = [now, Date.now()];
      }
      return last;
    };
    const look = async (name, to, mark) => {
      await page.goto(`${AT}${to}`, { waitUntil: "domcontentloaded" });
      const text = await settled();
      await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.offsetWidth > 0).length);
      // Words that say somebody's gone, on the line that names them or the next.
      const lines = text.split("\n").map((x) => x.trim()).filter(Boolean);
      const later = out.filter((o) => o.n > mark && lines.some((l, i) => l.includes(o.name.split(" ")[0]) && /voted out|went home|lost fire|sole survivor|winner|runner/i.test(`${l} ${lines[i + 1] ?? ""}`)));
      say(text.length > 120 && !/something went wrong|not found|undefined|\[object/i.test(text) && !/\bNaN\b/.test(text) && wide <= 0 && !broken, `${name}: ${text.length} letters${wide > 0 ? `, ${wide}px too wide` : ""}${broken ? `, ${broken} pictures that don't load` : ""}`);
      if (later.length) say(false, `${name}: ${later.length} who left later may be given away (look at the picture)`);
      return text;
    };
    if (arg("add", "")) {
      await page.goto(`${AT}/home`, { waitUntil: "domcontentloaded" });
      await settled();
      await page.screenshot({ path: path.join(SHOTS, "home-new.png") });
      // Add a show, and what each of these finds: a show with fifty seasons is one show to whoever's looking for it.
      const catalog = await page.request.get(`${AT}/api/catalog`);
      say(catalog.ok(), `the list of shows: ${((await catalog.body()).length / 1024).toFixed(0)} KB, ${(await catalog.json()).seasons.length} seasons`);
      const typed = async (words) => {
        await page.goto(`${AT}/home`, { waitUntil: "domcontentloaded" });
        await settled();
        await page.locator("[data-add-show-poster]").first().click();
        await page.locator("[data-add-show] input").first().fill(words);
        await page.waitForTimeout(1500);
        await settled();
      };
      for (const [i, words] of arg("add", "").split("|").entries()) {
        await typed(words);
        await page.screenshot({ path: path.join(SHOTS, `add-${i}.png`) });
        const rows = await page.locator("[data-hit]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-hit")} (${e.getAttribute("data-hit-kind")})`));
        console.log(`  "${words}" finds ${rows.length}: ${rows.join(" | ")}`);
        if (!rows.length) continue;
        await page.locator("[data-hit]").first().click();
        // Its other seasons are asked of the listings once it's open.
        await page.locator("[data-where-season-pick]").first().waitFor({ timeout: 12000 }).catch(() => undefined);
        await settled();
        await page.screenshot({ path: path.join(SHOTS, `add-${i}-pick.png`) });
        const choices = await page.locator("[data-where-season-pick] option").allInnerTexts();
        console.log(`  its seasons: ${choices.length ? `${choices.length}, ${choices.slice(0, 3).join(" | ")} … ${choices.at(-1)}` : "no choice offered"}`);
        if (!arg("draw", "")) continue;
        // The idea on both: what a tap opens, then the list itself.
        for (const on of ["pick-drawn", "drawn"]) {
          if (on === "drawn") await typed(words);
          console.log(`  drawn: ${await page.evaluate(`(${fs.readFileSync(arg("draw", ""), "utf8")})(${JSON.stringify(words)})`)}`);
          await settled();
          await page.screenshot({ path: path.join(SHOTS, `add-${i}-${on}.png`) });
        }
      }
    }
    const r = await page.request.put(`${AT}/api/me/follows/${season.id}`, { data: { following: true } });
    say(r.ok(), `followed (${r.status()})`);
    let game = null;
    if (arg("game", "")) {
      const g = await page.request.post(`${AT}/api/seasons/${season.id}/start?couch=${couch}`, { data: { game: arg("game", ""), from: 1, tell: false } });
      const body = await g.json().catch(() => ({}));
      say(g.ok(), `a game started: ${g.ok() ? "" : `${g.status()} ${body.error ?? ""}`}`);
      game = body.leagueId ?? body.id ?? null;
    }
    const pages = arg("pages", "tonight,episodes,episode,cast,stats,person,games,how").split(",");
    const who = (await q("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order LIMIT 1", [season.id]))[0].name;
    let played = 0;
    for (const m of marks) {
      // With a game on, where you are moves by its reveals: each episode's pick made and revealed on the way there, as they'd be on the page.
      const ask = async (method, to, data) => {
        const res = await page.request.fetch(`${AT}${to}`, { method, data });
        return { status: res.status(), json: await res.json().catch(() => ({})) };
      };
      for (; game && arg("game", "") === "survivalPool" && played < m; played++) {
        const g = (await ask("GET", `/api/seasons/${season.id}/games?only=${game}&couch=${couch}`)).json.games?.[0];
        const move = await require("./back-season-play.js").makeMove(ask, g, { league: game, went: new Map(out.map((o) => [o.name, o.n])), n: played + 1 });
        const seen = move.error ? null : await ask("POST", `/api/seasons/${season.id}/reveal`, { episode: played + 1, couch });
        if (move.error || seen.status !== 200) {
          say(false, `Episode ${played + 1}: ${move.error ?? `its reveal ${seen.status} ${seen.json.error ?? ""}`}`);
          break;
        }
      }
      if (!game) await q("UPDATE show_follows SET seen_through = $2, updated_at = now() WHERE user_id = 'zt_back' AND season_id = $1", [season.id, m]);
      // The mark's moved under the phone here, so what it kept of the last one goes (a person moving it asks again by itself).
      await page.evaluate(async () => {
        localStorage.clear();
        for (const d of (await indexedDB.databases?.()) ?? []) indexedDB.deleteDatabase(d.name);
        for (const k of (await caches?.keys?.()) ?? []) await caches.delete(k);
      }).catch(() => undefined);
      const at = String(m).padStart(2, "0");
      const to = {
        tonight: `/show/${season.id}/tonight`,
        episodes: `/show/${season.id}/episodes`,
        episode: `/show/${season.id}/episodes?page=ep${Math.max(1, m)}`,
        cast: `/show/${season.id}/cast`,
        stats: `/show/${season.id}/cast?view=stats`,
        person: `/show/${season.id}/cast?who=${encodeURIComponent(who)}`,
        games: `/show/${season.id}/games`,
        how: `/show/${season.id}/tonight?page=how-it-works`,
      };
      for (const p of pages) await look(`${at}-${p}`, to[p], m);
      if (game) await look(`${at}-game`, `/show/${season.id}/game/${game}`, m);
    }
  } finally {
    if (b) await (b.browser ?? b).close().catch(() => undefined);
    await down();
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
