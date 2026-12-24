// Dev-only test bank: every game idea made through the real Start a game (docs/PLAN-e2e-games.md step E2). For each idea that
// creatable.js finds a tap path for (its JSON: .ui-atlas/e2e/creatable.json), the path replayed in a browser at a phone's size on
// the real sheet, on a zt couch on a taped season of the idea's show kind, then Start, then the league's settings.game read from
// the database and compared with the idea's shape (creatable.js shape/diff: the engine's full spec, defaults cancelled).
//   pass   the same shape (a stepper's numbers may differ: each listed);
//   fail   a different shape (what's missing and extra listed), or a step that couldn't be tapped or didn't take (the step
//          and why: a UI finding unless it says "driver:", which is this script not knowing the screen yet);
//   skip   no taped season of that show kind here, or a sport (no taped sports season yet).
// After each tap it reads the sheet's game (the dev-only data-e2e-game readout in bold-sheet.tsx) and checks the move took.
// Shots per idea in --out/<id>/: 1-setup (the setup as set, whole), 2-made (Made, with Undo), 3-game (the game page),
// 4-games-tab (its Games tab row). results.json holds every idea's verdict; a run resumes where it stopped (--again redoes).
//
// Every result keeps the plan's two verdicts apart: `objective` (this script's pass or fail) and `subjective` (left null here:
// a reviewer's, from the shots, against the plan's rubric).
//
// Needs: a dev server on --db with this branch's code (data-e2e-game is dev only), its AI keys blanked:
//   NEXT_DIST_DIR=.next-e BETTER_AUTH_URL=http://localhost:3013 ANTHROPIC_API_KEY= LLM_BROWSER_API_URL= LLM_BROWSER_API_KEY= \
//     npx next dev -p 3013
// and the tapes loaded in --db (LLM_BROWSER_API_URL=http://127.0.0.1:8765 node scripts/dev-test/tapes.js load <show> <season>;
// it asks no bot): Survivor 50, The Traitors 4, The Challenge 41, Dancing with the Stars 34 (Below Deck 11 and 12 don't load:
// "Who's in it is still missing").
//
//   node scripts/dev-test/e2e-create.js up     [--db=reality_fantasy_leagues] [--shards=n] [--no-art]   (test-art.js: real art, cached)   the zt-e2e- copies of the seasons, four zt_e2e_
//                                                                              people and a couch for each show
//   node scripts/dev-test/e2e-create.js run    [--base-url=http://localhost:3013] [--ids=a,b | --only=<regex>] [--again]
//                                              [--keep] (leave each game; by default it's taken off after its shots)
//                                              [--out=.ui-atlas/e2e/create] [--width=390 --height=844]
//        [--case=couch | solo | bots]           who's playing (the user, 2026-12-08: "two extra cases in the matrix of tests: solo, and
//                                              bots"): couch (default) the four of the couch; solo the maker alone on a couch of one (a
//                                              practice couch: Just me on a couch of four only says Start tells nobody); bots the couch of
//                                              four with a computer player (Who's playing › Computer players), where bots play the game.
//                                              Each case has its own results-<case>.json and shots under --out/<case>/ (couch: --out).
//        [--seats=k]                             which set of people it plays as (its shard's by default; up --shards=n makes them)
//        [--shard=k/n] [--base-url=...]          every n-th idea from the k-th, on its own dev server: shards run side by side
//                                              (a second server: NEXT_DIST_DIR=.next-e2 ... npx next dev -p 3015; each needs
//                                              about 1.5 GB). Shard k plays as its own people on its own couches (up --shards=n).
//                                              A dead server stops the run (STOP, nothing recorded) instead of failing ideas.
//   node scripts/dev-test/e2e-create.js report [--case=...]                                 the results as a table (results.md beside)
//   node scripts/dev-test/e2e-create.js down                                    everything up made: zt-e2e- shows (their
//                                                                              seasons, games), the couches, the zt_e2e_ people
// zt rows only; refuses a non-local database; no paid AI (the server's keys blank; nothing here asks one).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
// The database .env.local names (the main folder's reality_fantasy_leagues; a lane's own copy, which its dev server reads), unless --db.
const DBNAME = opt("db", /\/([^/?]+)(\?.*)?$/.exec(process.env.AUTH_DATABASE_URL || "")?.[1] || "reality_fantasy_leagues");
process.env.AUTH_DATABASE_URL = (process.env.AUTH_DATABASE_URL || "").replace(/\/([^/?]+)(\?.*)?$/, (m, d, q) => `/${DBNAME}${q ?? ""}`);
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL)) throw new Error("e2e-create runs against a local database only");
process.env.BASE = opt("base-url", process.env.BASE || "http://localhost:3013");
const BASE = process.env.BASE;
const OUT = path.resolve(opt("out", ".ui-atlas/e2e/create"));
const W = Number(opt("width", 390)), H = Number(opt("height", 844));
const FIXTURE = path.join(OUT, "fixture.json");
const CASE = opt("case", "couch");
if (!["couch", "solo", "bots"].includes(CASE)) throw new Error("--case is couch, solo or bots");
const CASE_OUT = CASE === "couch" ? OUT : path.join(OUT, CASE);
// --shard=k/n: every n-th idea from the k-th, its own results file and its own maker (shard k plays as the k-th seat), so shards run
// side by side on separate dev servers without clearing each other's games. The case's results are all its files, merged.
const [SHARD, SHARDS] = opt("shard", "1/1").split("/").map(Number);
const RESULTS0 = path.join(CASE_OUT, CASE === "couch" ? "results.json" : `results-${CASE}.json`);
const RESULTS = SHARD > 1 ? RESULTS0.replace(/\.json$/, `.shard${SHARD}.json`) : RESULTS0;
/** Every results file of this case (the main one and its shards'), merged. */
function allResults() {
  const base = path.basename(RESULTS0, ".json");
  const files = fs.existsSync(CASE_OUT) ? fs.readdirSync(CASE_OUT).filter((f) => f === `${base}.json` || (f.startsWith(`${base}.shard`) && f.endsWith(".json"))) : [];
  return Object.assign({}, ...files.map((f) => JSON.parse(fs.readFileSync(path.join(CASE_OUT, f), "utf8"))));
}
/** A shard's four people: shard 1 the fixture's own, shard k its own (zt_e2e_s<k>_...) on its own couch for each show, so two shards
 *  never start the same game on one couch ("on your couch already" opens the other's). `up --shards=n` makes them. */
