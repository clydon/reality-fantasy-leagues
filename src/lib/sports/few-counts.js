// What a sport's "Pick a few" can count (the user, 2026-12-25): anybody picks any three and what they do adds up, by fantasy points (the
// usual) or by one stat ("sometimes the game you want is strictly pick a few for most yards"). One list a sport, the first its usual: the
// standard game's spec (sports/defaults/*.json pickAFew), Start a game's control and the game's own words all read it. CommonJS and pure,
// so the catalog (game/start-gallery) and the tests share it; few-counts.d.ts has its types.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, as the catalog */
const TABLES = {
  football: require('./defaults/football.json').scoring,
  basketball: require('./defaults/basketball.json').scoring,
  baseball: require('./defaults/baseball.json').scoring,
  hockey: require('./defaults/hockey.json').scoring,
  soccer: require('./defaults/soccer.json').scoring,
};
/* eslint-enable @typescript-eslint/no-require-imports */

/** Each one stat's game: `label` as it's chosen, `said` in the question ("their receiving yards add up"), its points. */
const ONE = {
  football: [
    { id: 'recyds', label: 'Receiving yards', points: { RECYDS: 1 } },
    { id: 'rushyds', label: 'Rushing yards', points: { RYDS: 1 } },
    { id: 'allyds', label: 'All yards', said: 'rushing and receiving yards', points: { RYDS: 1, RECYDS: 1 } },
    { id: 'td', label: 'Touchdowns', points: { RTD: 1, RECTD: 1, RETTD: 1, FRTD: 1 } },
  ],
  basketball: [
    { id: 'pts', label: 'Points', points: { PTS: 1 } },
    { id: 'reb', label: 'Rebounds', points: { REB: 1 } },
    { id: 'ast', label: 'Assists', points: { AST: 1 } },
    { id: 'threes', label: 'Threes', points: { '3PM': 1 } },
  ],
  baseball: [
    { id: 'tb', label: 'Total bases', points: { TB: 1 } },
    { id: 'hits', label: 'Hits', points: { H: 1 } },
    { id: 'hr', label: 'Home runs', points: { HR: 1 } },
    { id: 'k', label: 'Strikeouts', said: 'strikeouts thrown', points: { PK: 1 } },
  ],
  hockey: [
    { id: 'pts', label: 'Points', said: 'goals and assists', points: { PTS: 1 } },
    { id: 'goals', label: 'Goals', points: { G: 1 } },
    { id: 'shots', label: 'Shots', points: { SOG: 1 } },
    { id: 'saves', label: 'Saves', points: { SV: 1 } },
  ],
  soccer: [
    { id: 'goals', label: 'Goals', points: { G: 1 } },
    { id: 'assists', label: 'Assists', points: { A: 1 } },
  ],
};

/** Fantasy points' own kinds, by what a catch is worth (football's). */
const KINDS = [['standard', 'Standard', 0], ['half', 'Half PPR', 0.5], ['ppr', 'PPR', 1]];

/** What a sport's Pick a few can count: [{ id, label, said, points, byPosition? }], fantasy points first; none for a sport with no table. */
function fewCounts(sport) {
  const t = TABLES[sport];
  if (!t) return [];
  const fantasy = { id: 'fantasy', label: 'Fantasy points', said: 'fantasy points', points: { ...t.points }, ...(t.byPosition ? { byPosition: t.byPosition } : {}) };
  return [fantasy, ...ONE[sport].map((c) => ({ ...c, said: c.said || c.label.toLowerCase(), points: { ...c.points } }))];
}

const same = (a, b, but) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].every((k) => k === but || Number((a || {})[k] || 0) === Number((b || {})[k] || 0));

/** Which of them `points` is, or null (somebody's own); fantasy points whatever a catch is worth. */
function fewCountOf(sport, points) {
  return fewCounts(sport).find((c) => same(c.points, points, c.id === 'fantasy' && c.points.REC !== undefined ? 'REC' : null)) || null;
}

/** What a question of Pick a few asks, by how many you name and what counts: "Pick any three: their fantasy points add up". */
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
function fewAsk(sport, points, pick) {
  const c = fewCountOf(sport, points);
  return `Pick any ${NUM[pick] || pick}: their ${c ? c.said : 'points'} add up`;
}

/** Whether what a question's people do adds up (Pick a few): nobody's right or wrong, so nothing's "worth" for a right one. */
const addsUp = (q) => q?.settle?.by === 'stat' && q.settle.take === 'sum';

module.exports = { fewCounts, fewCountOf, fewAsk, addsUp, KINDS };
