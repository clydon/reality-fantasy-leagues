// What a show's cast member is called where room is short: what they go by (season_cast.goes_by, migration 0489: "Kilby" for Danny
// Kilby) where the season says, else their first name. One rule for every screen, sheet, reveal and push (PLAN-tonight-a2 part 4,
// fix 5; docs/design-round/decisions.md, "One name a person"). A sport's athletes keep their own (moves.ts nameForms: a surname).
//
// `goesBy` travels with the person, as their name and photo do: the season's cast brings it to each game's own people
// (StateLogic.syncSeasonCast), and a read's faces carry it (game-view.ts, episode-view.ts).
//
// Plain CommonJS: action-items.js and waiver-pushes.js read it, as the TypeScript does.

const firstWord = (name) => String(name ?? "").trim().split(/\s+/)[0];

// On a phone a name often arrives alone (a poll's answer, a call, a result's people), so what each season's read says of its people is
// noted as it arrives, by full name (SeasonHeader.called), as a game's colour is (games.ts markGames). Never on a server, where one
// process answers for every season: there the person is always at hand (calledOf).
const noted = new Map();

/** Notes a season's names on the phone: full name → what they go by. */
function noteCalled(names) {
  if (typeof window === "undefined" || !names) return;
  for (const name of Object.keys(names)) noted.set(name, names[name]);
}

/** Anyone's name where room is short, from the name alone: a cast member's by what they go by, everyone else's first name. */
function called(name) {
  return noted.get(String(name ?? "").trim()) || firstWord(name);
}

/** The same for a person or a face that carries it (`goesBy`); "" for nobody. */
function calledOf(c) {
  return c ? c.goesBy || called(c.name) : "";
}

module.exports = { noteCalled, called, calledOf };
