// What a season is called, in one place (docs/PLAN-show-library.md, "Names"). TVmaze numbers a show's seasons one after another; its own network
// may not: NBC's fall season of The Traitors is "New Blood" and January's is "Season 5", which TVmaze has as 5 and 6. `called`
// (show_seasons.called) is the network's own word for it, "5" or "New Blood"; none: its number. The number stays what a season's known by.
//
//   seasonTail   after the show's name      " 5"        ": New Blood"
//   seasonWord   on its own                 "Season 5"  "New Blood"
//   seasonShort  a corner's                 "S5"        "New Blood"
// A show numbered by the year (an award show, a talk show) is "2027" on its own, never "Season 2027".
//
//   seasonSaid   the number people say      5           null
//   askedSeason  after "season", to an AI   5           "New Blood" (in its quotes)
//
// Plain CommonJS, for the server's scripts and the screens alike. tests/season-name.test.js.

const said = (s) => {
  const called = typeof s?.seasonCalled === 'string' ? s.seasonCalled.trim() : '';
  if (called) return /^\d+$/.test(called) ? { number: called } : { name: called };
  return s?.seasonNumber ? { number: String(s.seasonNumber) } : {};
};

function seasonTail(s) {
  const { number, name } = said(s);
  return name ? `: ${name}` : number ? ` ${number}` : '';
}
const isYear = (n) => /^(?:19|20)\d\d$/.test(n || '');
function seasonWord(s) {
  const { number, name } = said(s);
  return name || (isYear(number) ? number : number ? `Season ${number}` : '');
}
function seasonShort(s) {
  const { number, name } = said(s);
  return name || (isYear(number) ? number : number ? `S${number}` : null);
}

/** The number a season goes by outside the app (a Reddit thread's "S05E01"); null where it goes by a name. */
function seasonSaid(s) {
  const { number } = said(s);
  return number ? Number(number) : null;
}

/** What goes after the word "season" in a question to an AI or a search, from a row's `season_number` and `called`: 5, or "New Blood" in quotes. What an
 *  answer is filed by stays the season's number: this is only how it's said. */
function askedSeason(row) {
  const { number, name } = said({ seasonNumber: row?.season_number, seasonCalled: row?.called });
  return name ? `"${name}"` : number ? Number(number) : (row?.season_number ?? null);
}

/** The same in a query, for a season `ss` of a show `s`: its whole name. A name of its own (`ss.name`) wins, as it always has on the desk. */
const SEASON_TAIL_SQL = `CASE WHEN ss.called IS NULL THEN ' ' || ss.season_number WHEN ss.called ~ '^[0-9]+$' THEN ' ' || ss.called ELSE ': ' || ss.called END`;
const SEASON_NAME_SQL = `CASE WHEN ss.called IS NOT NULL THEN s.name || ${SEASON_TAIL_SQL} ELSE COALESCE(ss.name, s.name || ' ' || ss.season_number) END`;

module.exports = { seasonTail, seasonWord, seasonShort, seasonSaid, askedSeason, SEASON_TAIL_SQL, SEASON_NAME_SQL };
