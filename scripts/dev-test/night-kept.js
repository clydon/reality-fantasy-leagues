// Dev-only: a whole real game played in a public lobby on this PC's own rooms (Cloudflare's own program, under wrangler), closed, and what was kept of how it was played read back and printed whole
// (rooms/src/night.ts; docs/PLAN-guests.md, "A record of a night"), so it can be asked of each thing in it: could this say who? Its questions are the app's own for a recorded game; eight made-up people
// answer, tap emoji, talk, pick and play trivia, one of them left out of it. Then every name, face, line, key and connection is looked for in its bytes, and how each question ended is worked out from the
// game's plays (src/lib/server/nights-played.ts) and held against the question as it was really asked.
//
//   WRANGLER=<a checkout with rooms/node_modules>/rooms/node_modules/wrangler/bin/wrangler.js node scripts/dev-test/night-kept.js [--port=8797] [--off: KEEP_NIGHTS as it's shipped]
//
// About two minutes. Reads and writes nothing of the app's. (A hundred people's, and what it takes of the free day: tests/nights-played.test.js, lobby-cost.js.)
const fs = require("fs");
const path = require("path");
const { inflateRawSync } = require("zlib");
const { rooms, Phone, wait } = require("./room-stage");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { factsOf } = jiti("../../src/play/facts.ts");
const { linesOf } = jiti("../../src/play/espn.ts");
const { listOf } = jiti("../../src/play/room/questions.ts");
const { football } = jiti("../../src/play/sports.ts");
const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
const { wentOf } = jiti("../../src/lib/server/nights-played.ts");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OFF = process.argv.includes("--off");
const KEY = "night-kept-its-own-key-for-the-desk";

