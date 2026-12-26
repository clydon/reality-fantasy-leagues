// Dev-only: what an evening of public lobbies takes of Cloudflare's free day (docs/PLAN-guests.md, "The public lobby"), counted on the real worker's code
// and a clock of ours (lobby-stage.js): so many games and people, each with habits of their own. Prints a lobby's and the evening's requests, rows written
// and time awake, how much each person came to (rooms/src/lobbies.ts SEAT is set by it), and whether the day held.
//
//   node scripts/dev-test/lobby-cost.js [--games=1] [--people=100] [--free: nobody's turned away, to see what it would have come to] [--seed=1]
//        [--fans: the fans' own stream too, seven comments every half minute; without it, only what's hung on plays, about a hundred a game]
//
// Ten games and 2,000 people take a few minutes. Reads and writes nothing.
const { stage, body } = require("./lobby-stage");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const [GAMES, PEOPLE, FREE] = [Number(arg("games", "1")), Number(arg("people", "100")), process.argv.includes("--free")];
const FANS = process.argv.includes("--fans");
const KEY = "lobby-cost-its-own-key-for-the-desk";
let seed = Number(arg("seed", "1"));
const dice = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const between = (a, b) => a + dice() * (b - a);
const MIN = 60_000;
const ids = Array.from({ length: 36 }, (_, i) => `passingYards:${100 + i}:${200 + i}`);

