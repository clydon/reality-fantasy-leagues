// Dev-only: how somebody who leaves and comes back reads (docs/PLAN-returns.md), as pictures at a phone's size, from source with no package (page-here.js).
// Two made-up shows on a database of their own, made for it and dropped after: one where viewers vote people back in, and one that keeps whoever's
// voted out somewhere until they win their way back ("the Edge"). And on asking (--shows=): `sprung`, the first with its way back kept till the
// episode it's sprung in (season-file.ts LaterRules), and `over`, a season to its finale that somebody who came back wins. Everybody in them is
// made up, drawn faces and all.
//
//   node scripts/dev-test/returns-look.js [--shows=back,edge,sprung,over] [--pages=tonight,cast,...] [--out=.ui-atlas/returns] [--width=390] [--height=844] [--port=3171] [--keep] [--serve]
//        [--root=<another checkout, for what it was before>]
//
// Alex has seen the night somebody comes back (Episode 6), Riley hasn't (5): every page drawn for both says what each may know. Heavy (the app and a browser):
// through the turn queue. Writes <show>-<who>-<page>.png and .txt, and lists words over words (overlaps.js) and anything a page threw.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const base = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(base.hostname)) throw new Error("a local server only");
const dbAt = (db) => Object.assign(new URL(base.toString()), { pathname: `/${db}` }).toString();
const NAME = arg("root") ? "zt_returns_was" : "zt_returns_look";
process.env.AUTH_DATABASE_URL = dbAt(NAME);
const PORT = Number(arg("port", "3171"));
process.env.BASE = `http://127.0.0.1:${PORT}`;
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "TMDB_READ_TOKEN", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
const OUT = arg("out", path.join(".ui-atlas", "returns"));
const W = Number(arg("width", "390"));
const H = Number(arg("height", "844"));
const PASS = "zt-pass-12345";
const { fileOf, day, CAST } = require("./library-fixture");

