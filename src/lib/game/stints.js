// Somebody who leaves and comes back (docs/PLAN-returns.md): one person's nights, read into stints. A stint is a spell in the game,
// from the season's start or a return, to an exit. The one reading of it, for the engine (state-logic.js StintLogic, from an
// episode's exits and returns) and for whatever reads a season's accepted results with no game's state in hand (db/who-is-in.js).
//
// Nothing is guessed: an exit for someone already out, or a return for someone who never left, is a doubt, and moves nobody.
// Plain CommonJS with no dependencies: the browser and the server's scripts both read it.

// A result that says someone came back: the moment a rulebook builds for its comeback from people who left (rulebook-moments.js,
// `<twist>CameBack`). Never the side trip's "came back with an advantage", nor a moment added by hand (rulebook-schema.js camelId).
const RETURN = /[A-Za-z0-9]CameBack$/;
/** Whether a result's event type says someone came back into the game. */
function isReturn(eventType) {
  return typeof eventType === 'string' && RETURN.test(eventType);
}

/**
 * One person's stints, from their nights in order: `nights` is [{ n, out, back }], one an episode with an exit (`out`: whatever says
 * how, kept as it is) or a return (`back`: true) of theirs. In one night, someone who went into it out comes back before they can go
 * again, and someone who went into it in goes before they can come back.
 *   { stints: [{ from: n | null, out: n | null, exit }], doubts: [{ n, what: 'exit' | 'return' }] }
 */
function stintsOf(nights) {
  const stints = [{ from: null, out: null, exit: null }];
  const doubts = [];
  const last = () => stints[stints.length - 1];
  const back = (x) => stints.push({ from: x.n, out: null, exit: null });
  for (const x of nights || []) {
    const wasOut = last().out !== null;
    if (x.back && wasOut) back(x);
    if (x.out) {
      if (last().out === null) Object.assign(last(), { out: x.n, exit: x.out });
      else doubts.push({ n: x.n, what: 'exit' });
    }
    if (x.back && !wasOut) {
      if (last().out === x.n) back(x);
      else doubts.push({ n: x.n, what: 'return' });
    }
  }
  return { stints, doubts };
}

/**
 * The exits of one person's that can't stand with the others, by night: nobody leaves twice with no return between. The first stands and the
 * later one doesn't, whichever came in first; but one somebody decided (`firm`) stands over one nobody did. Two decided both stay, for
 * whoever decided them to put right.
 */
function outOfTurn(nights) {
  let on = nights || [];
  const left = [];
  for (;;) {
    const both = [];
    let drop = null;
    for (const d of stintsOf(on).doubts) {
      if (d.what !== 'exit') continue;
      const it = on.find((x) => x.n === d.n);
      const before = [...on].reverse().find((x) => x.n < it.n && x.out && !both.includes(x.n));
      if (!it.firm) drop = it.n;
      else if (before && !before.firm) drop = before.n;
      if (drop !== null) break;
      both.push(it.n);
    }
    if (drop === null) return left;
    left.push(drop);
    on = on.map((x) => (x.n === drop ? { ...x, out: null } : x));
  }
}

module.exports = { isReturn, stintsOf, outOfTurn };
