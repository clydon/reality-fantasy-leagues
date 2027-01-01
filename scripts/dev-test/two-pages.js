// Dev-only: a whole recorded game in a room where somebody's page is from another day: the room as it is here, two phones with this page and one with that one, minute by minute on a clock of
// ours, no browser and no network. What each was asked, whether every phone ends with the same table, and that nobody's screen ever threw.
//
//   node scripts/dev-test/two-pages.js --was=<folder with that day's src and rooms> [--event=401873105] [--kinds=friends,lobby,all-old,half-way,room-back,lobby-back]
//     (that folder: git archive <branch> src rooms | tar -x -C .ui-atlas/before)
//   friends   a private room, one of them on the old page: everybody's asked what it can be asked, by its own rule
//   half-way  the same, and that page is opened again at the half: from there on it's the new questions for all of them
//   lobby     a public one: the new ones are asked; the old page is shown the ones it knows and never the rest
//   all-old   everybody on the old page with the new room, as it is between the two releases: the night they had yesterday
//   room-back, lobby-back   everybody on this page with THAT day's room: what you'd have if the rooms were put back and the site wasn't
// The room's own code and a phone's: tests/fixtures/room-night.js. Under a minute each. Exits 1 on anything wrong.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const { night, table, put, feedOf } = require("../../tests/fixtures/room-night");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const WAS = path.resolve(arg("was", path.join(ROOT, ".ui-atlas", "before")));
const jiti = require("jiti")(path.join(WAS, "x.js"), { alias: { "@": path.join(WAS, "src") } });
const old = { Together: jiti(path.join(WAS, "src/play/room/together.ts")).Together, told: jiti(path.join(WAS, "src/play/room/link.ts")).told };
const OldRoom = jiti(path.join(WAS, "rooms/src/room.ts")).Room;
const f = feedOf(arg("event", "401873105"));
const kick = Date.parse(f.plays[0].at);

let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more !== "" ? `  (${more})` : ""}`));

function play(kind) {
  const back = /-back$/.test(kind);
  const lobby = /^lobby/.test(kind);
  const n = night({ mode: "live", starts: kick, now: kick - 60_000, lobby, ...(back && { Is: OldRoom }) });
  const was = (name) => n.phone(name, { v: 0, code: old });
  const [sam, mo, bea] = kind === "all-old" ? ["Sam", "Mo", "Bea"].map(was) : back ? ["Sam", "Mo", "Bea"].map((x) => n.phone(x)) : [n.phone("Sam"), n.phone("Mo"), was("Bea")];
  const all = [sam, mo, bea];
  for (const p of all) n.play(p, { ...f.whole, plays: [] }, f.averages);
  for (const p of lobby ? all : [sam]) p.send({ k: "start" });
  const up = new Map(all.map((p) => [p, new Set()]));
  let [facts, read, half, threw] = [null, 0, false, null];
  n.run(5 * 3_600_000, () => {
    try {
      if (n.now - read >= 10_000) {
        read = n.now;
        facts = f.at(n.now);
        for (const p of all) p.game.take(facts, { over: facts.over, off: false, now: n.now });
      }
      if (kind === "half-way" && !half && facts?.plays.at(-1)?.period === 3) {
        half = true;
        // Opened again: today's page, the same seat.
        n.room.gone(bea.id, n.now);
        Object.assign(bea, { way: "lost", code: sam.code, v: sam.v, id: "again" });
        n.rejoin(bea);
        n.play(bea, facts, f.averages);
      }
      for (const [i, p] of all.entries()) {
        const g = p.game;
        if (g.up?.phase !== "ask" || up.get(p).has(g.up.key) || n.now - g.up.since < 4_000 + i * 3_000) continue;
        up.get(p).add(g.up.key);
        const answers = Object.keys(g.current.q.odds);
        if (g.chip) put(g, 20 + 10 * i, n.now);
        else g.size(40, n.now);
        g.choose(answers[(up.get(p).size + i) % 2], n.now);
      }
    } catch (e) {
      threw = e;
      return false;
    }
    return !all.every((p) => p.game.finished);
  }, 500);
  const calls = sam.s.calls;
  const quick = calls.filter((c) => c.body.make.call === "quick");
  console.log(`\n${kind}: ${calls.length} questions, ${quick.length} of them quick; asked ${all.map((p) => `${p.name} ${up.get(p).size}`).join(", ")}`);
  ok(!threw, "no phone threw", threw ? String(threw.stack).slice(0, 400) : "");
  ok(all.every((p) => p.game.finished), "it ends on every phone");
  const t = all.map((p) => JSON.stringify(table(p, n).map((r) => r.slice(0, 4))));
  if (!lobby) ok(t.every((x) => x === t[0]), "every phone has the same table", t[0] === t[2] ? "" : t.join("  "));
  else if (!back) ok(t[0] === t[1], "the two with this page have the same table");
  console.log(`      ${[...new Set(t)].join("\n      ")}`);
  if (kind === "friends" || kind === "all-old") ok(!quick.length, "nothing's asked that the old page doesn't know");
  if (kind === "friends") ok(Math.abs(up.get(bea).size - up.get(sam).size) <= 1, "and everybody's asked the same ones");
  if (kind === "half-way") ok(quick.length > 2 && quick.every((c) => c.body.at > kick + 60 * 60_000), "the quick ones begin once it's opened again", quick.length);
  if (kind === "lobby") ok(quick.length > 4 && calls.length > 14, "the rest have the new night"), ok([...up.get(bea)].every((id) => !quick.some((c) => c.id === id)), "the old page is never shown one it can't draw");
}
for (const kind of arg("kinds", "all-old,friends,half-way,lobby").split(",")) play(kind);
console.log(bad ? `\n${bad} wrong` : "\nall right");
process.exit(bad ? 1 : 0);
