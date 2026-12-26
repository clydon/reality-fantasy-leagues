// What a show's cast member is called where room is short: what they go by (season_cast.goes_by, migration 0489: "Kilby" for Danny
// Kilby) where the season says, else the nickname in quotes in their own name ("Chris “CT” Tamburello" is CT), else their first name.
// One rule for every screen, sheet, reveal and push (PLAN-tonight-a2 part 4, fix 5; docs/design-round/decisions.md, "One name a
// person"). A sport's athletes keep their own (moves.ts nameForms: a surname).
//
// `goesBy` travels with the person, as their name and photo do: the season's cast brings it to each game's own people
// (StateLogic.syncSeasonCast), and a read's faces carry it (game-view.ts, episode-view.ts).
//
// Plain CommonJS: action-items.js and waiver-pushes.js read it, as the TypeScript does.

const firstWord = (name) => String(name ?? "").trim().split(/\s+/)[0];

// A nickname in quotes: round quotes or straight. An apostrophe is never half of a pair (O'Brien, D'Andre, Te’o, Tre' Harris), so a
// single quote counts only where it opens a word and its match closes one; one with a letter after it is inside the nickname ('D'Arcy').
const QUOTED = /["“”]([^"“”]+)["“”]|(^|[\s(])['‘]((?:[^'‘’]|['’](?=\p{L}))+)['’](?![\p{L}\p{N}])/u;

/** The nickname in quotes in someone's own name ("Chris “CT” Tamburello": CT), as the show bills them; null where there's none, or
 *  it's too long to go by (30 letters, as goes_by's own limit). */
function quotedName(name) {
  const m = QUOTED.exec(String(name ?? ""));
  const nick = m ? (m[1] ?? m[3]).trim().replace(/\s+/g, " ") : "";
  return /[\p{L}\p{N}]/u.test(nick) && nick.length <= 30 ? nick : null;
}

/** A name without the nickname in it ("Chris Tamburello"): the words an initial or a surname is taken from. */
function plainName(name) {
  const whole = String(name ?? "").trim().replace(/\s+/g, " ");
  if (!quotedName(whole)) return whole;
  return whole.replace(QUOTED, "$2 ").replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").trim() || whole;
}

/** Two who play as one ("Erin & Javi": The Amazing Race's teams): never half of them. */
const PAIR = /^\S.* & \S/;
// A title is nobody's first name ("Dr. Perry Cox" was "Dr." on a card: 2026-12-26): it's said with the surname ("Dr. Cox"), but a relative's, a knight's or a queen's with the first
// ("Aunt Petunia", "Queen Alicent"). And "The" is half of what somebody's called ("The Janitor").
const WITH_LAST = /^(?:dr|doctor|prof|professor|mr|mrs|ms|miss|mx|capt|captain|chief|det|detective|agent|officer|sgt|sergeant|lt|lieutenant|col|colonel|gen|general|cmdr|commander|sheriff|deputy|judge|rev|reverend|president|senator|mayor|coach)\.?$/i;
const WITH_FIRST = /^(?:aunt|auntie|uncle|sir|ser|lady|lord|dame|king|queen|prince|princess|father|sister|brother|nurse)\.?$/i;
const SUFFIX = /^(?:jr|sr|ii|iii|iv)\.?$/i;
/** A name with a title in front, as it's said short; null where there's none. */
function titled(name) {
  const w = String(name ?? "").trim().split(/\s+/);
  if (w.length < 2) return null;
  if (/^the$/i.test(w[0])) return w.join(" ");
  if (WITH_FIRST.test(w[0])) return `${w[0]} ${w[1]}`;
  return WITH_LAST.test(w[0]) ? `${w[0]} ${w.slice(1).filter((x) => !SUFFIX.test(x)).pop() ?? w[1]}` : null;
}
/** What a name says by itself: the nickname in quotes in it, else its first word (with its title, where it has one); a team of two's, both. */
const fromName = (name) => quotedName(name) ?? (PAIR.test(String(name ?? "").trim()) ? String(name).trim() : (titled(name) ?? firstWord(name)));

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
  return noted.get(String(name ?? "").trim()) || fromName(name);
}

/** The same for a person or a face that carries it (`goesBy`); "" for nobody. */
function calledOf(c) {
  return c ? c.goesBy || called(c.name) : "";
}

module.exports = { noteCalled, called, calledOf, quotedName, plainName, fromName };
