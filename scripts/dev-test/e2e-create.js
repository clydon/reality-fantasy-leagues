// Dev-only test bank: every game idea made through the real Start a game (docs/PLAN-e2e-games.md step E2). For each idea that
// creatable.js finds a tap path for (its JSON: .ui-atlas/e2e/creatable.json), the path replayed in a browser at a phone's size on
// the real sheet, on a zt couch on a taped season of the idea's show kind, then Start, then the league's settings.game read from
// the database and compared with the idea's shape (creatable.js shape/diff: the engine's full spec, defaults cancelled).
//   pass   the same shape (a stepper's numbers may differ: each listed);
//   fail   a different shape (what's missing and extra listed), or a step that couldn't be tapped or didn't take (the step
//          and why: a UI finding unless it says "driver:", which is this script not knowing the screen yet);
//   skip   no taped season of that show kind here, or a sport (no taped sports season yet).
// After each move it reads the page's game (start.tsx's dev-only readout: start-page.js) and checks it took. The kind is tapped on the wall and Start it is tapped; what's between is put on the
// page's game as the catalogue makes it, since what each tap on the block does is the block's own checks' to prove.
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

// ---------- the page ----------

const Start = require("./start-page");
const wait = (p, ms) => p.waitForTimeout(ms);
/** The game as the page holds it (start.tsx's dev-only readout), or null outside a game's page. */
const sheetGame = (p) => Start.game(p);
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

// ---------- a move, as the block leaves the game ----------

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

/** A change on or off, as its tap on the block has it; one that can't be had here says the catalogue's why. */
async function toggle(p, id, pg = null, on = true) {
  if (id === "bot") return Start.bots(p, on ? 1 : 0);
  const { spec } = await sheetGame(p);
  const st = stateOf(spec, id, pg || {});
  if (on && st && st.why && !st.on) throw new Error(`the change ${id} is there but disabled: ${st.why}`);
  await Start.put(p, on ? C.applyChange(spec, id, pg || {}) : C.dropChange(spec, id, pg || {}));
}
/** A move made on the page's game, then checked on it: { ok, why }. */
async function doMove(p, label, pg) {
  const m = parseMove(label);
  if (!m) return { ok: false, why: `driver: can't read the move ${label}` };
  const now = async () => (await sheetGame(p)).spec;
  try {
    const spec = await now();
    if (m.kind === "on" || m.kind === "off" || m.kind === "ctl") {
      if (!rowOf(m.id)) return { ok: false, why: `driver: ${m.id} has no row` };
      if (m.kind !== "ctl") await toggle(p, m.id, pg, m.kind === "on");
      if (m.ctl) await Start.put(p, C.setControl(await now(), m.id, m.ctl, m.v, pg));
      const st = stateOf(await now(), m.id, pg);
      if (m.kind === "on" && !(st && st.on)) return { ok: false, why: `${m.id} didn't turn on` };
      if (m.kind === "off" && st && st.on) return { ok: false, why: `${m.id} didn't come off` };
      const v = m.ctl ? ctlValue(await now(), m.id, m.ctl, pg) : undefined;
      return m.ctl && !same(v, m.v) ? { ok: false, why: `${m.id}'s ${m.ctl} reads ${JSON.stringify(v)}, not ${JSON.stringify(m.v)}` } : { ok: true };
    }
    const setQ = async (i, ctl, v) => {
      await Start.put(p, C.setQuestion(await now(), i, ctl, v, pg));
      const got = qValue((await now()).ask[i], ctl, pg);
      return same(got, v) ? { ok: true } : { ok: false, why: `question ${i + 1}'s ${ctl} reads ${JSON.stringify(got)}, not ${JSON.stringify(v)}` };
    };
    if (m.kind === "ask") {
      const r = C.addQuestion(spec, m.qkind, pg);
      if (!r.added) return { ok: false, why: `Another question's ${m.qkind} added nothing${r.why ? `: ${r.why}` : ""}` };
      await Start.put(p, r.spec);
      return m.ctl ? setQ(r.index, m.ctl, m.v) : { ok: true };
    }
    if (m.kind === "q") return setQ(m.i, m.ctl, m.v);
    if (m.kind === "len") {
      const len = { next: "next", few: "few", rest: "rest" }[m.id];
      if (!len) return { ok: false, why: `driver: how long ${m.id} is the block's` };
      const s = await now();
      await Start.put(p, { ...s, span: { from: s.span.from, to: len === "rest" ? null : s.span.from + (len === "few" ? 2 : 0) } });
      return { ok: true };
    }
    if (m.kind === "askoff") {
      const i = (spec.ask || []).findIndex((q, j) => (q.id || String(j)) === m.id);
      if (i < 0) return { ok: false, why: `driver: no question ${m.id} to take off` };
      await Start.put(p, { ...spec, ask: spec.ask.filter((_, j) => j !== i) });
      return { ok: true };
    }
  } catch (e) {
    return { ok: false, why: String((e && e.message) || e).split("\n")[0].slice(0, 240) };
  }
  return { ok: false, why: `driver: ${label}` };
}

