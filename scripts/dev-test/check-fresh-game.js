// Dev-only: a game that's been started and that nobody has moved in yet can still be made into any other (src/lib/server/game-fresh.ts; docs/design-round/game-board-shape.md, piece B), on the real
// routes and the stored game. On new-fixture.js's couch, alex starts one of each of a few kinds as Start a game does (POST /api/seasons/<id>/start), then taps everything its settings offer
// (scripts/dev-test/board-taps.js), one at a time:
//   the server takes it; the page it answers with is the block the phone drew; it's one line in Recent changes, in plain words; and its Undo puts the stored game back exactly.
// Then somebody moves in one of them (their team's in), and it's what it is: nothing but what a game that's on can change is offered, and a tap from before is refused. A player who doesn't run it,
// and somebody watching, are refused throughout. A game with bots in it: what they'd answered is answered again by the game as it is now.
//   --world: a sport's instead, on sports-cats-world.js's made-up seasons with nothing played yet (up --completed=0 --games=season,night): its kinds (--kinds=sp-league,...), and in one between two
//   teams whose players there are to pick from.
//   --look: the page of one of them in a browser at --width x --height: How you win tapped, an extra put in, Advanced opened, a list control, "Saved" and its Undo; pictures in --out.
//
//   BASE=http://localhost:3045 node scripts/dev-test/check-fresh-game.js [--kinds=fantasy,outlast] [--each=1] [--world=<world.json>] [--look] [--only=look] [--width=412 --height=844] [--out=<dir>] [--keep] [--here]
//
//   --here: no server, the routes in this process (in-process.js): all of it but --look, in a few hundred MB, from a checkout inside another too.
// Brings new-fixture.js up and takes it down with whatever was started; zt- rows only; refuses a database that isn't local. Never beside another check on that couch. A browser goes through
// .session-loop/turn.sh.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { open } = require("./browser");
const { callAs, closeHere, settings } = require("./board-api");
const { tapsOf } = require("./board-taps");
const { faults } = require("./look-faults");
const S = require("./board-page");
const fixture = require("./new-fixture");
const C = require("../../src/lib/game/start-gallery/index.js");
const SP = require("../../src/lib/game/start-gallery/sports.js");
const { cellsOf } = jiti("../../src/lib/game/game-board.ts");
const { factsFor, turnsOn } = jiti("../../src/lib/game/block-facts.ts");
const { tapped } = jiti("../../src/lib/game/game-taps.ts");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-fresh-game runs against a local database only");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const WORLD = arg("world", "");
const KINDS = arg("kinds", WORLD ? "sp-league,sp-points,sp-bestball,sp-game-draft" : "fantasy,outlast,lives,sheet,bank,h2h,auction,traitors,objectives").split(",");
const EACH = Number(arg("each", "1"));
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "844"))];
const OUT = path.resolve(arg("out", ".ui-atlas/board/fresh"));
let failed = 0;
let passed = 0;
const check = (ok, what, more) => {
  if (ok) return void passed++;
  failed++;
  console.log(`FAIL  ${what}${more ? `\n      ${String(more).slice(0, 700)}` : ""}`);
};
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] != null).map((k) => [k, sorted(v[k])])) : v);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
/** Its settings, but for `swapEvery`: an older name for something else in them. */
const own = (s) => ({ ...s, swapEvery: null });
const differ = (a, b, at = "", out = []) => {
  if (out.length > 5 || same(a, b)) return out;
  if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differ(a[k], b[k], `${at}.${k}`, out);
  else out.push(`${at}: ${JSON.stringify(a)?.slice(0, 80)} / ${JSON.stringify(b)?.slice(0, 80)}`);
  return out;
};
const pageOf = (g) => factsFor(C, g.page, g.season, { sport: g.facts.sport ?? null, on: turnsOn(g.spec, g.facts.sport ?? null), pace: g.run.pace, teams: g.whose?.teams.map((t) => t.id) });
/** What the block says of a game, part for part; its numbers aside, which are the answer's to say (what the show gives can go with whose its people are). */
const block = (g) => cellsOf(g.spec, g.season, { ...g.facts, strict: g.run.pace === "strict" }).filter((c) => c.id !== "points").map((c) => [c.id, c.name, c.draw]);

