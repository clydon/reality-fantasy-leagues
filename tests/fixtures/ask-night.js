// A whole recorded game in a room, live, where some of them always want to ask one: tests/rooms-ask-night.test.js, and scripts/dev-test/two-pages.js with a phone of another day's code.
//
//   const { askNight } = require("./fixtures/ask-night");
//   askNight(event, { lobby, phones: [["Sam"], ["Bea", { behind: 40, v, code }]], wants: { Sam: 0 }, Is })
//   `wants`: which of what's offered each of them asks for, whenever they've none waiting. Returns the night, its phones, and what each phone said of it: `early`, how often one was told of something
//   its television hadn't got to; `said`, { name, k: "waits" | "up", at }.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { askedAt } = jiti("../../src/lib/sports/ask-pace.ts");
const { night, feedOf } = require("./room-night");

function askNight(event, { lobby = false, phones, wants, Is, step = 1_000 }) {
  const f = feedOf(event);
  const kick = Date.parse(f.plays[0].at);
  const n = night({ mode: "live", starts: kick, now: kick - 60_000, lobby, ...(Is && { Is }) });
  const start = { ...f.at(kick - 1_000), plays: [] };
  const all = phones.map(([name, o = {}]) => {
    const p = n.phone(name, o);
    n.play(p, start, f.averages, 0);
    if (o.behind) p.game.setBehind(o.behind, n.now);
    // What came down the line, as it came.
    const hear = p.hear;
    p.came = [];
    p.hear = (x) => (p.came.push(JSON.stringify(x)), hear(x));
    return p;
  });
  for (const p of lobby ? all : [all[0]]) p.send({ k: "start" });
  const said = [];
  let [early, at] = [0, 0];
  n.run(5 * 3_600_000, () => {
    if (n.now - at >= 10_000) {
      at = n.now;
      const facts = f.at(n.now);
      for (const p of all) p.game.take(facts, { over: facts.over, off: false, now: n.now });
    }
    for (const p of all) {
      const g = p.game;
      if (g.up?.phase === "ask" && p.answered !== g.up.key && n.now - g.up.since > 4_000) (p.answered = g.up.key), g.choose(Object.keys(g.current.q.odds)[all.indexOf(p) % 2], n.now);
      const up = g.current;
      if (up && (askedAt(up.q, g.plays) == null || n.now - g.behind * 1_000 < up.q.at)) early++;
      const a = g.asking?.(n.now);
      if (!a) continue;
      // Somebody else's on the list, before this television's got to when they asked.
      const waits = (x) => p.s.wants?.find((w) => w.id === x.id)?.turns[0][0];
      for (const x of [...(a.mine?.ahead ?? []), ...(a.next ? [a.next] : [])]) if (waits(x) > n.now - g.behind * 1_000) early++;
      if (wants[p.name] != null && !a.mine && !a.shut) (said.push({ name: p.name, k: "waits", at: n.now }), g.want(a.items[Math.min(wants[p.name], a.items.length - 1)]));
    }
    return !all.every((p) => p.game.finished);
  }, step);
  n.run(20_000);
  return { n, f, all, said, get early() { return early; } };
}
module.exports = { askNight };
