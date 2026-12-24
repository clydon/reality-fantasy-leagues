// A wallet: a seat's money in any game that stakes (round e3b, the user's rules of 2026-12-11: docs/design-round/e3b-spec.md, "The
// new rules"). Three things and nothing else: a balance (what the seat has, everything settled so far in it), bonus bets each period
// (the same for every seat, that period's only: used or lost), and a limit on what one period draws from the balance. It knows
// nothing of questions, shows or sports: a period is whatever the game plays by (an episode, a week, a night), a stake is a number
// put on something that will be right or wrong, and whoever calls says which stakes are whose and what each did. A game of
// questions' bank is the first to read it (game-spec answers.js stakeMost and bonusCover, state-logic.js AnswerLogic.grade); a
// sports betting pool, side bets or any later game with points on the line reads the same functions.
//
// The rules, in one place:
//   - A stake is drawn from the period's bonus bets first, then from the balance. A wallet may hold one stake's bonus bets to a
//     most (`one`, the user's of 2026-12-12: half the bonus bets on one bet, so a night's free bets are spread over its bets): past
//     that, a stake is the balance's however many bonus bets are left. A stake's bonus share is min(stake, one); a period's is the
//     sum of its stakes' shares, up to the bonus.
//   - A right stake wins whatever its payout says (the caller's: even money, fixed odds, a ticket's), bonus bets and balance alike:
//     a bonus bet pays its winnings only, which is the same number.
//   - A wrong stake loses the stake, and the period's bonus bets cover its losing stakes first: their bonus shares, up to the
//     bonus, cost the balance nothing (covered). So a period's result is its winnings less whatever it lost past that.
//   - A stake that didn't count (void) is neither: nothing either way.
//   - The balance can never be staked below zero: what's still on the line in other periods is held back (exposure), less what their
//     own bonus bets would cover.
//   - A period's limit (`most`) is on what its stakes draw from the balance: everything past their bonus share.
//   - Outside any period (`period` null: a call made once for the whole game) there are no bonus bets and no limit a period: a
//     stake there is the balance's, whole.
//
//   terms(bank)                       a wallet's terms from anything shaped like one: { start, bonus, most, one }, bonus 0 when it has
//                                     none, most null when one period may draw any of the balance, one null when a stake may use any of
//                                     the bonus bets
//   share(stakes, terms)              what bonus bets some stakes could use, each held to `one`: their bonus share (not yet held to
//                                     the bonus)
//   exposure(staked, terms, covered, share)  what of the balance is at risk in one period with `staked` still on the line there: what
//                                     its bonus bets don't cover (`covered`: what they've covered there already, 0 when left out;
//                                     `share`: the stakes' bonus share, all of them when left out)
//   covered(lost, terms, share)       what a period's bonus bets cover of its losing stakes: their bonus share (`share`; left out,
//                                     all of them), up to the bonus
//   room({ terms, balance, period, periods })   the most a new stake can be, whole and at least 0
//   roomParts(the same)               that, and what it's made of: { most, bonus, bank, by }: the bonus bets the stake can still use,
//                                     what it can draw from the balance, and what holds that part ('limit', the period's; 'balance')
//   night({ terms, stakes })          a period in numbers, for a read: { staked, bonusUsed, fromBank, lapsed, won, lost, covered, net }
//
// Pure and plain CommonJS, like the sequence beside it (the engine, the server, the phone and the tests share it). Types in index.d.ts.

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const amount = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
/** To the cent, as the scoring sequence rounds (sequence/index.js round): a payout can be a half or a share. */
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * A wallet's terms, read the one way from anything shaped like one (a spec's score.bank, game-spec bankOf's read of it, terms
 * already): { start (what every seat begins with, 0 when it has none), bonus (the bonus bets every seat gets each period, 0 for
 * none), most (the most one period may draw from the balance, null for no limit) }. Anything else (null, a number) is a wallet with
 * nothing in it and no rules: { start: 0, bonus: 0, most: null }.
 */
