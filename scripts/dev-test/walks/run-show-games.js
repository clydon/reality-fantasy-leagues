// Every show-games app walk (slices 1-6 of docs/design-round/show-games-build.md), each scenario signed in as the person it is written
// for, in the world it reads. The worlds must already be in the local database (each walk's header says how to make them):
//   node scripts/dev-test/walks/run-show-games.js --base=http://localhost:3022 [--only=glance,lifecycle,dials,more] [--with-nudge]
// Read only, except the nudge (it sends Jordan a real nudge on the zt world): left out unless --with-nudge, which first runs
// nudge-reset.js. Prints each run's tally line and ends with the total; exits 1 if any step was not as expected.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const BASE = opt("base", process.env.BASE || "http://localhost:3022");
const ONLY = opt("only", "") ? opt("only", "").split(",") : null;
const NUDGE = args.includes("--with-nudge");
const G = ".ui-atlas/glance";

const users = (file) => {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(file), "utf8")).live.users;
  } catch {
    return null;
  }
};

// [walk, world file, person, scenarios]
const RUNS = [
  ["glance", `${G}/world.json`, "conor", "league,league-outlast,league-objectives,league-week,league-bingo,league-pool,league-stats,league-cut,board,moves,card-edit,mistap"],
  ["glance", `${G}/world.json`, "sam", "behind-board,behind"],
  ["glance", `${G}/world.json`, "casey", "watch-board,watch-games"],
  ...(NUDGE ? [["glance", `${G}/world.json`, "conor", "nudge"]] : []),
  ["lifecycle", `${G}/world-draft-fixture.json`, "alex", "draft-snake,draft-blind"],
  ["lifecycle", `${G}/world-draft-fixture.json`, "riley", "draft-wait"],
  ["lifecycle", `${G}/world-finale.json`, "conor", "finale"],
  ["lifecycle", `${G}/world-over.json`, "conor", "final"],
  ["lifecycle", `${G}/world-over.json`, "morgan", "final-behind"],
  ["lifecycle", `${G}/world-waivers.json`, "conor", "waivers"],
  ["lifecycle", `${G}/world-waivers-run.json`, "conor", "waivers-run"],
  ["dials", `${G}/world-stages.json`, "conor", "stages"],
  ["dials", `${G}/world-bots.json`, "conor", "bots,beat"],
  ["dials", `${G}/world-oneep.json`, "conor", "one-episode,one-episode-done"],
  ["dials", `${G}/world-dials.json`, "conor", "dials,stakes"],
  ["dials", `${G}/world-dials.json`, "alex", "twist"],
  ["dials", `${G}/world-merge.json`, "conor", "merge-draft"],
  ["more", `${G}/world-more.json`, "conor", "slot,role-hidden,parlay,legs,twist-sealed,beat-won"],
  ["more", `${G}/world-more.json`, "riley", "role"],
  ["more", `${G}/world-more.json`, "jordan", "twist-mine"],
];

let ok = 0, bad = 0;
if (NUDGE) execFileSync("node", ["scripts/dev-test/nudge-reset.js", `--world=${G}/world.json`], { stdio: "inherit" });
for (const [walk, world, who, only] of RUNS) {
  if (ONLY && !ONLY.includes(walk)) continue;
  const u = users(world)?.[who];
  if (!u) {
    console.log(`SKIP ${walk} ${only}: no ${who} in ${world}`);
    continue;
  }
  let out = "";
  try {
    out = execFileSync("node", ["scripts/dev-test/walk-app.js", `--walk=scripts/dev-test/walks/${walk}-app.js`, `--base=${BASE}`, `--user=${u}`, "--pass=zt-pass-12345", `--only=${only}`], { encoding: "utf8", maxBuffer: 1 << 26 });
  } catch (e) {
    out = `${e.stdout ?? ""}${e.stderr ?? ""}`;
  }
  const line = out.trim().split("\n").filter((l) => /steps:/.test(l)).pop() ?? "no tally";
  const m = /(\d+) as expected, (\d+) not, (\d+) couldn't/.exec(line);
  if (m) { ok += +m[1]; bad += +m[2] + +m[3]; } else bad++;
  for (const l of out.split("\n").filter((l) => /NOT as expected|couldn't/.test(l) && !/steps:/.test(l))) console.log(`   ${l.trim()}`);
  console.log(`${walk} as ${who} (${only}): ${line.replace(/ · .*$/, "")}`);
}
console.log(`\nAll: ${ok} as expected, ${bad} not`);
process.exit(bad ? 1 : 0);
