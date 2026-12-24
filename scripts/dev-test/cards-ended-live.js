// A game whose own games are all over says the same while a later game of its season is being played (cards.ts liveFor), so its card's kept then and not made
// again by every look: on the user's couch 19 of 20 on the NFL's Games tab, 4 to 6 s a time all through a Thursday night (2026-12-24).
//
//   node scripts/dev-test/cards-ended-live.js --db=restore_<name> [--league=football/nfl]
//
// On a copy of production: each season with games at rest and one still to come has that one put on now, fed by a stand-in ESPN with a recorded game's middle
// (tests/fixtures/espn), its players renamed as that game's own. Every seat's card, every screen's part, made with the feed and without it, and compared
// whole. And that the feed is read at all: the live game's own score, in what every one of these games is graded from, is there with it and not without.
// And what isn't over: a game tonight's counts for (this week's, one over several weeks, one to the season's end, one whose last week isn't on the calendar yet) is live while
// it's on, never kept; and once tonight's is final every card on its season is stale by its version, the ones kept through it too, so all are made again.
// A restore_ copy on this machine only; the one row it changes is put back. Prints counts, game ids, seats and paths.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const fs = require("fs");
const http = require("http");
const path = require("path");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${opt("db")}`;
const LEAGUE = opt("league", "football/nfl");
const { pool, load } = require("./route-here").on(url.toString());
const { asOf, bounds } = require("./espn-replay");
const S = require("../../src/lib/game/state-logic.js");

/** The recorded game's middle, as a game between these two teams with these players. */
function feed(teams, cast) {
  const sport = load("src/lib/sports/index.ts").sportOf(LEAGUE);
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", "nfl-401872958.json"), "utf8"));
  const b = bounds(s, sport);
  s.header.competitions[0].date ??= new Date(b.first).toISOString();
  // Its numbers whole (the replay's middle has none in the box score), its plays to the middle.
  const mid = asOf(s, b.first + (b.last - b.first) * 0.6, { sport });
  mid.boxscore = s.boxscore;
  let text = JSON.stringify(mid);
  const ids = [...new Set((s.boxscore.players ?? []).flatMap((t) => (t.statistics ?? []).flatMap((g) => (g.athletes ?? []).map((a) => String(a.athlete.id)))))];
  ids.slice(0, cast.length).forEach((id, i) => (text = text.replaceAll(`"id":"${id}"`, `"id":"${cast[i]}"`)));
  const had = s.header.competitions[0].competitors.map((c) => String(c.team.id));
  had.forEach((id, i) => (text = text.replaceAll(`"id":"${id}"`, `"id":"T${i}"`)));
  teams.forEach((id, i) => (text = text.replaceAll(`"id":"T${i}"`, `"id":"${id}"`)));
  return text;
}

const paths = (x, y, at = "", got = []) => {
  if (got.length > 4 || JSON.stringify(x) === JSON.stringify(y)) return got;
  if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) paths(x[k], y[k], `${at}.${k}`, got);
  else got.push(at);
  return got;
};

async function main() {
  const { homeList, cardContexts, seasonClocks, atRest, liveFor, ALL } = load("src/lib/server/cards.ts");
  const { setLiveBase, forgetLiveLines } = load("src/lib/server/sports/live-lines.ts");
  const { leagueGames } = load("src/lib/server/sports/score.ts");
  const { inRequest } = load("src/lib/server/request-once.ts");
  const { copyState } = load("src/lib/game/copy-state.js");
  const { rows } = await pool.query(
    `SELECT l.id, l.state, ss.id AS season, COALESCE((SELECT json_agg(json_build_array(m.player_id, m.user_id)) FROM league_memberships m WHERE m.league_id = l.id AND m.player_id IS NOT NULL), '[]') AS seats
       FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.deleted_at IS NULL AND s.sports_league = 'espn:' || $1 ORDER BY l.id`,
    [LEAGUE]
  );
  const seasons = [...new Set(rows.map((r) => r.season))];
  const said = { counts: 0, ended: 0, seasons: 0, fed: 0 };
  let off = 0;
  for (const season of seasons) {
    const clock = (await seasonClocks([season])).get(season);
    const here = rows.filter((r) => r.season === season);
    const over = here.filter((r) => atRest(clock, S.endEpisode(r.state)) !== null);
    if (!over.length) continue;
    const { rows: [ev] } = await pool.query(
      `SELECT e.provider, e.league, e.event_id, e.episode, e.teams, e.starts_at FROM season_events e JOIN sports_events f USING (provider, league, event_id)
        WHERE e.season_id = $1 AND NOT COALESCE(f.final, false) AND f.state = 'pre' AND jsonb_array_length(e.teams) = 2 ORDER BY e.starts_at LIMIT 1`,
      [season]
    );
    if (!ev) continue;
    const { rows: cast } = await pool.query("SELECT provider_ids->>'espn' AS id, provider_ids FROM season_cast WHERE season_id = $1 AND provider_ids IS NOT NULL ORDER BY sort_order LIMIT 400", [season]);
    // The players these games have, first: their lines are what a card would say.
    const ids = cast.map((c) => String(c.id ?? Object.values(c.provider_ids)[0])).filter(Boolean);
    const named = new Set(over.flatMap((r) => (r.state.castaways ?? []).map((c) => String(c.providerIds?.espn ?? c.athlete ?? ""))).filter(Boolean));
    const people = [...ids.filter((i) => named.has(i)), ...ids.filter((i) => !named.has(i))].slice(0, 90);
    const body = feed(ev.teams.map((t) => String(t.id)), people);
    const server = http.createServer((q, a) => (a.writeHead(200, { "content-type": "application/json" }).end(body)));
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const { rows: [was] } = await pool.query("SELECT state, final, lines, starts_at, final_at, lines_at FROM sports_events WHERE provider = $1 AND league = $2 AND event_id = $3", [ev.provider, ev.league, ev.event_id]);
    try {
      await pool.query("UPDATE sports_events SET state = 'in', final = false, lines = NULL, final_at = NULL, lines_at = NULL, starts_at = now() - interval '1 hour' WHERE provider = $1 AND league = $2 AND event_id = $3", [ev.provider, ev.league, ev.event_id]);
      await pool.query("UPDATE season_events SET starts_at = now() - interval '1 hour' WHERE provider = $1 AND league = $2 AND event_id = $3", [ev.provider, ev.league, ev.event_id]);
      const now = Date.now();
      const base = `http://127.0.0.1:${server.address().port}`;
      const make = async (r, seat, mark, base) => {
        setLiveBase(base);
        forgetLiveLines();
        const ctx = (await cardContexts([r.id])).get(r.id);
        if (!ctx.live) throw new Error("the season isn't being played");
        const { list, view } = await inRequest(() => homeList(r.id, copyState(r.state), seat, () => mark, { ...ctx.of, now, live: true, sheet: "home", was: copyState(r.state) }));
        return JSON.parse(JSON.stringify({ list, view: view ? JSON.parse(view) : null }).replace(/"(now|asOf)":\d+/g, '"$1":0'));
      };
      for (const r of over)
        for (const [seat] of r.seats)
          for (const mark of [ALL, ev.episode - 1]) {
            const p = paths(await make(r, seat, mark, null), await make(r, seat, mark, base));
            said.ended++;
            if (p.length) {
              off++;
              console.log(`DIFFERS game ${r.id} seat ${seat} mark ${mark}: ${p.join(", ")}`);
            }
          }
      // The same game run on to tonight's and past it: every way one can still move with it.
      const to = (end) => {
        const s = copyState(over[0].state);
        if (s.settings.game?.span) s.settings.game.span = { ...s.settings.game.span, to: end };
        if (end === null) delete s.settings.endEpisode;
        else s.settings.endEpisode = end;
        return s;
      };
      const on = (await cardContexts([over[0].id])).get(over[0].id);
      const ends = [["this week's or up to it", ev.episode], ["to the season's end", null], ["to a week not listed yet", 999]];
      for (const [what, end] of ends) {
        said.counts++;
        if (!liveFor(on.live, on.of.clock, to(end))) {
          off++;
          console.log(`KEPT though tonight's counts for it: ${what}`);
        }
      }
      if (over.some((r) => liveFor(on.live, on.of.clock, r.state))) {
        off++;
        console.log("a game over is called live");
      }
      const v = async () => (await pool.query("SELECT v FROM season_versions WHERE season_id = $1", [season])).rows[0]?.v;
      const before = await v();
      await pool.query("UPDATE sports_events SET state = 'post', final = true WHERE provider = $1 AND league = $2 AND event_id = $3", [ev.provider, ev.league, ev.event_id]);
      if ((await v()) === before) {
        off++;
        console.log("tonight's final moved nothing on its season");
      }
      await pool.query("UPDATE sports_events SET state = 'in', final = false WHERE provider = $1 AND league = $2 AND event_id = $3", [ev.provider, ev.league, ev.event_id]);
      const score = async (b) => {
        setLiveBase(b);
        const g = await leagueGames(copyState(over[0].state), { live: true });
        return JSON.stringify(g?.eachGame?.get(ev.episode)?.get(String(ev.event_id))?.sides ?? g?.games?.get?.(ev.episode)?.sides ?? null);
      };
      const [without, withIt] = [await score(null), await score(base)];
      said.seasons++;
      if (without !== withIt) said.fed++;
      if (process.argv.includes("--say")) console.log(`a season: ${over.length} games over; the live one ${without} without the feed, ${withIt} with it`);
    } finally {
      await pool.query("UPDATE sports_events SET state = $4, starts_at = $5, final = $6, lines = $7, final_at = $8, lines_at = $9 WHERE provider = $1 AND league = $2 AND event_id = $3", [ev.provider, ev.league, ev.event_id, was.state, was.starts_at, was.final, was.lines && JSON.stringify(was.lines), was.final_at, was.lines_at]);
      await pool.query("UPDATE season_events SET starts_at = $4 WHERE provider = $1 AND league = $2 AND event_id = $3", [ev.provider, ev.league, ev.event_id, ev.starts_at]);
      server.close();
      setLiveBase(undefined);
    }
  }
  console.log(`${said.ended} cards of games over: ${off} differ; ${said.counts} games tonight's counts for, live every one; every card's season moves with its final; the feed was read on ${said.fed} of ${said.seasons} seasons`);
  process.exit(off || !said.ended || said.fed < said.seasons ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