function terms(bank) {
  const b = isObj(bank) ? bank : {};
  const bonus = amount(b.bonus);
  const one = amount(b.one);
  return { start: amount(b.start), bonus, most: amount(b.most) || null, one: bonus && one && one < bonus ? one : null };
}

/** What bonus bets some stakes could use (a number, or a list of them), each held to the terms' `one`: their bonus share, not yet
 *  held to the bonus. With no `one`, all of them. */
function share(stakes, t) {
  const one = terms(t).one;
  const list = Array.isArray(stakes) ? stakes : [stakes];
  return list.reduce((n, s) => n + (one === null ? amount(s) : Math.min(one, amount(s))), 0);
}

/**
 * What of the balance is at risk in one period with `staked` still on the line there: the stakes less what the period's bonus bets
 * cover (the bonus, less `covered`: what they've covered there already, for a period whose stakes settle at different times), at
 * least 0. With no bonus bets, all of it.
 */
function exposure(staked, t, coveredSoFar, shareOf) {
  const left = Math.max(0, terms(t).bonus - amount(coveredSoFar));
  const usable = shareOf === undefined || shareOf === null ? amount(staked) : Math.min(amount(staked), amount(shareOf));
  return Math.max(0, amount(staked) - Math.min(left, usable));
}

/** What a period's bonus bets cover of its losing stakes (`lost`: their sum; `shareOf`: their bonus share, share's, left out all of
 *  them): their share, up to the bonus. */
function covered(lost, t, shareOf) {
  const usable = shareOf === undefined || shareOf === null ? amount(lost) : Math.min(amount(lost), amount(shareOf));
  return Math.min(terms(t).bonus, usable);
}

/**
 * The most a new stake can be, whole and at least 0.
 *   terms    the wallet's (terms)
 *   balance  the seat's money as it stands: everything settled so far in it, nothing still on the line taken out
 *   period   the period the stake is in; null for one outside any period (no bonus bets, no limit a period)
 *   periods  everything else the seat has down, by period, the stake being sized left out: [{ period (null: outside any), staked
 *            (still to settle), settled? (stakes there that counted and have settled already), covered? (what the period's bonus
 *            bets have covered of them) }]. Several entries for one period add up. `settled` and `covered` are for a game whose
 *            stakes in one period settle at different times; left out, the period is all still to settle.
 * In a period: its bonus bets first, then the balance up to the limit, less what's down there already:
 *   bonus + min(most, free) - staked there        (with nothing settled there yet)
 * where `free` is the balance less what's at risk elsewhere (each other period's exposure, and every stake outside a period whole).
 * With stakes settled there already: the balance may cover what the bonus bets still would (bonus - covered) plus `free`, and the
 * period's stakes in all (settled or not) stay within bonus + most. Outside any period: `free` less the other stakes outside one.
 */
function room(o) {
  return roomParts(o).most;
}
/**
 * room's answer and what it's made of, for words and reads: { most, bonus, bank, by }.
 *   most   the most the new stake can be (room)
 *   bonus  how much of it the period's bonus bets take: what's left of them after what's down there already (0 outside a period)
 *   bank   the rest, drawn from the balance: most - bonus
 *   by     what holds the balance's part: 'limit' (the period's limit is the smaller) or 'balance' (what's free of it is)
 */
