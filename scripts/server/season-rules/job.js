/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, bundled by build.js and run by node on the server */
// The server's half of season-rules.sh: a season's rulebook given a stage the show has and it didn't say, that some of its parts are over by, with the app's
// own code (the compiler, the engine: build.js puts them in one file with this). One transaction, and nothing's kept unless all of it holds:
//
//   the rules are the ones the change was written for      by their print, so an edit on the desk since stops it
//   the stage has come, by the season's own results         somebody's won, after the last night of the part that has to be over for it
//   the compiled rules part only in where those parts stop  the moments, what each is worth, the ways out and the winner's are the same
//   every game that plays by them reads the same            nobody's and each seat's, at every episode: points, places, picks, answers, before and after
//
// It writes the season's rulebook (a new version), the same rules in each game that follows it, and a line in the rulebook's History. No result is read back,
// decided again or written. What it prints has no result, no name and no episode in it.
//
//   node job.js [--back] [--go]     --back: as it was before; without --go it's a try, all of it done and taken back
"use strict";
const crypto = require("crypto");
const { Pool } = require("pg");
const Rulebooks = require("../../../db/rulebooks.js");
const { momentsFor } = require("../../../src/lib/game/formats/rulebook-moments.js");
const S = require("../../../src/lib/game/state-logic.js");

class Stop extends Error {}
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

// (jsonb keeps keys in an order of its own, so rules are compared by what they say.)
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sorted(v[k])])) : v);
const text = (v) => JSON.stringify(sorted(v ?? null));
const print = (v) => crypto.createHash("md5").update(text(v)).digest("hex").slice(0, 16);

/** The rules with the stage in them and `parts` over by it, and without it. */
const withIt = (b, c, parts = c.parts) => ({ ...b, season: { ...b.season, phases: [...b.season.phases, c.stage] }, segments: b.segments.map((s) => (parts.includes(s.id) ? { ...s, until: c.stage.id } : s)) });
const without = (b, c) => ({ ...b, season: { ...b.season, phases: b.season.phases.filter((p) => p.id !== c.stage.id) }, segments: b.segments.map(({ until, ...s }) => (until && until !== c.stage.id ? { ...s, until } : s)) });

/** Where two compiled rules part: [path, what the second has there]. */
function apart(x, y, at = []) {
  if (text(x) === text(y)) return [];
  if (x && y && typeof x === "object" && typeof y === "object" && Array.isArray(x) === Array.isArray(y)) return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => apart(x[k], y[k], [...at, k]));
  return [[at, y]];
}
/** `data` with those put in it, and the rest of it as it was kept: a compiler that's learned something since isn't this change's to bring. */
function patched(data, changes) {
  const out = structuredClone(data);
  for (const [path, to] of changes) {
    const o = path.slice(0, -1).reduce((v, k) => v[k], out);
    if (to === undefined) delete o[path.at(-1)];
    else o[path.at(-1)] = to;
  }
  return out;
}

/** Everything a game reads as one viewer (scripts/dev-test/golden.js has the same). */
function read(st) {
  const t = S.getLeagueType(st);
  return JSON.stringify({
    type: [t.id, !!t.hasRoster, !!t.hasActiveRoster, !!t.hasWeeklyPicks, !!t.hasCalls, !!t.hasBingo, !!t.hasQuestions],
    span: [S.startEpisode(st), S.endEpisode(st), S.gameOver(st), S.AnswerLogic.episodeNow(st)],
    scores: S.computeScores(st),
    finale: [...S.AnswerLogic.finalePoints(st)],
    actual: S.AnswerLogic.finaleActual(st),
    questions: S.AnswerLogic.questions(st).filter((q) => q.answer !== "calls").map((q) => q.id),
  });
}
/** Those reads for nobody and for each seat, with nothing seen, at every episode with results, and with everything seen. */
function reads(state) {
  const marks = [null, 0, ...new Set((state.episodes || []).filter((e) => S.EpisodeLogic.resultsStage(e)).map((e) => e.number))];
  return [null, ...(state.players || []).map((p) => p.id)].flatMap((seat) => marks.map((mark) => read(S.GhostLogic.viewFor(structuredClone(state), seat, mark))));
}
/** A game's own state but for the rules it carries: what a change of rules may never touch. */
const besides = (state) => print({ ...state, settings: { ...state.settings, rulebook: null } });

