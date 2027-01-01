// Dev-only: what one ask of the mid-game calls' read (/api/sports/midgame) costs the server: its queries, how many wait on one another,
// its CPU (docs/HOSTING.md: live it's about 16 ms a trip and 3.2 times this PC's CPU), beside the watch along's other reads. A real NFL
// game's own plays, from ESPN (any final one: --event), on a zt couch with --calls calls of the night in it, all settled but one.
//
//   node scripts/dev-test/db-far.js --ms=16                          (:5433, its control on :5434; one already up will do)
//   AUTH_DATABASE_URL=...@localhost:5433/<db> node --inspect=9346 node_modules/next/dist/bin/next start -p 3036     (a production build)
//   node scripts/dev-test/midgame-cost.js --port=3036 --inspect=9346 [--event=401873136] [--calls=8] [--times=20] [--far=5434: db-far.js's control]
// Rows: new-fixture's zt_nd_ people and couch, down after. Local databases only.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
process.env.BASE = `http://localhost:${arg("port", "3036")}`;
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const { inspector } = require("./cpu-cost");
const EVENT = arg("event", "401873136");
const TIMES = Number(arg("times", "20"));
const CALLS = Number(arg("calls", "8"));
const DB = new URL(process.env.AUTH_DATABASE_URL).pathname.slice(1);
const far = async (q = "") => (await fetch(`http://127.0.0.1:${arg("far", "5434")}/${q}`)).json();
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const mid = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const fx = await fixture.up(db);
  const cpu = await inspector(arg("inspect", "9346"));
  try {
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    const s = await (await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${EVENT}`)).json();
    const plays = s.drives.previous.flatMap((d) => d.plays);
    const side = String(s.header.competitions[0].competitors[0].team.id);
    const people = (await db.query(`SELECT id, username FROM "user" WHERE username = ANY($1)`, [["alex", "riley", "sam"].map(fixture.username)])).rows;
    let last = null;
    for (let i = 0; i < CALLS; i++) {
      const p = plays[Math.floor((plays.length * (i + 1)) / (CALLS + 2))];
      const make = { kind: "call", stat: "", call: "yes", ofName: "Rams", part: { from: { kind: "moment", at: Date.parse(p.wallclock) + 1, after: String(p.id) }, to: { kind: "end" }, asks: { kind: "scores", team: side } }, words: { label: "By the end", in: "by the end of the game", the: "the end of the game", closes: "at the next play" }, odds: { yes: 52, no: 48 } };
      last = { play: String(p.id), at: Date.parse(p.wallclock), make };
      const { rows } = await db.query("INSERT INTO midgame_calls (couch_id, league, event_id, play, at, make, came, came_at) VALUES ($1, 'football/nfl', $2, $3, $4, $5, $6, $4) RETURNING id", [fx.couchId, EVENT, String(p.id), p.wallclock, JSON.stringify(make), i === CALLS - 1 ? null : "yes"]);
      for (const u of people) await db.query("INSERT INTO midgame_call_answers (call_id, who, user_id, answer, bet, moment) VALUES ($1, $2, $2, 'yes', 20, $3)", [rows[0].id, u.id, p.wallclock]);
    }
    const mine = `/api/sports/midgame?couch=${fx.couchId}&league=football%2Fnfl&event=${EVENT}&v=2`;
    const open = () => db.query("UPDATE midgame_calls SET came = NULL, came_at = NULL WHERE couch_id = $1 AND id = (SELECT id FROM midgame_calls WHERE couch_id = $1 ORDER BY at DESC LIMIT 1)", [fx.couchId]);
    const settled = () => db.query("UPDATE midgame_calls SET came = 'yes', came_at = at WHERE couch_id = $1", [fx.couchId]);
    const reads = [
      ["the calls, one running, its plays read again (once in half a minute, whoever asks)", mine, open, 30500],
      ["the calls, one running, asked again within half a minute", mine, open, 0],
      ["the calls, none running", mine, settled, 0],
      ["an answer with a bet on it (what's left worked out from the night's)", { league: "football/nfl", event: EVENT, ...last, answer: "no", bet: 40, moment: last.at + 5000 }, open, 0],
      ["the chat", `/api/sports/league/chat?league=football%2Fnfl&couch=${fx.couchId}`, null, 0],
      ["the game's plays, as the phone has them, new", `/api/sports/live/site/apis/site/v2/sports/football/nfl/summary?event=${EVENT}`, null, 4600],
      ["the game's plays, kept", `/api/sports/live/site/apis/site/v2/sports/football/nfl/summary?event=${EVENT}`, null, 0],
    ];
    for (const [name, path, before, wait] of reads) {
      const one = async (ms) => {
        await far(`?ms=${ms}`);
        const out = { q: [], t: [], c: [] };
        for (let i = 0; i < (wait ? Math.ceil(wait > 9000 ? 3 : TIMES / 2) : TIMES) + 1; i++) {
          if (before) await before();
          if (wait) await rest(wait);
          const [q0, c0, t0] = [(await far()).queries[DB] || 0, await cpu.cpu(), performance.now()];
          const r = typeof path === "string" ? await alex.call("GET", path) : await alex.call("POST", `/api/sports/midgame?couch=${fx.couchId}`, path);
          if (r.status !== 200) throw new Error(`${name}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
          const t = performance.now() - t0;
          if (i) out.t.push(t), out.c.push((await cpu.cpu()) - c0), out.q.push(((await far()).queries[DB] || 0) - q0);
        }
        return out;
      };
      const [near, away] = [await one(0), await one(16)];
      const row = Math.max(0, Math.round((mid(away.t) - mid(near.t)) / 16));
      // The server's clock moves in steps of about 16 ms here: the asks' together, over how many.
      const c = sum([...near.c, ...away.c]) / (near.c.length + away.c.length);
      console.log(`${name}\n    ${mid(near.q)} queries, ${row} in a row, ${c.toFixed(1)} ms CPU here: live about ${Math.round(row * 16 + c * 3.2)} ms, ${Math.round(c * 3.2)} of it CPU`);
    }
  } finally {
    cpu.close();
    await fixture.down(db);
    await db.end();
  }
})().catch((e) => (console.error(e), process.exit(1)));
