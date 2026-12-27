/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The big phone on the door of gameyourshow.com/play, on the sports that have no party's room (src/play/landing; scripts/front/screens.js door): the app's own watch along of a real,
// recorded game (sport-live-fixture.js), live, with the front page's friends on it, two or three moments round one play. What they and Reddit say is made up. City letters on it:
// this couch has no pictures of its teams.
//
//   const { sports } = require("./screens/door-sports"); await sports({ only: ["nba"], size, log })      { shots, stills }: STATES of each
//
// The app is a development server at $BASE on the same local database. TAKEN OFF as it's copied (screens.js): every player's name.
const { Pool } = require("pg");
const live = require("../../dev-test/sport-live-fixture");
const fixture = require("../../dev-test/new-fixture");
const fakeReddit = require("../../dev-test/fake-reddit");
const { open, api } = require("../../dev-test/browser");
const FACES = require("../../../src/front2/kit/faces.json");
const { copy } = require("./copy");
const STATES = ["before", "came", "talk"];
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const WHO = { alex: ["Alex", "you"], riley: ["Maya", "maya"], jordan: ["Dev", "dev"], sam: ["Sam", "sam"] };

/** The play each is round (its own moment in the recording), and what's said before and after it, seconds from it: enough of it before that a phone's own height of talk is full. */
const NIGHTS = {
  nba: { named: { name: "NBA", short: "NBA" }, sub: "sixers", at: "2026-10-23T01:27:25Z", said: [[-93, "jordan", "who left him open"], [-90, "riley", "I can’t hear the TV over Dev"], [-87, "sam", "defense. DEFENSE"], [-84, "jordan", "one stop. just one"], [-70, "sam", "he’s heating up. somebody stop him"], [-32, "jordan", "foul. foul! FOUL"], [9, "sam", "from THERE?"], [15, "riley", "I can’t look"]], reddit: [[-50, "this quarter has taken a year off my life", 640], [5, "off the glass. off the GLASS", 1400]] },
  mlb: { named: { name: "MLB", short: "MLB" }, sub: "NYYankees", game: "mlb-401907963.json", at: "2026-10-01T02:17:27Z", said: [[-93, "sam", "get him OUT of there"], [-90, "jordan", "I’m standing up now"], [-87, "sam", "sit down, you’re blocking it"], [-84, "riley", "nobody breathe"], [-75, "riley", "two on. I feel sick"], [-30, "sam", "bunt?? now??"], [8, "jordan", "BACK. BACK. GONE"], [14, "riley", "I have to sit down"]], reddit: [[-48, "full count. of course it is", 812], [5, "that ball has left the state", 2300]] },
  nhl: { named: { name: "NHL", short: "NHL" }, sub: "SeattleKraken", at: "2026-10-21T04:20:08Z", said: [[-93, "sam", "ref, are you watching this"], [-90, "jordan", "I’ve eaten all the wings"], [-87, "riley", "of course you have"], [-84, "sam", "somebody hit somebody"], [-60, "jordan", "pull the goalie, you cowards"], [-25, "riley", "SHOOT IT"], [7, "riley", "HE SHOT IT"], [13, "sam", "HOW did that go in"]], reddit: [[-40, "the post. the POST", 990], [5, "the goalie is still looking for it", 1800]] },
};

