// Dev-only test bank: a mid-season world for design rounds, with no database, browser or app server. One show season (a generated
// Survivor cast), a couch of friends, and a game of every kind the engine plays on a show (the game page's main blocks, plus the dials
// that change how a standing reads: a pool with lives, a race, a cut), played episode by episode through the explorer's shared runtime
// (tools/gameplay-bench/explorer/runtime.cjs: the engine's own state, writes and production GameView). Each episode:
//   - everyone makes their moves (a lineup from their team, a pick from what's left, an answer to each open question), as the friend
//     group plays: the forgetter misses about a third of nights, the drive-by skips some questions;
//   - the episode airs, its results land (one vote-out, often someone the couch guessed, so answers can be right; a moment for
//     everyone still in, as the runtime's own generated history does), and everyone but whoever watches behind catches up.
// Then the viewer's moves for the next episode are left in a mix (some set, some due), and every game is projected for the viewer, one
// friend and whoever watches furthest behind (the production GameView, at each one's own mark).
//
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json [--episodes=8] [--seed=23] [--games=lineup,pool,...]
//                                         [--people=Conor,Riley,Jordan,Sam,Alex,Morgan] [--behind=sam:2,morgan:1] [--dress=real]
//                                         [--live] [--watchers=Casey:8]
//   node scripts/dev-test/glance-world.js down <key>       remove a --live world's rows (zt-gb-<key>)
//   node scripts/dev-test/glance-world.js watcher --world=<file> Casey[:8]   add a watcher to a --live world already made (its file
//                                         gains live.users.casey); `down <key>` removes them with the rest
//
// --state=<moment>: a moment of the season's lifecycle instead of mid-season (the coverage round, game-page-coverage.md). Each plays
// only its own games, so its world (and its stats, glance-stats-data.js on its --live) is its own; the default run is unchanged.
//   draft     before the premiere (--episodes=0): Couch Cup, a snake (each castaway on one team), drafted 7 picks in with Conor up in 2,
//             and 9 in with Conor up; Weekly Start/Bench, a blind draft, three friends locked in and Conor not. Played with the
//             engine's own draft (DraftLogic) and read with production's draftView (draft-view.ts) for each moment: `draft` in the
//             world. Not --live (the real app's draft is draft-fixture.js up --live=6).
//   waivers   Draft Day added: a Weekly Lineup drafted exclusive in a snake by three of the couch, waivers every episode (rolling order,
//             free agency, a forgotten claim filled), after Ep 5 (--episodes=5: an exclusive draft at a couch's size runs out of free
//             agents by about Ep 8, WaiverWeek.nobodyFree). The last episode takes one of Conor's starters. Three moments, read with production's
//             waiverWeek (waiver-view.ts): owed (nothing claimed), claim (Conor's claim in, two choices; Riley's too), run (the week
//             processed): `waivers` in the world. --live writes the world at --at=owed|claim|run (default claim).
//   finale    the season's last episode next (--episodes played, one more to come): the lineup game with the wizard's season-long
//             questions (who wins, the final three) and the finale counting ×2, Conor's winner pick sent home in Ep 6; head to head
//             and a pool beside it, as over has them.
//   over      the finale's world played one episode more, to the winner crowned (the lineup game drawn as the finale state drew it;
//             head to head with a playoff and a pool beside it, from a side stream, so they never move its draws).
// A --state world projects every game for everyone seated (a moment's frames can be anyone's: two behind at the end is Morgan).
// Writes { episodes, people, marks, answers, boots, games: { <id>: { name, spec, views: { <personId>: { game, questions } } } }, blocked,
// live }: answers are everyone's to the episodes the viewer has seen ({ <gameId>: [{ personId, question, episode, answer }] }), boots who
// went home each of those episodes.
// --dress=real: the cast wears a real season's castaways (explorer/dress.cjs, from the ignored .ui-atlas/fixtures/real recording):
// names and photos only, everything they do is the world's. --live: the world written to the LOCAL dev database as zt-gb- rows
// (tools/gameplay-bench/live-db.cjs, the explorer's own materializer), so today's app renders the very same games on its real
// routes (sign-in names printed; password zt-pass-12345); `down <key>` removes them, as `live-db.cjs down-all` does every zt-gb- case.
// --watchers=Casey:8 (with --live): couch members who play none of the games, each watched to the episode given (default: all of
// them), for the watcher's frames (show games slice 3); live.users names them too.
// Nothing else is written but --out (an .ui-atlas path: generated, disposable). The friends are made-up first names, never real people.
const path = require("path");
const fs = require("fs");
const D = require("../../tools/gameplay-bench/explorer/document.cjs");
const R = require("../../tools/gameplay-bench/explorer/runtime.cjs");
const J = require("../../tools/gameplay-bench/explorer/json.cjs");
const C = require("../../tools/gameplay-bench/game-controls.cjs");
const B = require("../../tools/gameplay-bench/scenario.cjs");
const F = require("../../src/lib/game/formats");
const CONTEXT = require("../../tests/fixtures/gameplay-explorer/questions-input.json").context;
const Dress = require("../../tools/gameplay-bench/explorer/dress.cjs");
const Live = require("../../tools/gameplay-bench/live-db.cjs");
const Data = require("../../tools/gameplay-bench/explorer/runtime-data.cjs");
const St = require("../../src/lib/game/state-logic");
const G = require("../../src/lib/game/game-spec");
// Production's own reads for the lifecycle's moments (TypeScript, through jiti as the dev-test scripts load it).
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const lazy = (file) => new Proxy({}, { get: (_, k) => jiti(file)[k] });
const WV = lazy("../../src/lib/game/waiver-view.ts");
const DV = lazy("../../src/lib/game/draft-view.ts");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = opt("out", null);
const STATE = opt("state", null);
const STATES = ["draft", "waivers", "finale", "over", "stages", "bots", "oneep", "dials", "more"];
if (STATE && !STATES.includes(STATE)) throw Error(`--state is ${STATES.join(", ")} (not ${STATE})`);
const EPISODES = Number(opt("episodes", { draft: 0, waivers: 5, finale: 11, over: 12 }[STATE] ?? 8));
// The season's length: three more than played mid-season (as before); the finale's next, or played.
const SEASON = STATE === "finale" ? EPISODES + 1 : STATE === "over" ? EPISODES : EPISODES + 3;
const AT = opt("at", "claim");
const SEED = Number(opt("seed", 23));
const PEOPLE = opt("people", STATE === "bots" ? "Conor,Riley,Jordan,Alex,Ada,Max" : "Conor,Riley,Jordan,Sam,Alex,Morgan").split(",").map((n) => ({ id: n.toLowerCase(), name: n }));
const BEHIND = Object.fromEntries(opt("behind", "sam:2,morgan:1").split(",").filter(Boolean).map((x) => x.split(":")).map(([k, v]) => [k, Number(v)]));
const DRESS = opt("dress", null);
const LIVE = args.includes("--live");
const WATCHERS = opt("watchers", "").split(",").filter(Boolean).map((x) => x.split(":")).map(([name, n]) => ({ name, through: n ? Number(n) : null }));
const VIEWER = PEOPLE[0].id;
const FRIEND = PEOPLE[1].id;
const LATE = Object.entries(BEHIND).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
if (args[0] === "down") {
  Live.down(args[1]).then(() => { console.log(`removed zt-gb-${args[1]}`); return Live.close?.(); }).catch((e) => { console.error(e.message); process.exit(1); });
  return;
}
if (args[0] === "watcher") {
  const file = opt("world", ".ui-atlas/glance/world.json");
  const w = JSON.parse(fs.readFileSync(file, "utf8"));
  const [name, n] = (args.find((a, i) => i > 0 && !a.startsWith("--")) || "Casey").split(":");
  if (!w.live) throw Error("not a --live world");
  const ids = { key: w.live.key, couchId: w.live.couchId, seasons: { show: { id: w.live.seasonId } }, users: { ...w.live.users } };
  Live.addWatcher(ids, name, n ? Number(n) : w.episodes)
    .then((u) => {
      w.live.users[name.toLowerCase()] = u.username;
      w.live.watchers = [...new Set([...(w.live.watchers || []), name.toLowerCase()])];
      fs.writeFileSync(file, JSON.stringify(w));
      console.log(`watcher ${u.username} (password ${Live.PASSWORD}) on zt-gb-${w.live.key}`);
      return Live.close?.();
    })
    .catch((e) => { console.error(e.message); process.exit(1); });
  return;
}
if (!OUT) throw Error("--out=<file> is required");

