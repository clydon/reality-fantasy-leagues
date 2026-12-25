// What the couch's read says of one of its games (hub.won: src/lib/game/whos-won.ts), for a check that knows the game by its id. By accounts, not the read's
// own numbers:
//   const { wonGame } = require("./won-game");
//   const g = wonGame(hub, leagueId)   -> null (it isn't in it), or
//     { over, winners: [account or name, ...], places: { [account or name]: place }, how, together, nobody, twice, on, week }
//       winners  whoever first in a finished game; somebody with no account on the couch (a computer player, somebody who's left) by name
//       week     true: one of a season's one-episode games, which have a row of their own and are in nobody's wins (no places)
"use strict";
function wonGame(hub, id) {
  const w = hub?.won;
  if (!w) return null;
  const of = (i) => (w.people[i].gone ? w.people[i].name : w.people[i].id);
  const week = w.runs.flatMap((r) => r.games).find((g) => g.id === id);
  if (week) return { over: true, week: true, winners: week.who.map(of), places: {}, how: null, together: null, nobody: !week.who.length, twice: false, on: week.when };
  const g = [...w.games, ...w.on].find((x) => x.id === id);
  if (!g) return null;
  return {
    over: !!g.ended,
    week: false,
    winners: g.nobody || g.together || !g.ended ? [] : g.at.flatMap((p, i) => (p === 1 ? [of(i)] : [])),
    places: Object.fromEntries(g.at.flatMap((p, i) => (p === null ? [] : [[of(i), p]]))),
    how: g.how ?? null,
    together: g.together ?? null,
    nobody: !!g.nobody,
    twice: !!g.twice,
    on: g.on ?? null,
  };
}
module.exports = { wonGame };
