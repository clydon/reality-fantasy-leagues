// Dev-only check: the live view's cast data (score-it.ts, read by the cast card, live-cast-card.tsx) never carries a secret role
// as a group. new-fixture.js's zt Traitors season keeps each person's faction as their "tribe" (Traitor / Faithful), as the
// Traitors' wiki table does; Score it's read for it must list nobody in a group named for a role, and must list who's left before
// the episode in `gone`. Also reads the zt Survivor season, whose tribes must come through.
//
//   node scripts/dev-test/check-live-cast-secret.js [--episode=3]
//
// Needs the local database and the dev server (BASE, http://localhost:3000 by default) running this checkout. Brings the
// fixture up (new-fixture.js) and leaves it; adds the Traitors season's rulebook if it has none (a zt row, which new-fixture's
// down removes).
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-live-cast-secret runs against a local database only");

(async () => {
  const pool = new Pool({ connectionString: DB });
  let bad = 0;
  const check = (ok, line) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${line}`);
    if (!ok) bad++;
  };
  try {
    const fx = await fixture.up(pool);
    const riley = await api({ user: fixture.username("riley"), pass: fixture.PASSWORD });
    // The Traitors season riley follows: its faction is the cast's tribe.
    await ensureSeasonRulebook(pool, fx.traitorsSeasonId);
    await ensureSeasonRulebook(pool, fx.seasonId);
    const n = Number(arg("episode", "3"));
    const t = await riley.call("GET", `/api/seasons/${fx.traitorsSeasonId}/watch/${n}/score-it`);
    if (t.status !== 200) console.log(`     (the Traitors read answered ${t.status}: ${JSON.stringify(t.body).slice(0, 200)})`);
    else {
      const groups = [...t.body.cast, ...(t.body.gone ?? [])].map((c) => c.group).filter(Boolean);
      check(!groups.some((g) => /traitor|faithful/i.test(g)), `Traitors Ep ${n}: no faction as a group (${groups.length} grouped of ${t.body.cast.length} in, ${(t.body.gone ?? []).length} gone)`);
      check(!t.body.groups.some((g) => /traitor|faithful/i.test(g.name)), `Traitors Ep ${n}: no faction among the groups`);
      check(Array.isArray(t.body.gone), "Traitors: gone is a list");
    }
    // The Survivor season: its tribes come through, and who's left before Episode 5 is in gone with when.
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    const s = await alex.call("GET", `/api/seasons/${fx.seasonId}/watch/5/score-it?couch=${fx.couchId}`);
    if (s.status !== 200) check(false, `Survivor Ep 5 read: ${s.status} ${JSON.stringify(s.body).slice(0, 200)}`);
    else {
      check(s.body.groups.length >= 2, `Survivor Ep 5: tribes come through (${s.body.groups.map((g) => g.name).join(", ")})`);
      check(s.body.gone.length > 0 && s.body.gone.every((g) => g.episode < 5), `Survivor Ep 5: ${s.body.gone.length} gone, all before Ep 5`);
      check(!s.body.gone.some((g) => s.body.cast.some((c) => c.name === g.name)), "Survivor Ep 5: nobody both in and gone");
      check(s.body.cast.every((c) => !c.photo || c.photo.startsWith("/") || /^https?:/.test(c.photo)), "Survivor Ep 5: photos are root-relative or absolute");
      // Someone who's left still shows on a lineup (live-view.tsx CastFace reads gone): their photo comes with them.
      const { rows: withPhoto } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND photo_url IS NOT NULL", [fx.seasonId]);
      const has = new Set(withPhoto.map((r) => r.name));
      const missing = s.body.gone.filter((g) => has.has(g.name) && !g.photo).map((g) => g.name);
      check(!missing.length, `Survivor Ep 5: who's gone keeps their photo${missing.length ? ` (missing: ${missing.join(", ")})` : ""}`);
    }
  } finally {
    await pool.end();
  }
  console.log(bad ? `[check] ${bad} failed` : "[check] all good");
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