const SEATS_OF = (k) => (k <= 1 ? SEATS : SEATS.map((x) => ({ username: x.username.replace("zt_e2e_", `zt_e2e_s${k}_`), label: `${x.label} ${k}` })));
const MAKER_SEAT = (k) => SEATS_OF(k)[0];
// --seats=k: the set of people a run plays as (its shard's by default), so runs of different cases at once never share a maker: the
// couch's halves as sets 1 and 2, the bots' as 3 and 4. Each set has its own solo player on a couch of one too.
const SEAT_SET = Number(opt("seats", SHARD));
const SOLO_OF = (k) => (k <= 1 ? { username: "zt_e2e_solo", label: "Solo" } : { username: `zt_e2e_s${k}_solo`, label: `Solo ${k}` });

const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const C = require("../../src/lib/game/start-gallery/index.js");
const Spec = require("../../src/lib/game/game-spec/index.js");
const Cap = require("../../src/lib/game/game-spec/capabilities.js");
const TRACKER = require("../../tests/fixtures/engine-capabilities.json");
const { pageCtx } = jiti("../../src/lib/game/capability-rows.ts");
const Creatable = require("./creatable");

// The taped season each show kind plays on (the idea's page's rulebook), and the four seats (by role: the repo is public).
const TAPES = {
  survivor: ["survivor", 50],
  traitors: ["the-traitors-us", 4],
  challenge: ["the-challenge", 41],
  dwts: ["dancing-with-the-stars", 34],
};
const SEATS = [
  { username: "zt_e2e_maker", label: "Tinkerer" },
  { username: "zt_e2e_two", label: "Fan" },
  { username: "zt_e2e_three", label: "Drive-by" },
  { username: "zt_e2e_four", label: "Forgetter" },
];
const SOLO = SOLO_OF(1);
const COUCH = "ZT E2E";
const SLUG = (show) => `zt-e2e-${show}`;

let H_ = null;
const harness = () => (H_ ||= require("./playtest").harness);
const pool = () => harness().appCode().pool;
const one = async (sql, p) => (await pool().query(sql, p)).rows[0] ?? null;

/** The tape for a row: its page's rulebook ("survivor", "traitors"...), by the name's start, else none. */
function tapeFor(row) {
  if (row.page && row.page.sport) return null;
  const rb = String((row.page && row.page.rulebook) || "").toLowerCase();
  const show = String((row.page && row.page.show) || "").toLowerCase();
  if (/survivor/.test(rb) || /survivor/.test(show)) return "survivor";
  if (/traitor/.test(rb) || /traitors/.test(show)) return "traitors";
  if (/challenge/.test(rb) || show === "the challenge") return "challenge";
  if (/dwts|dancing/.test(rb) || /dancing/.test(show)) return "dwts";
  return null;
}

// ---------- up and down ----------

