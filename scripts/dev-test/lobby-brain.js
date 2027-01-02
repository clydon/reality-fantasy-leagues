// Dev-only: what a phone in a public lobby works out for itself, once, for a crowd of pretend ones that have no page (full-room.js --lobby): the plays from
// ESPN as a page reads them, and the page's own code for what's asked of them (src/play/room/together.ts). Whatever that would tell the room, `tell` is
// given, for each of them to say in its own time, the way a hundred real phones all do. Needs nothing but the network; reads and writes nothing of ours.
//
//   const b = await brain({ event, phone, tell: (m) => {} });      phone: a room-stage Phone that's in the lobby
//   b.facts, b.men (who can be picked), b.state ("pre", "in", "final"); b.stop()
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { LiveGame } = jiti("../../src/lib/sports/live.ts");
const { averages, liveFetch, seasonOf, teamPages } = jiti("../../src/play/espn.ts");
const { factsNow, sidesOf } = jiti("../../src/play/facts.ts");
const { football, NFL: LEAGUE } = jiti("../../src/play/sports.ts");
const { RoomLink, told } = jiti("../../src/play/room/link.ts");
const { Together } = jiti("../../src/play/room/together.ts");
const { dealt, poolOf } = jiti("../../src/play/room/trivia.ts");
const { menOf } = jiti("../../src/play/room/along.ts");

async function brain({ event, phone, tell }) {
  let [sides, year, players, pool, game, facts, begun, n, men, state] = [[], null, [], null, null, null, false, 0, [], "pre"];
  const link = { s: { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null }, version: 0, way: "in", heard: Date.now(), time: (t = Date.now()) => t, now: () => {}, send: (m) => (tell(m), true) };
  Object.defineProperty(link, "host", { get: () => false });
  Object.defineProperty(link, "open", { get: () => !!link.s.meta?.public });
  // It's one of a hundred: whoever's turn it is to do what one phone does, this one says it and they all do.
  link.leads = () => true;
  void RoomLink;
  const poller = new LiveGame({
    sport: football,
    league: LEAGUE,
    event,
    every: 10_000,
    visible: () => true,
    fetch: liveFetch(event, (s) => {
      if (sides.length === 2) return;
      sides = sidesOf(s);
      year = seasonOf(s);
      if (sides.length !== 2) return;
      void averages(sides, year, null).then((x) => ((players = x.players), game?.learn(players)));
      void teamPages(sides, year).then((p) => p.every(Boolean) && ((men = menOf(p)), (pool = poolOf(p)), game && (game.pool = pool)));
    }),
    onChange: (x) => {
      if (x.asOf == null) return;
      facts = factsNow(x, sides);
      state = x.final ? "final" : x.status;
      if (x.status !== "pre" && !begun) (begun = true), tell({ k: "start" });
      game?.take(facts, { over: x.final, off: x.status === "post" && !x.final, now: Date.now() });
    },
  });
  poller.start();
  let dealtIt = false;
  const timer = setInterval(() => {
    for (; n < phone.got.length; n++) (link.s = told(link.s, JSON.parse(phone.got[n]))), link.version++, (link.heard = Date.now());
    const meta = link.s.meta;
    if (pool && meta && meta.started == null && !link.s.quiz && !dealtIt) (dealtIt = true), phone.send({ k: "quiz", ids: dealt(pool, "lobby") });
    if (!game && facts && meta?.started != null && Date.now() > meta.started && sides.length === 2) game = new Together({ facts, averages: players, pool, link, mine: { answers: {}, told: [], behind: 0 }, mode: "live", now: Date.now() });
    try {
      game?.tick(Date.now());
    } catch (e) {
      console.error("the brain:", e.message);
    }
  }, 250);
  return { stop: () => (clearInterval(timer), poller.stop()), get game() { return game; }, get facts() { return facts; }, get men() { return men; }, get state() { return state; } };
}
module.exports = { brain };
