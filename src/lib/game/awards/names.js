// An award show's names and keys (docs/PLAN-award-shows.md, section 3). Three places say who's up for an award (a page, our question's answer, a person), each in its own spelling: "Best Actress"
// and "Actress in a Leading Role", "F1" and "F1: The Movie". This is how the app tells they're one thing, and the key each keeps for good, so a pick stands when a name's put right.
//
// Plain CommonJS, pure. tests/award-lists.test.js.

const text = (v) => (typeof v === 'string' ? v.replace(/[\s​⁠﻿ ]+/g, ' ').trim() : '');
/** What a name comes down to when two are compared: no accents, no marks, no "the" in front, "and" for "&". */
const makePlain = (v) => text(v).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[łŁ]/g, 'l').replace(/[øØ]/g, 'o').replace(/ß/g, 'ss').toLowerCase().replace(/['’‘`]/g, '').replace(/&/g, ' and ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(?:the|an?) (?=.)/, '');
// A night's list is compared with itself each minute, every name with every other: what each comes down to is kept.
const kept = new Map();
function plain(v) {
  if (typeof v !== 'string' || !v) return '';
  let p = kept.get(v);
  if (p === undefined) {
    if (kept.size > 20000) kept.clear();
    kept.set(v, (p = makePlain(v)));
  }
  return p;
}
/** Two names, one thing. ("A, B and C" is "A, B & C" is "A, B, C".) */
const bare = (v) => plain(v).replace(/\band\b/g, ' ').replace(/ +/g, ' ').trim();
const same = (a, b) => !!plain(a) && (plain(a) === plain(b) || (!!bare(a) && bare(a) === bare(b)));
/** One title in two lengths: "F1" and "F1: The Movie", "Blue Moon" and "Blue Moon (2025 film)". The longer has to go on with a mark, so "Hamnet" isn't "Hamnet Revisited". */
function sameTitle(a, b) {
  if (same(a, b)) return true;
  // (Cheaply first: nearly every two are nothing alike.)
  if (!a || !b || plain(a).slice(0, 2) !== plain(b).slice(0, 2)) return false;
  const [s, l] = text(a).length <= text(b).length ? [text(a), text(b)] : [text(b), text(a)];
  return !!plain(s) && same(s, l.split(/\s*[:(–—]\s*|\s-\s/)[0]);
}
const slug = (v, max = 60) => plain(v).replace(/ /g, '-').slice(0, max).replace(/-+$/, '');
/** A key no other has: the slug, or the slug with what tells it apart, or with a number. */
function freeKey(taken, name, more) {
  const first = slug(name) || 'x';
  const tries = [first, ...(more && slug(more) ? [`${first}-${slug(more, 40)}`] : [])];
  for (let n = 2; n < 100; n++) tries.push(`${first}-${n}`);
  const k = tries.find((t) => !taken.has(t));
  taken.add(k);
  return k;
}

/** The sort of thing an award goes to, in our words for it. Anything with a name can be nominated: this only says where to look for its picture. */
const KINDS = ['person', 'film', 'show', 'song', 'album', 'game', 'podcast', 'play', 'other'];

/** Names in the order of the alphabet, whoever's ahead or won: a list's own order says too much (a page puts the winner first). */
const byName = (list) => [...list].sort((a, b) => plain(a.name).localeCompare(plain(b.name), 'en') || plain(a.for).localeCompare(plain(b.for), 'en'));

module.exports = { text, plain, same, sameTitle, slug, freeKey, KINDS, byName };
