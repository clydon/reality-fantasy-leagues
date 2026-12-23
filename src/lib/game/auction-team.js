// A sport's auction, by position (lane 7 part 21; docs/design-round/l7-p18-sheet-intent.md): what each player is worth in this game with this
// many people bidding, a first price from it, a whole legal team as a sheet of bids, and who a team should be given next. Pure, no state and
// no React: the engine reads it for the places nobody won and the computer players' bids (state-logic.js AuctionLogic, bot-logic.js), and the
// room for its prices, Your team and "Fill it for me" (new/show/auction-sport.tsx), so a price on the screen and a team that's filled come
// from one rule. tests/auction-team.test.js.
//
// A player is { id, value, pos, kind }: the points a game this season at the game's own table, times how often his position plays (playsOf;
// null: none), the position, and the lineup's places he can start in, by index into `labels` (["QB", "WR", "WR", ...]).
//
// `worth` is what he adds over the best player at his position nobody would start: with four of you a quarterback scores the most and the
// tenth of them scores nearly as much, so he's worth little. A bid carries its `place`: you win one player a place, so a second bid there is
// his backup, and what a sheet can cost is its highest bid at each place.

/**
 * How much of a season each position plays, against the one that plays the most (1): a baseball starter pitches one day in five, so 20 points
 * a game of his is 4 a day beside a hitter's 3. By the games of each position's ten busiest, so nobody's own injury counts. Football's and
 * basketball's are all about 1.
 */
function playsOf(people) {
  const by = new Map();
  for (const p of people) if (p.games > 0) by.set(p.pos, [...(by.get(p.pos) || []), p.games]);
  const busy = [...by].map(([pos, games]) => {
    const top = games.sort((a, b) => b - a).slice(0, 10);
    return [pos, top.reduce((n, g) => n + g, 0) / top.length];
  });
  const most = Math.max(1, ...busy.map(([, g]) => g));
  return new Map(busy.map(([pos, g]) => [pos, g / most]));
}

/** Who sits in each place, one each and as many as can: the index into `kinds`, or -1. Earlier ones first. */
function seated(count, kinds) {
  const owner = new Array(count).fill(-1);
  const put = (i, seen) => {
    for (const at of kinds[i]) {
      if (seen.has(at)) continue;
      seen.add(at);
      if (owner[at] < 0 || put(owner[at], seen)) {
        owner[at] = i;
        return true;
      }
    }
    return false;
  };
  kinds.forEach((_, i) => put(i, new Set()));
  return owner;
}

/**
 * Everything worked out once for a game: { labels, by (id to player), worth (id to points over the best nobody starts), types (each kind of
 * place, with everyone who'd start there across the game, best first), bench (each position's list of the rest) }. `free`: who can be bid
 * on; `also`: anyone on a team already (keepers), known but never ranked.
 */
function auctionTable({ labels, free, also = [], seats }) {
  const by = new Map([...also, ...free].map((p) => [p.id, p]));
  const v = (p) => (typeof p.value === "number" ? p.value : 0);
  const types = [];
  labels.forEach((label, at) => {
    const t = types.find((x) => x.label === label);
    if (t) t.at.push(at);
    else types.push({ label, at: [at], starters: [], over: 0 });
  });
  const ranked = [...free].sort((a, b) => v(b) - v(a));
  const fits = (p, t) => p.kind.includes(t.at[0]);
  const wide = new Map(types.map((t) => [t, free.filter((p) => fits(p, t)).length]));
  // The narrowest place first (a quarterback's before a flex's), each taking the best left for everyone in the game.
  const taken = new Set();
  for (const t of [...types].sort((a, b) => wide.get(a) - wide.get(b))) {
    t.starters = ranked.filter((p) => !taken.has(p.id) && fits(p, t)).slice(0, t.at.length * Math.max(1, seats));
    t.starters.forEach((p) => taken.add(p.id));
  }
  for (const t of types) {
    const next = ranked.find((p) => !taken.has(p.id) && fits(p, t));
    t.over = next ? Math.max(0, v(next)) : 0;
  }
  const worth = new Map();
  for (const p of free) {
    const overs = types.filter((t) => fits(p, t)).map((t) => t.over);
    worth.set(p.id, v(p) - (overs.length ? Math.min(...overs) : 0));
  }
  types.forEach((t) => t.starters.sort((a, b) => worth.get(b.id) - worth.get(a.id)));
  // The bench covers the places a position starts in: more running backs than kickers. `top`: what its best is worth, for a position level
  // with another (a second quarterback before a second kicker).
  const bench = new Map();
  for (const p of ranked) {
    if (!p.kind.length) continue;
    const b = bench.get(p.pos) || { weight: p.kind.length, top: 0, list: [] };
    b.top = Math.max(b.top, worth.get(p.id));
    if (!taken.has(p.id)) b.list.push(p);
    bench.set(p.pos, b);
  }
  return { labels, by, worth, types, bench, seats: Math.max(1, seats) };
}

