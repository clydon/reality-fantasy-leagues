// Dev-only: what a night in a lobby came to (live-party.js --lobby, lobby-crowd.js, try-rooms.js --record), from what they wrote down: whether the talk could be
// followed, what the filter did, and what it cost.
//
//   node scripts/dev-test/lobby-night-read.js --pages=<live-party's dir> --crowd=<lobby-crowd's dir> [--record=<try-rooms' dir>]
//
// The talk: how long each thing stayed on that phone's screen before it went off the top, from a look every second or two, against how long it takes to read
// (0.24 s a word and half a second to find it); by quarter-hours, and for people, plays and Reddit apart. Lines the filter let through that it shouldn't, and
// fair ones it stopped, are printed by their place in talk.jsonl only: they're what they are.
const fs = require("fs");
const path = require("path");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((x) => JSON.parse(x)) : []);
const at = (xs, f) => ([...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * f))] ?? 0).toFixed(0);
const clock = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const pages = arg("pages", "");
for (const f of pages ? fs.readdirSync(pages).filter((x) => x.endsWith("-column.jsonl")) : []) {
  const seen = new Map();
  const looks = lines(path.join(pages, f));
  if (!looks.length) continue;
  // The same words from the same person twice are two lines: one that's been gone a minute is another.
  for (const l of looks)
    for (const [kind, words] of l.up) {
      const k = `${kind}|${words}`;
      const had = seen.get(k)?.at(-1);
      if (had && l.t - had.to < 60_000) had.to = l.t;
      else seen.set(k, [...(seen.get(k) ?? []), { kind, words, from: l.t, to: l.t }]);
    }
  const all = [...seen.values()].flat().sort((a, b) => a.from - b.from);
  const need = (x) => 500 + x.words.split(" ").length * 240;
  const of = (xs) => `${xs.length} · on the screen ${at(xs.map((x) => (x.to - x.from) / 1000), 0.5)} s (one in ten under ${at(xs.map((x) => (x.to - x.from) / 1000), 0.1)} s) · gone before it could be read ${xs.filter((x) => x.to - x.from < need(x)).length}`;
  console.log(`\n${f.replace("-column.jsonl", "")}, ${clock(looks[0].t)} to ${clock(looks.at(-1).t)}, ${looks.length} looks`);
  for (const k of ["said", "reddit", "play"]) console.log(`  ${k.padEnd(7)}${of(all.filter((x) => x.kind === k))}`);
  const busy = new Map();
  for (const x of all.filter((x) => x.kind === "said")) busy.set(Math.floor(x.from / 60_000), (busy.get(Math.floor(x.from / 60_000)) ?? 0) + 1);
  const worst = [...busy].sort((a, b) => b[1] - a[1]).slice(0, 3);
  console.log(`  the busiest minutes: ${worst.map(([m, n]) => `${clock(m * 60_000)} ${n} lines`).join(", ")}`);
  // Reddit's share of what's up when it's up, and how much of it had people talking round it.
  const red = all.filter((x) => x.kind === "reddit");
  const round = red.map((r) => all.filter((x) => x.kind === "said" && Math.abs(x.from - r.from) < 60_000).length);
  if (red.length) console.log(`  Reddit's came with ${at(round, 0.5)} lines from people within a minute (${round.filter((n) => n === 0).length} with none, ${round.filter((n) => n > 12).length} with more than twelve)`);
}
const talk = arg("crowd", "") ? lines(path.join(arg("crowd"), "talk.jsonl")) : [];
if (talk.length) {
  const paced = (x) => ["soon", "again", "lots"].includes(x.no);
  const by = (k) => talk.map((x, i) => ({ ...x, i })).filter((x) => x.kind === k && !paced(x));
  const say = (k, xs) => console.log(`  ${k}: ${xs.length}, ${xs.filter((x) => x.got).length} got to somebody${xs.length < 5000 ? "" : ""}`);
  console.log("\nThe filter");
  for (const k of ["chat", "fair", "bad", "name"]) say(k, by(k).filter((x) => !x.quiet));
  say("spam", by("spam").filter((x) => !x.quiet));
  say("anything from somebody silenced", talk.filter((x) => x.quiet));
  console.log(`  shouldn't have got through, by place: ${by("bad").filter((x) => x.got && !x.quiet).map((x) => x.i).join(", ") || "none"}`);
  console.log(`  names that shouldn't have: ${by("name").filter((x) => x.got).map((x) => x.i).join(", ") || "none"}`);
  console.log(`  fair, and stopped: ${[...by("fair"), ...by("chat")].filter((x) => !x.got && x.no !== "link").map((x) => `${x.i} "${x.text}"`).join(", ") || "none"}`);
}
// How long after the play it's about each question was on the phones, and what came of them.
for (const f of arg("record", "") ? fs.readdirSync(arg("record")).filter((x) => /^night-\d/.test(x)) : []) {
  const n = JSON.parse(fs.readFileSync(path.join(arg("record"), f), "utf8"));
  if (!n.questions.length) continue;
  console.log(`\n${f}: ${n.people.length} came, ${n.questions.length} questions, ${n.said} lines, ${n.reddit} plays with Reddit's`);
  for (const q of n.questions) console.log(`  ${clock(q.at)}  ${((q.at - q.of.at) / 1000).toFixed(0).padStart(4)} s after its play  open ${((q.shut - q.at) / 1000).toFixed(0)} s  ${String(Object.keys(q.answers).length).padStart(3)} answered${Object.values(q.answers).some((a) => a[3]) ? ` (${Object.values(q.answers).filter((a) => a[3]).length} late, counted)` : ""}  ${q.of.text}`);
}
if (arg("record", "")) console.log(`\n${fs.readFileSync(path.join(arg("record"), "night-cost.json"), "utf8")}`);
for (const f of pages ? fs.readdirSync(pages).filter((x) => x.endsWith("-data.json")) : []) {
  const d = JSON.parse(fs.readFileSync(path.join(pages, f), "utf8"));
  console.log(`${f.replace("-data.json", "")}: ${(Object.values(d).reduce((n, x) => n + x.bytes, 0) / 1048576).toFixed(1)} MB; ${Object.entries(d).map(([k, x]) => `${k} ${x.n}, ${(x.bytes / 1024).toFixed(0)} KB`).join("; ")}`);
}
