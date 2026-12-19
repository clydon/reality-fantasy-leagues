// Dev-only check: one tap on Reveal Ep N moves you one episode, however many linked games you play at your own pace. (2026-12-16: the
// button sends one POST /catchup a game; linked games move together, and each call meant "the next one", so ten games carried
// someone from Episode 2 to Episode 8.) On new-fixture.js's couch and a REAL finished season in the local database (read only).
//   - alex, up to Episode 3, starts --games=3 Survival Pools at their own pace (a couch's games on a season are linked).
//   - Reveal Ep 4 as the button does, a call a game naming the episode: every answer is Episode 4's, every mark ends at 4.
//   - The same calls again (a double tap) change nothing; an episode further on is refused.
//
//   npm run dev   (another terminal; BASE=http://localhost:<port> for another port)
//   node scripts/dev-test/check-reveal-linked.js [--season=<showSeasonId>] [--games=3] [--old]
//
// --old leaves the episode out, as a tab opened before the fix does: it shows the jump (so it FAILS, on purpose).
// Then the Reveal's one write (2026-12-18: { leagueIds, episode }, every game at once): Episode 5 in one call moves every game to 5,
// again changes nothing, Episode 7 from 5 is refused and a list with a game that isn't yours is refused, nothing moving in either.
// Each game is checked alone before any is written (the code review, 2026-12-18): a list with a Weekly Lineup whose team isn't picked
// is refused ("Pick your team in … first"), and so is Episode 6 with its results taken out of one game's state ("results aren't in
// yet"), nothing moving in any game either time; a write leaving that game out moves the others, never it (a linked game never moves
// past its own hole); put back, Episode 6 moves it too.
// The second review (2026-12-18), each case's states and marks put back after it: a seat with no start chosen is told to choose one
// (both writes); seats with no mark of their own and the show behind their start (6, start 8) are where the write has them: Episode 8
// is refused before any write, and one write for Episode 7 moves every game (the control offered Episode 7 again).
// Then a jump to the latest in one game (the league's results-seen, jump): a linked game without Episode 8's results stops at 7, and
// one whose seat riley shares at 9 keeps its seat at 9, still catching up. The third review's cases follow, then the branch review's
// (2026-12-18): a seat alex shares with riley, who's behind, is said ("Waiting for the other person on your team") by both writes; alex
// catching up in a game at live pace, with their own-pace games behind holding where they are on the show, gets the beats, never that.
// The final review (2026-12-18, finding 4): a game whose read fails (its stored cast broken) is in the write's failed, to try again,
// and the others reveal (the whole write was a 404, "You don't play that game here"); the others' reveal never carries into it.
// The review of the three asks (2026-12-19, finding 2): a game whose state write breaks (a zt trigger refusing its UPDATE, dropped
// after), last in the write, is the one in failed; the first game's carry into it failed the first, its write done.
// The review of the final fixes (2026-12-19): with the first game at live pace, alex catching up there in step with the others, the
// games read says which games its catch-up carries (catchUp.along: it said nothing at live pace, so the ask named that game alone) and
// its write moves exactly those (finding 2); the Games tab through cards (CARDS_GAMES=on, in this process) says every catch-up's along
// as today's read does, and the shadow's comparison of the two finds no difference (finding 1: it left them out, path=...along).
// Touches zt rows only and takes them down; refuses a non-local database. Shares the zt_nd couch: never run two at once.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const bingo = require("./bingo-fixture");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reveal-linked runs against a local database only");
const flag = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];
const old = process.argv.includes("--old");
const GAMES = Number(flag("games") || 3);

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`);
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  // One with a bingo bank, so starting a game has nothing to ask the bot for.
  const season =
    flag("season") ||
    (
      await pool.query(
        `SELECT ss.id FROM show_seasons ss WHERE ss.status = 'completed' AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted')
          ORDER BY EXISTS (SELECT 1 FROM bingo_squares b WHERE b.season_id = ss.id AND b.episode IS NULL) DESC, ss.season_number DESC LIMIT 1`
      )
    ).rows[0]?.id;
  if (!season) throw new Error("no finished season with accepted results in the local database: pass --season=<id>");
  const hadBank = (await pool.query("SELECT EXISTS (SELECT 1 FROM bingo_squares WHERE season_id = $1 AND episode IS NULL) AS has", [season])).rows[0].has;
  if (!hadBank) throw new Error("that season has no bingo bank: pass --season=<id> of one that has (check-own-pace.js covers one without)");
  const fx = await fixture.up(pool);
  const fb = await fakeBot.start({ answer: () => bingo.answer(bingo.squares({ likely: 10, maybe: 14, longshot: 6 })) });
  const ids = [];
  const extra = [];
  try {
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: { "x-gys-bot": fb.url } });
    let r = await alex.call("PUT", `/api/me/follows/${season}`, { following: true, seenThrough: 3 });
    check(r.status === 200, "alex is up to Episode 3", r.body);
    for (let i = 0; i < GAMES; i++) {
      r = await alex.call("POST", `/api/seasons/${season}/start?couch=${fx.couchId}`, { game: "survivalPool", name: `zt linked ${i + 1}`, tell: false, bots: 1, level: "normal" });
      check(r.status === 200 && r.body.leagueId, `started game ${i + 1}`, r.body);
      if (r.body.leagueId) ids.push(r.body.leagueId);
    }
    const { rows: g } = await pool.query("SELECT count(DISTINCT group_id)::int AS n, count(group_id)::int AS linked FROM leagues WHERE id = ANY($1::uuid[])", [ids]);
    check(ids.length === GAMES && g[0].n === 1 && g[0].linked === GAMES, "the games are linked", g[0]);
    const marks = async () => (await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [ids, fx.users.alex])).rows.map((x) => x.n);
    const markOf = async (id) => (await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = $1 AND user_id = $2", [id, fx.users.alex])).rows[0]?.n;
    const follow = async () => (await pool.query("SELECT seen_through AS n FROM show_follows WHERE season_id = $1 AND user_id = $2", [season, fx.users.alex])).rows[0]?.n;
    check((await marks()).every((n) => n === 3), "every game's mark is 3", await marks());

    const tap = async (n) => {
      const out = [];
      for (const leagueId of ids) out.push(await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId, couch: fx.couchId, ...(old ? {} : { episode: n }) }));
      return out;
    };
    for (const label of ["Reveal Ep 4", "a double tap"]) {
      const out = await tap(4);
      check(out.every((x) => x.status === 200 && x.body.episode === 4 && x.body.next === 5 && x.body.game), `${label}: every game answers Episode 4, next 5`, out.map((x) => [x.status, x.body.episode, x.body.next, x.body.error]));
      check((await marks()).every((n) => n === 4), `${label}: every mark is 4`, await marks());
      check((await follow()) === 4, `${label}: alex is at Episode 4 on the show`, await follow());
      if (old) break;
    }
    if (!old) {
      r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId: ids[0], couch: fx.couchId, episode: 6 });
      check(r.status === 409 && (await marks()).every((n) => n === 4), "Episode 6 from 4 is refused, nothing moves", r.body);
      const all = (episode, leagueIds = ids) => alex.call("POST", `/api/seasons/${season}/catchup`, { leagueIds, couch: fx.couchId, episode });
      for (const label of ["one write for Episode 5", "the same write again"]) {
        r = await all(5);
        check(r.status === 200 && r.body.reveals.length === GAMES && !r.body.failed.length && r.body.reveals.every((x) => x.episode === 5 && x.next === 6), `${label}: every game answers Episode 5`, r.body);
        check((await marks()).every((n) => n === 5) && (await follow()) === 5, `${label}: every mark is 5`, await marks());
      }
      r = await all(7);
      check(r.status === 409 && (await marks()).every((n) => n === 5), "one write for Episode 7 from 5 is refused, nothing moves", r.body);
      r = await all(6, [...ids, "00000000-0000-4000-8000-000000000000"]); // no game of alex's (fx's own leagues are alex's)
      check(r.status === 404 && (await marks()).every((n) => n === 5), "a write naming a game that isn't yours is refused, nothing moves", r.body);

      // A Weekly Lineup at alex's own pace, its team not picked yet, in the same write: refused with the reason, nothing moves.
      r = await alex.call("POST", `/api/seasons/${season}/start?couch=${fx.couchId}`, { game: "weeklyLineup", name: "zt linked team", tell: false, bots: 1, level: "normal" });
      check(r.status === 200 && r.body.leagueId, "started a Weekly Lineup, no team picked", r.body);
      if (r.body.leagueId) {
        extra.push(r.body.leagueId);
        const before = await markOf(extra[0]);
        r = await all(6, [...ids, extra[0]]);
        check(r.status === 400 && /^Pick your team in .+ first$/.test(r.body?.error ?? "") && (await marks()).every((n) => n === 5) && (await markOf(extra[0])) === before, "a write with a team still to pick is refused with the reason, nothing moves in any", { status: r.status, body: r.body, marks: await marks(), team: [before, await markOf(extra[0])] });
      }

      // One game without Episode 6's results (its state's episode emptied), the others with: nothing moves in any of them.
      const S = require("../../src/lib/game/state-logic.js");
      const { rows: st } = await pool.query("SELECT state FROM leagues WHERE id = $1", [ids[1]]);
      const kept = st[0].state;
      const holed = JSON.parse(JSON.stringify(kept));
      const ep6 = holed.episodes.find((e) => e.number === 6);
      check(S.episodeHasResults(ep6), "Episode 6 has its results in the game, to take out", ep6 && Object.keys(ep6));
      for (const k of ["events", "scoringEvents", "exiled", "roles", "groups", "props"]) if (Array.isArray(ep6[k])) ep6[k] = [];
      ep6.noExit = false;
      await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [ids[1], holed]);
      try {
        r = await all(6);
        check(r.status === 409 && /aren't in yet/.test(r.body?.error ?? "") && (await marks()).every((n) => n === 5), "Episode 6 with its results missing in one game is refused, nothing moves in any", { status: r.status, body: r.body, marks: await marks() });
        // Left out of the list, it's still linked to the others: their reveal never carries it past its hole.
        r = await all(6, [ids[0], ids[2]]);
        const at = await Promise.all(ids.map(markOf));
        check(r.status === 200 && at[0] === 6 && at[2] === 6 && at[1] === 5, "the others reveal Episode 6, the linked game without its results stays at 5", { status: r.status, error: r.body?.error, marks: at });
      } finally {
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [ids[1], kept]);
      }

      r = await all(6);
      check(r.status === 200 && r.body.reveals.length === GAMES && !r.body.failed.length && (await marks()).every((n) => n === 6), "put back, one write for Episode 6 moves every game", { status: r.status, body: r.body, marks: await marks() });

      // The second review (2026-12-18). Each case changes the games' states and marks by hand, and puts them back after.
      const statesOf = async () => new Map((await pool.query("SELECT id, state FROM leagues WHERE id = ANY($1::uuid[])", [ids])).rows.map((x) => [x.id, x.state]));
      const putBack = async (states) => {
        for (const [id, state] of states) await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [id, state]);
        await pool.query("UPDATE league_memberships SET results_seen_through = 6 WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [ids, fx.users.alex]);
        await pool.query("UPDATE show_follows SET seen_through = 6 WHERE season_id = $1 AND user_id = $2", [season, fx.users.alex]);
      };
      const seatOf = async (id) => (await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [id, fx.users.alex])).rows[0].player_id;
      const reseat = async (id, states, lateJoin) => {
        const s = JSON.parse(JSON.stringify(states.get(id)));
        const pid = await seatOf(id);
        s.players.find((p) => p.id === pid).lateJoin = lateJoin;
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [id, s]);
      };
      const weeks = async () => {
        const g = await alex.call("GET", `/api/seasons/${season}/games?couch=${fx.couchId}`);
        return ids.map((id) => (g.body.games ?? []).find((x) => x.leagueId === id)?.catchUp?.week ?? null);
      };

      // Finding 4: a seat with no start chosen (a joiner's, no mark either) is told to choose one, by both writes: never "You're on
      // episode 1" or "You're caught up".
      let kept6 = await statesOf();
      try {
        await reseat(ids[0], kept6, { startEpisode: null, catchingUp: true });
        await pool.query("UPDATE league_memberships SET results_seen_through = NULL WHERE league_id = $1 AND user_id = $2", [ids[0], fx.users.alex]);
        r = await all(7, [ids[0]]);
        check(r.status === 400 && r.body?.error === "Choose where to start first", "a seat with no start chosen: the one write says to choose where to start", { status: r.status, body: r.body });
        r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId: ids[0], couch: fx.couchId, episode: 7 });
        check(r.status === 400 && r.body?.error === "Choose where to start first", "a seat with no start chosen: a game's own catch-up says to choose where to start", { status: r.status, body: r.body });
      } finally {
        await putBack(kept6);
      }

      // The final review (finding 4): a game whose read fails (its stored state broken: its cast not a list) is one the write can't
      // reveal, said as one to try again; the others reveal. It was a 404 "You don't play that game here" for the whole write.
      kept6 = await statesOf();
      try {
        await pool.query(`UPDATE leagues SET state = jsonb_set(state, '{castaways}', '"zt-broken"'::jsonb) WHERE id = $1`, [ids[1]]);
        r = await all(7);
        const at = await Promise.all(ids.map(markOf));
        const others = r.body?.reveals?.map((x) => x.leagueId).sort();
        check(
          r.status === 200 && JSON.stringify(others) === JSON.stringify([ids[0], ids[2]].sort()) && r.body.failed?.length === 1 && r.body.failed[0].leagueId === ids[1] && r.body.failed[0].retry === true && at[0] === 7 && at[2] === 7,
          "a game that can't be read: in failed, to try again; the others reveal Episode 7",
          { status: r.status, error: r.body?.error, revealed: others, failed: r.body?.failed, ids, marks: at }
        );
      } finally {
        await putBack(kept6);
      }

      // The review of the three asks (2026-12-19), finding 2: a game whose state write breaks (a trigger refusing its UPDATE, last in the
      // list) is the one in failed, to try again; the games before it reveal. The first game's reveal carried into it and broke there,
      // so the first was "Couldn't reveal it" though its write was done, and the broken one came back revealed.
      kept6 = await statesOf();
      const BREAK = "zt_break_state_write";
      try {
        await pool.query(`CREATE OR REPLACE FUNCTION ${BREAK}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'zt: this game''s state write breaks'; END $$`);
        await pool.query(`CREATE TRIGGER ${BREAK} BEFORE UPDATE OF state ON leagues FOR EACH ROW WHEN (OLD.id = '${ids[2]}'::uuid) EXECUTE FUNCTION ${BREAK}()`);
        r = await all(7);
        const at = await Promise.all(ids.map(markOf));
        const revealed = r.body?.reveals?.map((x) => x.leagueId).sort();
        check(
          r.status === 200 && JSON.stringify(revealed) === JSON.stringify([ids[0], ids[1]].sort()) && r.body.failed?.length === 1 && r.body.failed[0].leagueId === ids[2] && r.body.failed[0].retry === true && at[0] === 7 && at[1] === 7,
          "a game whose state write breaks, last in the write: it alone in failed, to try again; the games before it reveal Episode 7",
          { status: r.status, error: r.body?.error, revealed, failed: r.body?.failed, ids, marks: at }
        );
      } finally {
        await pool.query(`DROP TRIGGER IF EXISTS ${BREAK} ON leagues`);
        await pool.query(`DROP FUNCTION IF EXISTS ${BREAK}()`);
        await putBack(kept6);
      }

      // Finding 1: seats with no mark of their own (a game made at its own pace before it aired: settlePace gives each a start, no
      // membership mark) and the show behind their start. Their mark is the show's (6, start 8), so the control offers Episode 7.
      kept6 = await statesOf();
      try {
        for (const id of ids) await reseat(id, kept6, { startEpisode: 8, catchingUp: true, seenThrough: 7 });
        await pool.query("UPDATE league_memberships SET results_seen_through = NULL WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [ids, fx.users.alex]);
        check((await weeks()).every((w) => w === 7), "no mark of their own, the show at 6, start 8: every game's week is Episode 7", await weeks());
        r = await all(8);
        check(r.status === 409 && /^You're on episode 7 in .+: reveal that one first$/.test(r.body?.error ?? "") && (await follow()) === 6, "Episode 8 from there is refused before anything is written", { status: r.status, body: r.body, follow: await follow() });
        r = await all(7);
        check(r.status === 200 && r.body.reveals.length === GAMES && !r.body.failed.length && r.body.reveals.every((x) => x.episode === 7 && x.next === 8), "one write for Episode 7 answers every game", { status: r.status, body: r.body });
        check((await weeks()).every((w) => w === 8) && (await follow()) === 7, "and moves every one: the control offers Episode 8 next, never 7 again", { weeks: await weeks(), follow: await follow() });
      } finally {
        await putBack(kept6);
      }

      // Finding 3: a jump to the latest (classic's "jump to the latest episode", the league's results-seen with jump) in one game. A
      // linked game without Episode 8's results stops at 7, never past its hole; a linked game whose seat is shared with someone at 9
      // has alex's own mark at the latest, its seat's at 9 (the lowest on it), still catching up.
      kept6 = await statesOf();
      try {
        const latest = S.SpoilerLogic.latestWithResults(kept6.get(ids[0]));
        const holed8 = JSON.parse(JSON.stringify(kept6.get(ids[1])));
        const ep8 = holed8.episodes.find((e) => e.number === 8);
        for (const k of ["events", "scoringEvents", "exiled", "roles", "groups", "props"]) if (Array.isArray(ep8[k])) ep8[k] = [];
        ep8.noExit = false;
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [ids[1], holed8]);
        const pid2 = await seatOf(ids[2]);
        await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, seat_slot, results_seen_through) VALUES ($1, $2, $3, 'member', 1, 9)", [ids[2], fx.users.riley, pid2]);
        check(latest > 9, "the season's latest is past Episode 9, to jump to", latest);
        r = await alex.call("POST", `/api/leagues/${ids[0]}/results-seen`, { through: latest, jump: true });
        const at = await Promise.all(ids.map(markOf));
        const s2 = (await pool.query("SELECT state FROM leagues WHERE id = $1", [ids[2]])).rows[0].state;
        const lj2 = s2.players.find((p) => p.id === pid2).lateJoin;
        check(r.status === 200 && at[0] === latest && at[1] === 7, "a jump in one game: a linked game without Episode 8's results stops at 7", { status: r.status, body: r.body, marks: at, latest });
        check(at[2] === latest && lj2.seenThrough === 9 && lj2.catchingUp === true, "a linked game's shared seat follows its lowest mark (9), still catching up", { mark: at[2], lateJoin: lj2, latest });
      } finally {
        await pool.query("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [ids[2], fx.users.riley]);
        await putBack(kept6);
      }

      // The third review (2026-12-18). Finding 6: one game's read alone (`only`) can't say which others its reveal carries: it leaves
      // catchUp.along out (it said [], so a game page's ask counted that game alone), and the whole read still says.
      const one = await alex.call("GET", `/api/seasons/${season}/games?couch=${fx.couchId}&only=${ids[0]}`);
      const whole = await alex.call("GET", `/api/seasons/${season}/games?couch=${fx.couchId}`);
      const along0 = (whole.body.games ?? []).find((x) => x.leagueId === ids[0])?.catchUp?.along;
      check(one.status === 200 && one.body.games?.[0]?.catchUp && !("along" in one.body.games[0].catchUp), "one game's read leaves out what its reveal carries", one.body.games?.[0]?.catchUp);
      check(Array.isArray(along0) && along0.length === GAMES - 1, "the whole read says it: the other games, linked and in step", along0);

      // Finding 3: a game the write has at the episode already needs nothing, so what it must do first (a team to pick) never holds up
      // the others: the Weekly Lineup at 7 with no team, in a write for Episode 7, moves the pools and stays as it is.
      kept6 = await statesOf();
      try {
        await pool.query("UPDATE league_memberships SET results_seen_through = 7 WHERE league_id = $1 AND user_id = $2", [extra[0], fx.users.alex]);
        r = await all(7, [...ids, extra[0]]);
        check(r.status === 200 && !r.body.failed?.length && (await marks()).every((n) => n === 7) && (await markOf(extra[0])) === 7, "a game there already with a team to pick: the others reveal Episode 7, it stays", { status: r.status, body: r.body, marks: await marks(), team: await markOf(extra[0]) });
      } finally {
        await pool.query("UPDATE league_memberships SET results_seen_through = 5 WHERE league_id = $1 AND user_id = $2", [extra[0], fx.users.alex]);
        await putBack(kept6);
      }

      // Finding 4: each game at 7 (its mark and its seat), where you are on the show at 6 (moved back below them: a game started from an
      // earlier episode). The games read offers Episode 7; the write has them there already. It skipped them as done and answered
      // success, and the control offered Episode 7 again, and again. Now the one write moves where you are on to it, and so does a
      // game's own catch-up.
      kept6 = await statesOf();
      const behindShow = async () => {
        for (const id of ids) {
          const pid = await seatOf(id);
          await reseat(id, kept6, { ...kept6.get(id).players.find((p) => p.id === pid).lateJoin, catchingUp: true, seenThrough: 7 });
        }
        await pool.query("UPDATE league_memberships SET results_seen_through = 7 WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [ids, fx.users.alex]);
        await pool.query("UPDATE show_follows SET seen_through = 6 WHERE season_id = $1 AND user_id = $2", [season, fx.users.alex]);
      };
      try {
        await behindShow();
        check((await weeks()).every((w) => w === 7), "the games at 7, where you are on the show at 6: the control offers Episode 7", await weeks());
        r = await all(7);
        check(r.status === 200 && !r.body.failed?.length, "one write for Episode 7 answers", { status: r.status, body: r.body });
        check((await weeks()).every((w) => w === 8) && (await follow()) === 7, "and moves where you are on to it: the control offers Episode 8, never 7 again", { weeks: await weeks(), follow: await follow() });
        await putBack(kept6);
        await behindShow();
        r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId: ids[0], couch: fx.couchId, episode: 7 });
        check(r.status === 200 && (await weeks())[0] === 8 && (await follow()) === 7, "a game's own catch-up for Episode 7 does too", { status: r.status, body: r.body, weeks: await weeks(), follow: await follow() });
      } finally {
        await putBack(kept6);
      }

      // Finding 4's other side: a seat alex shares with riley, who's on 6. Alex's mark is 7, the seat's 6 (its lowest), so the games read
      // still offers alex Episode 7, and nothing alex writes can move it: the write says why, never a success that changes nothing.
      kept6 = await statesOf();
      try {
        const pid0 = await seatOf(ids[0]);
        await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, seat_slot, results_seen_through) VALUES ($1, $2, $3, 'member', 1, 6)", [ids[0], fx.users.riley, pid0]);
        await pool.query("UPDATE league_memberships SET results_seen_through = 7 WHERE league_id = $1 AND user_id = $2", [ids[0], fx.users.alex]);
        await pool.query("UPDATE show_follows SET seen_through = 7 WHERE season_id = $1 AND user_id = $2", [season, fx.users.alex]);
        const w0 = (await weeks())[0];
        r = await all(7, [ids[0]]);
        check(w0 === 7 && r.status === 200 && r.body.failed?.[0]?.leagueId === ids[0] && r.body.failed[0].retry === false && /team/.test(r.body.failed[0].error), "a shared seat behind: the write says why, never success", { week: w0, status: r.status, body: r.body });
        r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId: ids[0], couch: fx.couchId, episode: 7 });
        check(r.status === 409 && /team/.test(r.body?.error ?? ""), "a shared seat behind: a game's own catch-up says why too", { status: r.status, body: r.body });
      } finally {
        await pool.query("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [ids[0], fx.users.riley]);
        await putBack(kept6);
      }

      // The branch review (2026-12-18), finding 2: alex catching up in a game that isn't at its own pace, at 6, their own-pace games
      // further behind at 5, so where they are on the show is held at 5 (guard.ts: never past your own-pace games there). Revealing
      // Episode 7 there moves it, and its view stays held by the show, not by a team (no seat of alex's is shared): the beats, never a
      // refusal. It answered 409 "Waiting for the other person on your team", after the write.
      kept6 = await statesOf();
      const heldBack = async () => {
        const pid0 = await seatOf(ids[0]);
        const live = JSON.parse(JSON.stringify(kept6.get(ids[0])));
        live.settings = { ...live.settings, ownPace: false };
        const seat0 = live.players.find((p) => p.id === pid0);
        seat0.lateJoin = { ...seat0.lateJoin, catchingUp: true, seenThrough: 6 };
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [ids[0], live]);
        for (const id of ids.slice(1)) {
          const pid = await seatOf(id);
          await reseat(id, kept6, { ...kept6.get(id).players.find((p) => p.id === pid).lateJoin, catchingUp: true, seenThrough: 5 });
        }
        await pool.query("UPDATE league_memberships SET results_seen_through = 5 WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [ids.slice(1), fx.users.alex]);
      };
      try {
        await heldBack();
        r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId: ids[0], couch: fx.couchId, episode: 7 });
        let at = await Promise.all(ids.map(markOf));
        check(r.status === 200 && r.body.episode === 7 && at[0] === 7 && at[1] === 5 && at[2] === 5, "held on the show by own-pace games at 5, no seat shared: a game's own catch-up for Episode 7 answers its beats", { status: r.status, body: r.body, marks: at });
        await putBack(kept6);
        await heldBack();
        r = await all(7, [ids[0]]);
        at = await Promise.all(ids.map(markOf));
        check(r.status === 200 && r.body.reveals?.[0]?.leagueId === ids[0] && !r.body.failed?.length && at[0] === 7, "and the one write for Episode 7 too, never a team's wait", { status: r.status, body: r.body, marks: at });
      } finally {
        await putBack(kept6);
      }

      // The review of the final fixes (2026-12-19). The first game at live pace, alex catching up there at 6, in step with the others.
      kept6 = await statesOf();
      try {
        const pid0 = await seatOf(ids[0]);
        const live = JSON.parse(JSON.stringify(kept6.get(ids[0])));
        live.settings = { ...live.settings, ownPace: false };
        const seat0 = live.players.find((p) => p.id === pid0);
        seat0.lateJoin = { ...seat0.lateJoin, catchingUp: true, seenThrough: 6 };
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [ids[0], live]);
        const others = JSON.stringify(ids.slice(1).sort());
        const alongIn = (games, id) => games.find((x) => x.leagueId === id)?.catchUp?.along;
        // Finding 2: its read says what its catch-up carries, as an own-pace game's does.
        const games = (await alex.call("GET", `/api/seasons/${season}/games?couch=${fx.couchId}&running=1`)).body.games ?? [];
        const g0 = games.find((x) => x.leagueId === ids[0]);
        check(g0?.catchUp?.week === 7 && !g0.pace && JSON.stringify([...(alongIn(games, ids[0]) ?? [])].sort()) === others, "a catch-up at live pace: the read says the other games its reveal carries", g0?.catchUp);
        // Finding 1: through cards, every catch-up's along as today's read says it, and nothing for the shadow to log.
        process.env.CARDS_GAMES = "on";
        const { seasonGames, seasonGamesViaCards } = jiti("../../src/lib/server/season-games.ts");
        const { differences } = jiti("../../src/lib/server/cards.ts");
        const user = { id: fx.users.alex, name: fixture.username("alex"), email: `${fx.users.alex}@zt.invalid` };
        const where = new Map();
        const viaCards = await seasonGamesViaCards(user, season, fx.couchId, { running: true }, { where });
        const today = await seasonGames(user, season, fx.couchId, null, { running: true });
        const both = ids.map((id) => ({ id, cards: alongIn(viaCards.games, id), today: alongIn(today.games, id) }));
        check(both.every((b) => Array.isArray(b.cards) && JSON.stringify(b.cards.slice().sort()) === JSON.stringify(b.today?.slice().sort()) && b.cards.length === GAMES - 1), "through cards: each catch-up's along is today's read's, the other games", both);
        const diffs = differences(today, viaCards, where);
        check(diffs.length === 0, "and the shadow's comparison of the two: no differs line", diffs.slice(0, 5));
        // Finding 2's write: the catch-up at live pace moves exactly the games its read said.
        r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId: ids[0], couch: fx.couchId, episode: 7 });
        const at = await Promise.all(ids.map(markOf));
        check(r.status === 200 && at.every((n) => n === 7), "its write moves exactly those: every game at 7", { status: r.status, body: r.body, marks: at });
      } finally {
        await putBack(kept6);
      }
    }
  } finally {
    await fb.close();
    await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [[...ids, ...extra]]);
    await pool.query("DELETE FROM show_follows WHERE season_id = $1 AND user_id = ANY($2::text[])", [season, Object.values(fx.users)]);
    await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `FAIL (${failures})` : "PASS");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
