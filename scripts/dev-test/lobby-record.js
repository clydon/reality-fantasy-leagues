// Dev-only: a night in a public lobby as this PC's own rooms kept it, read out of their store while they're up or after, with nobody in it: every question
// with its odds, who answered what, how much and how long in, trivia, picks, reactions, and how many were saying things. Each person's a number. No names,
// animals, connections, keys or words anybody typed. It's what one record of a night would be (docs/PLAN-guests.md, "A record of a night").
//
//   node scripts/dev-test/lobby-record.js --store=<try-rooms.js's, as it prints it> --out=<file.json>
//   const { read, nameless } = require("./lobby-record");
const { DatabaseSync } = require("node:sqlite");
const fs = require("fs");
const os = require("os");
const path = require("path");
const v8 = require("v8");

/** Everything the rooms' objects have put away: { rooms: [{ s, spent }], hall: { all, day } | null }. From a copy: a second hand on the store itself, at the
 *  moment a room's writing to it, and Cloudflare's own program gives that room up and starts it again, with everybody's line dropped (2026-12-25, 4:47 PM). */
function read(from) {
  const store = fs.mkdtempSync(path.join(os.tmpdir(), "gys-read-"));
  try {
    return readAt(from, store);
  } finally {
    fs.rmSync(store, { recursive: true, force: true });
  }
}
function readAt(from, store) {
  const out = { rooms: [], hall: null };
  const files = fs.readdirSync(from, { recursive: true }).map(String).filter((f) => f.endsWith(".sqlite") && !/metadata/.test(f)).map((f, i) => {
    for (const end of ["", "-wal"]) if (fs.existsSync(path.join(from, f + end))) fs.copyFileSync(path.join(from, f + end), path.join(store, `${i}.sqlite${end}`));
    return `${i}.sqlite`;
  });
  for (const f of files) {
    let db;
    try {
      db = new DatabaseSync(path.join(store, f));
      const kv = Object.fromEntries(db.prepare("select key, value from _cf_KV").all().map((r) => [r.key, v8.deserialize(Buffer.from(r.value))]));
      if (kv.room) out.rooms.push(kv.room);
      if (kv.day) out.hall = kv;
    } catch {
      // Not one of ours, or being written: there's another look in a while.
    } finally {
      db?.close();
    }
  }
  return out;
}
/** A night with nobody in it. */
function nameless({ s, spent }) {
  const n = new Map(s.people.map((p, i) => [p.id, i]));
  const by = (o, f = (x) => x) => Object.fromEntries(Object.entries(o ?? {}).flatMap(([id, x]) => (n.has(id) ? [[n.get(id), f(x)]] : [])));
  const { game, started, ended, closes } = s.meta;
  return {
    v: 1,
    event: game.event,
    started,
    ended: ended ?? closes ?? null,
    // When each came, and how far behind their television's said to be.
    people: s.people.map((p) => ({ came: p.came, behind: p.behind ?? 0 })),
    questions: s.calls.map((c) => ({ at: c.t, shut: c.shut ?? c.closes, of: c.body, had: c.in.length, answers: by(c.ans, (a) => [a.a, a.b, a.t - c.t, ...(a.late ? ["late"] : [])]) })),
    trivia: s.quiz && { ids: s.quiz.ids, rounds: s.quiz.rounds, last: by(s.quiz.ans) },
    picks: Object.fromEntries(Object.entries(s.picks ?? {}).map(([g, all]) => [g, by(all, (p) => p.x)])),
    reactions: Object.fromEntries(Object.entries(s.cheers ?? {}).map(([p, xs]) => [p, xs.map(([, e]) => e)])),
    said: s.lines.length,
    reddit: Object.keys(s.reddit ?? {}).length,
    spent,
  };
}
module.exports = { read, nameless };
if (require.main === module) {
  const arg = (k) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
  const { rooms, hall } = read(arg("store"));
  fs.writeFileSync(arg("out"), JSON.stringify({ nights: rooms.map(nameless), day: hall?.day ? { ...hall.day, by: undefined } : null }));
  for (const r of rooms) console.log(`${r.s.people.length} people, ${r.s.calls.length} questions, ${r.s.lines.length} lines kept, ${JSON.stringify(r.spent)}`);
}
