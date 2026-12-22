// How a question to an AI lists a season's people, and whose name its answer says. Recaps and wikis call someone what the show does
// ("Kilby went home"), so a question that lists the cast says it wherever the season does: "Danny Kilby (the show says Kilby)". The
// name to answer with stays the full one, or its code; an answer that says "Kilby" anyway is still his (whoIs). Where nobody goes by
// anything else, a question is word for word what it was before: the recorded seasons are found by it (scripts/dev-test/tapes.js).
//
// `called` throughout: a season's people by what they go by ({ "Danny Kilby": "Kilby" }: season_cast.goes_by), whatever the show.
// Plain CommonJS: db/'s questions read it, as the TypeScript does.
/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as everything in formats/ */
const { fromName, plainName, quotedName } = require('../cast-name.js');

/** A name (or a sentence) as compared, state-logic.js normalizeName's way: accents folded, punctuation a space, case dropped. */
const fold = (name) =>
  String(name == null ? '' : name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Someone as a question lists them: their name, and what the show calls them where the name doesn't say it itself (a nickname in
 *  quotes in it does, and so does a first name). */
function listedAs(name, goesBy) {
  const by = String(goesBy == null ? '' : goesBy).trim();
  return !by || fold(by) === fold(fromName(name)) || fold(by) === fold(name) ? String(name) : `${name} (the show says ${by})`;
}
const calledOf = (name, called) => (called && called[name]) || null;

/** A question's list of names. */
const listed = (names, called) => names.map((name) => listedAs(name, calledOf(name, called)));

/** What a question adds when its list says what the show calls someone and its answer is written in names; null when it doesn't. */
const listedNote = (names, called) =>
  names.some((name) => listedAs(name, calledOf(name, called)) !== String(name)) ? "What the show says is there to help you find them: in your answer, write the name before it." : null;

/**
 * Which of `names` (full, as a question listed them) an answer's name is: that one itself (case, accents and punctuation aside, with
 * its nickname in quotes or without), else the one person who goes by it ("Kilby"; "Boston Rob" for Rob Mariano). Null for anyone
 * else: never a guess from part of a name, nor a first name alone (the host can share one: episode-facts.js personIn).
 */
function whoIs(said, names, called) {
  const want = fold(String(said == null ? '' : said).replace(/\s*\(the show says [^)]*\)\s*$/i, ''));
  if (!want) return null;
  const same = names.filter((name) => fold(name) === want || fold(plainName(name)) === want);
  const hits = same.length ? same : names.filter((name) => fold(calledOf(name, called) || quotedName(name)) === want);
  return hits.length === 1 ? hits[0] : null;
}

/** Names as the engine's own matching reads people (StateLogic.Core.findCastawayByName), each with what they go by. */
const rosterOf = (names, called) => ({ castaways: names.map((name, i) => ({ id: String(i), name, ...(calledOf(name, called) ? { goesBy: called[name] } : {}) })) });

/** `called` from people who carry it (a game's own castaways, a season's rows). */
const calledIn = (people) => Object.fromEntries((people || []).filter((p) => p && p.name && p.goesBy).map((p) => [p.name, p.goesBy]));

module.exports = { fold, listedAs, listed, listedNote, whoIs, rosterOf, calledIn };