async function up() {
  const H = harness();
  const fx = fs.existsSync(FIXTURE) ? JSON.parse(fs.readFileSync(FIXTURE, "utf8")) : { db: DBNAME, seasons: {} };
  const users = {};
  for (const s of SEATS) users[s.username] = await H.userFor(s);
  for (const [kind, [show, season]] of Object.entries(TAPES)) {
    const have = fx.seasons[kind] && (await one("SELECT id FROM show_seasons WHERE id = $1", [fx.seasons[kind].seasonId]));
    if (have) continue;
    const real = await one("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2 ORDER BY ss.created_at LIMIT 1", [show, season]);
    if (!real) {
      console.log(`${kind}: ${show} ${season} isn't loaded in ${DBNAME} (tapes.js load ${show} ${season}); its ideas skip`);
      continue;
    }
    const copy = await H.copySeason(show, season, real.id, { slug: SLUG(show) });
    const couch = await one("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [`${COUCH} · ${kind}`, users[SEATS[0].username].id]);
    for (const s of SEATS) {
      const u = users[s.username];
      await pool().query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [couch.id, u.id, s === SEATS[0] ? "owner" : "member"]);
      await pool().query(
        `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = false`,
        [u.id, copy.seasonId],
      );
    }
    fx.seasons[kind] = { show, season, seasonId: copy.seasonId, showId: copy.showId, couchId: couch.id, episodes: copy.episodes.length };
    console.log(`${kind}: ${show} ${season} copied (season ${copy.seasonId}, ${copy.episodes.length} episodes), couch ${couch.id}`);
  }
  // Each shard past the first: its own four people and its own couch on every season (--shards=n).
  fx.shards = fx.shards || {};
  for (let k = 2; k <= Number(opt("shards", 1)); k++) {
    const sh = fx.shards[k] || { users: {}, couches: {} };
    const seats = SEATS_OF(k);
    for (const x of seats) sh.users[x.username] = (await H.userFor(x)).id;
    for (const [kind, sea] of Object.entries(fx.seasons)) {
      if (sh.couches[kind] && (await one("SELECT id FROM couches WHERE id = $1", [sh.couches[kind]]))) continue;
      const c = await one("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [`${COUCH} · s${k} · ${kind}`, sh.users[seats[0].username]]);
      for (const x of seats) {
        await pool().query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [c.id, sh.users[x.username], x === seats[0] ? "owner" : "member"]);
        await pool().query(
          `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = false`,
          [sh.users[x.username], sea.seasonId],
        );
      }
      sh.couches[kind] = c.id;
    }
    // Its own solo player on a couch of one, following every season.
    const so = await H.userFor(SOLO_OF(k));
    if (!sh.solo || !(await one("SELECT id FROM couches WHERE id = $1", [sh.solo.couchId]))) {
      const c = await one("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [`${COUCH} · s${k} · solo`, so.id]);
      await pool().query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner') ON CONFLICT DO NOTHING", [c.id, so.id]);
      sh.solo = { couchId: c.id };
    }
    for (const sea of Object.values(fx.seasons))
      await pool().query(
        `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = false`,
        [so.id, sea.seasonId],
      );
    sh.solo.user = so.id;
    fx.shards[k] = sh;
    console.log(`shard ${k}: ${seats.length} people, ${Object.keys(sh.couches).length} couches, a solo couch`);
  }
  // The solo case's couch of one, following every season copied.
  const solo = await H.userFor(SOLO);
  if (!fx.solo || !(await one("SELECT id FROM couches WHERE id = $1", [fx.solo.couchId]))) {
    const c = await one("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [`${COUCH} · solo`, solo.id]);
    await pool().query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner') ON CONFLICT DO NOTHING", [c.id, solo.id]);
    fx.solo = { couchId: c.id };
  }
  for (const sea of Object.values(fx.seasons))
    await pool().query(
      `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = false`,
      [solo.id, sea.seasonId],
    );
  fx.solo.user = solo.id;
  fx.users = Object.fromEntries(Object.entries(users).map(([k, u]) => [k, u.id]));
  // Real art on every season (test-art.js: the app's own finders, cached locally, compressed), so the shots look like the app; a
  // season that has it keeps it (--no-art skips).
  if (!has("no-art")) for (const sea of Object.values(fx.seasons)) await require("./test-art").artFor(sea.seasonId).catch((e) => console.log(`art: ${e.message}`));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(FIXTURE, JSON.stringify(fx, null, 1));
  return fx;
}

async function down() {
  const users = (await pool().query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_e2e\\_%'`)).rows.map((r) => r.id);
  const shows = (await pool().query("SELECT id FROM shows WHERE slug LIKE 'zt-e2e-%'")).rows.map((r) => r.id);
  const leagues = await pool().query(`DELETE FROM leagues WHERE created_by = ANY($1::text[]) OR state->'settings'->>'showId' = ANY($2::text[]) RETURNING id`, [users, shows.map(String)]);
  await pool().query(`DELETE FROM couches WHERE name LIKE '${COUCH} ·%'`);
  // (the solo user is zt_e2e_ too: it goes with the rest)
  if (shows.length) await pool().query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [shows]);
  if (users.length) await pool().query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [users]);
  if (fs.existsSync(FIXTURE)) fs.unlinkSync(FIXTURE);
  console.log(`removed ${leagues.rowCount} game(s), ${shows.length} show(s), ${users.length} people`);
}

// ---------- reading the sheet ----------

const wait = (p, ms) => p.waitForTimeout(ms);
/** The game as the sheet holds it (bold-sheet.tsx's dev-only readout), or null outside a game's screens. */
async function sheetGame(p) {
  const raw = await p.locator("[data-e2e-game]").first().getAttribute("data-e2e-game", { timeout: 3000 }).catch(() => null);
  return raw ? JSON.parse(raw) : null;
}
const level = (p) => p.locator("[data-gallery]").first().getAttribute("data-gallery").catch(() => null);
async function visible(p, sel) {
  const el = p.locator(sel).first();
  return (await el.count()) > 0 && (await el.isVisible().catch(() => false));
}
async function tap(p, sel, why) {
  const el = p.locator(sel).first();
  if (!(await el.count())) throw new Error(`no ${why || sel} on the screen (${sel})`);
  await el.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
  if (await el.isDisabled().catch(() => false)) throw new Error(`${why || sel} is there but disabled`);
  await el.click({ timeout: 5000 });
  await wait(p, 350);
}
/** Back to the game's own screen (its setup), from a change or a question a level down. */
async function toBase(p) {
  for (let i = 0; i < 4 && (await level(p)) !== "base"; i++) {
    if (!(await visible(p, "[data-sheet-back]"))) break;
    await tap(p, "[data-sheet-back]", "Back");
  }
  if ((await level(p)) !== "base") throw new Error(`not back on the setup (on ${await level(p)})`);
}

// ---------- a move, as taps ----------

/** A move label (creatable.js) parsed: { kind: on|off|ctl|q|ask|askoff, ... }. */
function parseMove(label) {
  let m;
  if ((m = /^len=(.+)$/.exec(label))) return { kind: "len", id: m[1] };
  if ((m = /^ask\+([a-z]+)(?:>([a-z]+)=(.+))?$/i.exec(label))) return { kind: "ask", qkind: m[1], ctl: m[2] || null, v: m[3] !== undefined ? JSON.parse(m[3]) : undefined };
  if ((m = /^ask-(.+)$/.exec(label))) return { kind: "askoff", id: m[1] };
  if ((m = /^q(\d+)\.([a-z]+)=(.+)$/i.exec(label))) return { kind: "q", i: Number(m[1]), ctl: m[2], v: JSON.parse(m[3]) };
  if ((m = /^\+([a-z0-9]+)(?:>([a-z]+)=(.+))?$/i.exec(label))) return { kind: "on", id: m[1], ctl: m[2] || null, v: m[3] !== undefined ? JSON.parse(m[3]) : undefined };
  if ((m = /^-([a-z0-9]+)$/i.exec(label))) return { kind: "off", id: m[1] };
  if ((m = /^([a-z0-9]+)\.([a-z]+)=(.+)$/i.exec(label))) return { kind: "ctl", id: m[1], ctl: m[2], v: JSON.parse(m[3]) };
  return null;
}
const rowOf = (id) => (C.changeById(id) || {}).row || null;
const stateOf = (spec, id, pg) => C.changeStates(spec, rowOf(id), pg).find((c) => c.id === id) || null;
const ctlValue = (spec, id, ctl, pg) => {
  const st = stateOf(spec, id, pg);
  const k = st && st.controls.find((x) => x.id === ctl);
  return k ? k.value : undefined;
};
const qValue = (q, ctl, pg) => {
  const k = C.questionControls(q, pg).find((x) => x.id === ctl);
  return k ? k.value : undefined;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A change's row opened from the setup: in view, or under More rules. A draft's team (size) is on the setup itself. */
async function openRow(p, row) {
  await toBase(p);
  const sel = `[data-setup-row="${row}"]`;
  if (!(await visible(p, sel))) {
    if (await visible(p, '[data-setup-row="more"]')) await tap(p, '[data-setup-row="more"]', "More rules");
  }
  await tap(p, sel, `the ${row} row`);
  await p.locator('[data-gallery="change"]').waitFor({ timeout: 8000 }).catch(() => {});
  if ((await level(p)) !== "change") throw new Error(`the ${row} row didn't open its level (on ${await level(p)})`);
}
/** Where a change's controls are drawn, on the screen now. */
async function controlScope(p, id) {
  for (const sel of [`[data-trow="${id}"]`, `[data-setup-setting="${id}"]`, `[data-setup-way-part="${id}"]`, `[data-setup-win-part="${id}"]`, ...(id === "size" ? ["[data-setup-team]"] : [])])
    if (await p.locator(sel).count()) return sel;
  return '[role="dialog"]';
}
/** One control set to `v`: a segment's option, Other then its stepper, or a stepper's − and + until the game reads `v`. */
async function setCtl(p, scope, ctl, v, read) {
  const opt = `${scope} [data-setup-seg="${ctl}"] [data-option="${String(v)}"]`;
  if (await p.locator(opt).count()) return tap(p, opt, `${ctl}: ${v}`);
  // Whether two of you can share one is drawn as How you get them (change-level.tsx DraftWayPart): nobody shares is Draft in turns,
  // anyone can is Pick your own (a hat's own is its segment, found above).
  if (ctl === "own" && (await p.locator(`${scope} [data-setup-ways="draft"]`).count())) return tap(p, `${scope} [data-setup-ways="draft"] [data-option="${v === "exclusive" ? "snake" : "blind"}"]`, `the way for own=${v}`);
  const ways = `${scope} [data-setup-ways] [data-option="${String(v)}"]`;
  if (ctl === "order" && (await p.locator(ways).count())) return tap(p, ways, `the way: ${v}`);
  const pick = `${scope} [data-setup-pick="${ctl}"] [data-option="${String(v)}"]`;
  if (await p.locator(pick).count()) return tap(p, pick, `${ctl}: ${v}`);
  const other = `${scope} [data-setup-seg="${ctl}"] [data-option="__other"]`;
  let stepper = `${scope} [data-setup-stepper="${ctl}"]`;
  if (!(await p.locator(stepper).count()) && (await p.locator(other).count())) {
    await tap(p, other, `${ctl}: Other`);
    stepper = `${scope} [data-setup-stepper="${ctl}-other"]`;
  }
  if (!(await p.locator(stepper).count())) throw new Error(`no control for ${ctl} = ${JSON.stringify(v)} (no option, Other or stepper)`);
  for (let n = 0; n < 400; n++) {
    const now = Number(await read());
    if (now === Number(v)) return;
    const btn = `${stepper} button[aria-label^="${now < Number(v) ? "Raise" : "Lower"}"]`;
    if (await p.locator(btn).first().isDisabled()) throw new Error(`${ctl}'s stepper stops at ${now}, short of ${v}`);
    await p.locator(btn).first().click();
    // Wait for the tap to land (the readout redrawn) before the next, or a quick second tap overshoots.
    for (let t = 0; t < 20 && Number(await read()) === now; t++) await wait(p, 50);
  }
  throw new Error(`${ctl}'s stepper never reached ${v}`);
}
/** A change turned on or off on its row's level: a toggle row, a way (Who's playing, Over the season), or How you win's tile. */
async function toggle(p, id) {
  for (const sel of [`[data-gallery-choice="${id}"]`, `[data-setup-ways] [data-option="${id}"]`])
    if (await p.locator(sel).count()) {
      // Held off (drawn dashed, its reason as its line): the screen says why rather than turning it on.
      const el = p.locator(sel).first();
      if ((await el.getAttribute("data-off")) !== null || (await el.getAttribute("aria-disabled")) === "true")
        throw new Error(`the change ${id} is there but disabled: ${(await el.innerText()).replace(/\s+/g, " ").slice(0, 120)}`);
      return tap(p, sel, `the change ${id}`);
    }
  throw new Error(`the change ${id} isn't on its row's level`);
}
/** A question's level opened (one question: its setup is the setup itself). */
async function openQuestion(p, i) {
  await toBase(p);
  const g = await sheetGame(p);
  const n = Array.isArray(g.spec.ask) ? g.spec.ask.length : 0;
  if (n <= 1) return;
  await tap(p, `[data-setup-q="${i}"]`, `question ${i + 1}`);
  await p.locator('[data-gallery="question"]').waitFor({ timeout: 8000 });
}
/** One of a question's slots, on the screen it's on (the setup, or a question's level). */
async function setSlot(p, i, ctl, v, pg) {
  const read = async () => {
    const g = await sheetGame(p);
    return qValue(g.spec.ask[i], ctl, pg);
  };
  if (ctl === "moment" || ctl === "about") {
    const row = ctl === "moment" ? "what" : "about";
    if (!(await visible(p, `[data-setup-opened="${row}"], [data-setup-pick="${row}"]`))) await tap(p, `[data-setup-row="${row}"]`, `the question's ${row} row`);
    const pick = `[data-setup-pick="${row}"] [data-option="${String(v)}"], [data-setup-opened="${row}"] [data-option="${String(v)}"]`;
    if (!(await p.locator(pick).count()) && ctl === "moment" && (await p.locator("[data-setup-more-moments]").count())) await tap(p, "[data-setup-more-moments]", "more moments");
    return tap(p, pick, `${row}: ${v}`);
  }
  if (ctl === "points") {
    const scope = (await p.locator("[data-setup-stepper=q-worth]").count()) ? "q-worth" : "worth";
    if (scope === "worth" && !(await p.locator("[data-setup-stepper=worth]").count())) await tap(p, '[data-setup-row="more"]', "More rules");
    return setCtl(p, "[role=dialog]", scope, v, read);
  }
  return setCtl(p, "[role=dialog]", ctl, v, read);
}

/** A move made by taps, then checked on the sheet's game: { ok, why }. */
async function doMove(p, label, pg) {
  const m = parseMove(label);
  if (!m) return { ok: false, why: `driver: can't read the move ${label}` };
  const before = await sheetGame(p);
  try {
    if (m.kind === "on" || m.kind === "off" || m.kind === "ctl") {
      const row = rowOf(m.id);
      if (!row) return { ok: false, why: `driver: ${m.id} has no row` };
      const onSetup = m.kind === "ctl" && m.id === "size";
      if (!onSetup) await openRow(p, row);
      else await toBase(p);
      if (m.kind === "off") {
        // A row of ways (who, season, compete): off means the way the row goes back to (dropChange's), tapped.
        const back = C.dropChange(before.spec, m.id, pg);
        const way = C.changeStates(back, row, pg).find((c) => c.on && c.id !== m.id && !stateOf(before.spec, c.id, pg)?.on);
        await toggle(p, way && ["who", "season", "compete"].includes(row) ? way.id : m.id);
      } else if (m.kind === "on") await toggle(p, m.id);
      if (m.ctl || m.kind === "ctl") {
        const ctl = m.ctl;
        const scope = await controlScope(p, m.id);
        await setCtl(p, scope, ctl, m.v, async () => ctlValue((await sheetGame(p)).spec, m.id, ctl, pg));
      }
      const g = await sheetGame(p);
      const st = stateOf(g.spec, m.id, pg);
      if (m.kind === "on" && !(st && st.on)) return { ok: false, why: `${m.id} didn't turn on` };
      if (m.kind === "off" && st && st.on) return { ok: false, why: `${m.id} didn't come off` };
      if (m.ctl || m.kind === "ctl") {
        const v = ctlValue(g.spec, m.id, m.ctl, pg);
        if (!same(v, m.v)) return { ok: false, why: `${m.id}'s ${m.ctl} reads ${JSON.stringify(v)}, not ${JSON.stringify(m.v)}` };
      }
      return { ok: true };
    }
    if (m.kind === "ask") {
      await toBase(p);
      const n0 = (before.spec.ask || []).length;
      await tap(p, "[data-setup-add=question]", "Add a question");
      await p.locator('[data-gallery="addq"]').waitFor({ timeout: 8000 });
      if (!(await visible(p, `[data-setup-kind="${m.qkind}"]`)) && (await p.locator("[data-setup-more-kinds]").count())) await tap(p, "[data-setup-more-kinds]", "More kinds");
      await tap(p, `[data-setup-kind="${m.qkind}"]`, `the kind ${m.qkind}`);
      await wait(p, 300);
      const g = await sheetGame(p);
      if ((g.spec.ask || []).length !== n0 + 1) return { ok: false, why: `Add a question's ${m.qkind} added nothing` };
      // A kind starts on the season's first moment, and a taped season can list its moments in another order than the page the
      // search ran on: the idea's moment picked, as a person would (What's counted), where the screen offers it.
      const want = C.addQuestion(before.spec, m.qkind, pg).question;
      const wantMoment = want && want.settle && want.settle.moment;
      const got = g.spec.ask[n0];
      if (!m.ctl && wantMoment && got.settle && got.settle.moment !== wantMoment) {
        if (qValue(got, "moment", pg) === undefined) return { ok: false, why: `the new question counts ${got.settle.moment}; the idea's ${wantMoment} has no What's counted to pick it` };
        await setSlot(p, n0, "moment", wantMoment, pg);
      }
      if (m.ctl) {
        await setSlot(p, n0, m.ctl, m.v, pg);
        const v = qValue((await sheetGame(p)).spec.ask[n0], m.ctl, pg);
        if (!same(v, m.v)) return { ok: false, why: `the new question's ${m.ctl} reads ${JSON.stringify(v)}, not ${JSON.stringify(m.v)}` };
      }
      return { ok: true };
    }
    if (m.kind === "q") {
      await openQuestion(p, m.i);
      await setSlot(p, m.i, m.ctl, m.v, pg);
      const v = qValue((await sheetGame(p)).spec.ask[m.i], m.ctl, pg);
      if (!same(v, m.v)) return { ok: false, why: `question ${m.i + 1}'s ${m.ctl} reads ${JSON.stringify(v)}, not ${JSON.stringify(m.v)}` };
      return { ok: true };
    }
    if (m.kind === "len") {
      // How long (bold-sheet's lengths): its row opens in place on the setup (or under More rules), each length a card.
      await toBase(p);
      if (!(await visible(p, '[data-setup-row="length"]')) && (await visible(p, '[data-setup-row="more"]'))) await tap(p, '[data-setup-row="more"]', "More rules");
      if (!(await visible(p, `[data-gallery-option="length-${m.id}"]`))) await tap(p, '[data-setup-row="length"]', "How long");
      await tap(p, `[data-gallery-option="length-${m.id}"]`, `How long: ${m.id}`);
      const g = await sheetGame(p);
      const want = m.id.replace(/^until:/, "till:");
      const k = Creatable.spanKind(g.span);
      if (!k || k.kind !== want) return { ok: false, why: `How long reads ${k ? k.kind : "nothing"}, not ${want}` };
      return { ok: true };
    }
    if (m.kind === "askoff") {
      const i = (before.spec.ask || []).findIndex((q, j) => (q.id || String(j)) === m.id);
      if (i < 0) return { ok: false, why: `driver: no question ${m.id} to take off` };
      await openQuestion(p, i);
      await tap(p, "[data-setup-remove-q]", "Take this question off");
      const g = await sheetGame(p);
      if ((g.spec.ask || []).length !== before.spec.ask.length - 1) return { ok: false, why: `question ${m.id} didn't come off` };
      return { ok: true };
    }
  } catch (e) {
    return { ok: false, why: String((e && e.message) || e).split("\n")[0].slice(0, 240) };
  }
  return { ok: false, why: `driver: ${label}` };
}

// ---------- an idea, made ----------

/** Start a game on the season's Games tab (story-create-sheet.js's way), to its squares. */
async function openSheet(p, seasonId) {
  await p.goto(`${BASE}/show/${seasonId}/games`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.removeItem("gys_saved_games")).catch(() => {});
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.locator("[data-start-row], [data-play-start], [data-start-a-game]").first().waitFor({ timeout: 90000 });
  const own = p.locator('[data-start-row="start"], [data-play-start]');
  // (A sport's is its league's Games tab: Start a game, then Every kind of game.)
  if (!(await own.count()) && (await p.locator("[data-start-a-game]").count())) await require("./league-tab").start(p, { kind: "every" });
  else await ((await own.count()) ? own.first() : p.locator("[data-start-row], [data-play-start]").first()).click();
  await p.locator("[data-gallery=gallery] [data-gallery-menu]").waitFor({ timeout: 90000 });
  await wait(p, 500);
}
/** A base opened: its square on the menu, else its tile under Every kind of game; a moment picked where it leaves one open. */
async function openBase(p, label) {
  const [id, moment] = label.split("@");
  const sq = `[data-gallery-menu] [data-gallery-base="${id}"]`;
  if (await visible(p, sq)) await tap(p, sq, `the square ${id}`);
  else {
    await tap(p, "[data-gallery-every]", "Every kind of game");
    const tile = `[data-gallery-tile="${id}"]`;
    if (!(await p.locator(tile).count())) for (const all of await p.locator("[data-gallery-every-all]").all()) await all.click().catch(() => {});
    // A kind the couch is too small for shows dashed with its need (round e2r): held off, said.
    if ((await p.locator(tile).first().getAttribute("data-state").catch(() => null)) === "small") throw new Error(`held off: ${(await p.locator(`${tile} [data-tile-why]`).first().innerText().catch(() => "too small a couch")).trim()}`);
    await tap(p, tile, `the tile ${id}`);
  }
  // A tile may open How it plays first: its Set it up goes on.
  if (!(await p.locator('[data-gallery="base"]').count())) {
    const setUp = p.getByRole("button", { name: /set it up/i });
    if (await setUp.count()) await setUp.first().click();
  }
  await p.locator('[data-gallery="base"]').waitFor({ timeout: 15000 });
  await wait(p, 400);
  if (moment) await tap(p, `[data-gallery-moment-pick="${moment}"]`, `Which moment: ${moment}`);
}
// `pause`: the wait before the shot (a caller that has already waited for the page to settle passes 0: e2e-play.js's settle).
async function shot(p, file, { whole = false, pause = 300 } = {}) {
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  if (pause) await wait(p, pause);
  if (!whole) return p.screenshot({ path: file, type: "jpeg", quality: 80 });
  const tall = await p.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].filter((e) => e.getBoundingClientRect().height > 0).at(-1);
    const sc = d && [...d.querySelectorAll("div")].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4);
    return d && sc ? d.getBoundingClientRect().height + (sc.scrollHeight - sc.clientHeight) : 0;
  });
  if (!tall) return p.screenshot({ path: file, type: "jpeg", quality: 80 });
  await p.setViewportSize({ width: W, height: Math.min(6000, Math.ceil(tall) + 80) });
  const st = await p.addStyleTag({ content: '[role="dialog"]{max-height:none!important} [role="dialog"] .overflow-y-auto{overflow:visible!important} [role="dialog"] .sticky{position:static!important}' });
  await wait(p, 400);
  await p.screenshot({ path: file, type: "jpeg", quality: 78, fullPage: true });
  await st.evaluate((e) => e.remove());
  await p.setViewportSize({ width: W, height: H });
  await wait(p, 200);
}