const kindOf = (t, id) => (t.by.get(id) || { kind: [] }).kind;
const posOf = (t, id) => (t.by.get(id) || {}).pos;

/** How many places in the lineup `ids` leave empty. */
const openOf = (t, ids) => seated(t.labels.length, ids.map((id) => kindOf(t, id))).filter((i) => i < 0).length;

/** Whether a team of `mine` with `left` places still to fill can take `id` and still fill its lineup from the rest (SlotLogic.draftKeeps'
 *  rule for one player). `ids`: who's left, for a lineup nobody can fill anyway, where anyone will do; left out, that isn't asked. */
function keepsRoom(t, mine, id, left, ids) {
  if (openOf(t, [...mine, id]) <= left - 1) return true;
  const open = openOf(t, mine);
  return !!ids && !ids.some((x) => openOf(t, [...mine, x]) < open);
}

/** The position a bench needs next, of `among`: the least behind it for the places it starts in; null with none of them. */
function benchNeed(t, among, sits) {
  const rows = [...t.bench].filter(([pos]) => among.has(pos)).map(([pos, b]) => ({ pos, need: (sits(pos) + 1) / b.weight, top: b.top }));
  return rows.length ? rows.sort((a, b) => a.need - b.need || b.top - a.top)[0].pos : null;
}

/** Who a team should be given next, of `ids` (a tie goes to the earlier): the best for a place that's empty in its lineup, else for the
 *  bench, from the position with the least behind it. Null with nobody. */
function nextFor(t, mine, ids) {
  if (!ids.length) return null;
  const best = (list) => list.reduce((a, b) => ((t.worth.get(b) ?? 0) > (t.worth.get(a) ?? 0) ? b : a));
  const owner = seated(t.labels.length, mine.map((id) => kindOf(t, id)));
  const open = owner.filter((i) => i < 0).length;
  if (open) {
    const adds = ids.filter((id) => openOf(t, [...mine, id]) < open);
    if (adds.length) return best(adds);
  }
  const sitting = mine.filter((_, i) => !owner.includes(i)).map((id) => posOf(t, id));
  const pos = benchNeed(t, new Set(ids.map((id) => posOf(t, id))), (p) => sitting.filter((x) => x === p).length);
  return best(pos === null ? ids : ids.filter((id) => posOf(t, id) === pos));
}

/** Each player's price to start from, in whole dollars: the money everyone has over the lowest price for every place, shared out by what
 *  each player is worth. Null when nobody has a number. */
function pricesOf(t, { size, total, floor, max }) {
  const sum = [...t.worth.values()].reduce((n, w) => n + Math.max(0, w), 0);
  if (!(sum > 0)) return null;
  const spare = t.seats * Math.max(0, total - floor * size);
  return new Map([...t.worth].map(([id, w]) => [id, Math.min(max, floor + Math.round((Math.max(0, w) / sum) * spare))]));
}

/** The sheet by place: its bids at each, highest first. A bid with no place is a place of its own. */
function placesOf(rows) {
  const at = new Map();
  rows.forEach((r, i) => {
    const k = Number.isInteger(r.place) ? r.place : `own${i}`;
    at.set(k, [...(at.get(k) || []), r]);
  });
  return [...at.values()].map((g) => [...g].sort((a, b) => b.bid - a.bid));
}

/** The same bids, each place numbered as the lineup reads: the dearest start, the rest go on the bench after the lineup's last. */
function arranged(t, rows) {
  const groups = placesOf(rows).sort((a, b) => b[0].bid - a[0].bid || (t.worth.get(b[0].castawayId) ?? 0) - (t.worth.get(a[0].castawayId) ?? 0));
  // A place takes everyone in it: a wide receiver behind a running back holds them both to the flex or the bench.
  const kinds = groups.map((g) => kindOf(t, g[0].castawayId).filter((at) => g.every((r) => kindOf(t, r.castawayId).includes(at))));
  const owner = seated(t.labels.length, kinds);
  // Between two places of one kind, the dearer reads first.
  const at = groups.map((_, i) => owner.indexOf(i));
  for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
    if (at[i] >= 0 && at[j] >= 0 && at[i] > at[j] && kinds[i].includes(at[j]) && kinds[j].includes(at[i])) [at[i], at[j]] = [at[j], at[i]];
  }
  let bench = t.labels.length;
  return groups
    .flatMap((g, i) => {
      const place = at[i] >= 0 ? at[i] : bench++;
      return g.map((r) => ({ castawayId: r.castawayId, bid: r.bid, place }));
    })
    .sort((a, b) => a.place - b.place || b.bid - a.bid);
}