async function change(db, c, { back, say }) {
  const { rows } = await db.query(
    `SELECT r.id, r.season_id FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id
      WHERE s.slug = $1 AND ss.season_number = $2 AND r.owner_kind = 'season' AND r.status = 'in_force' FOR UPDATE OF r`,
    [c.show, c.season]
  );
  if (rows.length !== 1) throw new Stop("There's no such season here with rules of its own");
  const row = await Rulebooks.getRulebook(db, rows[0].id);
  const plain = without(row.blocks, c);
  const on = row.blocks.season.phases.some((p) => p.id === c.stage.id);
  if (on !== back) {
    say(back ? "It's as it was before already: nothing to do" : "It's on already: nothing to do");
    return false;
  }
  if (print(plain) !== c.was || row.compiledSource !== "blocks") throw new Stop("The season's rules aren't the ones this was written for (somebody's changed them since), so nothing's changed");
  say("Its rules are the ones this was written for");
  if ((await Rulebooks.inForceEdits(db, row.id)).length) throw new Stop("The season's rules have changed partway since, which this wasn't written for, so nothing's changed");

  // Where the stage starts: the episode after the last with a result of the part that has to be over for it (`after`), once somebody's won the season there or
  // later. The episode's own name has to agree, where it has one.
  const starts = { ...row.phaseStarts };
  let to = plain;
  let ended = [];
  if (back) delete starts[c.stage.id];
  else {
    const kept = (id) => row.aliases?.events?.[id] ?? id;
    const of = (part) => momentsFor(row.blocks, { places: true }).filter((m) => m.from.segment === part).map((m) => kept(m.id));
    const last = async (types) => (await db.query("SELECT max(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind = 'event' AND event_type = ANY($2)", [row.seasonId, types])).rows[0].n;
    const over = await last(of(c.after));
    const won = (await db.query("SELECT max(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind = 'elimination' AND method = $2", [row.seasonId, row.compiled.winnerExitMethod])).rows[0].n;
    if (over == null || won == null || won <= over) throw new Stop("Not yet, by the season's own results: nothing's changed. Run this again later");
    const named = (await db.query("SELECT title FROM season_episodes WHERE season_id = $1 AND number = $2", [row.seasonId, over + 1])).rows[0]?.title;
    if (named && !c.called.test(named)) throw new Stop("The season's results and its episodes' names don't agree on where the stage starts, so nothing's changed");
    starts[c.stage.id] = over + 1;
    // A part with something on record since isn't ended: rules that stop it would take that out, and its points, the next time the season's answers are read
    // again (a save on the desk does). What's on record stays, whatever's right.
    const ends = [];
    for (const part of c.parts) if ((await last(of(part))) <= over) ends.push(part);
    if (!ends.length) throw new Stop("Every part it would end has something on record as its since, so nothing's changed");
    to = withIt(row.blocks, c, ends);
    ended = row.blocks.segments.filter((s) => ends.includes(s.id)).map((s) => s.name);
    say(`${ended.join(" and ")} ${ended.length === 1 ? "is" : "are"} over by ${c.stage.name}${ends.length < c.parts.length ? `; ${row.blocks.segments.filter((s) => c.parts.includes(s.id) && !ends.includes(s.id)).map((s) => s.name).join(" and ")} isn't ended, since something's on record as its since, and what's on record stays` : ""}`);
  }

  const [had, will] = [Rulebooks.compileChain(row, row.blocks, [], row.phaseStarts ?? {}), Rulebooks.compileChain(row, to, [], starts)];
  if (had.problems.length || will.problems.length) throw new Stop("The rules don't compile, so nothing's changed");
  const parts = apart(had.data, will.data);
  if (!parts.length || parts.some(([path]) => !/^rules\.research\.\d+\.untilEpisode$/.test(path.join(".")))) throw new Stop("It would change more than where those parts stop, so nothing's changed");
  const compiled = patched(row.compiled, parts);
  say(`${back ? "Without the stage" : "With it"} they read differently in ${many(parts.length, "place")}, each where an answer about a part that's over stops counting, and nowhere else`);

  const { version } = (
    await db.query("UPDATE rulebooks SET blocks = $2, compiled = $3, phase_starts = $4, provenance = $5, version = version + 1, updated_at = now() WHERE id = $1 RETURNING version", [
      row.id, JSON.stringify(to), JSON.stringify(compiled), JSON.stringify(starts), JSON.stringify({ ...row.provenance, editedAt: new Date().toISOString(), editedBy: null }),
    ])
  ).rows[0];

  let same = 0;
  let left = 0;
  const using = await Rulebooks.leaguesUsing(db, row.id);
  for (const l of using?.following ?? []) {
    const was = (await db.query("SELECT state FROM leagues WHERE id = $1 FOR UPDATE", [l.id])).rows[0].state;
    const rb = was.settings.rulebook;
    // (One that plays by something else, or by older rules, is left as it is.)
    if (!rb || rb.id !== row.id || text(rb.data) !== text(row.compiled)) {
      left++;
      continue;
    }
    const before = reads(was);
    await db.query("UPDATE leagues SET state = jsonb_set(state, '{settings,rulebook}', $2::jsonb) WHERE id = $1", [l.id, JSON.stringify({ ...rb, version, data: compiled })]);
    const now = (await db.query("SELECT state FROM leagues WHERE id = $1", [l.id])).rows[0].state;
    const after = reads(now);
    if (besides(now) !== besides(was) || before.length !== after.length || before.some((x, i) => x !== after[i])) throw new Stop("A game that plays by them would read differently, so nothing's changed");
    same += after.length;
  }
  const games = (using?.following ?? []).length - left;
  say(`${many(games, "game")} play${games === 1 ? "s" : ""} by them: ${same} reads of ${games === 1 ? "it" : "them"} (nobody's and each seat's, at every episode), every point, place and pick the same before and after`);
  if (left) say(`${many(left, "game")} left as ${left === 1 ? "it is" : "they are"}: rules of ${left === 1 ? "its" : "their"} own`);
  await db.query("INSERT INTO admin_changes (entity, entity_id, action, text, user_id) VALUES ('rulebook', $1, 'edit', $2, NULL)", [row.id, back ? `${c.stage.name} isn't a stage of its own any more` : `${c.stage.name} is a stage of its own, and ${ended.join(" and ")} ${ended.length === 1 ? "is" : "are"} over by it`]);
  return true;
}

/** `c`: the change (a file beside this one). Prints, and ends with how it went. */
async function run(c, argv = process.argv.slice(2), say = (x) => console.log(x)) {
  const [back, go] = [argv.includes("--back"), argv.includes("--go")];
  if (!process.env.AUTH_DATABASE_URL) throw new Error("AUTH_DATABASE_URL isn't set");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 1 });
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const did = await change(db, c, { back, say });
    await db.query(did && go ? "COMMIT" : "ROLLBACK");
    if (did) say(go ? "Kept" : "A try, so all of it's taken back. Add --go to keep it");
    return did;
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    if (!(e instanceof Stop)) throw e;
    say(e.message);
    process.exitCode = 1;
    return false;
  } finally {
    db.release();
    await pool.end();
  }
}

module.exports = { run, change, Stop, print, withIt, without, apart, patched, reads };
