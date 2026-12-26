// Dev-only: every change a game's settings page can make, on the real route and the stored game (src/lib/server/game-board.ts, game-set.ts), with no browser: signed in over HTTP.
//
//   BASE=http://localhost:3045 node scripts/dev-test/check-board-saves.js [--world=<world.json>] [--games=W1,W3] [--each=3] [--here]
//
// `--here`: no server, the routes in this process (in-process.js): the same check in a few hundred MB, from a checkout inside another too.
// Needs a dev server (or --here) and a world up: game-types-world.js's (`--state=mid --pools --predict --pairwise`; its zt_nd_ people) or sports-cats-world.js's. For every game and everything the server
// says is open on it, to each value it can be put to (`--each`: how many of a long list):
//   what the phone draws the moment it's tapped (game-taps.ts) is what the server answers, part for part; nobody's points or place in what's been played moves; it's one line in Recent
//   changes in plain words; and Undo puts the stored game back exactly: its settings and everything that's people's (their lineups, a week of replacements that's on, and what they've asked for in
//   it, which is private: written here for one seat, and gone at the end). Tapped back in the same sheet, it's as if nobody had touched it. A question put into a game that's on is asked from the
//   next episode, and isn't on any night that's been.
// A show's named scorings the same, by the Scoring page's own save: what's drawn for one as it's tried is what the page says once it's on it, and its Undo puts the game back.
// Then what isn't allowed: anything not open, by whoever runs it; anything but the lock, by whoever helps; anything at all by a player, by somebody watching, on a frozen game, on somebody
// else's batch or one that's been undone. Two taps where the second can't be: neither is kept. A sheet sent three times is one line and one Undo; put back where it was, none.
// It leaves every game as it found it. zt- rows only; refuses a database that isn't local.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { callAs, closeHere, settings } = require("./board-api");
const { gamesOf } = require("./game-board-shots");
const C = require("../../src/lib/game/start-gallery/index.js");
const StateLogic = require("../../src/lib/game/state-logic.js");
const { cellsOf, fewOf, mostOf } = jiti("../../src/lib/game/game-board.ts");
const { withSet } = jiti("../../src/lib/game/board-points.ts");
const { POINTS_NAMES } = jiti("../../src/lib/game/scoring-worth.ts");
const { leanedOn, outWay, tapped } = jiti("../../src/lib/game/game-taps.ts");
const { EXTRAS } = jiti("../../src/lib/game/game-levers.ts");
const { factsFor, turnsOn } = jiti("../../src/lib/game/block-facts.ts");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-board-saves runs against a local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const EACH = Number(arg("each", "3"));
const PASS = "zt-pass-12345";
let failed = 0;
let passed = 0;
const check = (ok, what, more) => {
  if (ok) return void passed++;
  failed++;
  console.log(`FAIL  ${what}${more ? `\n      ${String(more).slice(0, 700)}` : ""}`);
};
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
/** In one order, and with nothing in it that isn't set: null and missing are the same to a setting. */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] != null).map((k) => [k, sorted(v[k])])) : v);
/** The first few places two things differ. */
const differ = (a, b, at = "", out = []) => {
  if (out.length > 5 || same(a, b)) return out;
  if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differ(a[k], b[k], `${at}.${k}`, out);
  else out.push(`${at}: ${JSON.stringify(a)?.slice(0, 80)} / ${JSON.stringify(b)?.slice(0, 80)}`);
  return out;
};