const stored = async (pool, id) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
/** Everything its settings offer, tapped one at a time: made as it was drawn, said in a line, and undone. How many. */
async function everything(pool, runs, id, kind) {
  const first = (await runs.read(id)).body;
  check(first.open?.["*"] === true && first.is === "before", `${kind}: nobody's moved in it, so all of it opens`, JSON.stringify([first.is, first.open]));
  check(first.extras.some((x) => x !== "bot"), `${kind}: what else it could have`, JSON.stringify(first.extras));
  const was = own((await stored(pool, id)).settings);
  const pg = pageOf(first);
  const times = new Map();
  const often = (k) => { const n = times.get(k) ?? 0; times.set(k, n + 1); return n < EACH; };
  let n = 0;
  for (const [name, t] of tapsOf({ spec: first.spec }, { pg, se: first.season, facts: first.facts, league: first.facts.sport ?? null }, often)) {
    // (A show's own numbers are its Scoring page's; when it runs from is held to what the season has left, and what happens when somebody's out to what the page offers: a market always takes trades.)
    if (name === "points" || (name === "starts" && !first.open["span.from"]?.only?.some((x) => x?.phase === t.span.from.phase)) || ("out" in t && !first.open.out?.only?.includes(t.out))) continue;
    const what = `${kind}: ${name}`;
    const batch = crypto.randomUUID();
    const drawn = tapped(C, first, t, pg);
    const r = await runs.tap(id, [t], batch);
    check(r.status === 200, what, `${r.status} ${JSON.stringify(r.body)}`);
    if (r.status !== 200) continue;
    n++;
    check(same(block({ ...first, ...drawn }), block(r.body.board)), `${what}: drawn as it's tapped, answered as something else`, differ(block({ ...first, ...drawn }), block(r.body.board)).join(" | "));
    if (r.body.batch === null) { check(same(was, own((await stored(pool, id)).settings)), `${what}: nothing said, and something's different`, differ(was, own((await stored(pool, id)).settings)).join(" | ")); continue; }
    const { rows } = await pool.query("SELECT text FROM league_changes WHERE batch = $1", [batch]);
    check(rows.length === 1 && rows[0].text.length > 3 && !/undefined|null|\[object|NaN|\{/.test(rows[0].text), `${what}: how it's said`, rows.map((l) => l.text).join(" / "));
    const back = await runs.undo(batch);
    const now = own((await stored(pool, id)).settings);
    check(back.status === 200 && same(was, now), `${what}: Undo doesn't put it back`, `${back.status} ${differ(was, now).join(" | ")}`);
  }
  return n;
}

/** Its page, and the parts a sport's has of its own. */
async function looks(w, id, name) {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await open({ user: Object.values(w.users)[0], pass: fixture.PASSWORD, width: W, height: H });
  const { page } = b;
  const shot = async (what, whole = false) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `${name}-${what}-${W}.png`), fullPage: whole });
    const bad = await page.evaluate(faults).catch(() => []);
    check(!bad?.length, `${name}, ${what}: nothing cut off or run together`, JSON.stringify(bad)?.slice(0, 500));
  };
  try {
    await S.open(page, { BASE: b.BASE, seasonId: w.seasonId, leagueId: id });
    await shot("page", true);
    for (const part of ["team", "points", "out", "way", "win"]) {
      if (!(await S.cell(page, part).count())) continue;
      await S.part(page, part);
      await shot(part);
      await S.done(page, { saves: false });
    }
    await page.locator("[data-game-settings] [data-advanced-line]").click();
    await shot("advanced", true);
    // (A made-up game has nothing live to ask for.)
    const errors = (b.errors ?? []).filter((e) => !/\/api\/sports\/live/.test(e));
    check(!errors.length, `${name}: no page errors`, errors.join(" | "));
  } finally {
    await b.close();
  }
}

