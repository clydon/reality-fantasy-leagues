// Dev-only: is no answer a habit in "What happens next?", and is a guess worth about the same whichever question it's on? (docs/PLAN-story-games.md, "Points, and no habit"; src/lib/game/story-shapes.ts).
// Every episode but the last of every season that's over in a local database: the five it asks, held against what our results say happened.
//
//   node scripts/dev-test/story-even.js --copy=<a local copy of the database> [--only=<slug>] [--read=40]
//
//   (nothing)   by shape: how often always tapping the first choice, and always the second, is right on the two-way ones; what somebody guessing blind gets a question; and by show
//   --read=N    N questions, a few to a season, with no names but a team's letter
//
// Numbers only: a season's results are spoilers. No server, no bot, nothing written.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (opt("copy")) Object.assign(url, { hostname: "localhost", port: "5442", pathname: `/${opt("copy")}` });
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("A database on this PC only");
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "OPENAI_KEY", "XAI_API_KEY"]) process.env[k] = "";
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const pc = (a, b) => `${Math.round((100 * a) / (b || 1))}%`;

(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { pastThrough } = jiti("../../src/lib/server/story-past.ts");
  const { recordNight } = jiti("../../src/lib/server/story-record.ts");
  const { fiveOf, rightOf } = jiti("../../src/lib/game/story-shapes.ts");
  const { rows } = await pool.query(
    `SELECT ss.id, s.slug, ss.season_number AS n, (SELECT max(episode_number)::int FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted') AS last
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.status = 'completed' AND s.kind <> 'sport' ${opt("only") ? "AND s.slug = $1" : ""} ORDER BY s.slug, ss.season_number`,
    opt("only") ? [opt("only")] : []
  );
  const all = [], read = [], nights = [];
  let open = 0;
  const yesNo = { results: 0, nudge: 0 };
  for (const r of rows)
    for (let n = 1; n < (r.last ?? 0); n++) {
      const past = await pastThrough(r.id, n - 1);
      if (past.story) continue;
      const night = await recordNight(r.id, n);
      if (!night.did && !night.out) continue;
      const five = fiveOf(past, n);
      nights.push({ show: r.slug, season: r.id, n, five });
      for (const q of five) {
        const says = rightOf(q, night);
        const keys = (q.options ?? [{ key: "yes" }, { key: "no" }]).map((o) => o.key);
        if (q.shape === "any") yesNo[q.about ? "results" : "nudge"]++;
        if (!says) open++;
        else all.push({ show: r.slug, season: r.id, shape: q.shape, first: says.right.includes(keys[0]), second: says.right.includes(keys[1]), of: keys.length, hit: says.right.length / keys.length, none: !says.right.length, points: q.points, at: keys.indexOf(says.right[0]) });
      }
      if (opt("read")) read.push({ show: r.slug, five });
    }
  console.log(`${rows.length} seasons, ${nights.length} episodes, ${nights.reduce((n, x) => n + x.five.length, 0)} questions; ${open} left for people to settle (${pc(open, all.length + open)})`);
  const with_ = nights.filter((x) => x.five.some((q) => q.shape === "any" && !q.about)).length;
  console.log(`yes or no: ${yesNo.results} from the results, never more than ${Math.max(0, ...nights.map((x) => x.five.filter((q) => q.shape === "any" && q.about).length))} an episode; ${yesNo.nudge} off the list for any show, in ${with_} of ${nights.length} episodes (nothing we keep says how those come out)`);
  const two = (xs) => xs.filter((x) => x.of === 2);
  const side = (xs, k) => pc(xs.filter((x) => x[k]).length, xs.length);
  const blind = (xs) => (xs.reduce((n, x) => n + x.hit * x.points, 0) / (xs.length || 1)).toFixed(2);
  console.log("\nshape    questions  choices  points           always the first / the second (two-way)   nobody right   a blind guess gets");
  for (const s of ["team", "sort", "who", "few", "many", "any"]) {
    const xs = all.filter((x) => x.shape === s);
    if (!xs.length) continue;
    const p = new Map();
    for (const x of xs) p.set(x.points, (p.get(x.points) ?? 0) + 1);
    const t = two(xs);
    console.log(`${s.padEnd(8)} ${String(xs.length).padStart(8)}  ${(xs.reduce((n, x) => n + x.of, 0) / xs.length).toFixed(1).padStart(7)}  ${[...p].sort((a, b) => a[0] - b[0]).map(([k, n]) => `${k}: ${pc(n, xs.length)}`).join(" ").padEnd(30)} ${t.length ? `${side(t, "first")} / ${side(t, "second")} of ${t.length}` : "-"}`.padEnd(88), `${pc(xs.filter((x) => x.none).length, xs.length)}`.padEnd(14), blind(xs));
  }
  const t = two(all);
  console.log(`every two-way one: always the first ${side(t, "first")}, always the second ${side(t, "second")}, of ${t.length}`);
  const many = all.filter((x) => x.shape === "many");
  if (many.length) console.log(`how many: always the first of its three ${pc(many.filter((x) => x.at === 0).length, many.length)}, the second ${pc(many.filter((x) => x.at === 1).length, many.length)}, the third ${pc(many.filter((x) => x.at === 2).length, many.length)}`);
  console.log("\nby show (two-way ones: the first / the second; a blind guess, all shapes)");
  for (const s of [...new Set(all.map((x) => x.show))]) {
    const xs = all.filter((x) => x.show === s), y = two(xs);
    console.log(` ${s.padEnd(38)} ${String(y.length).padStart(5)}  ${side(y, "first").padStart(4)} / ${side(y, "second").padStart(4)}   ${blind(xs)}   shapes ${["team", "sort", "who", "few", "many", "any"].map((k) => `${k} ${pc(xs.filter((x) => x.shape === k).length, xs.length)}`).join(", ")}`);
  }
  if (opt("read")) {
    const shows = [...new Set(read.map((x) => x.show))];
    let left = Number(opt("read"));
    for (let i = 0; left > 0 && i < 6; i++)
      for (const s of shows) {
        if (left <= 0) break;
        const xs = read.filter((x) => x.show === s);
        const x = xs[Math.floor(((i * 7 + 3) * xs.length) / 11) % xs.length];
        left -= x.five.length;
        console.log(`\n${x.five.map((q) => `  ${q.question}  [${q.shape === "who" || q.shape === "few" ? `${q.options.length} faces` : (q.options ?? [{ label: "Yes" }, { label: "No" }]).map((o, k) => (o.team ? `team ${"ABCDEF"[k]}` : o.label)).join(" | ")}]  ${q.points}`).join("\n")}`);
      }
  }
  await pool.end();
})().catch((e) => { console.error(e); process.exitCode = 1; });