/** A drawn face, so nobody real is in it: skin, hair and a shirt from their place in the cast. */
const faceOf = (i) => {
  const skin = ["#f1c9a5", "#8d5a3b", "#d9a06b", "#5b3a29", "#e8b58c", "#c98d5e", "#f4d3b5", "#7a4a2e", "#b97c50", "#e0ab82"][i % 10];
  const hair = ["#2b1a12", "#0f0d0c", "#7a3e1d", "#1a1413", "#c99b4a", "#3b2417", "#9c4a2a", "#111", "#5a4636", "#20140f"][i % 10];
  const top = ["#c8553d", "#2f6f8f", "#6b8f3a", "#8a4f9e", "#c79a2b", "#3f7d6e", "#a43f5b", "#46589c", "#b8693a", "#4b7f4f"][i % 10];
  const back = ["#cfe3ea", "#e9dccb", "#d6e4cf", "#e6d3dd", "#d3d8ea"][i % 5];
  const long = i % 2 === 1;
  return `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><rect width="80" height="100" fill="${back}"/>${long ? `<path d="M18 44c0-20 10-30 22-30s22 10 22 30l3 32H15z" fill="${hair}"/>` : ""}<path d="M8 100c2-20 14-27 32-27s30 7 32 27z" fill="${top}"/><rect x="33" y="58" width="14" height="19" rx="6" fill="${skin}"/><ellipse cx="40" cy="42" rx="16" ry="20" fill="${skin}"/><path d="M23 40c-1-16 7-24 17-24s18 8 17 24c-4-9-9-12-17-12s-13 3-17 12z" fill="${hair}"/><circle cx="34" cy="43" r="1.8" fill="#1b1411"/><circle cx="46" cy="43" r="1.8" fill="#1b1411"/><path d="M34 52q6 5 12 0" stroke="#1b1411" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`
  ).toString("base64")}`;
};

const V = "Evicted by House Vote";
/** The two seasons: who goes and who comes back, by episode (names by their place in the cast). */
const SHOWS = {
  back: {
    name: "The Long House", ids: 9900041, twist: { id: "wayBack", name: "The way back", summary: "Viewers vote somebody who left back in.", type: "comeback", who: "peopleWhoLeft", how: "viewersVote" },
    nights: { 1: [["out", 9]], 2: [["out", 8]], 3: [["out", 2]], 4: [["out", 7]], 5: [["out", 6]], 6: [["back", 2], ["out", 5]] },
  },
  edge: {
    name: "Castaway Key", ids: 9900051, twist: { id: "edge", name: "The Edge", summary: "Whoever's voted out waits there for a way back.", type: "comeback", who: "peopleWhoLeft", how: "winHeadToHead", place: "the Edge" },
    nights: { 1: [["out", 9]], 2: [["out", 8], ["gone", 9]], 3: [["out", 2]], 4: [["out", 7]], 5: [["out", 6]], 6: [["back", 2], ["out", 5], ["gone", 8]] },
  },
  sprung: {
    name: "The Quiet House", ids: 9900061, twist: { id: "wayBack", name: "The Side Door", summary: "One of whoever's been evicted wins a way back in.", type: "comeback", who: "peopleWhoLeft", how: "winHeadToHead", place: "the Attic" }, from: 6,
    says: "Nobody evicted had gone home: they were in the Attic, and one of them is back",
    nights: { 1: [["out", 9]], 2: [["out", 8]], 3: [["out", 2]], 4: [["out", 7]], 5: [["out", 6]], 6: [["back", 2], ["out", 5]] },
  },
  over: {
    name: "The Last House", ids: 9900071, twist: { id: "wayBack", name: "The way back", summary: "Viewers vote somebody who left back in.", type: "comeback", who: "peopleWhoLeft", how: "viewersVote" }, last: 7,
    nights: { 1: [["out", 9]], 2: [["out", 8]], 3: [["out", 2]], 4: [["out", 7]], 5: [["out", 6]], 6: [["back", 2], ["out", 5], ["out", 3]], 7: [["out", 4], ["Finalist", 0], ["Finalist", 1], ["Season Winner", 2]] },
  },
};
const TOLD = { 1: "A quick alliance and a quicker exit.", 2: "The house turns on its loudest voice.", 3: "Cal trusts the wrong people.", 4: "A plan everybody knew about but Hal.", 5: "Gus runs out of road.", 7: "One of them was never meant to be there.", 6: "The door opens, and it's Cal." };

const PAGES = {
  tonight: { at: (s) => `/show/${s}/tonight`, ready: "[data-a2-roster], [data-night-plate], [data-a2-couch]" },
  lasttime: { at: (s) => `/show/${s}/tonight`, ready: "[data-recap-pager]", to: "[data-recap-pager]" },
  whosleft: { at: (s) => `/show/${s}/tonight`, ready: "[data-a2-roster]", to: "[data-a2-roster]" },
  cast: { at: (s) => `/show/${s}/cast?view=faces`, ready: "[data-face-wall]" },
  face: { at: (s) => `/show/${s}/cast?who=${encodeURIComponent(CAST[2])}`, ready: "[role=dialog]:visible", of: "[role=dialog]" },
  facegone: { at: (s) => `/show/${s}/cast?who=${encodeURIComponent(CAST[7])}`, ready: "[role=dialog]:visible", of: "[role=dialog]" },
  episodes: { at: (s) => `/show/${s}/episodes`, ready: "main" },
  episode: { at: (s, m) => `/show/${s}/episodes?page=ep${m}`, ready: "[data-record]" },
  games: { at: (s) => `/show/${s}/games`, ready: "[data-show-us]" },
  start: { at: (s) => `/show/${s}/games`, ready: "[data-show-us]", tap: /^Start a game$/, then: "[data-start-show]" },
  every: { at: (s) => `/show/${s}/games`, ready: "[data-show-us]", tap: /^Start a game$/, then: "[data-start-every]", tap2: "[data-start-every]" },
  how: { at: (s) => `/show/${s}/games?page=how-it-works`, ready: "[data-jump-to]" },
  updates: { at: (s) => `/show/${s}/games?page=how-it-works`, ready: "[data-jump-to]", to: "text=Updates" },
  pool: { at: (s, m, g) => `/show/${s}/game/${g.survivalPool}`, ready: "[data-game-page], [data-league-page]" },
  outlast: { at: (s, m, g) => `/show/${s}/game/${g.outlast}`, ready: "[data-league-page]" },
  lineup: { at: (s, m, g) => `/show/${s}/game/${g.weeklyLineup}`, ready: "[data-league-page]" },
  reveal: { at: (s, m) => `/show/${s}/tonight?page=reveal&ep=${m}&watched=1`, ready: "[data-stage]", reveal: true },
};

async function main() {
  const admin = new Pool({ connectionString: dbAt("postgres") });
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${NAME}`);
  const own = new Pool({ connectionString: dbAt(NAME) });
  const { getMigrations } = await import("better-auth/db/migration");
  const { username, admin: roles } = await import("better-auth/plugins");
  await (await getMigrations({ database: own, plugins: [username(), roles()] })).runMigrations();
  await require("../../db/migrate.js").migrate(own);
  const q = async (s, p) => (await own.query(s, p)).rows;
  const site = await require("./page-here").serve({ port: PORT });
  const lib = (p) => site.app.load(`src/${p}`);
  const S = require("../../src/lib/game/state-logic.js");

  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASS);
  const people = {};
  for (const [id, name] of [["zt_rl_alex", "Alex"], ["zt_rl_riley", "Riley"]]) {
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, $2, $1 || '@example.com', true, $1, $1, true, now() - interval '60 days', now())`, [id, name]);
    await q(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1 || '-a', $1, 'credential', $1, $2, now(), now())`, [id, hash]);
    people[name.toLowerCase()] = { id, name, username: id };
  }
  const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('The Porch', $1) RETURNING id", [people.alex.id]);
  for (const p of Object.values(people)) await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch.id, p.id]);

  const { importSeason } = lib("lib/server/library/import.ts");
  const { startGame } = lib("lib/server/start-game.ts");
  const { withLeagueLock } = lib("lib/server/db.ts");
  const { syncSeasonLeagues } = lib("lib/server/season-decisions.ts");
  const world = {};
  for (const key of arg("shows", "back,edge").split(",")) {
    const w = SHOWS[key];
    const file = fileOf({ episodes: [] });
    file.show.tv = { ...file.show.tv, id: w.ids, name: w.name, url: `https://www.tvmaze.com/shows/${w.ids}` };
    file.show.tmdb = null;
    file.show.art = { poster: null, backdrop: null, logo: null };
    file.season.tv = { id: w.ids + 1, number: 1, episodeOrder: w.last ?? 9, premiereDate: day(3), endDate: day(59) };
    file.season.episodes = Array.from({ length: w.last ?? 9 }, (_, i) => ({ id: w.ids * 10 + i, season: 1, number: i + 1, type: "regular", name: ["First Night", "Loud", "Trust Me", "Everybody Knew", "Out of Road", "The Door Opens", "Seven", "Eight", "Nine"][i], airdate: day(3 + i * 7), airstamp: `${day(3 + i * 7)}T01:00:00Z`, runtime: 60 }));
    file.rules.answer = { ...file.rules.answer, show: w.name, twists: [...(file.rules.answer.twists ?? []), ...(w.from ? [] : [arg("root") ? JSON.parse(JSON.stringify({ ...w.twist, place: undefined })) : w.twist])] };
    if (w.from) file.season.rules = { later: [{ from: w.from, says: w.says, blocks: { twists: [w.twist] } }] };
    file.cast.answer.castaways = file.cast.answer.castaways.map((c) => ({ ...c, photoUrl: "" }));
    const put = await importSeason(file, { go: true });
    if (!put.kept) throw new Error(put.problems.join("; "));
    const sid = put.seasonId;
    for (const [i, name] of CAST.entries()) await q("UPDATE season_cast SET photo_url = $3 WHERE season_id = $1 AND name = $2", [sid, name, faceOf(i + (key === "edge" ? 3 : 0))]);
    const leagues = {};
    for (const game of ["weeklyLineup", "outlast", "survivalPool"]) {
      const g = await startGame(people.alex, sid, couch.id, { game, tell: false });
      leagues[game] = g.leagueId;
      await withLeagueLock(g.leagueId, async (s, client) => {
        const seat = S.addPlayer(s, "Riley").id;
        await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [g.leagueId, people.riley.id, seat]);
        s.castaways.forEach((c) => (c.photoUrl = faceOf(CAST.indexOf(c.name) + (key === "edge" ? 3 : 0))));
        if (S.gameOf(s).get.by !== "draft") return;
        // Alex has Ada, Cal, Eli and Gus; Riley the ones between.
        s.castaways.forEach((c) => CAST.indexOf(c.name) < 8 && Object.assign(c, { ownerIds: [s.players[CAST.indexOf(c.name) % 2].id], acquiredVia: "draft" }));
        s.draftPicksMade = 8;
        s.draftForceStarted = true;
      });
    }
    await q("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true) ON CONFLICT DO NOTHING", [people.riley.id, sid]);
    await q("UPDATE season_episodes SET air_at = now() + make_interval(days => (number - $2::int) * 7 + $3::int) WHERE season_id = $1", [sid, w.last ?? 7, w.last ? -2 : 3]);
    await q("UPDATE show_seasons SET results_by = 'admin', status = $2 WHERE id = $1", [sid, w.last ? "completed" : "airing"]);
    const put1 = (n, kind, name, method, type) =>
      q(`INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, confidence, from_research, status, decided_at, created_at, sources) VALUES ($1, $2, false, $3, $4, $5, $6, 'high', false, 'accepted', clock_timestamp(), clock_timestamp(), ARRAY['https://example.com/a', 'https://example.com/b'])`, [sid, n, kind, name, method, type]);
    for (let n = 1; n <= (w.last ?? 6); n++) {
      for (const [what, i] of w.nights[n]) {
        if (what === "out") await put1(n, "elimination", CAST[i], V, "");
        else if (what !== "back" && what !== "gone") await put1(n, "elimination", CAST[i], what, "");
        else await put1(n, "event", CAST[i], "", `${w.twist.id}${what === "back" ? "CameBack" : "OutForGood"}`);
      }
      await put1(n, "event", CAST[n % 2 ? 0 : 4], "", "headOfHouseholdCompetitionWon");
      await put1(n, "event", CAST[n % 3 === 0 ? 1 : 3], "", "powerOfVetoWon").catch(() => {});
      await q("UPDATE season_episodes SET headline = $3, summary = $4 WHERE season_id = $1 AND number = $2", [sid, n, TOLD[n], `${TOLD[n]} Everything else that night was made up for these pictures.`]);
      await syncSeasonLeagues(sid, null);
    }
    // What each played: a pick an episode, and a lineup of three of theirs still in it.
    const PICKS = { Alex: [0, 1, 2, 3, 4, 5], Riley: [1, 0, 3, 4, 6, 3] };
    for (const id of [leagues.survivalPool, leagues.weeklyLineup])
      await withLeagueLock(id, async (s) => {
        const idOf = (i) => s.castaways.find((c) => c.name === CAST[i]).id;
        for (const p of s.players)
          for (const ep of s.episodes.filter((e) => e.number <= (w.last ?? 6))) {
            const mine = p.name === "Riley" ? "Riley" : "Alex";
            if (id === leagues.survivalPool) {
              if (PICKS[mine][ep.number - 1] !== undefined) ep.picks = [...(ep.picks ?? []).filter((x) => x.playerId !== p.id), { playerId: p.id, castawayId: idOf(PICKS[mine][ep.number - 1]) }];
            } else ep.lineups = { ...(ep.lineups ?? {}), [p.id]: (mine === "Riley" ? [1, 3, 5] : ep.number > 3 && ep.number < 7 ? [0, 4, 6] : [0, 2, 4]).map(idOf) };
          }
      });
    for (const [who, n] of [["alex", w.last ?? 6], ["riley", (w.last ?? 6) - 1]]) {
      await q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [people[who].id, sid, n]);
      await q("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [people[who].id, Object.values(leagues), n]);
    }
    world[key] = { sid, leagues };
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "world.json"), JSON.stringify(world, null, 2));
  if (args.includes("--serve")) return console.log(`up: ${site.url}, zt_rl_alex and zt_rl_riley, ${PASS}`);

  const { open, tapStage } = require("./browser");
  const { overlapsIn } = require("./overlaps");
  for (const who of arg("who", "alex,riley").split(",")) {
    const errors = [];
    const { page, close } = await open({ user: `zt_rl_${who}`, pass: PASS, width: W, height: H, motion: arg("motion", "off") });
    page.on("pageerror", (e) => errors.push(e.message));
    for (const [key, w] of Object.entries(world))
      for (const name of arg("pages", "tonight,cast,face,facegone,episodes,episode,games,outlast,lineup,reveal").split(",")) {
        const p = PAGES[name];
        const mark = (SHOWS[key].last ?? 6) - (who === "alex" ? 0 : 1);
        const file = path.join(OUT, `${key}-${who}-${name}`);
        errors.length = 0;
        try {
          await page.setViewportSize({ width: W, height: H });
          await page.goto(process.env.BASE + p.at(w.sid, mark, w.leagues), { waitUntil: "load" });
          await page.locator(p.ready).first().waitFor({ timeout: 45000 });
          await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(900);
          if (p.tap) {
            await page.getByRole("button", { name: p.tap }).first().click();
            await page.locator(p.then).first().waitFor({ timeout: 45000 });
            if (p.tap2) await page.locator(p.tap2).first().click();
            await page.waitForTimeout(2500);
          }
          if (p.reveal) {
            const said = [];
            for (let i = 0; i < 12; i++) {
              const stage = page.locator("[data-stage]").first();
              if (!(await stage.count())) break;
              const text = (await stage.innerText()).trim();
              if (said.at(-1) === text) break;
              said.push(text);
              await page.waitForTimeout(1300);
              await page.screenshot({ path: `${file}-${String(i + 1).padStart(2, "0")}.png` });
              await tapStage(stage).catch(() => {});
              await page.waitForTimeout(700);
            }
            fs.writeFileSync(`${file}.txt`, said.map((x, i) => `--- slide ${i + 1}\n${x}`).join("\n"));
            console.log(`${key} ${who} ${name}: ${said.length} slides${errors.length ? ` ERRORS ${errors[0].slice(0, 200)}` : ""}`);
            continue;
          }
          // (What's further down comes in as it's scrolled to.)
          if (p.to) await page.locator(p.to).last().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 160)).then(() => page.waitForTimeout(1500));
          await page.screenshot({ path: `${file}-1.png` });
          if (p.to) {
            console.log(`${key} ${who} ${name}${errors.length ? ` ERRORS ${errors[0].slice(0, 200)}` : ""}`);
            continue;
          }
          fs.writeFileSync(`${file}.txt`, (await page.locator(p.of ?? "body").last().innerText()).replace(/\n{2,}/g, "\n"));
          const over = await overlapsIn(page, H);
          await page.addStyleTag({ content: ".nd-tabbar{display:none!important}" });
          const h = await page.evaluate((sel) => (sel ? ([...document.querySelectorAll(sel)].at(-1)?.scrollHeight ?? 0) + 60 : document.documentElement.scrollHeight), p.of ?? null);
          await page.setViewportSize({ width: W, height: Math.min(Math.max(h, H), 6000) });
          await page.waitForTimeout(500);
          await page.screenshot({ path: `${file}.png` });
          console.log(`${key} ${who} ${name}${over.length ? ` OVERLAP ${JSON.stringify(over.slice(0, 3))}` : ""}${errors.length ? ` ERRORS ${errors.slice(0, 2).join(" | ").slice(0, 300)}` : ""}`);
        } catch (e) {
          await page.screenshot({ path: `${file}-failed.png` }).catch(() => {});
          console.log(`${key} ${who} ${name} FAILED: ${e.message.split("\n")[0]}${errors.length ? ` ERRORS ${errors.slice(0, 2).join(" | ").slice(0, 300)}` : ""}`);
        }
      }
    await close();
  }
  await site.close();
  await own.end();
  if (!args.includes("--keep")) await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.end();
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
