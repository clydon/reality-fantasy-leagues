// Dev-only: what the hourly reminder job would push to Jo at each of forgetful-world.js's moments, with three games and with ten: the words and where a tap
// lands (docs/PLAN-games-due.md). No server and nothing sent: the job runs in this process with its last step caught (forgetful-walk.js pushes).
//   node scripts/dev-test/forgetful-pushes.js [--reminders=<another commit's db/reminders.js, put in db/>]
const { Pool } = require("pg");
const World = require("./forgetful-world");
const { pushes } = require("./forgetful-walk");

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const quiet = console.log;
  for (const games of [3, 10])
    for (const moment of Object.keys(World.MOMENTS)) {
      console.log = () => {};
      const w = await World.up(pool, moment, { games });
      const said = await pushes(pool, w);
      console.log = quiet;
      quiet(`${moment}, ${games} games: ${said.map((x) => `\n   ${x.title}\n   ${x.body}\n   -> ${x.next.replace(/[0-9a-f-]{36}/g, "…")}`).join("") || "nothing"}`);
    }
  await pool.end();
  process.exit();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