(async () => {
  const began = performance.now();
  const c = stage({ LOBBIES: "yes", DESK_KEY: KEY }, { now: Date.parse("2027-01-10T17:00:00Z") });
  const { SEAT, SHARE } = require("./lobby-stage").jiti("../../rooms/src/lobbies.ts");
  if (FREE) Object.assign(SHARE, { req: Infinity, rows: Infinity, ms: Infinity });
  const NAMES = "Bills Jets Bears Packers Lions Vikings Rams Cowboys Eagles Giants Texans Colts Titans Jaguars Ravens Steelers Browns Bengals Chiefs Raiders".split(" ");
  const games = Array.from({ length: GAMES }, (_, g) => ({ event: 401900000 + g, kick: c.now + 60 * MIN + Math.floor(g / 4) * 200 * MIN, teams: [NAMES[(g * 2) % 20], NAMES[(g * 2 + 1) % 20]] }));
  const was = c.game;
  c.game = (event) => ((g) => ({ ...was(event, g.kick), teams: g.teams.map((t) => [t, ""]) }))(games.find((x) => x.event === event));
  const away = {};
  let sent = 0;
  for (const g of games) {
    const all = [];
    // Two in three come in the half hour before it, most of them near the end of that; the rest once it's on.
    for (let i = 0; i < PEOPLE / GAMES; i++) {
      const p = c.phone({ name: `G${i}` });
      Object.assign(p, { trivia: dice() < 0.6 ? between(0.4, 1) : 0, plays: between(0.3, 0.95), says: dice() < 0.2 ? between(2, 14) : dice() < 0.5 ? 1 : 0, till: dice() < 0.35 ? between(20, 120) * MIN : 400 * MIN });
      const at = dice() < 0.67 ? g.kick - Math.min(30, -8 * Math.log(dice() + 1e-9)) * MIN : g.kick + between(0, 90) * MIN;
      const seen = new Set();
      p.heard = (m) => {
        const q = p.s.quiz;
        if (m.quiz && q && q.k >= 0 && q.shut == null && !seen.has(`t${q.k}`)) {
          seen.add(`t${q.k}`);
          const k = q.k;
          if (dice() < p.trivia) c.at(between(1_200, 9_000), () => p.send({ k: "t", n: k, a: dice() < 0.5 ? 0 : 1 }));
        }
        for (const x of m.calls ?? []) {
          if (x.shut || seen.has(x.id)) continue;
          seen.add(x.id);
          if (dice() < p.plays) c.at(between(2_000, 20_000), () => p.send({ k: "a", q: x.id, a: dice() < 0.5 ? "yes" : "no", b: 20 }));
        }
      };
      c.at(at - c.now, async () => {
        await p.join(g.event);
        if (!p.me) return void (away[p.why ?? p.no?.why] = (away[p.why ?? p.no?.why] ?? 0) + 1);
        all.push(p);
        if (!p.s.quiz && p.s.meta.started == null) p.send({ k: "quiz", ids });
        if (p.s.meta.started == null) for (const [g, x] of [["few", ["1", "2", "3"]], ["winner", ["7"]], ["squares", ["deal"]], ["td", ["1", "2", "3"]]]) if (dice() < 0.6) c.at(between(5, 90) * 1000, () => p.send({ k: "pick", g, x }));
        for (let n = 0; n < (dice() < 0.5 ? between(1, 12) : 0); n++) c.at(Math.max(1, g.kick - c.now) + between(1, 170) * MIN, () => p.send({ k: "say", x: ["🎉", "😂", "🔥", "😱", "💔"][Math.floor(dice() * 5)] }));
        if (dice() < 0.25) c.at(20_000, () => p.send({ k: "behind", s: 40 }));
        for (let n = 0; n < p.says; n++) c.at(between(0.5, 170) * MIN, () => p.send({ k: "say", x: `line ${n} of ${i}` }));
        // A phone's locked for a while about every eighteen minutes: its line goes, and is back when it's picked up.
        const nap = () => c.at(between(6, 30) * MIN, () => (p.drop(), c.at(between(0.5, 9) * MIN, async () => p.gone || (await p.back(), nap()))));
        nap();
        c.at(p.till, () => ((p.gone = true), p.send({ k: "leave" })));
      });
    }
    // What Reddit's saying, from our server: a look every half minute.
    const { worker } = require("./lobby-stage");
    const fan = (n) => ({ team: "4", sub: "bengals", text: `about as long as one of these is, on the whole, ${n}`, at: c.now - 20_000 });
    for (let m = 0; m < 400; m++)
      c.at(g.kick - c.now + 60_000 + m * 30_000, async () => {
        const items = m % 4 ? [] : [{ p: `${g.event}${String(m).padStart(4, "0")}`, all: [fan(m)] }];
        if (items.length || FANS) await worker.default.fetch(new Request("http://rooms.test/said", { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ event: String(g.event), items, ...(FANS && { stream: Array.from({ length: 7 }, (_, k) => fan(m * 7 + k)) }) }) }), c.env);
      });
    // It's on: each phone says so as its plays come, till it's started.
    c.at(g.kick - c.now, () => all.forEach((p) => c.at(between(0, 10_000), () => p.s.meta?.started == null && p.send({ k: "start" }))));
    for (let q = 0; q < 14; q++) c.at(g.kick - c.now + (8 + q * 12) * MIN, () => all.forEach((p) => c.at(between(500, 2_600), () => p.s.calls.some((x) => x.id === `${g.event}q${q}`) || p.send({ k: "q", body: body(`${g.event}q${q}`) }))));
    c.at(g.kick - c.now + 90 * MIN, () => all.forEach((p) => c.at(between(0, 9_000), () => p.s.quiz?.rounds || p.send({ k: "half", n: 0, ids: ids.slice(0, 14).map((x) => x.replace("passingYards", "rushingYards")) }))));
    g.all = all;
  }
  // The door, looked at from twenty of Cloudflare's places once a minute: they each keep their own copy, and this has one.
  const [door, HALL] = [{ req: 0 }, 20];
  for (let m = 0; m < 60 * 9; m++) door.req += HALL;
  const base = c.now;
  for (let h = 0; h < 60 * 14; h++) {
    await c.on(MIN);
    if (h % 60 === 59) console.log(`${new Date(c.now).toISOString().slice(11, 16)} UTC  ${JSON.stringify(c.took())}  in ${games.map((g) => g.all.filter((p) => p.ws && p.ws.shut == null).length).join(",")}  ${((performance.now() - began) / 1000).toFixed(0)} s`);
    if (c.now > Math.max(...games.map((g) => g.kick)) + 200 * MIN) break;
  }
  void base;
  const rooms = c.rooms();
  const objs = [...c.env.ROOMS.all.values()].map((o) => o.obj).filter((o) => o?.room);
  const people = rooms.reduce((n, r) => n + r.s.people.length, 0);
  for (const o of objs) console.log(`a lobby: ${o.room.s.people.length} people, ${o.room.s.calls.length} questions, ${o.room.s.quiz?.k + 1} of trivia, ${o.room.s.lines.length} lines kept; took ${JSON.stringify({ ...o.spent, ms: Math.round(o.spent.ms) })}`);
  // What a nameless record of a night would weigh (BACKLOG 1024): each question with its odds and its moment, and everybody's answer, size and time by a number of their own.
  for (const { room: { s } } of objs.slice(0, 1)) {
    const no = new Map(s.people.map((p, i) => [p.id, i]));
    const from = s.meta.started ?? 0;
    const night = { v: 1, game: s.meta.game.event, people: s.people.length, asked: s.calls.map((x) => [x.id, x.body.kind, x.body.odds, x.t - from, Object.entries(x.ans).map(([w, a]) => [no.get(w), Object.keys(x.body.odds).indexOf(a.a), a.b, a.t - x.t])]), trivia: Object.values(s.quiz?.said ?? {}).map((xs) => xs.map(([w, a, ms]) => [no.get(w), a, ms])), picks: Object.fromEntries(Object.entries(s.picks ?? {}).map(([g, by]) => [g, Object.entries(by).map(([w, p]) => [no.get(w), ...p.x])])) };
    const [all, core] = [JSON.stringify(night), JSON.stringify({ ...night, trivia: undefined })].map((t) => [t.length, require("zlib").gzipSync(t).length]);
    console.log(`a nameless record of its night: ${(all[0] / 1024).toFixed(1)} KB, ${(all[1] / 1024).toFixed(1)} packed; without the trivia ${(core[0] / 1024).toFixed(1)} and ${(core[1] / 1024).toFixed(1)}`);
  }
  const all = objs.reduce((s, o) => ({ req: s.req + o.spent.req, rows: s.rows + o.spent.rows, ms: s.ms + o.spent.ms }), { req: 0, rows: 0, ms: 0 });
  for (const g of games) for (const p of g.all) sent += p.sent;
  const each = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, Math.round((v / people) * 10) / 10]));
  console.log(`\n${people} people in ${objs.length} lobbies; not let in: ${JSON.stringify(away)}`);
  console.log(`each: ${JSON.stringify(each)} (kept back for a seat: ${JSON.stringify(SEAT)}); each phone sent ${(sent / people).toFixed(1)}`);
  console.log(`the whole evening, with the door: ${c.took().req + door.req} requests (${c.took().req} and ${door.req}), ${c.took().rows} rows, ${(all.ms / 3_600_000).toFixed(1)} hours awake`);
  console.log(`of a free day: ${Math.round((c.took().req + door.req) / 1000)}% of the requests, ${Math.round(c.took().rows / 1000)}% of the rows, ${Math.round((all.ms * 0.125) / 13_000 / 10)}% of the time`);
  const bytes = games.flatMap((g) => g.all.map((p) => p.got.reduce((n, t) => n + t.length, 0)));
  console.log(`sent out: ${(bytes.reduce((a, b) => a + b, 0) / 1_048_576).toFixed(1)} MB, ${Math.round(bytes.reduce((a, b) => a + b, 0) / bytes.length / 1024)} KB a phone`);
  c.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
