/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only check of a show's pages on every kind of show (docs/design-round/every-show.md), without a browser: every-show-world.js's made-up seasons, read
// through the app's own server code by somebody who only watches, at every episode of each (and each episode's reveal by somebody who plays), and the
// words the pages make of them. What it asserts:
//   ahead     nothing from past where they are: nobody's exit, no result, no stage of the season, no part of a stage they haven't come to
//   roles     what somebody was, on a show with a secret side, only once they've left (or the finale has told it), and the same person's never before
//   ends      whoever the season's rules say won is crowned, all of them, and never "out"; nobody is on a show nobody wins; everybody has a place in the
//             final order; anybody cut partway through a final is out that night and a finalist once it's won
//   words     no box, mark or line with half of something on it ("Won", "Picked", "Got into", "HEAD OF HO"), and no raw sentence of the rulebook's
//   reveal    a stage's own slide on its night and no other, and a night's leaders who aren't given away before the vote
//
//   node scripts/dev-test/every-show-world.js up --source=<a local copy>
//   AUTH_DATABASE_URL=.../<the same copy> node scripts/dev-test/check-every-show.js [--shows=race,dance] [--at=.ui-atlas/every-show]
//
// Moves only its own watcher's mark (zt_es_casey), and puts it back. A local database only. About three minutes for all of them.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
globalThis.React = require("react");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const AT = arg("at", path.join(".ui-atlas", "every-show"));
const ROOT = path.join(__dirname, "..", "..");
const WORLD = JSON.parse(fs.readFileSync(path.join(AT, "world.json"), "utf8"));
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") }, jsx: true });

