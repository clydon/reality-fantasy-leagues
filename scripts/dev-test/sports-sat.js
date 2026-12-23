// Dev-only: a finished game in a world, told who never got into it, as ESPN's list says it of a real one (lane 6 part 63: a question about a
// player who never played is called off for everyone). Everyone the kept final has a line or a row for got in, but the ones named here,
// whose lines go too; `--clear` takes it back (nobody says who played, as a final kept before part 63).
//
// Needs redesign-map-world.js up with the game over (--phase=over); its Bills at Chiefs is 96281, Eagles at Jets 96250. The local database
// and that stand-in's games only (their teams' made-up leaders: 930791 Allen, 930892 Hunt, ...).
//   node scripts/dev-test/sports-sat.js --event=96281 --sat=930892[,...]    who sat, by the provider's id
//   node scripts/dev-test/sports-sat.js --event=96281 --clear
//   node scripts/dev-test/sports-sat.js --event=96281                      who has a line there
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("sports-sat runs against a local database only");
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=");
const EVENT = arg("event");
if (!/^96\d{3}$/.test(EVENT)) throw new Error("--event= one of the stand-in's games (96281)");

(async () => {
  const db = new Pool({ connectionString: DB });
  try {
    const { rows } = await db.query("SELECT league, lines, people, shape FROM sports_events WHERE event_id = $1 AND final AND lines IS NOT NULL", [EVENT]);
    if (!rows.length) throw new Error("That game has no kept final here");
    const { league, lines, people, shape } = rows[0];
    const sat = arg("sat").split(",").filter(Boolean);
    const next = { kind: "team", ...(shape ?? {}) };
    delete next.played;
    if (sat.length) {
      next.played = [...new Set([...Object.keys(people), ...Object.keys(lines)])].filter((id) => !sat.includes(id));
      for (const id of sat) {
        delete lines[id];
        delete people[id];
      }
    } else if (!process.argv.includes("--clear")) {
      for (const [id, l] of Object.entries(lines)) console.log(id, JSON.stringify(l));
      return;
    }
    await db.query("UPDATE sports_events SET shape = $3::jsonb, lines = $4::jsonb, people = $5::jsonb, lines_at = now(), updated_at = now() WHERE event_id = $1 AND league = $2", [EVENT, league, JSON.stringify(next), JSON.stringify(lines), JSON.stringify(people)]);
    console.log(sat.length ? `${EVENT}: ${sat.join(", ")} never got in` : `${EVENT}: nobody says who played`);
  } finally {
    await db.end();
  }
})();