// The show's five games as the wizard writes them (game-controls.cjs), and one game for each other main block (story-tonight-patterns.js's
// specs), plus a pool with lives, a race and a cut.
const show = (g) => C.specOf(B.configOf({ showGame: g, players: PEOPLE.length, history: EPISODES }));
const lineup = show("lineup");
const CARD = ["individualImmunity", "rewardWin", "idolFound", "idolPlayed", "zeroVotesSafe", "wentOnJourney", "votesNegated", "survivedVotes", "challengeRunnerUp", "learnedOfAdvantage"];
const KINDS = {
  lineup: { name: "Weekly Start/Bench", spec: lineup },
  outlast: { name: "Couch Cup", spec: show("outlast") },
  pool: { name: "Last One Standing", spec: show("pool") },
  lives: { name: "Three Lives Pool", spec: { ...show("pool"), score: { by: "survive", means: "staysIn", points: 1, lives: 3 }, rank: { by: "standing" } } },
  picks: { name: "Two Picks", spec: { get: { by: "pick", each: 2 }, score: { by: "moments" }, rank: { by: "total" } } },
  objectives: { name: "Objectives", spec: { get: { by: "pick", each: 3 }, count: { pick: true }, score: { by: "moments", points: null, only: "card", hits: "objective" }, rank: { by: "total" }, card: { from: "moments", each: 5, of: CARD } } },
  week: { name: "Win the Week", spec: { get: { by: "pick", each: 3 }, count: { pick: true }, score: { by: "moments", points: null, only: "card", hits: "pick" }, rank: { by: "weeks" }, card: { from: "moments", each: 5, of: CARD } } },
  race: { name: "Race to 40", spec: { preset: "weekly-lineup", rank: { by: "total", race: { to: 40 } } } },
  cut: { name: "The Chopping Block", spec: { preset: "weekly-lineup", rank: { by: "standing", cut: [{ at: { every: 2 }, out: 1, tie: "keep", quiet: "cut" }] } } },
  matchup: { name: "Head to Head", spec: { preset: "weekly-lineup", rank: { by: "matchups", playoffs: { teams: 4 } } } },
  worth: { name: "Stock Market", spec: { preset: "weekly-lineup", get: { by: "draft", each: 5, order: "blind", own: "shared", budget: { total: 100, trade: {} } }, count: { start: 3 }, rank: { by: "worth" } } },
  together: { name: "Couch vs the Show", spec: { get: { by: "none" }, score: { by: "answers", lives: 5 }, rank: { by: "coop" }, ask: [{ id: "boot", ask: "Who goes home?", answer: "person", points: 1, asked: "each", settle: { by: "results", take: "out" } }] } },
  card: { name: "Bingo Lines", spec: { preset: "weekly-bingo" } },
  // Season predictions (the user, 2026-12-15): asked once, locked at the first episode, settled at the end; Morgan joined after the lock.
  season: { name: "Season predictions", quiet: ["morgan"], spec: { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [
    { id: "winner", ask: "Who wins?", answer: "person", points: 5, asked: "once", closes: "start", settle: { by: "results", take: "winner" } },
    { id: "top3", ask: "Who makes the final three?", answer: "person", pick: 3, points: 2, asked: "once", closes: "start", settle: { by: "results", take: "top", place: 3 } },
  ] } },
  ballot: { name: "Who Goes Home", spec: { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", settle: { by: "results", take: "out" } }] } },
};
// The coverage round's games (--state): a snake (draft-fixture's Couch Cup: each castaway on one team), an exclusive draft with waivers
// (the campaign generator's pilot, four seats so free agents are left), and the lineup game with the wizard's season-long questions
// (generator.cjs SEASON_LONG) and the finale counting ×2.
const SEASON_LONG = [
  { id: "winner", ask: "Who wins?", answer: "person", points: 3, settle: { by: "results", take: "winner" }, asked: "once", closes: "finale", pick: 1, from: "cast" },
  { id: "top3", ask: "Who makes the final three?", answer: "person", points: 1, settle: { by: "results", take: "top", place: 3 }, asked: "once", closes: "finale", pick: 3, from: "cast" },
];
const WAIVERS = { feel: "balanced", replace: "always", short: null, windows: { schedule: "everyEpisode", every: 3, swaps: 1 }, order: "rolling", hours: 24, freeAgency: true, autoFill: true };
Object.assign(KINDS, {
  snake: { name: "Couch Cup", spec: { preset: "outlast", get: { by: "draft", each: 3, own: "exclusive", order: "snake" }, count: { all: true }, score: { by: "place" }, rank: { by: "total" } } },
  exclusive: { name: "Draft Day", seats: ["conor", "riley", "jordan"], spec: { get: { by: "draft", each: 3, own: "exclusive", order: "snake" }, count: { start: 2 }, score: { by: "moments" }, rank: { by: "total" }, extras: { waivers: WAIVERS } } },
  finale: { name: "Weekly Start/Bench", spec: { ...lineup, ask: SEASON_LONG, score: { ...lineup.score, times: [{ times: 2, finale: true }] } } },
});
// Round 2 (game-page-lifecycle.md's sequel, docs/design-round/game-page-dials.md): a game in stages split at the merge (live only, as the
// runtime plays stages: its two halves each a Weekly Lineup of its own, the overall by points); two of the couch's seats computer
// players (Ada and Max, the app's own bot names: marked in the world, their moves the world's) beside a game against the bot (its call on
// each question, botCall); two one-episode games (Ep 8's, played, and Ep 9's, to come); and the dials: a captain (×2), Ep 9 counting
// double, the top scorer's twist, and a bank with stakes on every answer.
const STAGE = { preset: "weekly-lineup", get: { by: "draft", each: 4, own: "shared", order: "blind" }, count: { start: 2 }, score: { by: "moments" }, rank: { by: "total" } };
const PICKS2 = { get: { by: "pick", each: 2 }, score: { by: "moments" }, rank: { by: "total" } };
const TWISTS = [{ id: "double", name: "Double points", times: 2 }, { id: "half", name: "Half points", times: 0.5 }];
const MERGE = 5;
Object.assign(KINDS, {
  stages: { name: "Two Halves", timing: "live-only", spec: { stages: [{ id: "before", name: "Before the merge", game: { ...STAGE, span: { from: 1, to: { phase: "merged" } } } }, { id: "after", name: "Merged", game: { ...STAGE, span: { from: { phase: "merged" } } } }], overall: { by: "points" } } },
  beat: { name: "Beat the Bot", spec: { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", settle: { by: "results", take: "out" }, beat: { by: "bot", none: "plays" } }] } },
  epDone: { name: "Ep 8 Picks", spec: { ...PICKS2, span: { from: 8, to: 8 } } },
  epNext: { name: "Ep 9 Picks", spec: { ...PICKS2, span: { from: 9, to: 9 } } },
  captain: { name: "Captain's Choice", spec: { ...lineup, score: { ...lineup.score, captain: { times: 2 }, times: [{ times: 2, episode: 9 }], twist: { of: TWISTS } } } },
  stakes: { name: "High Stakes", spec: { get: { by: "none" }, score: { by: "answers", bank: { start: 10 } }, rank: { by: "total" }, ask: [{ id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", wager: "total", settle: { by: "results", take: "out" } }] } },
});
// Round 3 (docs/design-round/game-page-dials.md, section 6): the last dials and round 2's later moments. A lineup with a group slot (a
// pair the show forms, the world's pairs), a bounty (points when a castaway of yours votes out someone else's starter) and a secret
// role; a game of two questions with a parlay (both right, ×2); a game in three legs; the dials again with Ep 7 counting double and the
// next twist chosen; Beat the Bot where Ep 8 goes the viewer's way.
Object.assign(KINDS, {
  tricks: { name: "Every Trick", spec: { ...lineup, get: { ...lineup.get, groups: { slots: 1, own: "shared", swap: false, fallback: "void", points: "mean" } }, score: { ...lineup.score, bounty: { points: 2 }, roles: { count: 1, points: 2, on: "out" } } } },
  parlay: { name: "Parlay Night", spec: { get: { by: "none" }, score: { by: "answers", parlays: [{ of: ["out", "happens"], times: 2 }] }, rank: { by: "total" }, ask: [{ id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", settle: { by: "results", take: "out" } }, { id: "happens", ask: "Will someone win a reward?", answer: "yesNo", points: 1, asked: "each", settle: { by: "moment", moment: "rewardWin", take: "happened" } }] } },
  legs: { name: "Three Legs", timing: "live-only", spec: { stages: [{ id: "first", name: "First leg", game: { ...STAGE, span: { from: 1, to: 3 } } }, { id: "second", name: "Second leg", game: { ...STAGE, span: { from: 4, to: 6 } } }, { id: "third", name: "Third leg", game: { ...STAGE, span: { from: 7 } } }], overall: { by: "points" } } },
  captain2: { name: "Captain's Choice", spec: { ...lineup, score: { ...lineup.score, captain: { times: 2 }, times: [{ times: 2, episode: 7 }], twist: { of: TWISTS } } } },
  beat2: { name: "Beat the Bot", spec: { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", settle: { by: "results", take: "out" }, beat: { by: "bot", none: "plays" } }] } },
});
const BOTS = STATE === "bots" ? ["ada", "max"] : [];
const STATE_GAMES = { draft: "snake,lineup", waivers: "exclusive", finale: "finale,matchup,pool", over: "finale,matchup,pool", stages: "stages", bots: "lineup,beat", oneep: "epDone,epNext", dials: "captain,stakes", more: "tricks,parlay,legs,captain2,beat2" };
const ROUND_KINDS = ["season", "snake", "exclusive", "finale", "stages", "beat", "epDone", "epNext", "captain", "stakes", "tricks", "parlay", "legs", "captain2", "beat2"];
const IDS = opt("games", STATE_GAMES[STATE] ?? Object.keys(KINDS).filter((k) => !ROUND_KINDS.includes(k)).join(",")).split(",");
if (STATE === "draft" && LIVE) throw Error("--state=draft isn't --live: the real app's draft is draft-fixture.js up --live=6");

// A seeded number stream (the world's, so a run is the same run every time).
let n = 0, n3 = 0;
// (--state=finale and over: the games beside the lineup game draw from a side stream; both worlds hold the same games, so over is the
// finale's world played one episode more.)
let STREAM = "glance";
const rand = () => parseInt(J.digest(STREAM === "glance" ? [SEED, "glance", n++] : [SEED, STREAM, n3++]).slice(0, 8), 16) / 0xffffffff;
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const shuffled = (xs) => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// How each friend plays (the archetypes by role: the forgetter, the drive-by; the rest every night).
const misses = (p) => (p.id === "morgan" ? rand() < 0.35 : false);
const skipsQuestion = (p) => (p.id === "sam" ? rand() < 0.3 : false);

/** One person's moves for the next episode in one game. `only`: a set of move kinds to make (the viewer's last night). */
function movesFor(s, game, p, only = null) {
  const v = s.project(game.id, p.id), g = v.game, out = [];
  const spec = game.spec;
  if ((!only || only.has("lineup")) && g.lineup && !g.lineup.locked && g.lineup.epId && Array.isArray(g.lineup.roster)) {
    const still = g.lineup.roster.filter((id) => !g.cast.find((c) => c.id === id)?.knocked);
    const need = g.lineup.slots ?? g.lineup.need ?? 3;
    if (still.length) { const ids = shuffled(still).slice(0, need); out.push({ type: "lineup", gameId: game.id, personId: p.id, eventId: g.lineup.epId, ids, ...(spec.score?.captain ? { captainId: ids[0] } : {}) }); }
  }
  if ((!only || only.has("pick")) && g.pick && g.pick.open !== false && !g.pick.pick && (g.pick.available || []).length) {
    const each = spec.get?.each ?? 1;
    out.push({ type: "pick", gameId: game.id, personId: p.id, eventId: g.pick.epId, ids: shuffled(g.pick.available).slice(0, Math.max(1, each)) });
  }
  if (!only || only.has("answer"))
    for (const q of v.questions || []) {
      if (game.quiet?.includes(p.id) || q.closed || q.mine != null || skipsQuestion(p)) continue;
      const opts = (q.options || []).map((o) => o.id ?? o);
      if (!opts.length) continue;
      const said = (q.pick ?? 1) > 1 ? shuffled(opts).slice(0, q.pick) : pick(opts);
      out.push({ type: "answer", gameId: game.id, personId: p.id, question: q.id, episode: q.episode, answer: q.wager != null ? { answer: said, stake: Math.floor(rand() * ((q.stakeMost ?? 0) + 1)) } : said });
    }
  return out;
}

// ---- The lifecycle's moments (--state) ----
// A stream of its own, so a state's steps never move the world's other draws.
let n2 = 0;
const rand2 = () => parseInt(J.digest([SEED, "state", n2++]).slice(0, 8), 16) / 0xffffffff;
const ref = (g, pid) => ({ leagueId: g.id, name: g.name, gameName: g.name, gameType: G.typeOf(g.spec), yourRole: pid === (g.seats || PEOPLE.map((p) => p.id))[0] ? "commissioner" : "member", ownPace: true, solo: null });
let liveSnap = null; // the moment --live writes (waivers: --at)

/** Who goes home, where a state needs it: waivers' last episode takes one of Conor's starters in Draft Day (so he's owed one); the
 *  finale's world sends his winner pick home in Ep 6 (so the finale asks him again). */
function stateBoot(s, ep, boot, still) {
  if (STATE === "waivers" && ep === EPISODES) {
    const L = s.project("exclusive", VIEWER).game.lineup;
    const owned = s.snapshot().games.exclusive.state.castaways.filter((c) => c.ownerIds.includes(VIEWER) && still.includes(c.id)).map((c) => c.id);
    return [...(L?.starters || []), ...owned].find((id) => still.includes(id)) ?? boot;
  }
  if (STATE === "more" && ep === EPISODES) {
    const snap = s.snapshot(), mine = (snap.stores.answers?.beat2 || []).find((r) => r.playerId === VIEWER && r.episode === ep)?.answer;
    const bot = (snap.stores.bot?.beat2 || []).find((r) => r.episode === ep)?.answer;
    if (mine && mine !== bot && still.includes(mine)) return mine;
  }
  if ((STATE === "finale" || STATE === "over") && ep === 6) {
    const mine = (s.snapshot().stores.answers?.finale || []).find((r) => r.playerId === VIEWER && r.question === "winner")?.answer;
    if (mine && still.includes(mine)) return mine;
  }
  return boot;
}
/** Waivers' weeks before the last: whoever's owed a replacement claims one from the free agents (Jordan forgets now and then, and
 *  the run fills it with the most points left). */
function claimAll(s, apply, ep) {
  const st = s.snapshot().games.exclusive.state, period = St.WaiverLogic.current(st);
  if (!period || period.phase !== "open" || period.episode !== ep) return;
  for (const pid of KINDS.exclusive.seats) {
    if (pid === "jordan" && rand2() < 0.5) continue;
    const owed = St.WaiverLogic.replacementsOwed(st, pid, period).lossIds;
    const free = St.MidSeasonLogic.availableFor(st, pid, "replace").map((c) => c.id);
    if (!owed.length || !free.length) continue;
    const order = free.slice().sort(() => rand2() - 0.5);
    apply({ type: "claim", gameId: "exclusive", personId: pid, pairs: owed.map((d, i) => ({ addId: order[i % order.length], dropId: d })) });
  }
}
/** Production's waiver week for one person (waiver-view.ts waiverWeek), with their own claim from the runtime's store. */
function weekOf(s, pid) {
  const snap = s.snapshot(), g = { id: "exclusive", ...KINDS.exclusive }, full = snap.games.exclusive.state, period = St.WaiverLogic.current(full);
  const seen = snap.contexts.show.marks.find((m) => m.personId === pid)?.through ?? 0;
  const pairs = period ? snap.stores.waivers?.exclusive?.weeks?.[period.id]?.[pid]?.claim?.pairs ?? null : null;
  return WV.waiverWeek(ref(g, pid), full, pid, seen, (id) => id, pairs, WV.factsOf(full));
}
/** Waivers after the last episode: owed (nothing claimed), claim (Riley's swap in, then Conor's two choices for his one spot), run
 *  (the week processed at its time). Each moment: the four seats' views and Conor's and Riley's weeks. */
function waiverMoments(s, apply) {
  const out = {};
  const at = (name) => {
    out[name] = { views: Object.fromEntries(KINDS.exclusive.seats.map((pid) => [pid, s.project("exclusive", pid)])), weeks: { conor: weekOf(s, "conor"), riley: weekOf(s, "riley") } };
    if (name === AT) liveSnap = s.snapshot();
  };
  at("owed");
  const st = () => s.snapshot().games.exclusive.state;
  const period = St.WaiverLogic.current(st());
  if (!period) throw Error(`no waiver week open after Ep ${EPISODES}`);
  const freeFor = (pid) => St.MidSeasonLogic.availableFor(st(), pid, "replace").map((c) => c.id);
  const pts = (id) => (s.project("exclusive", VIEWER).game.cast.find((c) => c.id === id)?.points ?? 0);
  const best = (ids) => ids.slice().sort((a, b) => pts(b) - pts(a));
  const rileys = st().castaways.filter((c) => c.ownerIds.includes("riley") && c.status === "active").map((c) => c.id);
  const rileyFree = best(freeFor("riley"));
  if (rileys.length && period.swaps > 0 && rileyFree.length > 1) apply({ type: "claim", gameId: "exclusive", personId: "riley", pairs: [{ addId: rileyFree.at(-1), dropId: best(rileys).at(-1) }] });
  const lost = St.WaiverLogic.replacementsOwed(st(), VIEWER, period).lossIds[0];
  if (!lost) throw Error("Conor isn't owed a replacement: the last boot missed his team");
  const two = best(freeFor(VIEWER)).slice(0, 2);
  apply({ type: "claim", gameId: "exclusive", personId: VIEWER, pairs: two.map((addId) => ({ addId, dropId: lost })) });
  at("claim");
  const due = St.WaiverLogic.current(st())?.processAt;
  apply({ type: "clock", at: new Date(Date.parse(due) + 60000).toISOString() });
  at("run");
  return out;
}
/** Drafts before the premiere, played with the engine's own draft (DraftLogic) on each game's state with nobody owned yet, and read
 *  with production's draftView (draft-view.ts) as Conor sees it: the snake 7 picks in (Conor up in 2) and 9 in (Conor up), the blind
 *  draft with three friends locked in, then with Conor locked in too. */
function draftMoments(s, games) {
  const snap = s.snapshot(), out = {};
  const fresh = (id) => {
    const st = JSON.parse(JSON.stringify(snap.games[id].state));
    for (const c of st.castaways) { c.ownerIds = []; for (const k of ["acquiredVia", "replenishClaimed", "formerOwnerId", "departedVia"]) delete c[k]; }
    Object.assign(st, { draftPicksMade: 0, draftLog: [], draftForceStarted: false });
    delete st.draftStartedAt; delete st.blindDraft;
    return st;
  };
  // A plain ranking (the cast's order, a little shuffled by the state's stream), as draft-fixture.js drafts.
  const rank = snap.games.snake.state.castaways.map((c) => c.id).sort(() => rand2() - 0.5);
  const read = (id, st, own) => DV.draftView(ref(games.find((g) => g.id === id), VIEWER), st, VIEWER, 0, (pid) => pid, own, (u) => u);
  const snake = (n, queue) => {
    const st = fresh("snake");
    st.draftOrder = ["riley", "jordan", "conor", "sam", "alex", "morgan"];
    St.forceStartDraft(st);
    for (let k = 0; k < n; k++) { const free = rank.find((cid) => !st.castaways.find((c) => c.id === cid).ownerIds.length); St.draftToCurrentTurn(st, free); }
    return read("snake", st, { queue: queue.filter((cid) => !st.castaways.find((c) => c.id === cid).ownerIds.length), mine: null });
  };
  // Conor's queue, starred before the draft: three he likes, one of whom Alex takes at pick 8.
  const queue = [rank[11], rank[7], rank[13]];
  out.snake = { early: snake(7, queue), up: snake(9, queue) };
  const blind = (locked, mine) => {
    const st = fresh("lineup");
    St.forceStartDraft(st);
    St.BlindDraftLogic.setLockedPlayerIds(st, locked);
    return read("lineup", st, { queue: [], mine });
  };
  const size = St.rosterSize(snap.games.lineup.state);
  out.blind = { open: blind(["riley", "jordan", "alex"], null), locked: blind(["riley", "jordan", "alex", "conor"], rank.slice(2, 2 + size)), size };
  return out;
}

/** The bot's call on every open question it hasn't called (beat the bot: its own stream). */
function botCalls(s, apply, games) {
  for (const g of games.filter((x) => (x.spec.ask || []).some((q) => q.beat))) {
    const v = s.project(g.id, VIEWER), called = new Set((s.snapshot().stores.bot?.[g.id] || []).map((r) => `${r.question}|${r.episode}`));
    for (const q of v.questions || []) if (!q.closed && !called.has(`${q.id}|${q.episode}`)) { const opts = (q.options || []).map((o) => o.id ?? o); if (opts.length) apply({ type: "botCall", gameId: g.id, question: q.id, episode: q.episode, answer: opts[Math.floor(rand2() * opts.length)] }); }
  }
}
/** The top scorer's twist: whoever chooses the next episode's chooses it (double or half, their own stream); the last episode's chooser
 *  is left to choose, so the move is due. */
function twistChoose(s, apply) {
  for (const id of ["captain", "captain2"].filter((x) => s.snapshot().games[x])) for (const p of PEOPLE) { const t = s.project(id, p.id).twist; if (t?.next?.youChoose && !t.next.choice) apply({ type: "twist", gameId: id, personId: p.id, twist: rand2() < 0.6 ? "double" : "half" }); }
}

async function main() {
  const games = [], blocked = [];
  // Each game alone first: one the runtime can't run never blocks the rest.
  for (const id of IDS) {
    const k = KINDS[id];
    if (!k) { blocked.push({ id, why: "unknown kind" }); continue; }
    const g = { id, name: k.name, contextId: "show", spec: k.spec.stages ? k.spec : { ...k.spec, span: k.spec.span ?? { from: 1, to: null } }, timing: k.timing ?? "own-pace", ...(k.seats ? { seats: k.seats } : {}) };
    try { R.open(docOf([g])).dispose(); games.push(g); }
    catch (e) { blocked.push({ id, why: e.message, gaps: e.report?.gaps }); }
  }
  const s = R.open(docOf(games));
  const doc = s.export().input;
  const format = F.formatFor("survivor");
  const vote = F.voteExits(format)[0];
  const tally = {};
  const apply = (a) => { const r = s.apply(a, "glance-world"); tally[`${a.type}:${r.status}`] = (tally[`${a.type}:${r.status}`] || 0) + 1; return r; };
  for (let ep = 1; ep <= EPISODES; ep++) {
    for (const p of PEOPLE) if (!misses(p)) for (const g of STATE === "stages" ? doc.games.filter((x) => x.stageOf) : STATE === "more" ? [...games.filter((x) => !x.spec.stages), ...doc.games.filter((x) => x.stageOf)] : games) { STREAM = (STATE === "over" || STATE === "finale") && g.id !== "finale" ? "side" : "glance"; for (const a of movesFor(s, g, p)) apply(a); STREAM = "glance"; }
    if (STATE === "bots" || STATE === "more") botCalls(s, apply, games);
    const snap = s.snapshot(), world = snap.contexts.show;
    const event = world.events.find((e) => e.number === ep);
    if (Date.parse(event.airAt) + 3600000 > Date.parse(snap.clock)) apply({ type: "clock", at: new Date(Date.parse(event.airAt) + 3600000).toISOString() });
    // Who goes home: often someone the couch guessed (so answers and the co-op's lives can go either way), else anyone still in.
    const gone = new Set(world.facts.flatMap((f) => (f.data.events || []).map((e) => e.castawayId)));
    const still = world.participants.filter((x) => !gone.has(x.id)).map((x) => x.id);
    const guessed = Object.values(snap.stores.answers || {}).flat().filter((x) => x.episode === ep && typeof x.answer === "string" && still.includes(x.answer)).map((x) => x.answer);
    let boot = guessed.length && rand() < 0.5 ? pick(guessed) : pick(still);
    if (STATE) boot = stateBoot(s, ep, boot, still);
    const moments = (CONTEXT.moments || []).filter((m) => !m.auto && !m.off).map((m) => m.id);
    const scoringEvents = moments.length ? still.filter(() => rand() < 0.7).map((id, i) => ({ id: `gw-${ep}-${i}`, type: pick(moments), castawayId: id })) : [];
    // The season's last episode crowns a winner (runtime-data.cjs outcome: cut to the final three, two lose the vote, one wins).
    const exits = STATE && ep === SEASON ? Data.outcome(format, still, () => Math.floor(rand() * 1e9), true) : [{ castawayId: boot, method: vote }];
    const votes = STATE === "more" ? Data.voteFacts(format, still, exits, () => Math.floor(rand2() * 1e6)) : undefined;
    apply({ type: "results", contextId: "show", eventId: event.id, source: "provider-fixture", resultStatus: "final", data: { events: exits, scoringEvents, ...(votes ? { votes } : {}) } });
    // (over: whoever's behind stays where the finale's world left them; only those caught up watch the finale.)
    const seenTo = STATE === "over" ? EPISODES - 1 : EPISODES;
    for (const p of PEOPLE) if (ep > seenTo - (BEHIND[p.id] ?? 0) && !(STATE === "over" && ep === EPISODES && !BEHIND[p.id])) continue; else apply({ type: "reveal", contextId: "show", personId: p.id, episode: ep });
    if (STATE === "waivers" && ep < EPISODES) claimAll(s, apply, ep);
    if ((STATE === "dials" && ep < EPISODES) || STATE === "more") twistChoose(s, apply);
  }
  // The viewer's next night, in a mix: a lineup and answers set, picks left due (the glance's due and set both show).
  const viewer = PEOPLE[0];
  for (const g of games) {
    const only = new Set(["lineup", ...(["ballot", "objectives"].includes(g.id) ? ["answer", "pick"] : []), ...(g.id === "lives" ? ["pick"] : [])]);
    for (const a of movesFor(s, g, viewer, only)) apply(a);
  }
  // Everyone's answers to episodes the viewer has seen (the questions' own rows: what each person said, for the comparison views), and
  // who went home each episode. Nothing past the viewer's mark: a mock reads only what that person may see.
  // The lifecycle's moments (--state): each projected as it stands, the world left at the one --live writes.
  const extra = STATE === "draft" ? { draft: draftMoments(s, games) } : STATE === "waivers" ? { waivers: waiverMoments(s, apply) } : {};
  const snap = s.snapshot(), seen = snap.contexts.show.marks.find((m) => m.personId === VIEWER)?.through ?? 0;
  const answers = Object.fromEntries(Object.entries(snap.stores.answers || {}).map(([gid, rows]) => [gid, rows.filter((x) => x.episode >= 1 && x.episode <= seen).map((x) => ({ personId: x.personId ?? x.playerId ?? x.person, question: x.question, episode: x.episode, answer: x.answer }))]));
  const boots = Object.fromEntries(snap.contexts.show.facts.map((f) => [snap.contexts.show.events.find((e) => e.id === f.eventId)?.number, (f.data.events || []).map((e) => e.castawayId)]).filter(([n]) => n && n <= seen));
  const out = { episodes: EPISODES, season: SEASON, state: STATE, seed: SEED, people: PEOPLE, marks: snap.contexts.show.marks, tally, blocked, answers, boots, games: {}, live: null, ...extra };
  // (A game with seats of its own projects for them; waivers' moment --at is its views.)
  const projected = STATE === "stages" || STATE === "more" ? [...games, ...doc.games.filter((x) => x.stageOf)] : games;
  if (BOTS.length) out.bots = BOTS;
  // The bot's call on each window the viewer has seen (beat the bot: "The bot said Devin" on Answers).
  if (STATE === "bots" || STATE === "more") out.botCalls = Object.fromEntries(Object.entries(snap.stores.bot || {}).map(([gid, rows]) => [gid, rows.filter((r) => r.episode <= seen).map((r) => ({ q: r.question, ep: r.episode, answer: r.answer }))]));
  for (const g of projected) out.games[g.id] = { name: g.name, spec: g.spec, views: g.id === "exclusive" && extra.waivers ? extra.waivers[AT].views : Object.fromEntries((STATE ? PEOPLE.map((x) => x.id) : [VIEWER, FRIEND, LATE]).filter((pid) => pid && (!g.seats?.length || g.seats.includes(pid))).map((pid) => [pid, s.project(g.id, pid)])) };
  if (LIVE) {
    // The explorer's own steps (runtime-session.cjs goLive): the rows, then the state at the server's now, then the couch's chat.
    const snap = liveSnap || s.snapshot(), shift = Date.now() - Date.parse(snap.clock);
    const ids = await Live.up(snap, doc);
    await Live.sync(ids, snap, doc, shift);
    await Live.seedSocial(ids, snap, doc, shift);
    for (const w of WATCHERS) await Live.addWatcher(ids, w.name, w.through ?? EPISODES);
    // The world's bots (--state=bots) are the engine's computer players in the app too.
    if (BOTS.length) await Live.markBots(ids, BOTS);
    out.live = { key: ids.key, seasonId: ids.seasons.show.id, couchId: ids.couchId, leagues: ids.leagues, users: Object.fromEntries(Object.entries(ids.users).map(([k, v]) => [k, v.username])), watchers: WATCHERS.map((x) => x.name.toLowerCase()) };
    console.log(`live: zt-gb-${ids.key} · season ${ids.seasons.show.id} · sign in as ${Object.values(out.live.users).join(" / ")} (password ${Live.PASSWORD})`);
    await Live.close?.();
  }
  s.dispose();
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`played ${EPISODES} episodes · ${games.length} games · blocked ${blocked.map((b) => b.id).join(", ") || "none"}`);
  console.log(Object.entries(tally).sort().map(([k, v]) => `${k}=${v}`).join(" "));
  for (const g of games) {
    const v = out.games[g.id].views[VIEWER].game;
    console.log(g.id.padEnd(10), (v.page?.main || "").padEnd(10), "thr", v.through, "|", v.table.map((x) => `${x.name}:${x.rank}/${x.total}${x.record ? `(${x.record.wins}-${x.record.losses})` : ""}`).join(" ").slice(0, 140), v.coop ? `· lives ${v.coop.lives}/${v.coop.of}` : "");
  }
}

function docOf(games) {
  const d = D.create({
    seed: SEED,
    world: { contexts: [{ id: "show", kind: "show", format: { id: "survivor" }, engine: { ...CONTEXT, couch: PEOPLE.length, pool: 18 }, ...(STATE === "stages" ? { phaseStarts: { merged: MERGE } } : {}), ...(STATE === "more" ? { pairs: { every: 2 } } : {}) }], people: PEOPLE },
    games,
    situation: { clock: "2099-01-10T12:00:00.000Z", viewerId: VIEWER, marks: PEOPLE.map((x) => ({ personId: x.id, contextId: "show", through: 0 })) },
    content: { labels: "normal", completedEvents: 0, eventCount: SEASON },
  });
  return DRESS ? Dress.apply(d, DRESS).definition : d;
}

main().catch((e) => { console.error(e); process.exit(1); });
