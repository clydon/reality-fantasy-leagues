// The sums of a budget where what you paid is what somebody costs you for as long as they're yours (the spec's get.budget.holds 'paid'; docs/design-round/
// salary-cap-spec.md): "Three people for $100. Change one each episode." What you paid comes back whole when they're changed or go home, anybody new costs
// today's price, and however many of yours go at once every place is filled again, the change besides. Money never grows, is never owed and is never a score.
//
// Only the sums: who's in, what they cost today and what a team paid are handed in (state-logic.js PaidLogic reads them from a game; src/new/dev/cap-play/
// rules.ts is the same rule as the user said yes to it, and tests/paid-cap.test.js plays the two side by side over whole seasons).
// Plain CommonJS with no dependencies, browser-safe.

const sum = (l) => l.reduce((a, b) => a + b, 0);
/** Points to the hundredth, as the engine rounds them: a price never carries a float's dust. */
const cents = (n) => Math.round(n * 100) / 100;

/** What each of `all` (a Map of id to today's price, the dearest first) costs somebody with `money` and `need` places, but whoever they `have`: the price, but
 *  never so much that there's nobody to buy. Where the cheapest there are come to more than there is, those cost an even share of it. */
function offers(all, have, money, need) {
  const mine = new Set(have);
  const free = [...all].filter(([id]) => !mine.has(id));
  const low = free.map(([, p]) => p).sort((a, b) => a - b).slice(0, Math.max(0, need));
  if (sum(low) <= money) return new Map(free);
  const share = Math.floor(money / low.length);
  return new Map(free.map(([id, p]) => [id, p <= low[low.length - 1] ? Math.min(p, share) : p]));
}

/** Whether there'd be enough for the other places after `id`, at the cheapest there is. */
function affords(offer, id, money, need) {
  if (need < 1 || !offer.has(id)) return false;
  const rest = [...offer].filter(([x]) => x !== id).map(([, p]) => p).sort((a, b) => a - b).slice(0, need - 1);
  return offer.get(id) + sum(rest) <= money;
}

/**
 * What a team can do now. `team`: whoever's on it, [{ id, paid }]; `since`: as the last episode left it (whoever's been taken out of it isn't for sale: taking
 * that back is how they come back); `places`: how many it has for the next one; `prices`: today's, the dearest first. { money, need, offer: Map id -> what they
 * cost this team }.
 */
function shop({ prices, total, places, team, since }) {
  const money = Math.max(0, cents(total - sum(team.map((h) => h.paid))));
  const need = Math.max(0, places - team.length);
  return { money, need, offer: offers(prices, [...(since || []), ...team].map((h) => h.id), money, need) };
}
const can = (now, id) => affords(now.offer, id, now.money, now.need);
/** Whoever the app would pick for the next empty place: the dearest that fits, leaving enough for the rest. Null with nobody. */
function dearest(now) {
  let best = null;
  for (const [id, p] of now.offer) if ((best === null || p > now.offer.get(best)) && can(now, id)) best = id;
  return best;
}
/** `ids` bought one after the other onto `team`: the team then, or null when one of them can't be. */
function bought(at, ids) {
  let team = at.team;
  for (const id of ids) {
    const now = shop({ ...at, team });
    if (!can(now, id)) return null;
    team = [...team, { id, paid: now.offer.get(id) }];
  }
  return team;
}
/** Every empty place filled, the dearest that fits one after the other. */
function filled(at) {
  let team = at.team;
  for (let n = 0; n < 50; n++) {
    const now = shop({ ...at, team }), id = now.need > 0 ? dearest(now) : null;
    if (id === null) break;
    team = [...team, { id, paid: now.offer.get(id) }];
  }
  return team;
}

// ---------- the computers ----------

/** Luck that's the same whenever it's asked for. */
function dice(...of) {
  let h = 2166136261;
  for (const c of of.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const one = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(1 - one())) * Math.cos(2 * Math.PI * one());
}
/** How much the last episode counts beside the ones before it, and how far off they can be: one goes by who's been busy lately, the next by the whole season. */
const MINDS = [{ fade: 0.55, off: 1.1 }, { fade: 0.9, off: 1.5 }];
/** Nobody's changed for somebody hardly better. */
const LOYAL = 0.6;
function* sets(l, k, at = 0, have = []) {
  if (have.length === k) yield have;
  else for (let i = at; i < l.length; i++) yield* sets(l, k, i + 1, [...have, l[i]]);
}
/** Who a computer looks through for `k` places: everybody, or, on a big cast with a lot of places (too many teams to think of), whoever it likes best and whoever
 *  costs least. */
const MOST = 20000;
function worth(offer, k, like) {
  const ids = [...offer.keys()];
  let n = 1;
  for (let i = 0; i < k; i++) n = (n * (ids.length - i)) / (i + 1);
  if (n <= MOST) return ids;
  const some = new Set([...[...ids].sort((a, b) => like.get(b) - like.get(a)).slice(0, 14), ...[...ids].sort((a, b) => offer.get(a) - offer.get(b)).slice(0, 6)]);
  return ids.filter((id) => some.has(id));
}
/**
 * A computer's team for the next episode, from `team`, the one the last left it: the best it can think of with its empty places filled and no more than `changes`
 * changed. `cast`: whoever's still in, [{ id, points: an episode each so far }], so nothing later is ever handed to one. `mind`: which computer it is in the
 * game; `luck`: its own (dice). [{ id, paid, fresh }], `fresh` whoever it's just bought.
 */
function best({ cast, prices, total, places, team, changes, mind, luck }) {
  const { fade, off } = MINDS[mind % MINDS.length];
  const like = new Map(cast.map(({ id, points }) => {
    const w = points.map((_, i) => fade ** (points.length - 1 - i));
    return [id, (sum(points.map((p, i) => p * w[i])) + 2.5) / (sum(w) + 1) + off * luck()];
  }));
  let top = { v: -Infinity, team };
  for (let n = 0; n <= Math.min(changes, team.length); n++) {
    for (const out of sets(team, n)) {
      const kept = team.filter((h) => !out.includes(h)), { money, need, offer } = shop({ prices, total, places, team: kept, since: team });
      for (const ids of sets(worth(offer, need, like), need)) {
        if (sum(ids.map((id) => offer.get(id))) > money) continue;
        const v = sum([...kept.map((h) => h.id), ...ids].map((id) => like.get(id))) - n * LOYAL;
        if (v > top.v) top = { v, team: [...kept, ...ids.map((id) => ({ id, paid: offer.get(id), fresh: true }))] };
      }
    }
  }
  return top.team;
}

module.exports = { offers, affords, shop, can, dearest, bought, filled, dice, best, MINDS, LOYAL };
