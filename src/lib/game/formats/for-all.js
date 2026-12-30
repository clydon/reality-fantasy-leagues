// Something that kept everybody safe at once isn't a shield for each of them (BACKLOG 1155). An advantage is something one person has that the rest don't:
// an answer that gives it to nearly everybody still in the game is nearly always a night nobody could be sent home, listed by a page under every name. So
// it isn't taken in as it is: who got one is left unknown, with why, and a person or the next look says. Plain CommonJS, browser-safe.

/** The fewest people it takes to be everybody, and how much of the cast is nearly all of it. */
const FEWEST = 4;
const NEARLY = 0.75;

/** Changes `payload` (a checklist's answer, on `format`, whose advantages are research.holdings: rulebook-compile.js); returns what it said. */
function clearForAll(payload, format) {
  const said = [];
  const cast = ((payload && payload.castaways) || []).filter((c) => c && typeof c === 'object');
  const kinds = (format && format.data && format.data.research && format.data.research.holdings) || [];
  for (const h of kinds) {
    const key = `${h.twist}Got`;
    const got = cast.filter((c) => c[key] === 'yes');
    if (got.length < FEWEST || got.length <= cast.length * NEARLY) continue;
    for (const c of got) c[key] = 'unknown';
    // The same said of what they hold: whoever got one that way, and has it at the end.
    const names = new Set(got.map((c) => String(c.name || '').trim().toLowerCase()));
    const its = (r, who) => r && String(r.name || '').trim().toLowerCase() === String(h.name).trim().toLowerCase() && names.has(String(r[who] || '').trim().toLowerCase());
    const held = payload.holdings;
    if (held && Array.isArray(held.changes)) held.changes = held.changes.filter((r) => !(its(r, 'who') && ['won', 'found', 'given', 'got'].includes(r.how)));
    if (held && Array.isArray(held.atEnd)) held.atEnd = held.atEnd.filter((r) => !its(r, 'holder'));
    said.push(`${got.length} of ${cast.length} people are given ${h.oneIsCalled || h.name} at once: that's everybody kept safe, not one each (cleared to unknown, check who got one of their own)`);
  }
  return said;
}

module.exports = { clearForAll };
