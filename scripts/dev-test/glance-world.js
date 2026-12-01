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

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = opt("out", null);
const EPISODES = Number(opt("episodes", 8));
const SEED = Number(opt("seed", 23));
const PEOPLE = opt("people", "Conor,Riley,Jordan,Sam,Alex,Morgan").split(",").map((n) => ({ id: n.toLowerCase(), name: n }));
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
  ballot: { name: "Who Goes Home", spec: { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", settle: { by: "results", take: "out" } }] } },
};
const IDS = opt("games", Object.keys(KINDS).join(",")).split(",");

// A seeded number stream (the world's, so a run is the same run every time).
let n = 0;
const rand = () => parseInt(J.digest([SEED, "glance", n++]).slice(0, 8), 16) / 0xffffffff;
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
    if (still.length) out.push({ type: "lineup", gameId: game.id, personId: p.id, eventId: g.lineup.epId, ids: shuffled(still).slice(0, need) });
  }
  if ((!only || only.has("pick")) && g.pick && g.pick.open !== false && !g.pick.pick && (g.pick.available || []).length) {
    const each = spec.get?.each ?? 1;
    out.push({ type: "pick", gameId: game.id, personId: p.id, eventId: g.pick.epId, ids: shuffled(g.pick.available).slice(0, Math.max(1, each)) });
  }
  if (!only || only.has("answer"))
    for (const q of v.questions || []) {
      if (q.closed || q.mine != null || skipsQuestion(p)) continue;
      const opts = (q.options || []).map((o) => o.id ?? o);
      if (!opts.length) continue;
      out.push({ type: "answer", gameId: game.id, personId: p.id, question: q.id, episode: q.episode, answer: (q.pick ?? 1) > 1 ? shuffled(opts).slice(0, q.pick) : pick(opts) });
    }
  return out;
}

async function main() {
  const games = [], blocked = [];
  // Each game alone first: one the runtime can't run never blocks the rest.
  for (const id of IDS) {
    const k = KINDS[id];
    if (!k) { blocked.push({ id, why: "unknown kind" }); continue; }
    const g = { id, name: k.name, contextId: "show", spec: { ...k.spec, span: { from: 1, to: null } }, timing: "own-pace" };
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
    for (const p of PEOPLE) if (!misses(p)) for (const g of games) for (const a of movesFor(s, g, p)) apply(a);
    const snap = s.snapshot(), world = snap.contexts.show;
    const event = world.events.find((e) => e.number === ep);
    if (Date.parse(event.airAt) + 3600000 > Date.parse(snap.clock)) apply({ type: "clock", at: new Date(Date.parse(event.airAt) + 3600000).toISOString() });
    // Who goes home: often someone the couch guessed (so answers and the co-op's lives can go either way), else anyone still in.
    const gone = new Set(world.facts.flatMap((f) => (f.data.events || []).map((e) => e.castawayId)));
    const still = world.participants.filter((x) => !gone.has(x.id)).map((x) => x.id);
    const guessed = Object.values(snap.stores.answers || {}).flat().filter((x) => x.episode === ep && typeof x.answer === "string" && still.includes(x.answer)).map((x) => x.answer);
    const boot = guessed.length && rand() < 0.5 ? pick(guessed) : pick(still);
    const moments = (CONTEXT.moments || []).filter((m) => !m.auto && !m.off).map((m) => m.id);
    const scoringEvents = moments.length ? still.filter(() => rand() < 0.7).map((id, i) => ({ id: `gw-${ep}-${i}`, type: pick(moments), castawayId: id })) : [];
    apply({ type: "results", contextId: "show", eventId: event.id, source: "provider-fixture", resultStatus: "final", data: { events: [{ castawayId: boot, method: vote }], scoringEvents } });
    for (const p of PEOPLE) if (ep > EPISODES - (BEHIND[p.id] ?? 0)) continue; else apply({ type: "reveal", contextId: "show", personId: p.id, episode: ep });
  }
  // The viewer's next night, in a mix: a lineup and answers set, picks left due (the glance's due and set both show).
  const viewer = PEOPLE[0];
  for (const g of games) {
    const only = new Set(["lineup", ...(["ballot", "objectives"].includes(g.id) ? ["answer", "pick"] : []), ...(g.id === "lives" ? ["pick"] : [])]);
    for (const a of movesFor(s, g, viewer, only)) apply(a);
  }
  // Everyone's answers to episodes the viewer has seen (the questions' own rows: what each person said, for the comparison views), and
  // who went home each episode. Nothing past the viewer's mark: a mock reads only what that person may see.
  const snap = s.snapshot(), seen = snap.contexts.show.marks.find((m) => m.personId === VIEWER)?.through ?? 0;
  const answers = Object.fromEntries(Object.entries(snap.stores.answers || {}).map(([gid, rows]) => [gid, rows.filter((x) => x.episode >= 1 && x.episode <= seen).map((x) => ({ personId: x.personId ?? x.playerId ?? x.person, question: x.question, episode: x.episode, answer: x.answer }))]));
  const boots = Object.fromEntries(snap.contexts.show.facts.map((f) => [snap.contexts.show.events.find((e) => e.id === f.eventId)?.number, (f.data.events || []).map((e) => e.castawayId)]).filter(([n]) => n && n <= seen));
  const out = { episodes: EPISODES, seed: SEED, people: PEOPLE, marks: snap.contexts.show.marks, tally, blocked, answers, boots, games: {}, live: null };
  for (const g of games) out.games[g.id] = { name: g.name, spec: g.spec, views: Object.fromEntries([VIEWER, FRIEND, LATE].filter(Boolean).map((pid) => [pid, s.project(g.id, pid)])) };
  if (LIVE) {
    // The explorer's own steps (runtime-session.cjs goLive): the rows, then the state at the server's now, then the couch's chat.
    const snap = s.snapshot(), shift = Date.now() - Date.parse(snap.clock);
    const ids = await Live.up(snap, doc);
    await Live.sync(ids, snap, doc, shift);
    await Live.seedSocial(ids, snap, doc, shift);
    for (const w of WATCHERS) await Live.addWatcher(ids, w.name, w.through ?? EPISODES);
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
    world: { contexts: [{ id: "show", kind: "show", format: { id: "survivor" }, engine: { ...CONTEXT, couch: PEOPLE.length, pool: 18 } }], people: PEOPLE },
    games,
    situation: { clock: "2099-01-10T12:00:00.000Z", viewerId: VIEWER, marks: PEOPLE.map((x) => ({ personId: x.id, contextId: "show", through: 0 })) },
    content: { labels: "normal", completedEvents: 0, eventCount: EPISODES + 3 },
  });
  return DRESS ? Dress.apply(d, DRESS).definition : d;
}

main().catch((e) => { console.error(e); process.exit(1); });
