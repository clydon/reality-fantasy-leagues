/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: every kind of game, played over the seasons of a world that's up (hub-round-world.js) as they really went, by its own couch
// (tools/gameplay-bench/preview/what-if.cjs), a file each for the Play lab (.ui-atlas/play/runs/<season>-<game>.json, ignored: real casts).
//
//   node --env-file=.env.local scripts/dev-test/what-if.js [--seasons=survivor,traitors] [--only=guillotine,market] [--who=alex]
//        [--people=alex,jordan,casey] [--seed=51] [--dump] [--as=twelve]
//
// --as: a suffix on the files, for another couch than the world's own (--people=alex, or twelve names: whoever isn't in the world wears
// the face their name gives them). --dump: the season as the runner takes it, for what-if-phone.js. Reads the season through the app's own reader, so its mark is how far --who has seen; the clock is the world's
// (.ui-atlas/ti/clock.json). Local database only; writes files and no rows. Prints what each game came to and how long it took.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
process.env.GYS_CLOCK_FILE = path.join(".ui-atlas", "ti", "clock.json");
require("./fake-clock.cjs");
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(ROOT, "db"), "@": path.join(ROOT, "src"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const W = require("../../tools/gameplay-bench/preview/what-if.cjs");
const G = require("../../src/lib/game/start-gallery/index.js");

(async () => {
  const world = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
  const { previewSeason } = jiti(path.join(ROOT, "src/lib/server/preview-definition.ts"));
  const { pool } = jiti(path.join(ROOT, "src/lib/server/db.ts"));
  const who = arg("who", "alex");
  const names = arg("people", "alex,jordan,casey").split(",");
  const as = arg("as", "") && `-${arg("as", "")}`;
  const only = arg("only", "").split(",").filter(Boolean);
  const people = [who, ...names.filter((x) => x !== who)].map((x) => ({ id: x, name: x[0].toUpperCase() + x.slice(1) }));
  const dir = path.join(".ui-atlas", "play", "runs");
  fs.mkdirSync(dir, { recursive: true });
  for (const key of arg("seasons", "survivor").split(",")) {
    const season = await previewSeason({ id: world.users[who], name: who, role: "user" }, world.seasons[key], world.couchId);
    // The season's own rulebook, as the server puts it on a game (the preview's reader doesn't send it yet).
    const { rows: [rb] } = await pool.query("SELECT r.compiled AS data, r.reader FROM show_seasons s JOIN rulebooks r ON r.id = s.rulebook_id WHERE s.id = $1", [world.seasons[key]]);
    if (rb?.data && !/^survivor$/.test(season.format)) season.rulebook = rb;
    console.log(`${key}: ${season.label}, ${season.cast.length} cast, ${season.real.length} results through Episode ${season.mark}`);
    if (process.argv.includes("--dump")) {
      fs.mkdirSync(path.join(".ui-atlas", "play", "phone"), { recursive: true });
      fs.writeFileSync(path.join(".ui-atlas", "play", "phone", `${key}.json`), JSON.stringify(season));
    }
    const file = path.join(dir, `index-${key}.json`), index = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    for (const b of G.galleryFor(season.page)) {
      if (only.length && !only.includes(b.id)) continue;
      const o = { base: b.id, people, seed: Number(arg("seed", 51)), merge: Number(arg("merge", 0)) || undefined, userOf: (id) => world.users[id] ?? id, leagueId: `what-if-${b.id}` };
      const g = b.state === "plays" || /is the couch's word/.test(b.why || "") ? W.play(season, o) : { ok: false, base: b.id, name: b.name, why: b.why || b.state };
      if (g.ok) fs.writeFileSync(path.join(dir, `${key}-${b.id}${as}.json`), JSON.stringify({ key: `${key}-${b.id}${as}`, label: season.label, seasonId: world.seasons[key], ...g }));
      if (!as) index[b.id] = { name: G.baseById(b.id)?.name ?? b.id, plain: G.baseById(b.id)?.plain ?? null, ok: g.ok, why: g.ok ? null : g.why, ms: g.ms ?? null };
      const last = g.ok ? g.weeks.at(-1) : null;
      const said = g.ok ? `${String(g.ms).padStart(5)} ms${g.ended ? ` over at ${g.ended}` : ""}  ${last.table.map((r) => `${r.name} ${r.total}${r.out ? " out" : ""}`).join(", ")}` : `no: ${g.why}`;
      console.log(`  ${b.id.padEnd(12)} ${said}`);
    }
    fs.writeFileSync(file, JSON.stringify(index, null, 1));
  }
  process.exit(0);
})().catch((e) => (console.error(e), process.exit(1)));
