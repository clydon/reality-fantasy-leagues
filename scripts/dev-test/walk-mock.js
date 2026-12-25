// Dev-only: walks a design's interactive mock as a person would, before anything is built (docs/HUMAN-WALKTHROUGH-DESIGN.md, step 5 on
// a prototype): each scenario opens a frame of a standalone HTML mock (?f=<id>, the story-mock.js contract), plays taps, Back and
// mistakes, writes the expectation before each step and checks what the page shows. Same notes as walkthrough.js: a table a
// scenario in <out>/walk.md, a shot a step. Not pass/fail: it writes down surprises and carries on.
//
// Run:   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/create-a-game/index.html --walk=scripts/dev-test/walks/create-a-game.js
//        [--out=<dir>] [--only=<scenario ids>] [--width=390]
// A walk file exports [{ id, title, why, frame, steps: [{ you, expect, do: async (p) => {}, check: async (p) => bool }] }].
// Needs Playwright's Chromium (browser.js); touches no database, no account, no server.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");
const { open } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const FILE = path.resolve(opt("file", ""));
const WALK = path.resolve(opt("walk", ""));
const OUT = path.resolve(opt("out", path.join(os.tmpdir(), "walk-mock")));
const ONLY = opt("only", "") ? opt("only", "").split(",") : null;
const W = Number(opt("width", 390));
if (!fs.existsSync(FILE)) throw new Error(`no mock at ${FILE}`);
if (!fs.existsSync(WALK)) throw new Error(`no walk at ${WALK}`);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const scenarios = require(WALK).filter((s) => !ONLY || ONLY.includes(s.id));
  const b = await open({ width: W, height: 844, motion: "reduce" });
  const p = b.page;
  const results = [];
  let shot = 0;
  for (const sc of scenarios) {
    console.log(`\n== ${sc.id}: ${sc.title}`);
    const r = { ...sc, steps: [] };
    results.push(r);
    await p.goto(`${pathToFileURL(FILE).href}?f=${encodeURIComponent(sc.frame)}`, { waitUntil: "load" });
    await p.waitForTimeout(400);
    for (const st of sc.steps) {
      let verdict = "look";
      let err = null;
      try {
        await st.do(p);
        await p.waitForTimeout(st.wait ?? 350);
      } catch (e) {
        err = e.message.split("\n")[0];
        verdict = "couldn't";
      }
      if (!err && st.check) {
        try {
          verdict = (await st.check(p)) ? "as expected" : "NOT as expected";
        } catch (e) {
          verdict = `couldn't check (${e.message.split("\n")[0]})`;
        }
      }
      const file = `${String(++shot).padStart(3, "0")}-${sc.id}.png`;
      await p.screenshot({ path: path.join(OUT, file) });
      const sees = ((await p.locator("#app").textContent()) ?? "").replace(/\s+/g, " ").slice(0, 160);
      r.steps.push({ you: st.you, expect: st.expect, verdict, err, file, sees });
      console.log(`  ${verdict.padEnd(16)} ${st.you}${err ? `  (${err})` : ""}`);
    }
  }
  const md = [`# Mock walk at ${W} px (${new Date().toISOString().slice(0, 16).replace("T", " ")})`, "", `The mock: ${path.relative(process.cwd(), FILE)}`];
  for (const r of results) {
    md.push("", `## ${r.id}: ${r.title}`, "", r.why, "", "| # | You do | You'd expect | Verdict | Shot |", "|---|---|---|---|---|");
    r.steps.forEach((s, i) => md.push(`| ${i + 1} | ${s.you} | ${s.expect} | ${s.verdict}${s.err ? `: ${s.err}` : ""} | ${s.file} |`));
  }
  fs.writeFileSync(path.join(OUT, "walk.md"), md.join("\n") + "\n");
  fs.writeFileSync(path.join(OUT, "walk.json"), JSON.stringify(results.map(({ steps, id, title, why }) => ({ id, title, why, steps })), null, 1));
  const n = results.flatMap((r) => r.steps);
  console.log(`\n${n.length} steps: ${n.filter((s) => s.verdict === "as expected").length} as expected, ${n.filter((s) => s.verdict === "NOT as expected").length} not, ${n.filter((s) => s.verdict.startsWith("couldn")).length} couldn't · ${path.join(OUT, "walk.md")}`);
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
