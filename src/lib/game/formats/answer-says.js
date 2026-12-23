// What a full research answer says, before it's filed as results. "unknown" (null for a count or a name) is an answer's word for
// couldn't tell, and is never read as "didn't happen": Below Deck 13's Episode 6, asked half an hour after it aired, said "unknown" of
// leaving for all ten of the crew, and was filed as "nobody went home", for everyone to see as that episode's results (found 2026-12-22).
// An answer with nothing in it is as long as any: about 10,000 characters for ten people, every question answered "unknown".
//
// `payload` is the research JSON (db/episode-research.js researchFromPaste): { castaways: [each person's checklist], formatState, ... }.
// Plain CommonJS with no dependencies, like everything in formats/. Tests: tests/answer-says.test.js.

/** What's about the answer, or can't become a result: a name, how sure it is, where it read it, a note in words. */
const ASIDE = new Set(['name', 'confidence', 'sources', 'notableTwist']);
const peopleOf = (payload) => (payload && Array.isArray(payload.castaways) ? payload.castaways : []).filter((c) => c && typeof c === 'object');
const unsaid = (v) => v == null || v === '' || v === 'unknown' || (Array.isArray(v) && !v.length);

/** It says nobody left: "no" for everyone it was asked about, or in so many words of the episode (the format section's wentHomeAs). */
function saysNobodyLeft(payload) {
  const people = peopleOf(payload);
  if (people.some((c) => c.leftTheGame === 'yes')) return false;
  if (payload && payload.formatState && payload.formatState.wentHomeAs === 'nobody') return true;
  return people.length > 0 && people.every((c) => c.leftTheGame === 'no');
}

/** It answers something about somebody ("no" and 0 are answers). One that couldn't tell anything isn't an answer: it's asked again. */
function saysAnything(payload) {
  return peopleOf(payload).some((c) => Object.entries(c).some(([k, v]) => !ASIDE.has(k) && !unsaid(v)));
}

module.exports = { saysNobodyLeft, saysAnything };
