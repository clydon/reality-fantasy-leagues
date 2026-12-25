// Dev-only: what an hour of a friends' party takes of Cloudflare's free day, on two versions of the rooms side by side: the ones in this folder and any other
// (the ones that are live, from the release they went up with). Real phones' own code (src/play/room/together.ts) over a real recorded game: ten minutes of
// the lobby with its trivia, then the first fifty of the game, with talk, phones put down and picked up, and signals lost. The same hour on both, by a dice of
// our own. Counted as Cloudflare counts: requests (each message, each connection and each alarm), rows written, and time awake.
//
//   mkdir <dir> && git archive <release> rooms/src | tar -x -C <dir>
//   node scripts/dev-test/party-cost.js --was=<dir>/rooms/src [--n=6,25]
//
// Reads and writes nothing of the app's.
const fs = require("fs");
const path = require("path");
const { stage, jiti } = require("./lobby-stage");
const { Together } = jiti("../../src/play/room/together.ts");
const { factsOf } = jiti("../../src/play/facts.ts");
const { football } = jiti("../../src/play/sports.ts");
const replay = require("./espn-replay");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DIR = path.join(__dirname, "../../tests/fixtures/espn");
const G = fs.readdirSync(DIR).filter((f) => /^nfl-\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"))).find((s) => football.timeline(s).length > 120);
const EVENT = String(G.header.id ?? G.header.competitions[0].id);
const KICK = Date.parse(football.timeline(G)[0].at);
const MIN = 60_000;
const whole = factsOf(EVENT, G);
const averages = whole.sides.flatMap((s) => Object.values(whole.people).filter((p) => p.team === s.id).map((p) => ({ id: p.id, name: p.name, side: s.id, position: p.position, PYDS: 0, RYDS: 0, RECYDS: 0 })));
const feed = new Map();
/** ESPN's page as it stood, twenty seconds behind the field. */
const at = (t) => {
  const k = Math.floor(t / 10_000);
  if (!feed.has(k)) feed.set(k, { ...(factsOf(EVENT, replay.asOf(G, k * 10_000 - 20_000, { sport: football })) ?? { ...whole, plays: [] }) });
  return feed.get(k);
};

async function hour(code, n) {
  let seed = 7;
  const dice = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const c = stage({ HOLDS: "100" }, { now: KICK - 10 * MIN, ...(code && { code }) });
  const key = "k".repeat(24);
  const { code: letters } = await c.ask("/open", { ip: "8.8.8.8", body: { game: { ...c.game(EVENT, KICK) }, key } });
  const all = [];
  for (let i = 0; i < n; i++) {
    const p = c.phone({ name: `Zed ${i}`, ...(i ? {} : { key, ip: "8.8.8.8" }) });
    p.id = letters;
    let version = 0;
    // What together.ts reads of link.ts.
    const link = (p.link = { get s() { return p.s; }, get version() { return version; }, get way() { return p.ws && p.ws.shut == null && p.s.me ? "in" : "lost"; }, get host() { return p.s.me === p.s.meta?.host; }, open: false, heard: 0, time: (t = c.now) => t, now() {}, leads: () => link.host, send: (m) => link.way === "in" && (p.send(m), true) });
    p.heard = () => (version++, (link.heard = c.now));
    await p.back();
    all.push(p);
    await c.on(5_000);
  }
  all[0].send({ k: "quiz", ids: Array.from({ length: 36 }, (_, i) => `passingYards:${100 + i}:${200 + i}`) });
  const start = c.took();
  void start;
  const due = [];
  const later = (ms, run) => due.push({ at: c.now + ms, run });
  for (const p of all) {
    for (let k = 0; k < 5; k++) later(dice() * 58 * MIN, () => p.send({ k: "say", x: `line ${k} from ${p.name}` }));
    const nap = () => later((4 + dice() * 14) * MIN, () => {
      p.game ? p.game.hide(c.now) : p.send({ k: "away", on: true });
      const long = (0.2 + dice() * 4) * MIN;
      if (long > 40_000) later(30_000, () => p.drop());
      later(long, async () => (p.ws ? null : await p.back(), p.game ? p.game.show(c.now) : p.send({ k: "away", on: false }), nap()));
    });
    nap();
    if (dice() < 0.4) later(12 * MIN, () => p.game?.setBehind(40, c.now));
  }
  const tapped = new Set();
  for (const end = KICK + 50 * MIN; c.now < end; ) {
    await c.on(500);
    if (c.now >= KICK && !all[0].s.meta.started && all[0].s.meta.started !== 0) all[0].send({ k: "start" });
    for (const x of due.filter((y) => y.at <= c.now)) due.splice(due.indexOf(x), 1), await x.run();
    // The phones' own timers aren't the room's to be charged for.
    c.phones = true;
    for (const p of all) {
      if (p.s.meta?.started && !p.game && c.now >= p.s.meta.started - 700) p.game = new Together({ facts: at(c.now), averages, link: p.link, mine: { answers: {}, told: [], behind: 0 }, mode: "live", now: c.now });
      if (c.now % 10_000 < 500) p.game?.take(at(c.now), { over: false, off: false, now: c.now });
      p.game?.tick(c.now);
      const up = p.game?.up;
      if (up?.phase === "ask" && !tapped.has(p.name + up.key) && c.now - up.since > 3_000 + dice() * 9_000) {
        tapped.add(p.name + up.key);
        if (dice() < 0.9) p.game.choose(Object.keys(p.game.current.q.odds)[dice() < 0.5 ? 0 : 1], c.now);
      }
      const q = p.s.quiz;
      if (q && q.k >= 0 && q.shut == null && !tapped.has(`${p.name}t${q.k}`) && c.now - q.t > 1_500 + dice() * 6_000) tapped.add(`${p.name}t${q.k}`), dice() < 0.8 && p.send({ k: "t", n: q.k, a: dice() < 0.5 ? 0 : 1 });
    }
    c.phones = false;
  }
  await c.on(3_000);
  const took = { ...c.took(), sent: all.reduce((k, p) => k + p.sent, 0), calls: all[0].s.calls.length };
  c.close();
  return took;
}
(async () => {
  for (const n of arg("n", "6,25").split(",").map(Number)) {
    const [was, is] = [arg("was", "") ? await hour(path.resolve(arg("was")), n) : null, await hour(null, n)];
    const row = (name, x) => console.log(`  ${name.padEnd(10)} ${String(x.req).padStart(6)} requests ${String(x.rows).padStart(7)} rows ${(x.ms / MIN).toFixed(1).padStart(6)} minutes awake   (${x.sent} messages, ${x.calls} questions)`);
    console.log(`\nAn hour, ${n} of them`);
    if (was) row("the other", was);
    row("this", is);
    if (was) console.log(`  a free day holds ${Math.floor(100_000 / Math.max(was.req, was.rows))} such hours on the other, ${Math.floor(100_000 / Math.max(is.req, is.rows))} on this`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
