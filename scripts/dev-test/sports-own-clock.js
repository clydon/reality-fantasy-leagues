// Dev-only: puts a zt person's own clock on a world's game behind live, as the watch along keeps it (the app's own route, POST
// /api/sports/places), or takes it away. For any world with an events map (redesign-map-world.js, sports-cats-world.js); a real game's
// is place-direct-url.js --running.
//
//   node scripts/dev-test/sports-own-clock.js --who=alex --event=EJ --behind=20     20 minutes behind live, running
//        [--words="Q1 9:30"]   where that is, as the watch along would have kept it
//   node scripts/dev-test/sports-own-clock.js --who=alex --event=EJ --clear         live again (nothing kept)
//        [--world=.ui-atlas/redesign-map/world.json] [--league=football/zt-scf] [--taped]   as if live (POST /api/sports/recordings)
//        [--paused=90]   the clock paused, left that many minutes ago (lane 6 part 64: it holds its own game and no other)
//   --who=season:ann   a person of a world's own game (sports-cats-world.js, whose people are the game's: `games.<key>.users`)
//
// Needs the world up and the app at BASE; zt people only. The world's `down` takes the rows with its people.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { api } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const has = (k) => process.argv.includes(`--${k}`);
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
const league = arg("league", "football/zt-scf");

(async () => {
  const [key, name] = arg("who", "alex").includes(":") ? arg("who", "").split(":") : [null, arg("who", "alex")];
  const who = name;
  const game = String(W.events?.[arg("event", "EJ")] ?? arg("event", ""));
  const me = await api({ user: key ? W.games[key].users[who] : `zt_nd_${who}`, pass: "zt-pass-12345" });
  if (has("taped")) {
    const r = await me.call("POST", "/api/sports/recordings", { game, league, on: !has("clear") });
    return console.log(who, "as if live:", r.status);
  }
  const running = !arg("paused", "");
  const wall = Date.now() - Number(arg("paused", "0")) * 60_000;
  const at = wall - Number(arg("behind", "20")) * 60_000;
  const r = await me.call(
    "POST",
    "/api/sports/places",
    has("clear") ? { game, league, place: null } : { game, league, place: { wall, moment: at, words: arg("words", "") || null, mode: "synced", running }, clock: { mode: "synced", at, wall, running } }
  );
  console.log(who, has("clear") ? "live again:" : `${arg("behind", "20")} minutes behind on ${game}:`, r.status);
})().catch((e) => (console.error(e.message), process.exit(1)));