async function sports({ only = Object.keys(NIGHTS), size = { width: 320, height: 694 }, cut = null, log = () => {} }) {
  const [shots, stills] = [{}, {}];
  for (const key of only) {
    const n = NIGHTS[key];
    [shots[key], stills[key]] = [[], []];
    const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
    const moment = Date.parse(n.at);
    // (Getting there takes the page about half a minute.)
    const threads = [{ id: `ztdoor${key}`, sub: n.sub, comments: n.reddit.map(([s, body, score], i) => ({ id: fakeReddit.idOf(moment + s * 1000, i), at: moment + s * 1000, score, body })) }];
    const people = async () => {
      for (const [who, [name, k]] of Object.entries(WHO)) {
        await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1`, [fixture.username(who), name]);
        await pool.query(`INSERT INTO user_settings (user_id, face, colour, tour_seen_at) SELECT id, $2, $3, now() FROM "user" WHERE username = $1 ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3, tour_seen_at = now()`, [fixture.username(who), `own:${FACES[k][0]}`, FACES[k][1]]);
      }
    };
    /** What they've got on it, from before it began: who wins, two each way, and squares (along-tour.js's own). */
    const before = async ({ league, event, teams, couchId, headers }) => {
      await people();
      const as = {};
      for (const who of Object.keys(WHO)) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers });
      for (const [who, s] of [["alex", 0], ["riley", 1], ["jordan", 0], ["sam", 1]]) await as[who].call("POST", `/api/sports/call?couch=${couchId}`, { league, event, team: teams[s].id, side: teams[s].id });
      const r = await as.alex.call("POST", `/api/sports/start?couch=${couchId}`, { league, team: teams[0].id, games: [event], game: "squares", tell: false, another: true });
      if (r.status !== 200) return log(`squares: ${r.status}`);
      const code = (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [r.body.leagueId])).rows[0].join_code;
      for (const who of ["riley", "jordan", "sam"]) await as[who].call("POST", "/api/leagues/join", { code });
      for (const [i, who] of Object.keys(WHO).entries()) {
        const seat = (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [r.body.leagueId, fixture.username(who)])).rows[0]?.player_id;
        await as[who].call("PUT", `/api/leagues/${r.body.leagueId}/squares`, { playerId: seat, cells: Array.from({ length: 100 }, (_, k) => k).filter((k) => (k + Math.floor(k / 10)) % 4 === i) });
      }
    };
    const world = await live.up(pool, { sport: key, named: n.named, ...(n.game && { game: n.game }), from: moment - 95_000, threads, before });
    try {
      const as = {};
      for (const who of ["riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: world.headers });
      const start = new Date(world.first).toISOString();
      const say = (who, text, at) => as[who].call("POST", `/api/sports/league/chat?league=${encodeURIComponent(world.league)}&couch=${world.couchId}`, { text, event: world.event, eventAt: start, eventName: `${world.away.short} at ${world.home.short}`, moment: Math.round(at) }).then((r) => r.status === 200 || log(`not said: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`));
      const beat = () => Promise.all(["riley", "jordan", "sam"].map((who) => as[who].call("GET", `/api/sports/league/chat?${new URLSearchParams({ league: world.league, couch: world.couchId, on: world.event, live: "1" })}`).catch(() => null)));
      await beat();
      const beats = setInterval(beat, 5000);
      const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, ...size, headers: world.headers });
      const p = b.page;
      const till = (s) => wait(moment + s * 1000 - world.replay.at());
      const take = async (state) => {
        stills[key].push(await p.screenshot());
        shots[key].push(await copy(p, { cut }));
        log(`${key}: ${state}`);
      };
      // (Set back to its start now everything's up, so there's time for the page to come.)
      world.replay.set(moment - 80_000);
      const timers = n.said.map(([s, who, text]) => setTimeout(() => void say(who, text, moment + s * 1000), Math.max(0, moment + s * 1000 - world.replay.at())));
      await p.goto(`${process.env.BASE}/home?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load", timeout: 120_000 });
      await b.quiet();
      await p.getByRole("button", { name: /jump to live/i }).first().click({ timeout: 8000 }).catch(() => {});
      await p.getByRole("button", { name: /show it/i }).first().click({ timeout: 2500 }).catch(() => {});
      await p.locator("[data-talk]").first().waitFor({ timeout: 40_000 }).catch(() => log("the talk never came"));
      await till(-6);
      await take("before");
      await till(7);
      await take("came");
      await till(27);
      await take("talk");
      timers.forEach(clearTimeout);
      clearInterval(beats);
      await b.close();
    } catch (e) {
      log(`${key} stopped: ${String(e.message).split("\n")[0]}`);
    } finally {
      await live.down(pool, world).catch((e) => log(`down: ${e.message}`));
      await pool.end();
    }
  }
  return { shots, stills };
}
module.exports = { sports, STATES, NIGHTS };