/** What a sheet costs if every place's highest bid wins. */
const costOf = (rows) => placesOf(rows).reduce((n, g) => n + g[0].bid, 0);

/** Who to put behind someone at a place: the best of those worth no more than he is, nobody in `not`. */
function behind(t, id, place, not) {
  const mine = t.worth.get(id) ?? 0;
  const list = [...t.worth].filter(([x, w]) => x !== id && !not.has(x) && w <= mine && kindOf(t, x).includes(place) && typeof t.by.get(x).value === "number");
  return list.length ? list.reduce((a, b) => (b[1] > a[1] ? b : a))[0] : null;
}

/** A backup's bid: what he's worth, and at least a dollar under whoever he's behind. */
const backupBid = (over, id, prices, floor) => Math.max(floor, Math.min(over - 1, prices ? (prices.get(id) ?? floor) : over - 1));

/**
 * A whole team as a sheet: `rows` as they are, then a bid at every empty place and a backup behind each dear one that has none. `seat` (0
 * on) turns the list, so two people who both ask aren't handed the same stars; `roll` (a key to 0 up to 1) turns it by chance instead and
 * moves each price a little, for a computer player. It spends all the money there is and never more.
 */
function wholeSheet(t, { rows = [], size, total, floor, max, most, prices, seat = 0, roll = null }) {
  const out = arranged(t, rows);
  const mine = new Set(out.map((r) => r.castawayId));
  const mains = placesOf(out).map((g) => g[0]);
  const added = [];
  const starts = (place) => place < t.labels.length;
  const add = (p, place) => {
    mine.add(p.id);
    added.push({ castawayId: p.id, place });
  };
  const near = (list, at) => {
    for (let d = 0; d < list.length; d++) for (const i of [at + d, at - d]) if (list[i] && !mine.has(list[i].id)) return list[i];
    return null;
  };
  const turn = (key, i) => (roll ? Math.floor(roll(key) * t.seats) : (seat + i) % t.seats);
  const full = () => mains.length + added.length >= size;
  const filled = new Set(out.map((r) => r.place));
  t.types.forEach((type, i) =>
    type.at.forEach((place, j) => {
      if (filled.has(place) || full()) return;
      const r = turn(`${type.label}|${j}`, i);
      const p = near(type.starters, j * t.seats + (j % 2 ? t.seats - 1 - r : r)) || near([...t.by.values()].filter((x) => t.worth.has(x.id) && x.kind.includes(place)), 0);
      if (p) add(p, place);
    })
  );
  const sitting = (pos) => [...mains, ...added].filter((r) => !starts(r.place) && posOf(t, r.castawayId) === pos).length;
  let place = Math.max(t.labels.length, ...out.map((r) => r.place + 1));
  while (!full()) {
    const pos = benchNeed(t, new Set([...t.bench].filter(([, b]) => b.list.some((p) => !mine.has(p.id))).map(([p]) => p)), sitting);
    if (pos === null) break;
    add(near(t.bench.get(pos).list, sitting(pos) * t.seats + turn(`${pos}|${place}`, 0)), place++);
  }
  // Well over the money there is (a little over is a little off each): the dearest gives way to the next one down at his place, for good, till
  // it can be paid. A star at a sixth of his price is a bid that can't win.
  if (prices) {
    const passed = new Set(mine);
    const able = total - mains.reduce((n, r) => n + r.bid, 0);
    const cost = () => added.reduce((n, r) => n + (starts(r.place) ? prices.get(r.castawayId) : floor), 0);
    for (let guard = 0; guard < 2000 && cost() > able * 1.15; guard++) {
      const down = added
        .filter((r) => starts(r.place) && prices.get(r.castawayId) > floor)
        .sort((a, b) => prices.get(b.castawayId) - prices.get(a.castawayId))
        .map((r) => ({ r, id: behind(t, r.castawayId, r.place, passed) }))
        .find((x) => x.id);
      if (!down) break;
      mine.delete(down.r.castawayId);
      mine.add(down.id);
      passed.add(down.id);
      down.r.castawayId = down.id;
    }
  }
  // Each at his price, brought down to the money that's left when it's still short; the bench at the lowest.
  const left = total - mains.reduce((n, r) => n + r.bid, 0) - floor * added.length;
  const wants = added.map((r) => (starts(r.place) ? (prices ? prices.get(r.castawayId) - floor : 1) * (roll ? 0.85 + 0.3 * roll(`${r.castawayId}|price`) : 1) : 0));
  const sum = wants.reduce((n, w) => n + w, 0);
  const share = sum > 0 ? Math.max(0, Math.min(prices ? 1 : Infinity, left / sum)) : 0;
  const bids = wants.map((w) => Math.min(max, floor + Math.floor(w * share)));
  // Any money over goes round the lineup a dollar at a time: nobody past a quarter over his price while there's someone under it.
  let over = left - bids.reduce((n, b) => n + b - floor, 0);
  const line = bids.map((_, i) => i).filter((i) => starts(added[i].place)).sort((a, b) => wants[b] - wants[a]);
  for (const most of [(i) => floor + 1 + Math.round(wants[i] * 1.25), () => max]) {
    for (let k = 0; over > 0 && line.some((i) => bids[i] < Math.min(max, most(i))); k++) {
      const i = line[k % line.length];
      if (bids[i] >= Math.min(max, most(i))) continue;
      bids[i]++;
      over--;
    }
  }
  const all = [...out, ...added.map((r, i) => ({ castawayId: r.castawayId, bid: bids[i], place: r.place }))];
  for (const r of placesOf(all).filter((g) => g.length === 1 && starts(g[0].place) && g[0].bid > floor + 2).map((g) => g[0]).sort((a, b) => b.bid - a.bid)) {
    const id = all.length < most ? behind(t, r.castawayId, r.place, mine) : null;
    if (!id) continue;
    mine.add(id);
    all.push({ castawayId: id, bid: backupBid(r.bid, id, prices, floor), place: r.place });
  }
  return arranged(t, all);
}