async function makeOne(p, row, cr, fx) {
  const dir = path.join(CASE_OUT, row.id.replace(/[^a-z0-9._-]/gi, "_"));
  fs.mkdirSync(dir, { recursive: true });
  const kind = tapeFor(row);
  const sea = kind && fx.seasons[kind];
  const out = { id: row.id, case: CASE, what: row.what || row.words || null, page: cr.page, tape: sea ? `${sea.show} ${sea.season}` : null, path: cr.path, search: cr.verdict, objective: null, subjective: null, steps: [], at: new Date().toISOString() };
  if (!sea) return { ...out, objective: { verdict: "skip", why: row.page.sport ? "a sport: no taped sports season yet" : `no taped season of ${row.page.show} here` } };
  const pg = C.pageFacts(pageCtx(row.page));
  const t0 = new Date();
  // A clean couch: a game an earlier run left (--keep) would make Start say it's on the couch already.
  // (By maker, not couch: the maker sits on each show's couch and the sheet starts a game on the couch it's on. Only this case's
  // maker's: the solo case can run beside the couch's.)
  const maker = CASE === "solo" ? (SEAT_SET > 1 ? fx.shards[SEAT_SET].solo.user : fx.solo.user) : SEAT_SET > 1 ? fx.shards[SEAT_SET].users[MAKER_SEAT(SEAT_SET).username] : fx.users[MAKER_SEAT(SEAT_SET).username];
  await pool().query("DELETE FROM leagues WHERE created_by = $1", [maker]);
  try {
    await openSheet(p, sea.seasonId);
    await openBase(p, cr.path[0]);
    out.steps.push({ move: cr.path[0], ok: true });
    for (const label of cr.path.slice(1)) {
      const r = await doMove(p, label, pg);
      out.steps.push({ move: label, ...r });
      if (!r.ok) {
        await shot(p, path.join(dir, "stopped.jpg"));
        // What the taped season doesn't offer that the search's page did (a square the season can't settle, a moment its research
        // doesn't count): the season, not the sheet. Said apart in the report.
        if (/^no the tile |^no what: /.test(r.why || "")) return { ...out, objective: { verdict: "fail", cause: "season", at: label, why: `${r.why} on ${sea.show} ${sea.season}` } };
        // Alone, a change the sheet holds off (teams, head to head, a head start: they need the couch) isn't a failure.
        if (CASE === "solo" && /is there but disabled/.test(r.why || "")) return { ...out, objective: { verdict: "n/a", at: label, why: `needs the couch: the sheet holds it off for one person (${r.why})` } };
        return { ...out, objective: { verdict: "fail", at: label, why: r.why } };
      }
    }
    await toBase(p);
    // The taped season isn't the page the search ran on: a square can start on another moment (Survivor 50 has votes, so the
    // over/under starts on votes against). Each question's What's counted fitted to the idea's, as a person would, where the screen
    // offers it.
    {
      const g = await sheetGame(p);
      const want = Array.isArray(row.spec.ask) ? row.spec.ask : [];
      for (let i = 0; i < Math.min(want.length, (g.spec.ask || []).length); i++) {
        const wq = want[i];
        const q = async () => (await sheetGame(p)).spec.ask[i];
        // What's counted first, then Asked (Each episode or Once): a once question can't be about the next boot.
        const target = wq && wq.settle && (wq.settle.take === "votes" ? "votes" : wq.settle.moment);
        if (target && qValue(await q(), "moment", pg) !== undefined && qValue(await q(), "moment", pg) !== target) {
          await openQuestion(p, i);
          await setSlot(p, i, "moment", target, pg).catch(() => {});
          const now = qValue(await q(), "moment", pg);
          out.steps.push({ move: `fit q${i}.moment=${target} (this season)`, ok: now === target, ...(now === target ? {} : { why: `What's counted doesn't offer ${target} on this season` }) });
          await toBase(p);
        }
        // About, as the idea has it (moving What's counted off the votes keeps "the next one voted out", which a once question can't be).
        const st = (wq && wq.settle) || {};
        const wantAbout = wq && wq.each === "person" ? "each" : st.who !== undefined ? `who:${st.who}` : st.about || "all";
        if (wq && qValue(await q(), "about", pg) !== undefined && qValue(await q(), "about", pg) !== wantAbout) {
          await openQuestion(p, i);
          await setSlot(p, i, "about", wantAbout, pg).catch(() => {});
          const now = qValue(await q(), "about", pg);
          out.steps.push({ move: `fit q${i}.about=${wantAbout} (this season)`, ok: now === wantAbout });
          await toBase(p);
        }
        const wantAsked = wq && (wq.asked || "once");
        if (wq && ["each", "once"].includes(wantAsked) && ((await q()).asked || "once") !== wantAsked && qValue(await q(), "asked", pg) !== undefined) {
          await openQuestion(p, i);
          await setSlot(p, i, "asked", wantAsked, pg).catch(() => {});
          const now = (await q()).asked || "once";
          out.steps.push({ move: `fit q${i}.asked=${wantAsked} (this season)`, ok: now === wantAsked });
          await toBase(p);
        }
      }
    }
    if (CASE === "bots") {
      const g0 = await sheetGame(p);
      const why = C.botsFit(g0.spec);
      if (why) return { ...out, objective: { verdict: "n/a", at: "Computer players", why: `bots don't play this game: ${why}` } };
      await openRow(p, "who");
      await toggle(p, "bot");
      const g1 = await sheetGame(p);
      out.steps.push({ move: "+bot (Computer players)", ok: !!(g1.bots && g1.bots.n >= 1) });
      if (!(g1.bots && g1.bots.n >= 1)) return { ...out, objective: { verdict: "fail", at: "Computer players", why: "Computer players didn't turn on" } };
      await toBase(p);
    }
    const made = await sheetGame(p);
    await shot(p, path.join(dir, "1-setup.jpg"), { whole: true });
    if (await p.locator("[data-gallery-start]").isDisabled()) {
      const why = (await p.locator("[data-gallery-startbar]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
      return { ...out, objective: { verdict: "fail", at: "Start", why: `Start is off: ${why}` } };
    }
    await tap(p, "[data-gallery-start]", "Start");
    // Made: the toast with Undo, once the page has moved to the game (its view transition done).
    await p.getByRole("button", { name: /^undo$/i }).first().waitFor({ timeout: 15000 }).catch(() => {});
    await wait(p, 1200);
    await shot(p, path.join(dir, "2-made.jpg"));
    const undo = await p.getByRole("button", { name: /^undo$/i }).count();
    // A cold server's first Start can take longer than the toast's wait: the league is waited for (up to a minute), not read once.
    const madeQ = () =>
      one(
      `SELECT l.id, l.slug, l.state->'settings' AS settings FROM leagues l JOIN league_memberships m ON m.league_id = l.id
        WHERE m.user_id = $1 AND l.created_at >= $2 AND l.stage_of IS NULL ORDER BY l.created_at DESC LIMIT 1`,
      // (a game in stages makes its game and a league for each stage, stage_of naming the game: the game is what was made)
      [maker, t0],
    );
    let lg = await madeQ();
    for (let i = 0; !lg && i < 30; i++) {
      await wait(p, 2000);
      lg = await madeQ();
    }
    if (!lg) return { ...out, objective: { verdict: "fail", at: "Start", why: "Start made no league" } };
    out.league = lg.id;
    out.undo = !!undo;
    // The game as the engine plays it: settings.game where the game-specs flag writes one, else read from the league's settings
    // (game-spec gameOf, what StateLogic.gameOf reads).
    const spec = Spec.gameOf(lg.settings);
    out.savedAs = lg.settings && lg.settings.game ? "settings.game" : "settings (gameOf)";
    const d = Creatable.diff(Creatable.shape(spec), Creatable.shape(row.spec));
    const sheetD = made ? Creatable.diff(Creatable.shape(made.spec), Creatable.shape(spec)) : null;
    out.sheetVsSaved = sheetD ? { miss: sheetD.miss.filter((f) => !/^q:/.test(f)), extra: sheetD.extra.filter((f) => !/^q:/.test(f)) } : null;
    const miss = d.miss.filter((f) => !/^q:/.test(f)), extra = d.extra.filter((f) => !/^q:/.test(f));
    // Who's in it, by the case: solo, the maker alone; bots, the maker and computer seats (state.players' automated).
    const st = await one("SELECT state->'players' AS players FROM leagues WHERE id = $1", [lg.id]);
    const players = Array.isArray(st && st.players) ? st.players : [];
    out.seats = { people: players.filter((x) => !x.automated).length, bots: players.filter((x) => x.automated).length };
    const caseWhy = CASE === "bots" && out.seats.bots < 1 ? "Start made no computer player" : CASE === "solo" && out.seats.people !== 1 ? `a solo game with ${out.seats.people} people` : null;
    if (caseWhy) {
      out.objective = { verdict: "fail", at: "the saved game", why: caseWhy };
    } else out.objective = miss.length || extra.length ? { verdict: "fail", at: "the saved game", why: "a different shape", miss, extra, nums: d.nums } : { verdict: "pass", nums: d.nums };
    // The game page and its Games tab row.
    await p.goto(`${BASE}/show/${sea.seasonId}/game/${lg.id}`, { waitUntil: "domcontentloaded" });
    await wait(p, 3500);
    await shot(p, path.join(dir, "3-game.jpg"));
    await p.goto(`${BASE}/show/${sea.seasonId}/games`, { waitUntil: "domcontentloaded" });
    await wait(p, 3500);
    const rowSel = `a[href*="${lg.id}"]`;
    if (await p.locator(rowSel).count()) await p.locator(rowSel).first().evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
    out.gamesTabRow = (await p.locator(rowSel).count()) > 0;
    await shot(p, path.join(dir, "4-games-tab.jpg"));
    if (!has("keep")) await pool().query("DELETE FROM leagues WHERE id = $1", [lg.id]);
    return out;
  } catch (e) {
    await shot(p, path.join(dir, "stopped.jpg")).catch(() => {});
    const why0 = String((e && e.message) || e);
    if (/^held off: /.test(why0)) return { ...out, objective: { verdict: CASE === "solo" ? "n/a" : "fail", at: cr.path[0], why: `${CASE === "solo" ? "not offered to one person" : "held off on a couch of four"}: ${why0.split(String.fromCharCode(10))[0]}` } };
    if (/^no the tile /.test(why0)) {
      // Alone, a base for a couch isn't offered (teams): n/a. Otherwise the taped season doesn't offer it: the season's, said apart.
      if (CASE === "solo") return { ...out, objective: { verdict: "n/a", at: cr.path[0], why: `not offered to one person: ${why0.split(String.fromCharCode(10))[0]}` } };
      return { ...out, objective: { verdict: "fail", cause: "season", at: cr.path[0], why: `${why0.split(String.fromCharCode(10))[0]} on ${sea.show} ${sea.season}` } };
    }
    return { ...out, objective: { verdict: "fail", at: out.steps.length ? cr.path[out.steps.length] || "after the moves" : cr.path[0], why: String((e && e.message) || e).split("\n")[0].slice(0, 240) } };
  }
}

async function run() {
  const fx = JSON.parse(fs.readFileSync(FIXTURE, "utf8"));
  const found = JSON.parse(fs.readFileSync(path.resolve(".ui-atlas/e2e/creatable.json"), "utf8"));
  const rows = new Map(Cap.rowsOf(TRACKER).map((r) => [r.id, r]));
  const IDS = opt("ids", null)?.split(","), ONLY = opt("only", null);
  // The shard's ideas first (by their place among all that play), then any --ids or --only within them.
  const todo = found.filter((x) => x.verdict !== "say-only").filter((x, i) => i % SHARDS === SHARD - 1).filter((x) => (!IDS || IDS.includes(x.id)) && (!ONLY || new RegExp(ONLY).test(x.id)));
  const done = allResults();
  fs.mkdirSync(CASE_OUT, { recursive: true });
  const results = fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, "utf8")) : {};
  const { open } = require("./browser");
  const { page, close } = await open({ user: CASE === "solo" ? SOLO_OF(SEAT_SET).username : MAKER_SEAT(SEAT_SET).username, pass: harness().PASSWORD, width: W, height: H, motion: "off" });
  try {
    for (const cr of todo) {
      if ((results[cr.id] || done[cr.id]) && !has("again")) continue;
      const r = await makeOne(page, rows.get(cr.id), cr, fx);
      // A dead dev server isn't the idea's failure: stop, record nothing, and say so (the run resumes from here).
      if (/ERR_CONNECTION_REFUSED|ECONNREFUSED|ERR_ABORTED/.test(String((r.objective && r.objective.why) || ""))) {
        console.log(`STOP: the dev server at ${BASE} stopped answering at ${cr.id}; nothing recorded for it. Restart it and run again.`);
        process.exitCode = 2;
        break;
      }
      results[cr.id] = r;
      fs.writeFileSync(RESULTS, JSON.stringify(results, null, 1));
      const o = r.objective;
      console.log(`${o.verdict.toUpperCase().padEnd(4)} ${cr.id.padEnd(26)} ${o.verdict === "pass" ? (o.nums.length ? `numbers: ${o.nums.join("; ")}` : "") : `${o.at ? `at ${o.at}: ` : ""}${o.why}${o.miss ? ` | missing ${o.miss.join("; ")} | extra ${o.extra.join("; ")}` : ""}`}`);
    }
  } finally {
    await close();
  }
  report(allResults());
}