/** What each thing that's open is tapped as, to each value it can be put to now. */
function tapsFor(g) {
  const out = [];
  const add = (key, to, tap) => out.push({ key, to, tap });
  for (const [key, held] of Object.entries(g.open)) {
    // (A show's named scorings are the Scoring page's to save: `scorings` below. All of a game nobody's moved in is open: check-fresh-game.js walks those.)
    if (!held || key === "points" || key === "*") continue;
    const only = held.only ?? null;
    // A long list by its ends and its middle.
    const some = (xs) => (xs.length <= EACH ? xs : [xs[0], ...xs.slice(1, -1).filter((_, i) => i % Math.ceil((xs.length - 2) / Math.max(1, EACH - 2)) === 0), xs.at(-1)].filter((x, i, a) => a.indexOf(x) === i));
    if (key === "pace") for (const v of ["live", "strict"]) add(key, v, { run: ["pace", v] });
    else if (key === "byhand") for (const v of ["auto", "locked", ...(g.run.lock?.aired ? ["open"] : [])]) add(key, v, { run: ["lock", v] });
    else if (key === "hidden") for (const v of [true, false]) add(key, v, { run: ["hidden", v] });
    else if (key === "out") for (const v of only) add(key, v, { out: v });
    else if (key === "span.to" || key === "span.from") for (const v of some(only)) add(key, v, { span: { [key.slice(5)]: v } });
    else if (key === "asked") {
      const ids = g.spec.ask.map((q) => q.id);
      const off = ids.find((id) => !leanedOn(g.spec, id));
      if (ids.length > 1 && off) add(key, "one fewer", { asked: ids.filter((id) => id !== off) });
      if (g.offered[0]) add(key, "one more", { asked: [...ids, g.offered[0].id] });
    } else if (soon(g, key, held)) for (const [to, tap] of soon(g, key, held)) add(key, to, tap);
    else {
      const [change, control] = key.split(".");
      const values = only ?? (held.max !== undefined ? Array.from({ length: held.max - (held.min ?? 1) + 1 }, (_, i) => (held.min ?? 1) + i) : (C.reachOf(g.spec, change, control, factsOf(g)).options ?? []).map(([v]) => v).filter((v) => typeof v !== "number" || v >= (held.min ?? -Infinity)));
      for (const v of some(values.length ? values : range(g, change, control))) add(key, v, { set: [change, control, v] });
    }
  }
  return out;
}
const factsOf = (g) => factsFor(C, g.page, g.season, { sport: g.facts.sport ?? null, on: turnsOn(g.spec, g.facts.sport ?? null), pace: g.run.pace });
const EXTRA = new Set(EXTRAS.map(([id]) => id));
/** What a game that's on takes of the catalogue's (game-safe.ts): something put in, or taken out; parts of the season still to come; a question more, and one nobody's answered. Null: a plain control. */
function soon(g, key, held) {
  const pg = factsOf(g);
  if (key === "another") { const k = C.questionKindsFor(pg).find((x) => { const r = C.addQuestion(g.spec, x.id, pg); return r.added && !(r.question.asked === "once" && (r.question.closes ?? "start") === "start") && C.check(r.spec, pg).ok; }); return k ? [["in", { another: k.id }]] : []; }
  if (key === "ask") { const at = g.spec.ask.findIndex((q) => q.id === held.only[0]); return typeof g.spec.ask[at].points === "number" ? [["worth more", { ask: [at, "points", g.spec.ask[at].points + 1] }]] : []; }
  if (held.parts) { const [change, control] = key.split("."); const v = C.controlsFor(g.spec, change, pg).find((x) => x.id === control)?.value ?? []; return [held.parts[0], held.parts.at(-1)].map((x) => [x, { set: [change, control, v.some((y) => same(x, y)) ? v.filter((y) => !same(x, y)) : [...v, x]] }]); }
  if (EXTRA.has(key)) return C.changeById(key).on(g.spec, pg) ? [["out", { take: [key] }], ...(key === "captain" ? [[3, { set: ["captain", "times", 3] }]] : [])] : [["in", { put: key }]];
  return null;
}
const range = (g, change, control) => { const r = C.reachOf(g.spec, change, control, factsOf(g)); return r.min == null ? [] : Array.from({ length: r.max - r.min + 1 }, (_, i) => r.min + i); };
/** What the block says of a game, part for part. */
const block = (g) => cellsOf(g.spec, g.season, { ...g.facts, strict: g.run.pace === "strict" }).map((c) => [c.id, c.name, c.draw]);

/** What a tap has to put back: the settings, the locks, and what's people's. (When a week closes is the clock's to say, and it's read afresh. A later episode nobody's touched, made while the
 *  game was to start there, is nothing of anybody's; nor is `swapEvery`, an older name for something else in the settings. A computer player plays on in every write, whatever it's for: what's
 *  its own isn't looked at.) */
