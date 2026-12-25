// Dev-only: Who's won (docs/design-round/whos-won.md; src/lib/game/whos-won.ts) against each game's own standings, for one person on one couch: used on a copy
// of production (whos-won-copy.js) and on made-up couches (check-whos-won.js). Every game on the couch is read on its own page (GET
// /api/seasons/<id>/games?only=&couch=, a player's or a watcher's), and from its table alone this says who came where, whether it's over for them, and who
// won it. Then the couch's one read (/api/couches/<id>/hub) has to say the same, each one's wins, counted again here from those pages, has to be the number
// under their face, and a season's own read (its Games tab's: /archive) has to say the same of the games they play.
//
//   const { prover } = require("./whos-won-proof");
//   const p = prover({ load, q, couch });         `load`: in-process.js's; `q`: (sql, params) => rows
//   await p.ready();                              the couch's people and games
//   const told = await p.prove(get, userId);      `get`: (path) => its JSON, as them
//   p.differs(), p.looked()                       how many differ, of how many looked at; each is printed, by number and never a name
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function prover({ load, q, couch }) {
  const { winsIn, winnersOf } = load("src/lib/game/whos-won.ts");
  let bad = 0;
  let looked = 0;
  const check = (ok, what, detail) => {
    looked++;
    if (ok) return;
    bad++;
    console.log(`DIFFERS  ${what}${detail === undefined ? "" : `: ${JSON.stringify(detail).slice(0, 300)}`}`);
  };
  let people = [];
  let leagues = [];
  let game = new Map();
  const no = (id) => `P${people.indexOf(id) + 1}`;
  async function ready() {
    people = (await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1 ORDER BY joined_at, user_id", [couch])).map((r) => r.id);
    leagues = await q(
      `SELECT l.id, ss.id AS season, ss.episode_count AS last, s.kind, COALESCE(l.settings->>'archivedAt', '') <> '' AS away
         FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.stage_of IS NULL AND l.solo IS NULL ORDER BY l.created_at, l.id`,
      [couch]
    );
    // How far each has its results, whoever's looking: a game that was put away is over where it stood for whoever has got that far.
    const states = await load("src/lib/server/league-states.ts").leagueStates(leagues.map((l) => l.id));
    const S = load("src/lib/game/state-logic.js");
    for (const l of leagues) l.stood = (S.default ?? S).SpoilerLogic.latestWithResults(states.get(l.id));
    game = new Map(leagues.map((l, i) => [l.id, `G${i + 1}`]));
    return { people, leagues, no, game };
  }

  async function prove(get, id) {
    const hub = await get(`/api/couches/${couch}/hub`);
    const w = hub.won;
    const by = new Map([...w.games, ...w.on].map((g) => [g.id, g]));
    const weeks = new Map(w.runs.flatMap((r) => r.games.map((g) => [g.id, g])));

    // Each game's own page, and what it says by itself.
    const wins = new Map();
    const add = (m, x) => m.set(x, (m.get(x) ?? 0) + 1);
    const [longWins, weekWins] = [new Map(), new Map()];
    let [over, on, skipped] = [0, 0, 0];
    for (const l of leagues) {
      const g = (await get(`/api/seasons/${l.season}/games?only=${l.id}&couch=${couch}`)).games[0];
      const label = `${no(id)} ${game.get(l.id)}`;
      const mine = by.get(l.id);
      const week = weeks.get(l.id);
      if (!g) {
        check(!mine && !week, `${label} is on Who's won and has no page for them`);
        continue;
      }
      const rows = g.table.map((r) => ({ id: r.bot ? null : r.userId && people.includes(r.userId) ? r.userId : null, place: r.side ? r.side.place : r.place, any: !!r.total || !!r.record?.wins || !!r.side?.points }));
      const counted = g.from != null && g.through >= Math.max(1, g.from) && g.table.length > 1;
      const ended = counted && (g.over || (l.away && g.through >= l.stood));
      const only = ended ? g.from === g.through : g.from != null && (g.to ?? l.last) === g.from;
      if (!counted || (!ended && only)) {
        skipped++;
        check(!mine && !week, `${label} hasn't counted anything for them, or is one week still on, and is on the page`);
        continue;
      }
      const nobody = !g.coop && rows.every((r) => r.place === 1 && !r.any);
      const won = nobody || g.coop ? [] : rows.filter((r) => r.place === 1 && r.id).map((r) => r.id);
      if (ended) over++;
      else on++;
      if (only) {
        check(!!week && !mine, `${label} is one week's, over, and isn't in its season's row`);
        if (week) check(same([...week.who].map((i) => w.people[i].id).filter((x) => people.includes(x)).sort(), [...won].sort()), `${label}: who won the week`);
        won.forEach((x) => add(weekWins, x));
        continue;
      }
      check(!!mine, `${label} counts for them and isn't on the page`);
      if (!mine) continue;
      check(!!mine.ended === ended, `${label}: over for them`, { page: ended, whosWon: !!mine.ended });
      const theirs = Object.fromEntries(rows.filter((r) => r.id).map((r) => [no(r.id), r.place]).sort());
      const ours = Object.fromEntries(mine.at.flatMap((p, i) => (p !== null && !w.people[i].gone ? [[no(w.people[i].id), p]] : [])).sort());
      check(same(theirs, ours), `${label}: where everybody came`, { page: theirs, whosWon: ours });
      check(rows.length === mine.at.filter((p) => p !== null).length, `${label}: how many were in it`, [rows.length, mine.at.filter((p) => p !== null).length]);
      if (ended) {
        check(same([...won].sort(), winnersOf(mine).map((i) => w.people[i].id).filter((x) => people.includes(x)).sort()), `${label}: who won it`);
        won.forEach((x) => add(longWins, x));
      }
    }
    const s = winsIn(w);
    for (const x of s.short ? weekWins : longWins) wins.set(...x);
    for (const r of s.rows) check((wins.get(r.id) ?? 0) === r.won, `${no(id)}: ${no(r.id)}'s wins`, { pages: wins.get(r.id) ?? 0, whosWon: r.won });
    check([...wins.keys()].every((x) => s.rows.some((r) => r.id === x)), `${no(id)}: somebody has won one and has no column`);

    // A season's own read, of the games they play on it: the same games, the same winners.
    const seasons = [...new Set(leagues.map((l) => l.season))];
    for (const season of seasons) {
      const own = (await get(`/api/seasons/${season}/archive?record=1&couch=${couch}`)).won;
      // (By account wherever there is one: somebody who's only in the game has theirs in both reads.)
      const winners = (x, g) => winnersOf(g).map((i) => ((p) => (p.gone && p.gone !== "guest" ? p.name : p.id))(x.people[i])).sort();
      const mineIn = (x) => x.games.filter((g) => g.seasonId === season && g.at[x.people.findIndex((p) => p.id === id)] != null);
      check(same(mineIn(own).map((g) => g.id).sort(), mineIn(w).map((g) => g.id).sort()), `${no(id)}: a season's own finished games (S${seasons.indexOf(season) + 1})`, [mineIn(own).map((g) => game.get(g.id)), mineIn(w).map((g) => game.get(g.id))]);
      for (const g of mineIn(own)) {
        const h = by.get(g.id);
        if (h) check(same(winners(own, g), winners(w, h)) && (g.how ?? null) === (h.how ?? null), `${no(id)} ${game.get(g.id)}: its season's own read says who won, and how, the same`, [g.how, h.how]);
      }
    }
    return { hub, over, on, skipped, wins: s, games: game };
  }
  return { ready, prove, no, looked: () => looked, differs: () => bad };
}
module.exports = { prover };