// ---- a sheet as it's made (the room's taps). `m`: { size, total, floor, max, most }, the money and the places. ----

/** What's left to bid with the lowest price kept for every other place with none. */
const spare = (rows, m) => m.total - costOf(rows) - m.floor * Math.max(0, m.size - placesOf(rows).length);

/**
 * What a tap on someone would do: { bid, place, backup, over }. A place of his own while there's one he fits and every position could still
 * be filled; else he goes behind the dearest bid at a place he could take with nobody behind it yet (`over`), and costs nothing. `under`:
 * the bid he's to go behind, when that's what was asked. Null once the sheet holds all it can.
 */
function offerFor(t, rows, id, m, prices, under = null) {
  if (rows.length >= m.most) return null;
  const groups = placesOf(rows);
  const open = m.size - groups.length;
  if (!under && open > 0 && keepsRoom(t, groups.map((g) => g[0].castawayId), id, open)) {
    const can = spare(rows, m) + m.floor;
    const want = prices ? (prices.get(id) ?? m.floor) : Math.floor((spare(rows, m) + m.floor * open) / open);
    return { bid: Math.max(m.floor, Math.min(want, can, m.max)), cut: !!prices && can < want, place: m.size + groups.length, backup: false, over: null };
  }
  const takes = (g) => g[0].place >= t.labels.length || kindOf(t, id).includes(g[0].place);
  const from = under ? groups.filter((g) => g.some((r) => r.castawayId === under)) : groups.filter(takes).sort((a, b) => Number(a.length > 1) - Number(b.length > 1) || b[0].bid - a[0].bid);
  const g = from[0] || [...groups].sort((a, b) => a[0].bid - b[0].bid)[0];
  return g ? { bid: backupBid(g[0].bid, id, prices, m.floor), place: g[0].place, backup: true, over: g[0].castawayId } : null;
}

/** The sheet with someone on it, as offerFor says. */
function withBid(t, rows, id, offer) {
  return arranged(t, [...rows, { castawayId: id, bid: offer.bid, place: offer.place }]);
}

/** One bid moved to a new figure: never more than can be paid, a backup always under whoever he's behind, and brought down with him. */
function moved(t, rows, id, to, m) {
  const g = placesOf(rows).find((x) => x.some((r) => r.castawayId === id));
  if (!g) return rows;
  const main = g[0].castawayId === id;
  const now = g.find((r) => r.castawayId === id).bid;
  const top = main ? Math.min(m.max, now + spare(rows, m)) : Math.max(m.floor, g[0].bid - 1);
  const bid = Math.max(m.floor, Math.min(to, top));
  if (bid === now) return rows;
  return arranged(t, rows.map((r) => (r.castawayId === id ? { ...r, bid } : main && g.includes(r) ? { ...r, bid: Math.max(m.floor, Math.min(r.bid, bid - 1)) } : r)));
}

/** The next step up or down from a bid, on the fives when it goes by five. */
const stepUp = (bid, step) => Math.floor(bid / step) * step + step;
const stepDown = (bid, step) => Math.ceil(bid / step) * step - step;

/** The sheet without someone: whoever was behind him takes his place. */
const without = (t, rows, id) => arranged(t, rows.filter((r) => r.castawayId !== id));

module.exports = { playsOf, spare, offerFor, withBid, moved, stepUp, stepDown, without, auctionTable, keepsRoom, nextFor, openOf, pricesOf, placesOf, arranged, costOf, wholeSheet, behind, backupBid };
