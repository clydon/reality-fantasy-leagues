// Dev-only test bank: the server's own stats tables for the glance mock (docs/PLAN-player-stats.md's "One table part"), so a
// stats-table design round draws exactly what the app's read returns: the show's chips and columns, each castaway's counts, over
// any span of episodes. It needs the world written to the local database and the app running (as glance-before.js does):
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
//   BASE=http://localhost:3013 node scripts/dev-test/glance-stats-data.js --world=.ui-atlas/glance/world.json
//        [--out=.impeccable/mocks/glance/stats.js] [--who=conor,sam]
// For each person named (their zt-gb- sign-in) it reads GET /api/seasons/<id>/stats?couch=<couch>&from=<a>&to=<b> for every span
// a range's two thumbs can make up to their own mark (1 <= a <= b <= mark: the presets and any custom range), and writes
// window.STATS = { <who>: { seen, spans: { "<a>-<b>": table } } } (table: the read's `table`, its chips, columns and rows).
// Reads only; writes the one file named (the mock's folder is ignored by git). Made-up first names only, as the world has.
process.env.BASE = process.env.BASE || "http://localhost:3000";
const fs = require("fs");
const path = require("path");
const { api } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WORLD = opt("world", ".ui-atlas/glance/world.json");
const OUT = opt("out", ".impeccable/mocks/glance/stats.js");
const WHO = opt("who", "conor,sam").split(",");

const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
if (!w.live) throw new Error("this world isn't in the database: run glance-world.js with --live first");

(async () => {
  const out = {};
  for (const who of WHO) {
    const user = w.live.users[who];
    if (!user) { console.log(`SKIP ${who}: not in this world`); continue; }
    const a = await api({ user, pass: "zt-pass-12345" });
    const base = `/api/seasons/${w.live.seasonId}/stats?couch=${w.live.couchId}`;
    const whole = await a.call("GET", base);
    if (whole.status !== 200) throw new Error(`${who}: the stats read answered ${whole.status}`);
    const seen = whole.body.through;
    const spans = {};
    // Every range two thumbs can make, never past the mark: the presets (season, last 1, 3, 5) and any custom one.
    for (let from = 1; from <= seen; from++)
      for (let to = from; to <= seen; to++) {
        const r = await a.call("GET", `${base}&from=${from}&to=${to}`);
        if (r.status !== 200) throw new Error(`${who} ${from}-${to}: ${r.status}`);
        spans[`${from}-${to}`] = r.body.table;
      }
    out[who] = { seen, spans };
    console.log(`${who}: through Ep ${seen}, ${Object.keys(spans).length} spans, ${whole.body.table.chips.length} chips`);
  }
  fs.writeFileSync(OUT, "window.STATS = " + JSON.stringify(out) + ";\n");
  console.log("wrote", OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + " KB");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