// ---------- an idea, made ----------

/** Start a game on the season's Games tab, to its wall (a sport's: its league's). */
async function openSheet(p, seasonId) {
  await p.goto(`${BASE}/show/${seasonId}/games`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.locator(require("./show-tab").START).first().waitFor({ timeout: 90000 });
  if (/\/league\//.test(p.url())) await require("./league-tab").start(p, { kind: "every" });
  else await require("./show-tab").start(p);
  await Start.up(p, { timeout: 90000 });
}
/** A kind opened from the wall; the moment picked where it leaves one open. */
async function openBase(p, label) {
  const [id, moment] = label.split("@");
  const kind = p.locator(Start.KIND(id)).first();
  if (!(await kind.count())) throw new Error(`no the tile ${id} on the wall`);
  if (/^Needs/.test(await kind.locator('[data-often="need"]').innerText({ timeout: 500 }).catch(() => ""))) throw new Error(`held off: ${await kind.locator('[data-often="need"]').innerText()}`);
  await Start.pick(p, id);
  if (moment && !(await visible(p, `[data-lever="moment"] [data-pick="${moment}"]`))) await tap(p, "[data-moments-more]", "All of the moments").catch(() => {});
  if (moment) await tap(p, `[data-lever="moment"] [data-pick="${moment}"]`, `What it's about: ${moment}`);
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
          await doMove(p, `q${i}.moment=${JSON.stringify(target)}`, pg);
          const now = qValue(await q(), "moment", pg);
          out.steps.push({ move: `fit q${i}.moment=${target} (this season)`, ok: now === target, ...(now === target ? {} : { why: `What's counted doesn't offer ${target} on this season` }) });
        }
        // About, as the idea has it (moving What's counted off the votes keeps "the next one voted out", which a once question can't be).
        const st = (wq && wq.settle) || {};
        const wantAbout = wq && wq.each === "person" ? "each" : st.who !== undefined ? `who:${st.who}` : st.about || "all";
        if (wq && qValue(await q(), "about", pg) !== undefined && qValue(await q(), "about", pg) !== wantAbout) {
          await doMove(p, `q${i}.about=${JSON.stringify(wantAbout)}`, pg);
          const now = qValue(await q(), "about", pg);
          out.steps.push({ move: `fit q${i}.about=${wantAbout} (this season)`, ok: now === wantAbout });
        }
        const wantAsked = wq && (wq.asked || "once");
        if (wq && ["each", "once"].includes(wantAsked) && ((await q()).asked || "once") !== wantAsked && qValue(await q(), "asked", pg) !== undefined) {
          await doMove(p, `q${i}.asked=${JSON.stringify(wantAsked)}`, pg);
          const now = (await q()).asked || "once";
          out.steps.push({ move: `fit q${i}.asked=${wantAsked} (this season)`, ok: now === wantAsked });
        }
      }
    }
    if (CASE === "bots") {
      const g0 = await sheetGame(p);
      const why = C.botsFit(g0.spec);
      if (why) return { ...out, objective: { verdict: "n/a", at: "Computer players", why: `bots don't play this game: ${why}` } };
      await toggle(p, "bot", pg);
      const g1 = await sheetGame(p);
      out.steps.push({ move: "+bot (Computer players)", ok: !!(g1.bots && g1.bots.n >= 1) });
      if (!(g1.bots && g1.bots.n >= 1)) return { ...out, objective: { verdict: "fail", at: "Computer players", why: "Computer players didn't turn on" } };
    }
    const made = await sheetGame(p);
    await shot(p, path.join(dir, "1-setup.jpg"), { whole: true });
    const no = await Start.off(p);
    if (no) return { ...out, objective: { verdict: "fail", at: "Start", why: `Start is off: ${no.replace(/\s+/g, " ").slice(0, 200)}` } };
    await Start.begin(p);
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
module.exports = { parseMove, tapeFor, TAPES, SEATS, SOLO, SEATS_OF, SOLO_OF, FIXTURE, COUCH, openSheet, openBase, toggle, tap, visible, sheetGame, shot, doMove };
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
