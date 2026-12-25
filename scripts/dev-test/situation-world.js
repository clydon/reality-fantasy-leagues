// Dev-only world: one of the explorer's situations (tools/gameplay-bench/explorer/situations.cjs; docs/GAME-PAGE-SITUATIONS.md) as rows in
// the local database, for any check or look that has a server of its own (page-here.js, npm run dev). story-situations.js does it
// through the Atlas; this needs neither the Atlas nor a browser. The one way to a sport's game in a week of waivers with a real-size
// pool (nfl-waivers-open).
//
//   node scripts/dev-test/situation-world.js list
//   node scripts/dev-test/situation-world.js up <situation> [--out=<file.json>] [--dress=real]    what it made, also printed:
//                                                                       { key, seasonId, couchId, leagues, users: { ann: <username> }, password }
//   node scripts/dev-test/situation-world.js down <key>
//   const W = require("./situation-world"); const w = await W.up("nfl-waivers-open"); ... await W.down(w.key);
//
// Its rows are the bench's (zt-gb-<key>); a local database only (live-db.cjs refuses any other).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..");
const Situations = require(path.join(root, "tools/gameplay-bench/explorer/situations.cjs"));
const Runtime = require(path.join(root, "tools/gameplay-bench/explorer/runtime.cjs"));
const Live = require(path.join(root, "tools/gameplay-bench/live-db.cjs"));

/** `dress`: "real" puts a real season's or league's people in it, where a recording exists (never for the repo). */
async function up(id, { dress = null } = {}) {
  const { input, steps } = Situations.build(id, { dress });
  const s = Runtime.open(input);
  try {
    for (const step of steps) {
      const r = s.apply(step);
      if (r.status !== "accepted") throw new Error(`${id}: a step was refused: ${r.message ?? JSON.stringify(r).slice(0, 200)}`);
    }
    const snap = s.snapshot(), doc = s.export().input, shift = Date.now() - Date.parse(snap.clock);
    const ids = await Live.up(snap, doc);
    await Live.sync(ids, snap, doc, shift);
    await Live.seedSocial(ids, snap, doc, shift);
    return {
      situation: id, key: ids.key, seasonId: Object.values(ids.seasons)[0].id, couchId: ids.couchId, leagues: ids.leagues,
      users: Object.fromEntries(Object.entries(ids.users).map(([k, v]) => [k, v.username])), password: Live.PASSWORD,
    };
  } finally {
    s.dispose();
  }
}
const down = (key) => Live.down(key);

module.exports = { up, down, close: () => Live.close?.() };

if (require.main === module) {
  const [cmd, what, ...rest] = process.argv.slice(2);
  const out = (rest.find((a) => a.startsWith("--out=")) || "").slice(6);
  (async () => {
    if (cmd === "list") for (const s of Situations.list()) console.log(`${s.id.padEnd(24)} ${s.label}`);
    else if (cmd === "up" && what) {
      const w = await up(what, { dress: rest.includes("--dress=real") ? "real" : null });
      if (out) (fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }), fs.writeFileSync(out, JSON.stringify(w, null, 2)));
      console.log(JSON.stringify(w));
    } else if (cmd === "down" && what) (await down(what), console.log(`removed zt-gb-${what}`));
    else throw new Error("usage: situation-world.js list | up <situation> [--out=<file>] [--dress=real] | down <key>");
  })()
    .catch((e) => (console.error(e.message), (process.exitCode = 1)))
    .finally(() => Live.close?.());
}