function roomParts({ terms: given, balance, period, periods }) {
  const t = terms(given);
  const inPeriod = period !== null && period !== undefined;
  const one = inPeriod && t.one !== null ? t.one : Infinity;
  let elsewhere = 0;
  const here = { staked: 0, share: 0, settled: 0, settledShare: 0, covered: 0 };
  for (const p of periods || []) {
    if (!isObj(p)) continue;
    const loose = p.period === null || p.period === undefined;
    const sh = p.share === undefined || p.share === null ? amount(p.staked) : Math.min(amount(p.staked), amount(p.share));
    if (loose ? !inPeriod : p.period === period) {
      here.staked += amount(p.staked);
      here.share += sh;
      here.settled += amount(p.settled);
      here.settledShare += p.settledShare === undefined || p.settledShare === null ? amount(p.settled) : Math.min(amount(p.settled), amount(p.settledShare));
      here.covered += amount(p.covered);
    } else elsewhere += loose ? amount(p.staked) : exposure(p.staked, t, p.covered, sh);
  }
  const free = Math.max(0, (typeof balance === 'number' && Number.isFinite(balance) ? balance : 0) - elsewhere);
  if (!inPeriod) {
    const most = Math.max(0, Math.floor(free - here.staked));
    return { most, bonus: 0, bank: most, by: 'balance' };
  }
  // A new stake x there: what it and the period's other stakes still to settle put at risk (never more than what's free of the
  // balance), and what the period's stakes in all draw from the balance (never more than the limit). Both grow with x by 0 or 1 a
  // point, so the most is found by halving.
  const coverLeft = Math.max(0, t.bonus - here.covered);
  const risk = (x) => here.staked + x - Math.min(coverLeft, here.share + Math.min(x, one));
  const draw = (x) => here.settled + here.staked + x - Math.min(t.bonus, here.settledShare + here.share + Math.min(x, one));
  const largest = (ok) => {
    if (!ok(0)) return 0;
    let lo = 0;
    let hi = Math.floor(free + t.bonus + here.settled + here.staked) + 1;
    if (ok(hi)) return hi;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      // Past 9,007,199,254,740,992 whole numbers are two apart, so halving stops getting anywhere: without this it never ends, and the
      // server with it.
      if (mid <= lo || mid >= hi) break;
      if (ok(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const byBalance = largest((x) => risk(x) <= free + 1e-9);
  const byLimit = t.most === null ? Infinity : largest((x) => draw(x) <= t.most + 1e-9);
  const most = Math.max(0, Math.min(byBalance, byLimit));
  const bonus = Math.min(most, one, Math.max(0, Math.floor(t.bonus - here.settledShare - here.share)));
  return { most, bonus, bank: most - bonus, by: byLimit < byBalance ? 'limit' : 'balance' };
}

/**
 * A period in numbers, for a read (the night's line, the reveal's beat, Start a game's example):
 *   stakes   [{ stake, net }]: each stake the seat put down that period and what it did by itself: more than 0, its winnings; less
 *            than 0, the stake lost; 0 or left out, nothing either way (it didn't count, or it's still to settle)
 * { staked (all of them), bonusUsed (of the period's bonus bets), fromBank (what the stakes drew from the balance), lapsed (bonus
 * bets never used), won (the winnings), lost (the losing stakes), covered (what the bonus bets covered of them), net (what the
 * period did to the balance: won - lost + covered) }.
 */
function night({ terms: given, stakes }) {
  const t = terms(given);
  let staked = 0;
  let won = 0;
  let lost = 0;
  const all = [];
  const losing = [];
  for (const s of stakes || []) {
    if (!isObj(s)) continue;
    staked += amount(s.stake);
    all.push(amount(s.stake));
    const net = typeof s.net === 'number' && Number.isFinite(s.net) ? s.net : 0;
    if (net > 0) won += net;
    else if (net < 0) {
      lost -= net;
      losing.push(-net);
    }
  }
  const bonusUsed = Math.min(t.bonus, share(all, t));
  const cover = covered(lost, t, share(losing, t));
  return { staked: round(staked), bonusUsed: round(bonusUsed), fromBank: round(staked - bonusUsed), lapsed: round(t.bonus - bonusUsed), won: round(won), lost: round(lost), covered: round(cover), net: round(won - lost + cover) };
}

module.exports = { terms, share, exposure, covered, room, roomParts, night };
