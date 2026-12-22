// Fetches one NFL day's finished games for the mid-game calls' proof (midgame-proof.js): each game's ESPN summary as the app reads it, once,
// kept in .ui-atlas/midgame/games/<event>.json (ignored; one ask a game, never again once kept). Nothing here touches a database.
//   node scripts/dev-test/midgame-games.js [--day=20261220] [--events=401873139,...]
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const HOST = "https://site.web.api.espn.com/apis/site/v2/sports/football/nfl";
const DIR = path.join(__dirname, "../../.ui-atlas/midgame/games");
const UA = { "User-Agent": "GameYourShow/1.0" };
const get = async (u) => {
  const r = await fetch(u, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r.json();
};
(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  let ids = arg("events", "").split(",").filter(Boolean);
  if (!ids.length) {
    const board = await get(`${HOST}/scoreboard?dates=${arg("day", "20261220")}`);
    ids = board.events.filter((e) => e.status?.type?.completed).map((e) => String(e.id));
  }
  for (const id of ids) {
    const f = path.join(DIR, `${id}.json`);
    if (fs.existsSync(f)) continue;
    const j = await get(`${HOST}/summary?event=${id}`);
    if (!j.header?.competitions?.[0]?.status?.type?.completed) { console.log(id, "isn't final: not kept"); continue; }
    fs.writeFileSync(f, JSON.stringify(j));
    await new Promise((r) => setTimeout(r, 400));
  }
  for (const f of fs.readdirSync(DIR)) {
    const c = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")).header.competitions[0];
    console.log(f.slice(0, -5), c.competitors.slice().reverse().map((t) => `${t.team.abbreviation} ${t.score}`).join(" at "), c.date);
  }
})();
