// Dev-only: each of your games' words at a glance as the couch hub reads them (/api/couches/<id>/hub: life, chip, fact, line), for one
// zt person on game-types-world.js's couch, so a step on Home's plate (lane 7 part 3) or the Games row reads every game's G line
// without a browser. Reads only.
//   BASE=http://localhost:3027 node scripts/dev-test/hub-glance.js [--who=alex] [--world=.ui-atlas/game-types/world.json]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { api } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
const WHO = arg("who", "alex");

(async () => {
  const pre = WORLD.state === "draft" ? "zt_dr_" : "zt_nd_";
  const me = await api({ user: pre + WHO, pass: "zt-pass-12345" });
  const couchId = WORLD.state === "draft" ? WORLD.draft.couchId : WORLD.couchId;
  const { status, body } = await me.call("GET", `/api/couches/${couchId}/hub`);
  if (status !== 200) throw new Error(`hub ${status}`);
  for (const g of body.games) console.log([g.name, g.life, g.chip ?? "-", g.fact ?? "-", g.line ?? ""].join(" | "));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
