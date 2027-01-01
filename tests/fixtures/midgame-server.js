// answerMidgame as it stands in src/lib/server/sports/midgame.ts, with a database, a couch and ESPN that are a few lines each, for a test with no
// server and no database (tests/late-midgame.test.js). Its own imports are pointed at what's here: a copy of it is read, never the file changed.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the tests */
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") }, fsCache: false });
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { windowOpenedAt, windowCall } = jiti("../../src/lib/sports/window.ts");
const { promptsOf } = jiti("../../src/lib/sports/call-prompt.ts");
const reaches = jiti("../../src/lib/server/sports/reaches.ts");

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const db = { calls: [], answers: [], asks: [] };
const query = async (sql, v = []) => {
  if (/advisory/.test(sql)) return { rows: [] };
  if (/^SELECT c\.id, c\.play/.test(sql))
    return { rows: db.calls.map((c) => ({ ...c, n: db.answers.filter((a) => a.call_id === c.id).length, said: db.answers.filter((a) => a.call_id === c.id && v[3].includes(a.who)).map((a) => ({ who: a.who, answer: a.answer, bet: a.bet, was: a.was, t: a.moment.getTime(), given: a.answered_at.getTime() })) })) };
  if (/count\(\*\)/.test(sql)) return { rows: [{ n: db.answers.filter((a) => a.user_id === v[0] && a.late_at && a.call_id !== v[2]).length }] };
  if (/^INSERT INTO midgame_calls/.test(sql)) {
    const c = { id: `c${db.calls.length}`, play: v[3], at: new Date(v[4]), make: JSON.parse(v[5]), came: null, came_at: null };
    db.calls.push(c);
    return { rows: [c] };
  }
  if (/^INSERT INTO midgame_call_answers \(call_id, who, user_id/.test(sql)) {
    const a = { call_id: v[0], who: v[1], user_id: v[1], answer: v[2], moment: new Date(v[3]), bet: v[4], late_at: v[5] ? new Date() : null, answered_at: new Date(v[6] ?? Date.now()), was: v[7] ? JSON.parse(v[7]) : null, name: v[1] };
    db.answers = [...db.answers.filter((x) => !(x.call_id === a.call_id && x.who === a.who)), a];
    return { rows: [] };
  }
  // (A computer player's.)
  if (/^INSERT INTO midgame_call_answers \(call_id, who, answer/.test(sql)) {
    if (!db.answers.some((x) => x.call_id === v[0] && x.who === v[1])) db.answers.push({ call_id: v[0], who: v[1], user_id: null, answer: v[2], moment: new Date(v[3]), bet: v[4], late_at: null, answered_at: new Date(), was: null, name: null });
    return { rows: [] };
  }
  if (/^SELECT id, play, at, make, came, came_at FROM midgame_calls/.test(sql)) return { rows: db.calls.map((c) => ({ ...c })) };
  if (/^UPDATE midgame_calls/.test(sql)) return { rows: [] };
  // (What's asked of the couch: one waiting a person, as migration 0580 has it.)
  if (/FROM midgame_asks a JOIN/.test(sql)) return { rows: db.asks.map((a) => ({ ...a, name: a.who[0].toUpperCase() + a.who.slice(1) })) };
  if (/^INSERT INTO midgame_asks/.test(sql)) {
    if (db.asks.some((a) => a.who === v[3] && !a.call && !a.gone)) throw new Error("midgame_asks_one");
    db.asks.push({ id: `a${db.asks.length}`, who: v[3], kind: v[4], man: v[5], moment: v[6], asked: Date.now() + db.asks.length, call: null, gone: false });
    return { rows: [] };
  }
  if (/^UPDATE midgame_asks SET gone_at/.test(sql)) return db.asks.forEach((a) => v[0].includes(a.id) && (a.gone = true)), { rows: [] };
  if (/^UPDATE midgame_asks SET call_id/.test(sql)) return db.asks.forEach((a) => v[1].includes(a.id) && (a.call = v[0])), { rows: [] };
  if (/FROM midgame_call_answers a LEFT JOIN/.test(sql)) return { rows: db.answers.filter((a) => v[0].includes(a.call_id)) };
  throw new Error(`not known here: ${sql.slice(0, 80)}`);
};
/** The game as this server would read it now, how far live had told them, and whether they've a clock of their own on it. */
const world = { event: "", plays: [], final: false, seen: 0, behind: false, here: new Map(), role: "member" };
const own = (user) => (world.behind instanceof Set ? world.behind.has(user) : world.behind);
const toldLive = new Map();
globalThis.__midgame = {
  "../air-times": { moveMoment: (at, now = Date.now()) => (typeof at === "number" && at > 0 ? Math.min(at, now) : now) },
  "../couches": { requireCouch: async () => world.role },
  "../db": { HttpError, pool: { query }, tx: (f) => f({ query }) },
  // Who has it open, and where they are in it: `world.here`, by their id ({ live, at }).
  "./here": { toldTill: (user, event) => toldLive.get(`${user}|${event}`) ?? 0, onItNow: () => world.here },
  // As live-proxy.ts does: the plays, and that this server has had them.
  "./live-lines": {
    liveLines: async () => {
      reaches.noteReach(world.event, Date.now(), Math.max(...world.plays.map((p) => (p.at ? Date.parse(p.at) : 0))));
      return { games: new Map([["x", { plays: world.plays, final: world.final, whole: world.whole ? { ...world.whole, plays: world.plays } : null }]]), version: "" };
    },
  },
  "./places": { seenTo: async () => world.seen, momentsOn: async (user, events) => new Map(own(user) ? events.map((e) => [e, { moment: 0 }]) : []) },
};
const source = fs
  .readFileSync(path.join(ROOT, "src/lib/server/sports/midgame.ts"), "utf8")
  .replace(/^import type .*$/gm, "")
  .replace(/^import (\{.*?\}) from "(\.[^"]+)";/gm, (all, names, from) => (globalThis.__midgame[from] ? `const ${names} = globalThis.__midgame[${JSON.stringify(from)}];` : all))
  // (The plays whole, with everyone's names, where a test says so: `world.whole`.)
  .replace("wholeOf(g)", "(g.whole ?? null)")
  .replace(/from "\.\/reaches"/, `from ${JSON.stringify(path.join(ROOT, "src/lib/server/sports/reaches.ts"))}`)
  .replace(/from "[./]+\/rooms\/src\/protocol"/, `from ${JSON.stringify(path.join(ROOT, "rooms/src/protocol.ts"))}`);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "midgame-"));