/** A sport's: each of its kinds started on a season of its league with nothing played, and tapped through. */
async function sports(pool, world) {
  for (const [name, w] of Object.entries(world.games)) {
    const call = await callAs(Object.values(w.users)[0], fixture.PASSWORD);
    const runs = settings(call, { seasonId: w.seasonId, couchId: w.couchId });
    // (A made-up game has nobody playing in it: this one's given two teams.)
    if (name === "night") await pool.query("UPDATE sports_events f SET teams = $2::jsonb FROM season_events e WHERE e.season_id = $1 AND f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id AND f.provider = 'zt-gb'", [w.seasonId, JSON.stringify([{ id: "16", name: "Minnesota Vikings", abbreviation: "MIN", home: false }, { id: "8", name: "Detroit Lions", abbreviation: "DET", home: true }])]);
    const o = (await call("GET", `/api/seasons/${w.seasonId}/start?couch=${w.couchId}&wizard=1`)).body;
    check(!!o?.wizard?.board, `${name}: Start a game's read has the block's`, JSON.stringify(o)?.slice(0, 300));
    if (!o?.wizard?.board) continue;
    for (const kind of KINDS) {
      const one = /game|night/.test(kind);
      const spec = SP.sportSpec(kind, w.league, { from: o.from, to: one ? o.from : null });
      const pg = spec && factsFor(C, o.wizard.page, o.wizard.board.season, { sport: w.league, on: turnsOn(spec, w.league), pace: "live" });
      if (!spec || !C.check(spec, pg).ok) { console.log(`${name} ${kind}: not one of its (${spec ? C.check(spec, pg).problems[0] ?? C.check(spec, pg).waits[0] : "no such kind"})`); continue; }
      const r = await call("POST", `/api/seasons/${w.seasonId}/start?couch=${w.couchId}`, { spec, name: `ZT ${kind}`, tell: false, pace: "live" });
      check(r.status === 200, `${name} ${kind}: started`, `${r.status} ${JSON.stringify(r.body)}`);
      if (!r.body?.leagueId) continue;
      const id = r.body.leagueId;
      if (args.includes("--look")) await looks(w, id, `${name}-${kind}`);
      if (arg("only", "") === "look") { await pool.query("DELETE FROM leagues WHERE id = $1", [id]); continue; }
      const n = await everything(pool, runs, id, `${name} ${kind}`);
      const g = (await runs.read(id)).body;
      check(name !== "night" || !!g.whose, `${name} ${kind}: whose players there are to pick from`, JSON.stringify(g.whose));
      if (g.whose) {
        // Between two teams: one's players, both again, and nobody else's.
        const [a] = g.whose.teams;
        const from = async (v) => { const x = await runs.tap(id, [{ from: v }]); return [x.status, x.body?.board?.spec.pool?.where?.teams ?? null]; };
        check(same(await from([a.id]), [200, [a.id]]), `${name} ${kind}: only the ${a.short}'s players`);
        check(same(await from(g.whose.held ? g.whose.teams.map((t) => t.id) : null), [200, g.whose.held ? g.whose.teams.map((t) => t.id) : null]), `${name} ${kind}: both teams' again`);
        const other = await from(["zt-nobody"]);
        check(same(other[1], g.whose.held ? g.whose.teams.map((t) => t.id) : null), `${name} ${kind}: a team that isn't in it is nobody's`, JSON.stringify(other));
      }
      console.log(`${`${name} ${kind}`.padEnd(24)} ${n} taps, each made, said and undone${g.whose ? `; between ${g.whose.teams.map((t) => t.short).join(" and ")}` : ""}`);
      await pool.query("DELETE FROM leagues WHERE id = $1", [id]);
    }
  }
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  if (WORLD) {
    try { await sports(pool, JSON.parse(fs.readFileSync(WORLD, "utf8"))); } finally { await Promise.all([pool.end(), closeHere()]); }
    console.log(failed ? `\n${failed} FAILED, ${passed} passed` : `\nALL PASS (${passed})`);
    process.exitCode = failed ? 1 : 0;
    return;
  }
  let b = null;
  try {
    const fx = await fixture.up(pool);
    const [sid, couch] = [fx.seasonId, fx.couchId];
    const as = (who) => callAs(fixture.username(who), fixture.PASSWORD);
    const [alex, riley, casey] = [await as("alex"), await as("riley"), await as("casey")];
    const runs = settings(alex, { seasonId: sid, couchId: couch });
    const o = (await alex("GET", `/api/seasons/${sid}/start?couch=${couch}&wizard=1`)).body;
    check(!!o?.wizard?.board, "Start a game's read has the block's", JSON.stringify(o)?.slice(0, 300));
    const start = factsFor(C, o.wizard.page, o.wizard.board.season, { sport: null, on: "", pace: "live" });
    const begin = async (kind, more = {}) => {
      const spec = C.baseSpec(C.baseById(kind), { from: o.from, to: null }, start);
      const r = await alex("POST", `/api/seasons/${sid}/start?couch=${couch}`, { spec, name: `ZT ${kind}`, tell: false, pace: "live", ...more });
      check(r.status === 200, `${kind}: started`, `${r.status} ${JSON.stringify(r.body)}`);
      return r.body?.leagueId ?? null;
    };

    if (arg("only", "") !== "look")
      for (const kind of KINDS) {
        const id = await begin(kind);
        if (!id) continue;
        const n = await everything(pool, runs, id, kind);
        console.log(`${kind.padEnd(11)} ${n} taps, each made, said and undone`);
        // Whose it is to change.
        for (const [who, call] of [["riley, who plays in it", riley], ["casey, who watches", casey]]) {
          const r = await settings(call, { seasonId: sid, couchId: couch }).tap(id, [{ put: "captain" }]);
          check(r.status >= 400 && r.status < 500, `${kind}: ${who} can't change it`, `${r.status}`);
        }
        await pool.query("DELETE FROM leagues WHERE id = $1", [id]);
      }

    if (arg("only", "") !== "look") {
      // With bots in it: what they've answered is nobody's move, and they answer again by the game as it is now.
      const asks = await begin("sheet", { bots: 2, level: "normal" });
      const answered = async () => [...new Set((await pool.query("SELECT question FROM game_answers WHERE league_id = $1", [asks])).rows.map((r) => r.question))].sort();
      const [before, first] = [await answered(), (await runs.read(asks)).body];
      check(before.length > 1 && first.open["*"] === true, "a bot having answered is nobody's move", JSON.stringify([before, first.open["*"]]));
      const r = await runs.tap(asks, [{ drop: first.spec.ask.findIndex((q) => q.id === before[0]) }]);
      const after = await answered();
      check(r.status === 200 && after.length > 0 && !after.includes(before[0]), "and it answers again, what's asked now", JSON.stringify([r.status, r.body?.error, before, after]));
      await pool.query("DELETE FROM leagues WHERE id = $1", [asks]);
      const id = await begin("fantasy");
      const each = (await runs.read(id)).body.spec.get.each;
      // Somebody's team goes in: from here it's a game that's begun.
      const state = await stored(pool, id);
      const me = state.players.find((p) => !p.automated);
      const mine = state.castaways.filter((c) => c.status === "active").slice(0, each).map((c) => c.id);
      await pool.query("INSERT INTO blind_draft_picks (league_id, player_id, castaway_ids, locked_at) VALUES ($1, $2, $3::jsonb, now())", [id, me.id, JSON.stringify(mine)]);
      const on = (await runs.read(id)).body;
      check(!on.open["*"] && !on.extras.some((x) => x !== "bot"), "once somebody's team is in, it's only what a game that's on can change", JSON.stringify([on.open, on.extras]));
      const late = await runs.tap(id, [{ put: "captain" }]);
      check(late.status === 409, "and a tap from before is refused", `${late.status} ${JSON.stringify(late.body?.error)}`);
      await pool.query("DELETE FROM leagues WHERE id = $1", [id]);
    }

    if (args.includes("--look") || arg("only", "") === "look") {
      fs.mkdirSync(OUT, { recursive: true });
      const id = await begin("h2h");
      b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: H });
      const { page } = b;
      const shot = async (name) => {
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(OUT, `${name}-${W}.png`), fullPage: true });
        const bad = await page.evaluate(faults).catch(() => []);
        check(!bad?.length, `${name}: nothing cut off or run together`, JSON.stringify(bad)?.slice(0, 500));
      };
      await S.open(page, { BASE: b.BASE, seasonId: sid, leagueId: id });
      await shot("page");
      // How it's won: another way tapped is the block's at once, and kept as the sheet's shut.
      await S.part(page, "win");
      await shot("win");
      await page.locator('[data-board-sheet="win"] [data-pick="weeks"]').click();
      await S.done(page);
      check(/weeks won/i.test(await S.cell(page, "win").innerText()), "most weeks won is what the block says", await S.cell(page, "win").innerText());
      // An extra put in, from its tile.
      await page.locator('[data-extra="captain"]').click();
      await S.cell(page, "captain").waitFor({ timeout: 20_000 });
      await S.saved(page);
      // Advanced: every row there is, and one with a list opened where it stands.
      const row = await S.row(page, "times.on");
      await row.locator('[data-pick="10"]').click();
      await page.waitForTimeout(1500);
      check(/Episode 10/.test(await row.innerText()), "Episode 10 counts double", await row.innerText());
      await shot("advanced");
      check((await stored(pool, id)).settings.leagueTypeId !== undefined, "it's still a game");
      const again = (await runs.read(id)).body;
      check(again.spec.rank.by === "weeks" && !!again.spec.score.captain && again.spec.score.times?.length === 1, "and all three are kept", JSON.stringify([again.spec.rank, again.spec.score.captain, again.spec.score.times]));
      check(!b.errors?.length, "no page errors", b.errors?.join(" | "));
    }
  } finally {
    await b?.close?.();
    if (!args.includes("--keep")) await fixture.down(pool);
    await Promise.all([pool.end(), closeHere()]);
  }
  console.log(failed ? `\n${failed} FAILED, ${passed} passed` : `\nALL PASS (${passed})`);
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