const touched = (e) => Object.keys(e.lineups ?? {}).length || (e.picks ?? []).length || (e.events ?? []).length || (e.scoringEvents ?? []).length || e.lineupsLocked || e.openPastAir;
const theirs = (s, claims) => {
  const bots = new Set(s.players.filter((p) => p.automated).map((p) => p.id));
  const but = (o) => { const left = Object.entries(o ?? {}).filter(([k]) => !bots.has(k)); return left.length ? Object.fromEntries(left) : null; };
  return {
    settings: { ...s.settings, swapEvery: null },
    episodes: s.episodes.filter(touched).map(({ id, lineups, captains, picks, lineupsLocked, openPastAir }) => ({ id, lineups: but(lineups), captains: but(captains), picks: (picks ?? []).filter((p) => !bots.has(p.playerId)), lineupsLocked: !!lineupsLocked, openPastAir: !!openPastAir })),
    weeks: (s.midSeason?.waivers?.periods ?? []).map(({ processAt: _p, closesAt: _c, ...p }) => p),
    teams: s.castaways.map((c) => [c.id, c.ownerIds.filter((id) => !bots.has(id)), c.status]),
    claims,
  };
};
/** The tap that puts a thing back where it is on this read; null where nothing does. */
function tapBack(g, key) {
  if (key === "pace" || key === "hidden") return { run: [key, g.run[key]] };
  if (key === "byhand") return { run: ["lock", g.run.lock.state] };
  if (key === "out") return outWay(g.spec) === "windows" ? null : { out: outWay(g.spec) };
  if (key.startsWith("span.")) return { span: { [key.slice(5)]: g.spec.span?.[key.slice(5)] ?? (key === "span.to" ? null : 1) } };
  if (key === "asked") return { asked: g.spec.ask.map((q) => q.id) };
  if (key === "another") return { drop: g.spec.ask.length };
  if (key === "ask") return null;
  if (EXTRA.has(key)) return C.changeById(key).on(g.spec, factsOf(g)) ? null : { take: [key] };
  // (None at all has nothing to say how often, so the catalogue has no number for it: sheets.tsx Outs reads it the same.)
  if (key === "waivers.swaps") { const w = g.spec.extras?.waivers?.windows; return { set: ["waivers", "swaps", w && w.schedule !== "manual" ? w.swaps : 0] }; }
  const [change, control] = key.split(".");
  return { set: [change, control, C.controlsFor(g.spec, change, factsOf(g)).find((c) => c.id === control)?.value] };
}
/** Everybody's points and place in what's been played, as the stored game has it. */
function tableOf(state) {
  const s = StateLogic.migrateLeagueState(structuredClone(state));
  const seen = StateLogic.SpoilerLogic.latestWithResults(s);
  // (Read as it stood after the last that's been played: what's still to come isn't anybody's yet.)
  const { totals } = StateLogic.computeScores(StateLogic.spanView(StateLogic.GhostLogic.viewFor(s, null, seen)));
  return Object.fromEntries(Object.entries(totals ?? {}).map(([k, v]) => [k, typeof v === "number" ? Math.round(v * 1000) / 1000 : (v?.total ?? v)]));
}

