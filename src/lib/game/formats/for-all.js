// Something that kept everybody safe at once isn't a shield for each of them (BACKLOG 1155). An answer that gives one advantage to nearly everybody still
// in the game is often a night nobody could be sent home, listed by a page under every name; and now and then a show does hand one to each of them. The
// names can't tell the two apart, so the ask has a question of its own for it (episode-research.js holdingsSection `forEverybody`), and this goes by
// that: they each got one, it's taken in; it was one thing for everybody, or that wasn't said, and who got one is left unknown, for the next look or a
// person to say. Plain CommonJS, browser-safe.

/** The fewest people it takes to be everybody, and how much of the cast is nearly all of it. */
const FEWEST = 4;
const NEARLY = 0.75;

/** Holds back who got an advantage nearly everybody's given in `payload` (a checklist's answer, on `format`, whose advantages are research.holdings:
 *  rulebook-compile.js), unless the answer says they each got one of their own. Changes `payload`; returns what it said. */
function oneForAll(payload, format) {
  const said = [];
  const cast = ((payload && payload.castaways) || []).filter((c) => c && typeof c === 'object');
  const kinds = (format && format.data && format.data.research && format.data.research.holdings) || [];
  const held = payload && payload.holdings;
  const each = !!held && held.forEverybody === 'no';
  for (const h of kinds) {
    const key = `${h.twist}Got`;
    const got = cast.filter((c) => c[key] === 'yes');
    if (each || got.length < FEWEST || got.length <= cast.length * NEARLY) continue;
    for (const c of got) c[key] = 'unknown';
    const names = new Set(got.map((c) => String(c.name || '').trim().toLowerCase()));
    const its = (r, who) => r && String(r.name || '').trim().toLowerCase() === String(h.name).trim().toLowerCase() && names.has(String(r[who] || '').trim().toLowerCase());
    if (held && Array.isArray(held.changes)) held.changes = held.changes.filter((r) => !(its(r, 'who') && ['won', 'found', 'given', 'bought'].includes(r.how)));
    if (held && Array.isArray(held.atEnd)) held.atEnd = held.atEnd.filter((r) => !its(r, 'holder'));
    said.push(`${got.length} of ${cast.length} people are given ${h.oneIsCalled || h.name} at once${held && held.forEverybody === 'yes' ? ', and it was one thing for everybody' : ", and whether they each got one of their own isn't said"}: held back (check who got one)`);
  }
  return said;
}

module.exports = { oneForAll };
