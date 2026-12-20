// Dev-only, dry: what the push at a sports game of picks' final says to each player (lane 6, BACKLOG 590 (a);
// src/lib/server/sports/game-pushes.ts pushSportsFinals), on redesign-map-world.js's football week. Nothing is sent or kept: the
// sender is handed a stand-in that prints each reader's words (the push, and the bell's line behind it when held).
//
//   node scripts/dev-test/sports-push-check.js [--world=.ui-atlas/redesign-map/world.json] [--games=callBK,callLast,week]
//        [--now=<ISO>] [--send]
//
// Needs redesign-map-world.js up (its games; its stand-in ESPN, world.json's x-gys-sports, for the teams' short names) and the lane's
// database (.env.local). --now: the job's clock (default now; a final more than 12 hours before it is
// never told). Reads only, unless --send: then the real sender keeps each notice in the zt players' bells (pushed to no device while
// the lane's VAPID keys are blank), so the bell's line can be shot (sports-types-shots.js --views=bell); redesign-map-world.js down
// takes them away with the players. zt rows only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "..", "db"), "@": path.join(__dirname, "..", "..", "src") } });

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
const KEYS = arg("games", "callBK,callLast,callEJ,week").split(",");

(async () => {
  const { pushSportsFinals } = jiti("../../src/lib/server/sports/game-pushes.ts");
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
  // The world's stand-in ESPN (its teams' short names), never the real one.
  const providers = sportsProviders({ base: WORLD.headers?.["x-gys-sports"] });
  const only = KEYS.map((k) => WORLD.games[k]?.leagueId).filter(Boolean);
  const names = new Map((await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_%'`)).rows.map((r) => [r.id, r.username]));
  const send = async (_pool, userIds, type, message) => {
    for (const id of userIds) {
      const w = await message({ userId: id, ui: "new", tz: null, chat: "all" });
      if (!w) continue;
      const pushed = w.pushSafe && w.safe ? w.safe : w;
      console.log(`${names.get(id) ?? id} [${type}] push: ${pushed.title} · ${pushed.body}${w.pushSafe ? `\n    bell once shown: ${w.title} · ${w.body}` : ""}   (${w.key})`);
    }
    return { sent: 0, removed: 0, kept: userIds.length };
  };
  const now = arg("now", "") ? new Date(arg("now", "")) : new Date();
  const out = await pushSportsFinals({ now, only, providers, ...(process.argv.includes("--send") ? {} : { send }) });
  console.log(`games told: ${out.games}, notices: ${out.told}`);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