let [failed, passed] = [0, 0];
/** Said once a show and rule, with the first few it happened on. */
const bad = new Map();
const check = (key, rule, ok, detail) => {
  if (ok) return void passed++;
  failed++;
  const k = `${key}: ${rule}`;
  bad.set(k, [...(bad.get(k) ?? []), typeof detail === "string" ? detail : JSON.stringify(detail)]);
};
/** Half of something: a bare result, a phrase stopped on a small word, or the rulebook's own sentence for an amount. */
const HALF = /^(won|picked|first|last|best|worst|got|got into|helped another|was|took themself|received|scored)$|\b(a|an|the|of|to|into|with|their)$/i;
const RAW = /^(each point at|teams? [A-Z][a-z]+s\b|received votes at|zero votes at)/i;

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const app = require("./in-process").app({ whole: true });
  const [Stats, Every, Eps] = ["season-stats", "every-stat", "season-episodes"].map((f) => app.load(`src/lib/server/${f}.ts`));
  const { labOf, tribesOf, winnersOf } = jiti("../../src/new/show/tonight/data.ts");
  const { rosterMarks, stripBox } = jiti("../../src/new/show/tonight/words.ts");
  const { finishedAs } = jiti("../../src/lib/game/finished.ts");
  const user = (await pool.query(`SELECT id, name, username, role FROM "user" WHERE username = 'zt_es_casey'`)).rows[0];
  const player = (await pool.query(`SELECT id, name, username, role FROM "user" WHERE username = 'zt_es_alex'`)).rows[0];
  if (!user || !player) throw new Error("every-show-world.js up first");
  const markAt = (seasonId, n) => pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [user.id, seasonId, n]);
  const keys = arg("shows", Object.keys(WORLD).filter((k) => WORLD[k].whole && WORLD[k].whole.through).join(",")).split(",");
  try {
    for (const key of keys) {
      const w = WORLD[key].whole;
      const was = (await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [user.id, w.seasonId])).rows[0]?.seen_through ?? 0;
      const book = (await pool.query("SELECT blocks, phase_starts FROM rulebooks WHERE season_id = $1 AND owner_kind = 'season' ORDER BY created_at DESC LIMIT 1", [w.seasonId])).rows[0];
      const means = Object.fromEntries((book.blocks.waysOut ?? []).map((x) => [x.name.toLowerCase(), x.means]));
      const starts = book.phase_starts ?? {};
      const later = (book.blocks.segments ?? []).filter((s) => s.often === "onePhase" && s.phase !== "finale" && starts[s.phase] > 1);
      const roles = new Map();
      let gone = new Map();
      try {
        for (let n = 1; n <= w.episodes; n++) {
          await markAt(w.seasonId, n);
          const [stats, every, eps] = [await Stats.seasonStats(user, w.seasonId, w.couchId, {}), await Every.everyStat(user, w.seasonId, w.couchId), await Eps.seasonEpisodes(user, w.seasonId, w.couchId)];
          const last = n === w.episodes;
          const lab = labOf({ games: [], following: true, header: { seasonId: w.seasonId, episodeCount: w.episodes, show: { name: w.name } }, seenThrough: n, latestAired: w.through, episodes: eps, play: [], upNext: null }, Date.now(), null, { book: stats, stats: stats.cast });
          const at = `Ep ${n}`;

          // Nothing from ahead.
          check(key, "nobody's exit from ahead", stats.cast.every((c) => c.out === null || c.out <= n), at);
          check(key, "no result from ahead", every.did.every(([ep]) => ep <= n) && every.left.every(([ep]) => ep <= n), at);
          check(key, "no stage from ahead", stats.turns.every((t) => t.from <= n) && (!stats.stage || stats.stage.from <= n), at);
          for (const s of later) if (starts[s.phase] > n) check(key, "no part of a stage still to come", !every.parts.some((p) => p.id === `segment:${s.id}`), `${at}: ${s.name}`);
          const outs = new Map(stats.cast.filter((c) => c.out !== null).map((c) => [c.name, c.out]));
          check(key, "whoever left stays left, that episode", [...gone].every(([name, ep]) => outs.get(name) === ep), at);
          gone = outs;

          // What somebody was.
          for (const c of stats.cast) {
            if (c.role) check(key, "a role only once they've left", c.out !== null && c.out <= n, `${at}: ${c.name}`);
            if (c.role && !roles.has(c.name)) roles.set(c.name, c.role);
          }

          // The boxes, the marks, the box score.
          for (const e of lab.seen) {
            const box = stripBox(e.number, e.out ?? null, "", lab.standouts[e.number] ?? null, (x) => lab.short[x] ?? x, { leaves: lab.leaves, title: lab.titles[e.number] });
            if (box.moment) check(key, "a box says something whole", !HALF.test(box.moment) && box.moment.length <= 16, `${at}: ${box.moment}`);
            for (const m of lab.moments[e.number] ?? []) check(key, "the box score in plain words", !/^each (point|dollar)/i.test(m.label), `${at}: ${m.label}`);
          }
          const tribes = tribesOf(lab.stillIn);
          const { marks, said } = rosterMarks(winnersOf(lab.last).map((x) => ({ label: x.label, names: x.faces.map((f) => f.name) })), tribes.map((t) => ({ name: t.name, people: t.people.map((p) => p.name) })));
          check(key, "a mark fits a face", [...marks.values()].every((m) => m.label.length <= 9), [...marks.values()].map((m) => m.label));
          check(key, "a win said in words is whole", [...said.values()].every((x) => !HALF.test(x)), [...said.values()]);

          // How it ends.
          const night = eps.episodes.find((e) => e.number === n);
          for (const o of night?.out ?? []) {
            const m = means[(o.method ?? "").toLowerCase()];
            if (last && m === "winner") check(key, "a winner is never out", !o.knocked && finishedAs(o) === "won", `${o.name}: ${o.method}`);
            if (!last && m === "finalist") check(key, "cut partway through a final, out that night", !!o.knocked, `${at}: ${o.name}`);
          }
          if (last) {
            const won = Object.values(means).includes("winner");
            const crowned = lab.winners.map((c) => c.name);
            const rows = (await pool.query("SELECT castaway_name AS name, method FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted'", [w.seasonId])).rows;
            const should = rows.filter((r) => means[r.method.toLowerCase()] === "winner" || /^sole survivor$/i.test(r.method)).map((r) => r.name);
            check(key, "everybody who won is crowned, and nobody else", crowned.sort().join() === should.sort().join(), { crowned, should });
            if (won && should.length) check(key, "everybody has a place in the final order", stats.cast.every((c) => c.place > 0), stats.cast.filter((c) => !(c.place > 0)).map((c) => c.name));
            else if (!won) check(key, "nobody has a place on a show nobody wins", stats.cast.every((c) => !c.place) && !crowned.length, crowned);
          }

          // Its reveal.
          const r = await Eps.revealSeason(user, w.seasonId, w.couchId, n);
          const began = r.night?.began ?? null;
          const turn = stats.turns.find((t) => t.stage && t.from === n);
          check(key, "a stage's slide on its night, and no other", !!began === !!turn && (!began || (began.name === turn.label && !!began.about)), { at, began: began?.name, turn: turn?.label });
          for (const b of r.night?.boards ?? []) check(key, "a night's leaders, three or so, best first", b.top.length > 0 && b.top.length <= 4 && b.top.every((x, i) => !i || x.place >= b.top[i - 1].place), `${at}: ${b.label}`);
          // Somebody who plays, and has seen it all: what each of theirs did that night, once, in plain words.
          const theirs = await Eps.revealSeason(player, w.seasonId, w.couchId, n, { replay: true });
          for (const s of theirs.slides ?? [])
            for (const x of s.lineup?.starters ?? []) {
              for (const i of x.items ?? []) check(key, "a lineup's lines in plain words", !RAW.test(i.label) && !HALF.test(i.label), `${at}: ${i.label}`);
              // (Third and last of three are two results of the show's own, and each can score.)
              const said = (x.items ?? []).map((i) => i.label);
              const twice = said.filter((l) => /^\d+(st|nd|rd|th) in /.test(l) && said.some((o) => /^(first|last|second|third) in /i.test(o) && o.replace(/^\S+ in /i, "") === l.replace(/^\S+ in /, "")));
              check(key, "where they came, said once", !twice.length, `${at}: ${x.name} ${twice.join(", ")}`);
            }
        }
        console.log(`${key}: ${w.name}, ${w.episodes} episodes${roles.size ? `, ${roles.size} roles told` : ""}`);
      } finally {
        await markAt(w.seasonId, was);
      }
    }
  } finally {
    await app.settled(500);
    await pool.end();
    await app.close();
  }
  for (const [k, ds] of bad) console.log(`FAIL  ${k} (${ds.length}): ${ds.slice(0, 3).join("; ").slice(0, 300)}`);
  console.log(`${passed} pass, ${failed} fail`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(String(e.stack ?? e).slice(0, 1200));
  process.exit(1);
});
