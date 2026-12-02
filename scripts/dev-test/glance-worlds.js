// Dev-only: every --live glance world the show-games walks and the game-type census read, rebuilt against today's clock. Each world's
// deadlines (a lineup's lock, a twist's close, a waiver run) are set from when it's built, so a day later they've passed and walks fail
// on any code. This takes each one down (its zt-gb- rows) and builds it again with the flags its walk names, the merge's draft
// included (stage-draft.js). The draft fixture (draft-fixture.js) premieres a week out and isn't rebuilt here.
//   BASE=http://localhost:3022 node scripts/dev-test/glance-worlds.js [--only=world,more,merge] [--list]
// Needs the lane's dev server (BASE) for the watcher and the merge's draft (they go through the real routes). zt-gb- rows only.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONLY = opt("only", "") ? opt("only", "").split(",") : null;
const G = ".ui-atlas/glance";
const BASE = process.env.BASE || "http://localhost:3022";

// name -> how it's built (glance-world.js flags), and what follows on the real routes.
const WORLDS = {
  world: { flags: ["--episodes=8"], after: (f) => [["scripts/dev-test/glance-world.js", "watcher", `--world=${f}`, "Casey:8"]] },
  finale: { flags: ["--state=finale"] },
  over: { flags: ["--state=over"] },
  waivers: { flags: ["--state=waivers", "--at=owed"] },
  "waivers-run": { flags: ["--state=waivers", "--at=run"] },
  stages: { flags: ["--state=stages"] },
  bots: { flags: ["--state=bots"] },
  oneep: { flags: ["--state=oneep"] },
  dials: { flags: ["--state=dials"] },
  more: { flags: ["--state=more"] },
  merge: { flags: ["--state=stages", "--episodes=4"], after: (f) => [["scripts/dev-test/stage-draft.js", `--world=${f}`]] },
};
const fileOf = (name) => `${G}/${name === "world" ? "world" : `world-${name}`}.json`;

if (args.includes("--list")) {
  for (const n of Object.keys(WORLDS)) console.log(n, fileOf(n));
  process.exit(0);
}
const run = (a) => execFileSync("node", a, { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8", env: { ...process.env, BASE } });
for (const [name, w] of Object.entries(WORLDS)) {
  if (ONLY && !ONLY.includes(name)) continue;
  const f = fileOf(name);
  let key = null;
  try {
    key = JSON.parse(fs.readFileSync(path.resolve(f), "utf8")).live?.key ?? null;
  } catch {
    key = null;
  }
  if (key) {
    run(["scripts/dev-test/glance-world.js", "down", key]);
    console.log(`[worlds] ${name}: took down zt-gb-${key}`);
  }
  const out = run(["scripts/dev-test/glance-world.js", ...w.flags, "--dress=real", "--live", `--out=${f}`]);
  const line = out.split("\n").find((l) => l.startsWith("live:")) ?? "";
  console.log(`[worlds] ${name}: ${line.replace(/ · sign in as.*/, "")}`);
  for (const a of w.after ? w.after(f) : []) run(a);
}