function report(results = allResults()) {
  const all = Object.values(results);
  const n = (v) => all.filter((r) => r.objective && r.objective.verdict === v).length;
  const lines = [`# E2: every idea made in the UI, case ${CASE} (${new Date().toISOString().slice(0, 10)})`, "", `${all.length} ideas: ${n("pass")} pass, ${n("fail")} fail, ${n("skip")} skip.`, "", "| Idea | Show | Path | Objective | Where | Why |", "|---|---|---|---|---|---|"];
  for (const r of all.sort((a, b) => String(a.objective.verdict).localeCompare(b.objective.verdict) || a.id.localeCompare(b.id)))
    lines.push(`| ${r.id} | ${r.tape || r.page} | ${r.path.join(" ")} | ${r.objective.verdict}${r.objective.cause ? ` (${r.objective.cause})` : ""} | ${r.objective.at || ""} | ${String(r.objective.why || (r.objective.nums || []).join("; ")).replace(/\|/g, "/")}${r.objective.miss ? ` (missing ${r.objective.miss.join("; ")}; extra ${r.objective.extra.join("; ")})` : ""} |`);
  const md = path.join(CASE_OUT, CASE === "couch" ? "results.md" : `results-${CASE}.md`);
  fs.writeFileSync(md, lines.join("\n") + "\n");
  console.log(`\n${all.length} ideas: ${n("pass")} pass, ${n("fail")} fail, ${n("skip")} skip, ${n("n/a")} n/a. ${md}`);
}

async function main() {
  if (cmd === "up") return up();
  if (cmd === "down") return down();
  if (cmd === "run") return run();
  if (cmd === "report") return report();
  console.log("Usage: node scripts/dev-test/e2e-create.js up|run|report|down (see the header comment)");
}
// e2e-play.js (E3) makes its games on the same sheet with these.
module.exports = { parseMove, tapeFor, TAPES, SEATS, SOLO, SEATS_OF, SOLO_OF, FIXTURE, COUCH, openSheet, openBase, openRow, toggle, toBase, tap, visible, sheetGame, shot, doMove };
if (require.main === module)
  main()
    .then(async () => {
      if (H_) await harness().appCode().pool.end().catch(() => {});
      process.exit(process.exitCode || 0);
    })
    .catch(async (e) => {
      console.error(e && e.stack ? e.stack : e);
      if (H_) await harness().appCode().pool.end().catch(() => {});
      process.exit(1);
    });