const DIR = path.join(__dirname, "../../tests/fixtures/espn");
const G = fs.readdirSync(DIR).filter((f) => /^nfl-\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"))).find((s) => football.timeline(s).length > 120);
const EVENT = String(G.header.id ?? G.header.competitions[0].id);
const facts = factsOf(EVENT, G);
const lines = linesOf(facts);
// What each does in a game, near enough, so that there are questions about them.
const averages = Object.values(facts.people).filter((p) => p.team && lines[p.id]).map((p) => ({ id: p.id, name: p.name, side: p.team, position: p.position, PYDS: lines[p.id].PYDS ?? 0, RYDS: lines[p.id].RYDS ?? 0, RECYDS: lines[p.id].RECYDS ?? 0 }));
const WHO = [
  ["Quillhilda", "203.0.113.77", "I'm at Grandmother's in Poughkeepsie"], ["Bartholomew", "198.51.100.14", "my xylophone is loud"], ["Zsa Zsa", "203.0.113.9", "what a catch"], ["Ignatius", "198.51.100.77", "Rutabaga Street says hi"],
  ["Wilhelmina", "203.0.113.200", "🦔🦔"], ["Thelonious", "198.51.100.3", "🏆"], ["Persephone", "203.0.113.41", "go on then"], ["Leftout", "198.51.100.99", "none of this is mine"],
];

(async () => {
  const r = await rooms({ port: Number(arg("port", "8797")), vars: { LOBBIES: "yes", DESK_KEY: KEY, ...(!OFF && { KEEP_NIGHTS: "yes" }) } });
  const ours = async (at, b) => (await fetch(`${r.url}${at}`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify(b) })).json();
  try {
    const all = [];
    const game = { event: EVENT, league: "football/nfl", mode: "live", starts: Date.now() + 20_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]] };
    for (const [name, ip] of WHO) all.push(await new Phone(r, { name, ip }).lobby(game));
    if (all.some((p) => !p.s.me)) throw new Error("not everybody's in");
    all.at(-1).send({ k: "apart" });
    const [mine, theirs] = facts.sides.map((s) => averages.filter((a) => a.side === s.id).map((a) => a.id));
    all[0].send({ k: "quiz", ids: Array.from({ length: 6 }, (_, i) => `receivingYards:${mine[i]}:${theirs[i]}`) });
    all.forEach((p, i) => {
      p.send({ k: "say", x: WHO[i][2] });
      p.send({ k: "pick", g: "few", x: [mine[i % 3], mine[3 + (i % 2)], theirs[i % 4]] });
      p.send({ k: "pick", g: "three", x: [facts.sides[i % 2].id, mine[0], i % 3 ? "over" : "under", "44.5"] });
      if (i % 2) p.send({ k: "pick", g: "squares", x: ["deal"] });
    });
    for (let k = 0; k < 2; k++) {
      await all[0].until((s) => s.quiz?.k === k && !s.quiz.shut, 40_000);
      for (const [i, p] of all.entries()) await wait(150 + i * 40), p.send({ k: "t", n: k, a: (i + k) % 2 });
      await all[0].until((s) => s.quiz.shut, 30_000);
    }
    await wait(Math.max(0, game.starts - Date.now()) + 500);
    all.slice(0, 3).forEach((p) => p.send({ k: "start" }));
    await all[0].until((s) => s.meta.started && s.meta.started < Date.now() - 200, 60_000);
    const { list } = listOf(facts, averages);
    for (const [n, { body }] of list.entries()) {
      all.forEach((p) => p.send({ k: "q", body }));
      if (!(await all[0].until((s) => s.calls.some((c) => c.id === body.id)))) throw new Error(`${body.text} never came up`);
      for (const [i, p] of all.entries()) {
        await wait(60 + ((i * 7 + n * 3) % 5) * 90);
        if ((i + n) % 7) p.send({ k: "a", q: body.id, a: Object.keys(body.odds)[(i * 3 + n) % 2], b: [5, 10, 20, 40][(i + n) % 4] });
        if ((i + n) % 5 === 0) p.send({ k: "say", x: ["🔥", "🎉", "😭"][n % 3], tap: true });
      }
      // Whoever hasn't said by now does nothing, and nobody waits a minute for it.
      all.forEach((p, i) => (i + n) % 7 || p.send({ k: "away", on: true }));
      await all[0].until((s) => s.calls.find((c) => c.id === body.id).shut, 70_000);
      all.forEach((p, i) => (i + n) % 7 || p.send({ k: "away", on: false }));
      if (n === 5) all[2].send({ k: "leave" });
    }
    const had = all.flatMap((p) => p.got).join("\n");
    const { me, meta: { letters }, who, picks } = all[0].s;
    await ours("/desk", { do: "shut", id: all[0].id });
    await all[0].until(() => all[0].closed, 5_000);
    await wait(1_500);
    const { nights } = await ours("/nights", {});
    console.log(`closed (${all[0].closed}); ${nights.length} night${nights.length === 1 ? "" : "s"} kept`);
    if (OFF) return;
    const bytes = Buffer.from(nights[0], "base64");
    const text = inflateRawSync(bytes).toString("utf8");
    const night = JSON.parse(text);
    console.log(`${text.length} bytes, ${bytes.length} packed\n`);
    const row = (k, x) => console.log(`${k}: ${JSON.stringify(x)}`);
    for (const [k, v] of Object.entries(night)) Array.isArray(v) && typeof v[0] === "object" && !Array.isArray(v[0]) ? (console.log(`${k}:`), v.forEach((x) => console.log(`  ${JSON.stringify(x)}`))) : row(k, v);
    const looked = [...WHO.flat(), ...WHO.flatMap(([, , x]) => x.split(" ").filter((w) => w.length > 2)), all[0].id, letters, picks?.seed ?? "nothing", `"${me}"`, ...all.flatMap((p) => [p.key, p.animal]), ...who.flatMap((w) => [w.name, w.face, w.colour, `"${w.id}"`, w.came])];
    const found = looked.filter((x) => text.toLowerCase().includes(String(x).toLowerCase()));
    console.log(`\nlooked for ${looked.length} things of theirs, each of which the phones had: ${found.length ? `FOUND ${JSON.stringify(found)}` : "none is in it"}`);
    if (!had.includes("Quillhilda")) throw new Error("nothing to look for");
    let bad = found.length;
    for (const q of night.asked) {
      const asked = list.find((x) => x.body.id === q.play).body;
      const real = standingOf(asked.make, facts.plays, true).answer;
      const is = wentOf(q, facts.plays);
      const key = Object.keys(asked.odds)[is.came] ?? "neither";
      if (key !== (real in asked.odds ? real : "neither")) bad++;
      console.log(`  Q${is.period} ${is.clock} ${Object.values(is.score).join("-")}  ${asked.text}  ${key}${key === (real in asked.odds ? real : "neither") ? "" : `  WRONG: ${real}`}`);
    }
    if (night.n !== WHO.length - 1 || night.asked.length !== list.length) bad++, console.log(`WRONG: ${night.n} people, ${night.asked.length} questions of ${list.length}`);
    console.log(bad ? `${bad} wrong` : "all as it was");
    process.exitCode = bad ? 1 : 0;
  } finally {
    await r.close(true);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
