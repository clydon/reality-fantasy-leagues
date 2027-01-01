// Who won, from everybody who says so (docs/PLAN-award-shows.md, section 4). Nobody's word is taken whole: last year's page of one ceremony had a wrong winner up for eleven minutes, and emptied
// others for ten.
//
//   onPage    a page's winners right now, by our own keys
//   heard     what a source said, kept: a page is believed once it's said the same thing twice, a minute apart
//   decide    what stands, for everybody and for one couch
//   givenAt   when it was read out, as near as anybody knows; reached: whether somebody's clock has gone past that
//
//   Who says so                                What it does
//   somebody on your couch taps the winner     counts for your couch at once, and can be undone
//   one page or one answer, steadily           counts for everybody, as one source so far
//   two that agree                             settled
//   they differ                                the newer counts, until two agree
//   a page loses a winner, or doesn't read     nothing: silence is never a correction
//   a person at the desk                       settled, over everybody
//
// Two couches agreeing counts as two; two people on one couch is still one couch.
//
// Plain CommonJS, pure; times are ms. tests/award-winners.test.js.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { matchLists, asList } = require('./lists.js');

/** How long a page has to go on saying it. Edits put right within a minute are common; the reader's own minute isn't exact, so a little under. */
const STEADY_MS = 50_000;
/** More than this from one award isn't a tie, it's a page half written. */
const MOST_WINNERS = 2;
const setOf = (keys) => [...new Set(keys)].sort().join('+');

/**
 * held: our list. page: readPage's. -> { read: how many of our awards it has, winners: { <award key>: [<nominee key>] } }, or null when the page doesn't read as this ceremony just now.
 */
function onPage(held, page) {
  const ours = held.filter((a) => a.state !== 'void');
  const m = matchLists(ours, asList(page.awards));
  if (m.pairs.length < Math.max(1, ours.length * 0.6)) return null;
  const winners = {};
  for (const p of m.pairs) {
    const won = p.pairs.filter(([, y]) => y.won).map(([x]) => x.key);
    // A name in bold that's nobody we have: somebody's joke, or a nominee we lack. It says nothing either way.
    if (won.length && won.length <= MOST_WINNERS && !p.onlyB.some((y) => y.won)) winners[p.a.key] = won;
  }
  return { read: m.pairs.length, winners };
}

/**
 * One award's voices after `source` said `keys` at `at`. voices: [{ source, couch?, by?, keys, since, last }], one a source (a couch is one source).
 * `since` is when it began to say this, `last` the last time it did.
 */
function heard(voices, { source, couch = null, by = null, keys, at }) {
  const mine = (v) => v.source === source && (v.couch || null) === couch;
  const old = voices.find(mine);
  const same = old && setOf(old.keys) === setOf(keys);
  return [...voices.filter((v) => !mine(v)), { source, couch, by: same && old.by ? old.by : by, keys: [...new Set(keys)], since: same ? old.since : at, last: at }];
}
/** The same with a couch's own word taken back. */
const unsaid = (voices, { source, couch = null }) => voices.filter((v) => !(v.source === source && (v.couch || null) === couch));

const isPage = (v) => v.source === 'page' || v.source.startsWith('page:');
/** Whether its word counts yet. */
const counts = (v) => !isPage(v) || v.last - v.since >= STEADY_MS;

/**
 * -> { winners: [<nominee key>], how: 'final' | 'standing', who: [<voice>], against: [<voice>], at } or null while nobody's said.
 *   couch   whose eyes: their own tap counts for them; another couch's alone doesn't, and never shows.
 * @param {any[]} voices
 * @param {{ couch?: string | null }} [o]
 */
function decide(voices, { couch = null } = {}) {
  const said = voices.filter((v) => v.keys.length && counts(v)).sort((a, b) => a.since - b.since);
  if (!said.length) return null;
  const answer = (set, how) => {
    const who = said.filter((v) => setOf(v.keys) === set);
    return { winners: [...who[0].keys], how, who, against: said.filter((v) => setOf(v.keys) !== set && (!v.couch || v.couch === couch)), at: who[0].since };
  };
  const desk = said.filter((v) => v.source === 'desk').pop();
  if (desk) return answer(setOf(desk.keys), 'final');
  // Two that agree. Where two pairs agree on two different things (a page put right after a couch and it both had it wrong), the pair made up last.
  const groups = new Map();
  for (const v of said) groups.set(setOf(v.keys), [...(groups.get(setOf(v.keys)) || []), v]);
  const agreed = [...groups].filter(([, g]) => g.length > 1).sort((a, b) => b[1][1].since - a[1][1].since)[0];
  if (agreed) return answer(agreed[0], 'final');
  const mine = said.filter((v) => !v.couch || v.couch === couch);
  return mine.length ? answer(setOf(mine[mine.length - 1].keys), 'standing') : null;
}

/** A friend's tap comes this long after its moment, as everywhere in a watch along (watch-along.ts LATE_MS): two screens never quite agree. */
const LATE_MS = 30_000;
/**
 * When an award was read out: the first anybody said what stands now, whoever they were (a couch watching as it happened is the soonest). Somebody who had it wrong first doesn't count, and where
 * nobody was quick it's later than it was: held back too long, never let out too soon.
 */
const givenAt = (voices, winners) => Math.min(...voices.filter((v) => setOf(v.keys) === setOf(winners)).map((v) => v.since));
/** `clock`: the moment of the broadcast somebody's watching, in ms. */
const reached = (given, clock) => given + LATE_MS <= clock;

module.exports = { STEADY_MS, MOST_WINNERS, LATE_MS, setOf, onPage, heard, unsaid, counts, decide, givenAt, reached };
