// Something that kept everybody safe at once isn't a shield for each of them (BACKLOG 1155). An answer that gives one advantage to nearly everybody still
// in the game is often a night nobody could be sent home, listed by a page under every name. But a show can hand one to everybody, so it's kept as it's
// answered and said, for a person to check: nothing in the answer itself can tell the two apart. Plain CommonJS, browser-safe.

/** The fewest people it takes to be everybody, and how much of the cast is nearly all of it. */
const FEWEST = 4;
const NEARLY = 0.75;

/** What to check of `payload` (a checklist's answer, on `format`, whose advantages are research.holdings: rulebook-compile.js). Changes nothing. */
function oneForAll(payload, format) {
  const cast = ((payload && payload.castaways) || []).filter((c) => c && typeof c === 'object');
  const kinds = (format && format.data && format.data.research && format.data.research.holdings) || [];
  return kinds.flatMap((h) => {
    const got = cast.filter((c) => c[`${h.twist}Got`] === 'yes').length;
    if (got < FEWEST || got <= cast.length * NEARLY) return [];
    return [`${got} of ${cast.length} people are given ${h.oneIsCalled || h.name} at once: check they each got one of their own, and it wasn't one thing that kept everybody safe`];
  });
}

module.exports = { oneForAll };