process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
fs.writeFileSync(path.join(dir, "midgame.ts"), source);
const { answerMidgame, midgameCalls, midgameNow, askMidgame, unaskMidgame, openMidgame } = jiti(path.join(dir, "midgame.ts"));

/** A real game (tests/fixtures/espn), as if its last play was `ago` ms back, and the calls the app would have asked in it, each settled by the end. */
function game(ago) {
  const s = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/espn/nfl-401872958.json"), "utf8"));
  const sport = sportOf("football/nfl");
  const all = sport.timeline(s).filter((x) => !x.final);
  const by = Date.now() - ago - Math.max(...all.filter((p) => p.at).map((p) => Date.parse(p.at)));
  const plays = all.map((p) => (p.at ? { ...p, at: new Date(Date.parse(p.at) + by).toISOString() } : p));
  const side = (h) => ((t) => ({ id: t.id, short: t.name ?? t.displayName, abbr: t.abbreviation }))(s.header.competitions[0].competitors.find((c) => c.homeAway === h).team);
  const calls = promptsOf({ league: "football/nfl", plays, sides: [side("away"), side("home")], total: s.pickcenter?.[0]?.overUnder ?? null, homeBy: null, projections: [], people: Object.values(sport.readBox(s).people), injuries: [], calls: [] });
  Object.assign(world, { event: "401872958", plays, final: true, seen: 0, behind: false, whole: null, here: new Map(), role: "member" });
  const box = sport.readBox(s);
  const whole = { people: Object.values(box.people), teams: box.teams.map((t) => ({ id: t.id, abbr: t.abbreviation })) };
  db.calls.length = 0;
  db.answers = [];
  db.asks = [];
  toldLive.clear();
  globalThis.gysReaches.clear();
  return { plays, whole, calls: calls.filter((c) => c.make.odds && windowOpenedAt(plays, c.make.part) != null) };
}
/** Every play as it came, `lag` ms after it happened, somebody's phone reading all along. */
const readAllAlong = (plays, lag = 40_000) =>
  globalThis.gysReaches.set(
    world.event,
    plays.filter((p) => p.at).map((p) => ({ at: Date.parse(p.at) + lag, to: Date.parse(p.at) })).filter((x, i, all) => !i || x.to > all[i - 1].to).map((x, i, all) => ({ ...x, looked: (all[i + 1]?.at ?? x.at + 5_000) - 5_000 }))
  );

module.exports = { answerMidgame, midgameCalls, midgameNow, askMidgame, unaskMidgame, openMidgame, game, readAllAlong, windowOpenedAt, windowCall, db, world, toldLive };