async function main() {
  const world = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/board/world-mid.json"), "utf8"));
  const show = !!world.leagues;
  const only = arg("games", "").split(",").filter(Boolean);
  const list = gamesOf(world, show ? "alex" : "ann").filter((g) => !only.length || only.includes(g.id));
  const pool = new Pool({ connectionString: DB });
  const stored = async (id) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
  const claims = async (id) => (await pool.query("SELECT period_id, player_id, pairs FROM waiver_claims WHERE league_id = $1 ORDER BY 1, 2", [id])).rows;
  const all = async (id) => theirs(await stored(id), await claims(id));
  const lines = async (batch) => (await pool.query("SELECT text, undone_at FROM league_changes WHERE batch = $1", [batch])).rows;
  const couchOf = async (g) => (show ? world.couchId : world.games[g.id].couchId);
  const callers = new Map();
  const as = async (user, g) => {
    if (!callers.has(user)) callers.set(user, await callAs(user, PASS));
    return settings(callers.get(user), { seasonId: g.seasonId, couchId: await couchOf(g) });
  };
  try {
    for (const g of list) {
      const runs = await as(g.user, g);
      // (A place somebody hasn't filled is filled in for them as the next one shuts, theirs to change till it airs: shut and opened again first, so that's been done before anything's looked at. Where it
      // can't be shut by hand, a write that changes nothing.)
      const found = (await runs.read(g.leagueId)).body;
      const asIs = ["byhand", "join.join", "pace"].find((k) => found.open?.[k]);
      if (asIs === "byhand") await runs.undo((await runs.tap(g.leagueId, [{ run: ["lock", found.run.lock.state === "locked" ? "auto" : "locked"] }])).body.batch);
      else if (asIs) await runs.tap(g.leagueId, [tapBack(found, asIs)]);
      const first = (await runs.read(g.leagueId)).body;
      if (!first.spec) { check(false, `${g.id}: its settings`, JSON.stringify(first)); continue; }
      // Somebody's asked for somebody, where a week's on: what they've asked for has to be there after.
      const week = (await stored(g.leagueId)).midSeason?.waivers?.periods?.at(-1);
      const seat = first.people.at(-1)?.id;
      if (week && week.phase !== "closed" && seat) await pool.query("INSERT INTO waiver_claims (league_id, period_id, player_id, pairs, updated_by) VALUES ($1, $2, $3, '[{\"addId\":\"zt\",\"dropId\":\"zt\"}]'::jsonb, 'zt-check') ON CONFLICT DO NOTHING", [g.leagueId, week.id, seat]);
      const was = await stored(g.leagueId);
      const table = tableOf(was);
      const before = await all(g.leagueId);
      const taps = tapsFor(first);
      let done = 0;
      for (const t of taps) {
        const what = `${g.id} ${first.name}: ${t.key} to ${JSON.stringify(t.to)}`;
        const batch = crypto.randomUUID();
        const drawn = tapped(C, first, t.tap, factsOf(first));
        const r = await runs.tap(g.leagueId, [t.tap], batch);
        check(r.status === 200, what, `${r.status} ${JSON.stringify(r.body)}`);
        if (r.status !== 200) continue;
        const now = r.body.board;
        check(same(block({ ...first, ...drawn }), block(now)), `${what}: drawn as it's tapped, answered as something else`, differ(block({ ...first, ...drawn }), block(now)).join(" | "));
        // (Where it starts decides which one's on, and whether there's a lock to say anything of: the answer's to say.)
        check(now.run.pace === drawn.run.pace && now.run.hidden === drawn.run.hidden && (t.key === "span.from" || now.run.lock?.state === drawn.run.lock?.state), `${what}: how it's run`, JSON.stringify([now.run, drawn.run]));
        const kept = await stored(g.leagueId);
        const moved = differ(table, tableOf(kept));
        check(!moved.length, `${what}: somebody's points in what's been played moved`, moved.join(" | "));
        // A question put in now is asked from the next one: no night that's been has it.
        if (t.key === "another") {
          const q = now.spec.ask.at(-1);
          const asked = async (n) => ((await callers.get(g.user)("GET", `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}&episode=${n}`)).body.questions ?? []).map((x) => x.id);
          const at = first.season.next;
          if (q.asked !== "once") check(q.since === at && !(await asked(at - 1)).includes(q.id) && (await asked(at)).includes(q.id), `${what}: asked from Episode ${at}`, JSON.stringify([q.since, await asked(at - 1), await asked(at)]));
        }
        const said = await lines(batch);
        if (r.body.batch === null) {
          // It was so already: nothing's different, and nothing says it is.
          check(!said.length && same({ ...was.settings, swapEvery: null }, { ...kept.settings, swapEvery: null }), `${what}: nothing said, and something's different`, differ(was.settings, kept.settings).join(" | "));
          continue;
        }
        done++;
        check(said.length > 0 && said.every((l) => l.text === said[0].text) && said[0].text.length > 3 && said[0].text !== "Settings" && !/undefined|null|\[object|NaN/.test(said[0].text), `${what}: how it's said`, said.map((l) => l.text).join(" | "));
        const back = await runs.undo(batch);
        check(back.status === 200, `${what}: Undo`, `${back.status} ${JSON.stringify(back.body)}`);
        const after = await all(g.leagueId);
        check(same(before, after), `${what}: Undo doesn't put it back`, differ(before, after).join(" | "));
        // There and back, in one sheet: nothing's said, and nobody's lost anything.
        const again = tapBack(first, t.key);
        if (!again) continue;
        const sheet = crypto.randomUUID();
        await runs.tap(g.leagueId, [t.tap], sheet);
        const home = await runs.tap(g.leagueId, [again], sheet);
        check(home.status === 200 && home.body.batch === null && !(await lines(sheet)).length, `${what}, and back: something's said`, `${home.status} ${JSON.stringify(home.body.batch ?? home.body.error)}`);
        const round = await all(g.leagueId);
        check(same(before, round), `${what}, and back in the same sheet: it isn't as it was`, differ(before, round).join(" | "));
      }
      await pool.query("DELETE FROM waiver_claims WHERE league_id = $1 AND updated_by = 'zt-check'", [g.leagueId]);
      if (first.open.points) await scorings(g, first, callers.get(g.user), runs, stored);
      console.log(`${g.id.padEnd(5)} ${first.name}: ${taps.length} taps on ${Object.keys(first.open).length} open, ${done} changed something and undone`);
      // What isn't open: whichever way it's asked for.
      const doubled = C.controlsFor(first.spec, "times", factsOf(first)).find((c) => c.id === "on")?.value ?? [];
      const shut = [{ set: ["size", "each", 9] }, { set: ["draft", "own", "shared"] }, { put: "captain" }, { take: ["captain"] }, { drop: 0 }, { another: "winner" }, { ask: [0, "points", 9] }, { set: ["what", "by", "place"] }, { span: { to: 0 } }, { set: ["size", "n", 99] }, { out: "windows" }, { set: ["join", "join", "anybody"] }, { run: ["pace", "own"] }, { run: ["lock", "nailed"] }, { run: ["hidden", "yes"] }, { run: ["frozen", true] }, {}, { set: "size" }, { set: ["lock", "closes", "weekly"] }, { set: ["waivers", "feel", "casual"] },
        // (What's been played: an episode counting double after the fact, or not counting double any more.)
        ...(first.is === "on" ? [{ set: ["times", "on", doubled.includes(1) ? doubled.filter((x) => x !== 1) : [...doubled, 1]] }, { set: ["times", "when", "episode"] }] : [])];
      const mine = first.open.ask?.only?.includes(first.spec.ask?.[0]?.id);
      const taken = (t) => ("put" in t && first.open[t.put]) || ("take" in t && first.open[t.take[0]]) || ("another" in t && first.open.another) || (("ask" in t || "drop" in t) && mine);
      for (const tap of shut.filter((t) => !taken(t))) {
        const r = await runs.tap(g.leagueId, [tap]);
        check(r.status >= 400 && r.status < 500, `${g.id}: ${JSON.stringify(tap)} isn't something it can be changed to`, `${r.status}`);
      }
      check(same(theirs(await stored(g.leagueId)).settings, theirs(was).settings), `${g.id}: refused, and something changed`, differ(was.settings, (await stored(g.leagueId)).settings).join(" | "));
    }
    if (show && (!only.length || only.includes("W1"))) await whose(list.find((g) => g.id === "W1"), { as, stored, lines, world });
  } finally {
    await Promise.all([pool.end(), closeHere()]);
  }
  console.log(failed ? `\n${failed} FAILED, ${passed} passed` : `\nALL PASS (${passed})`);
  process.exitCode = failed ? 1 : 0;
}

/** Each named scoring tried, saved and undone. */
async function scorings(g, first, call, runs, stored) {
  const at = `/api/leagues/${g.leagueId}/points`;
  const was = await stored(g.leagueId);
  const { body: sets } = await call("GET", `${at}?sets=1`);
  const now = first.facts.points;
  check(sets.sets?.some((x) => x.key === now.set), `${g.id}: the Scoring page's sets have the one it's on`, `${now.set}: ${JSON.stringify(sets.sets?.map((x) => x.key))}`);
  for (const key of ["show", "nominus"].filter((k) => k !== now.set)) {
    const drawn = withSet(now, key, key, POINTS_NAMES[key]);
    const r = await call("POST", at, { set: key, points: {} });
    check(r.status === 200, `${g.id}: ${key}`, `${r.status} ${JSON.stringify(r.body)}`);
    if (r.status !== 200) continue;
    const said = (await runs.read(g.leagueId)).body.facts.points;
    const few = (p) => fewOf(p).map((x) => [x.id, x.n]);
    check(same(few(drawn), few(said)) && drawn.name === said.name && drawn.set === said.set && drawn.all === said.all, `${g.id}: ${key} drawn as it's tried, and once it's on it`, `${JSON.stringify([drawn.name, drawn.all, few(drawn)])}\n      ${JSON.stringify([said.name, said.all, few(said)])}`);
    // Whatever was in its sheet is still there, worth the same.
    const by = new Map(said.things.map((x) => [x.id, x.n]));
    check(mostOf(drawn).every((x) => !by.has(x.id) || by.get(x.id) === x.n), `${g.id}: ${key}: what each thing's worth`);
    if (r.body.batch) check((await call("DELETE", `${at}?batch=${r.body.batch}`)).status < 300, `${g.id}: ${key}, undone`);
    check(same(was.settings, (await stored(g.leagueId)).settings), `${g.id}: ${key}: Undo puts the game back`, differ(was.settings, (await stored(g.leagueId)).settings).join(" | "));
  }
}

/** Whose it is to change, and a sheet that's sent more than once. */
async function whose(g, { as, stored, lines, world }) {
  const id = g.leagueId;
  const alex = await as("zt_nd_alex", g);
  const was = await stored(id);
  const settingsNow = async () => (await stored(id)).settings;
  // Whoever helps: the lock on the one that's next, and nothing else.
  const riley = await as("zt_nd_riley", g);
  const hers = await riley.save(id, { lock: "locked" });
  check(hers.status === 200, "somebody who helps shuts the one that's next", `${hers.status} ${JSON.stringify(hers.body)}`);
  check((await riley.save(id, { activeSlots: 2 })).status === 409, "and nothing else of it");
  check((await alex.undo(hers.body.batch)).status === 200, "whoever runs it can undo hers");
  // Somebody who only plays, and somebody who only watches: they read it, and that's all.
  for (const who of ["zt_nd_sam", "zt_nd_jordan", "zt_nd_casey"]) {
    const them = await as(who, g);
    const seen = await them.read(id);
    check(seen.status === 200 && !Object.keys(seen.body.open).length && !seen.body.asking.length && !seen.body.due && !seen.body.moments, `${who} reads it, with nothing in it theirs to change`, JSON.stringify(seen.body.open));
    check((await them.save(id, { activeSlots: 2 })).status === 403, `${who} can't change it`);
  }
  check(same(await settingsNow(), was.settings), "nothing any of them did is kept");
  // Three sends of one sheet: one line, saying where it ended; one Undo, back to before the first.
  const batch = crypto.randomUUID();
  for (const change of [{ activeSlots: 2 }, { joinMode: "locked" }, { activeSlots: 4, lock: "locked" }]) {
    const r = await alex.save(id, change, batch);
    check(r.status === 200 && r.body.batch === batch, `one sheet, sent again: ${JSON.stringify(change)}`, `${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  }
  const said = await lines(batch);
  check(said.length && said.every((l) => /4 play each episode/.test(l.text) && !/2 play/.test(l.text) && /nobody new/i.test(l.text) && /shut/.test(l.text)), "it's one line, saying where it ended", said.map((l) => l.text).join(" | "));
  const history = await (await as("zt_nd_alex", g)).read(id);
  check(history.body.changed?.who?.name, "and the page says who changed it last", JSON.stringify(history.body.changed));
  check((await alex.undo(batch)).status === 200, "one Undo");
  check(same(await settingsNow(), was.settings) && !(await stored(id)).episodes.some((e) => e.lineupsLocked && !was.episodes.find((x) => x.id === e.id)?.lineupsLocked), "takes all of it back", differ(was.settings, await settingsNow()).join(" | "));
  check((await alex.save(id, { activeSlots: 2 }, batch)).status === 409, "a sheet that's been undone takes no more");
  // There and back: it's as it was, so there's nothing to say.
  const round = crypto.randomUUID();
  await alex.save(id, { activeSlots: 2 }, round);
  const back = await alex.save(id, { activeSlots: 3 }, round);
  check(back.body.batch === null && !(await lines(round)).length, "put back where it was, it says nothing", JSON.stringify([back.body.batch, await lines(round)]));
  // One that can't be, after one that can: neither.
  const both = await alex.tap(id, [{ set: ["size", "n", 2] }, { set: ["size", "n", 99] }]);
  check(both.status >= 400 && same(await settingsNow(), was.settings), "all of a send, or none of it", `${both.status}`);
  // Somebody else's sheet, and another game's.
  const mine = crypto.randomUUID();
  await alex.save(id, { activeSlots: 2 }, mine);
  check((await riley.save(id, { lock: "locked" }, mine)).status === 409, "nobody adds to somebody else's sheet");
  check((await alex.save(world.leagues.W4, { activeSlots: 2 }, mine)).status === 409, "nor another game's");
  await alex.undo(mine);
  // Frozen: nothing at all, till it's not.
  const froze = await alex.freeze(true);
  check(froze.status === 200, "frozen for the season", JSON.stringify(froze.body));
  const cold = (await alex.read(id)).body;
  check(cold.frozen && !Object.keys(cold.open).length, "frozen, nothing's open", JSON.stringify(cold.open));
  for (const change of [{ activeSlots: 2 }, { lock: "locked" }, { joinMode: "ask" }]) check((await alex.save(id, change)).status === 409, `frozen: ${JSON.stringify(change)}`);
  check((await riley.save(id, { lock: "locked" })).status === 409, "nor for whoever helps");
  check((await alex.undo(froze.body.batch)).status === 200 && !(await alex.read(id)).body.frozen, "and open again by its Undo");
  check(same(await settingsNow(), was.settings), "W1's as it was found", differ(was.settings, await settingsNow()).join(" | "));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
