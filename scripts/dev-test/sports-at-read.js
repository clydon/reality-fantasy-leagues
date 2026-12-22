// Dev-only: a game's read at a viewer's moment behind live (/api/seasons/<id>/games?only=&at=&event=, lane 6 parts 43 and 58), at
// several moments of a game on a stand-in ESPN: live, then before the start, through the plays, at the last play. One line each: the
// matchup's week so far (GameView.weekLive), each game's players' states, the last result, the table's top. For sports-cats-live.js's
// worlds (its world.json: the seats, the stand-in's header, the game's `event`).
//
//   BASE=http://localhost:3028 node scripts/dev-test/sports-at-read.js [--world=.ui-atlas/sports-cats/world.json] [--game=season] [--who=ann]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const { api } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;

(async () => {
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/sports-cats/world.json"), "utf8"));
  const g = w.games[arg("game", "season")];
  const a = await api({ user: g.users[arg("who", "ann")], pass: w.password, headers: w.headers ?? {} });
  const sum = await (await fetch(`${w.headers["x-gys-sports"]}/apis/site/v2/sports/${g.league}/summary?event=${g.event}`)).json();
  const plays = (sum.plays ?? (sum.drives?.previous ?? []).flatMap((d) => d.plays)).filter((p) => p.wallclock).map((p) => Date.parse(p.wallclock));
  const at = (f) => plays[Math.min(plays.length - 1, Math.floor(plays.length * f))];
  const moments = [["live", null], ["before", plays[0] - 60_000], ["1/4", at(0.25)], ["half", at(0.5)], ["3/4", at(0.75)], ["last play", at(1)], ["+45 min", at(1) + 45 * 60_000]];
  for (const [name, m] of moments) {
    const r = await a.call("GET", `/api/seasons/${g.seasonId}/games?only=${g.leagueId}${m == null ? "" : `&at=${m}&event=${g.event}`}`);
    const v = r.body.games?.[0];
    if (!v) { console.log(name, r.status, JSON.stringify(r.body).slice(0, 200)); continue; }
    const lv = v.weekLive;
    const n = {};
    for (const p of Object.values(lv?.players ?? {})) n[p.state] = (n[p.state] ?? 0) + 1;
    const l = v.matchups?.last;
    console.log(`${name.padEnd(10)} week ${lv ? `${lv.episode}: ${lv.you} to ${lv.them} ${JSON.stringify(n)}` : "–"} · next ${v.matchups?.next?.episode ?? "–"} · last ${l ? `${l.episode} ${l.result} ${l.points}-${l.against}` : "–"} · ${v.table.map((t) => `${t.name} ${t.total}`).join(", ")}`);
  }
})().catch((e) => (console.error(e), process.exit(1)));
