// What an episode's results can't all be at once, and what's odd enough to be looked at before it counts: the one place for those rules, for every
// show, read from its own rulebook (results-sanity-rules.js says which contests and votes it has; nothing here names a show).
//
//   problemsIn(after, rules, o)     what's wrong with an episode's results as they'd be. `o.before`: as they are now; what was there already isn't
//                                   said again. Each { key, sure, text }: `sure` false can't be so, whoever says it; `sure` true can be, and needs a
//                                   person's word:
//        can't be      first and second in the same contest (won and lost, first and last); no votes against you, and votes, or out by that vote;
//                      nobody left, and somebody did
//        looked at     another winner in a contest that had its winner; more people second than won it (a tie); with the vote and against it (a
//                      night can hold two votes); more people voted against than voted; a night far over anybody's best so far, said with what it's
//                      made of (never the winner's own last night)
//   settlePicks(marks, rules, o)    an answer beside what's in the games (sources/check.js checkFacts): whatever goes against a result that's settled,
//                                   or against something else in the same answer, isn't ticked, and says what it's against, so a screen can show both.
//                                   A result a person took out by hand (`o.struck`) isn't ticked back in.
//
//   toHold(coming, standing, rules) what an answer would put in by itself that can't stand beside what's there: it waits for a second look
//                                   (server/community-results.ts settle).
//
// A contest can be held twice in a night (a finale's), so a second winner is asked about, never refused; two winners in an episode with none are fine.
// Pure, no dependencies, browser-safe. Facts are { kind, name, eventType, method, units }.

const lower = (s) => String(s || '').trim().toLowerCase();
const isExit = (f) => f.kind === 'elimination' || f.kind === 'noexit';
const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const EMPTY = { contests: [], votes: [] };
const PLACES = ['won', 'second', 'third', 'first', 'last', 'lost'];
const ASKS = { won: 'who won?', second: 'who came second?', third: 'who came third?', first: 'who came first?', last: 'who came last?', lost: 'who lost?' };
/** A night this many times anybody's best is looked at. */
const BIG = 1.5;
/** Fewer nights than this say nothing of what a big one is. */
const ENOUGH = 3;

/** Which contest a result is a place in: { c, place }. */
function placeOf(f, rules) {
  if (f.kind !== 'event') return null;
  for (const c of rules.contests) for (const place of PLACES) if (c[place] && c[place] === f.eventType) return { c, place };
  return null;
}
/** Which vote a result is about, and how: none (no votes), got (votes, and stayed), out (it sent them home), right and wrong (their own vote). */
function voteOf(f, rules) {
  for (const v of rules.votes) {
    if (f.kind === 'elimination' && v.exits.includes(lower(f.method))) return { v, how: 'out' };
    if (f.kind === 'event') for (const how of ['none', 'got', 'right', 'wrong']) if (v[how] && v[how] === f.eventType) return { v, how };
  }
  return null;
}
const OPPOSITE = { none: ['got', 'out'], got: ['none'], out: ['none'], right: ['wrong'], wrong: ['right'] };

function problemsIn(after, rules, o = {}) {
  const R = rules || EMPTY;
  const call = o.call || ((n) => n);
  const before = o.before || [];
  const found = all(after, R, before, o, call);
  if (!before.length) return found;
  const had = new Set(all(before, R, before, o, call).map((p) => p.key));
  return found.filter((p) => !had.has(p.key));
}

function all(facts, R, before, o, call) {
  const out = [];
  const add = (key, sure, text) => out.push({ key, sure, text });
  const who = (list, type) => (type ? new Map(list.filter((f) => f.kind === 'event' && f.eventType === type).map((f) => [lower(f.name), f.name])) : new Map());
  const names = (m) => and([...m.values()].map(call));
  for (const c of R.contests) {
    const at = Object.fromEntries(PLACES.map((p) => [p, who(facts, c[p])]));
    for (const [i, a] of PLACES.entries())
      for (const b of PLACES.slice(i + 1)) {
        // Winning it is its first place, where a show has both.
        if (a === 'won' && b === 'first') continue;
        for (const [k, n] of at[a]) if (at[b].has(k)) add(`both|${c.id}|${a}|${b}|${k}`, false, `${call(n)} can't be both ${a === 'won' ? 'the winner' : a} and ${b === 'lost' ? 'the loser' : b} in ${c.name}.`);
      }
    if (!c.alone) continue;
    const won = who(before, c.won).size;
    if (won && at.won.size > won) add(`winners|${c.id}|${[...at.won.keys()].sort()}`, true, `${at.won.size} winners in ${c.name}: ${names(at.won)}.`);
    if (at.second.size > Math.max(1, at.won.size)) add(`seconds|${c.id}|${[...at.second.keys()].sort()}`, true, `${at.second.size} people second in ${c.name}: ${names(at.second)}.`);
  }
  for (const v of R.votes) {
    const [none, got, right, wrong] = [who(facts, v.none), who(facts, v.got), who(facts, v.right), who(facts, v.wrong)];
    const gone = new Map(facts.filter((f) => f.kind === 'elimination' && v.exits.includes(lower(f.method))).map((f) => [lower(f.name), f.name]));
    for (const [k, n] of none) if (got.has(k) || gone.has(k)) add(`votes|${v.id}|${k}`, false, `${call(n)} can't have votes against them and no votes against them.`);
    for (const [k, n] of right) if (wrong.has(k)) add(`way|${v.id}|${k}`, true, `${call(n)} voted with most people, and against them.`);
    const voted = new Set([...right.keys(), ...wrong.keys()]);
    const against = new Set([...got.keys(), ...gone.keys()]);
    // (Whoever it sent home voted too, and only sometimes has a way of voting written down.)
    const cast = new Set([...voted, ...gone.keys()]);
    if (voted.size && against.size > cast.size) add(`ballots|${v.id}|${against.size}|${cast.size}`, true, `${against.size} people got votes in ${v.name}, and only ${cast.size} voted.`);
  }
  const left = facts.filter((f) => f.kind === 'elimination');
  if (left.length && facts.some((f) => f.kind === 'noexit')) add('nobody', false, `Nobody left, and ${and(left.map((f) => call(f.name)))} did. It can't be both.`);
  if (o.worth && o.best > 0) {
    const sums = new Map();
    for (const f of facts) {
      const pts = f.kind === 'event' ? (o.worth[f.eventType] || 0) * (f.units == null ? 1 : Number(f.units)) : 0;
      if (!pts) continue;
      const was = sums.get(lower(f.name)) || { name: f.name, sum: 0, parts: [] };
      was.sum += pts;
      was.parts.push([pts, f.eventType]);
      sums.set(lower(f.name), was);
    }
    const winners = new Set(left.filter((f) => (R.wins || []).includes(lower(f.method))).map((f) => lower(f.name)));
    for (const [k, s] of sums) {
      if (s.sum <= o.best * BIG || winners.has(k)) continue;
      const made = s.parts.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([p, type]) => `${(o.labels || {})[type] || type} ${round(p)}`);
      add(`big|${k}|${round(s.sum)}`, true, `${call(s.name)} would have about ${round(s.sum)} points. The most in a night so far is ${round(o.best)}. (${made.join(', ')})`);
    }
  }
  return out;
}
const round = (n) => Math.round(n * 10) / 10;

/** The best night anybody has had, by what the show's moments are worth: `nights`, each episode's facts. 0 before there are enough to go by. */
function bestNight(nights, worth) {
  let best = 0;
  if (nights.length < ENOUGH) return 0;
  for (const facts of nights) {
    const sums = new Map();
    for (const f of facts) if (f.kind === 'event') sums.set(lower(f.name), (sums.get(lower(f.name)) || 0) + (worth[f.eventType] || 0) * (f.units == null ? 1 : Number(f.units)));
    best = Math.max(best, ...sums.values());
  }
  return round(best);
}

/**
 * Whether two results can't stand together: 'never' (first and second, no votes and votes, nobody left and somebody did) or 'again' (another winner,
 * or another second, in a contest one person wins); else null.
 */
function clashOf(a, b, rules) {
  const R = rules || EMPTY;
  const same = lower(a.name) === lower(b.name);
  const [p, q] = [placeOf(a, R), placeOf(b, R)];
  if (p && q && p.c === q.c) {
    if (p.place === q.place) return !same && p.c.alone && (p.place === 'won' || p.place === 'second') ? 'again' : null;
    return same && !(['won', 'first'].includes(p.place) && ['won', 'first'].includes(q.place)) ? 'never' : null;
  }
  const [v, w] = [voteOf(a, R), voteOf(b, R)];
  if (v && w && v.v === w.v && same && OPPOSITE[v.how].includes(w.how)) return v.how === 'right' || v.how === 'wrong' ? 'again' : 'never';
  return isExit(a) && isExit(b) && a.kind !== b.kind ? 'never' : null;
}

/**
 * Of results about to go in by themselves (`coming`), the ones that can't beside what stands (`standing`), or beside each other: they wait to be
 * looked at again. One more winner than a contest had is let in once two sources agree on it (`agreed`), as a contest can be held twice.
 */
function toHold(coming, standing, rules) {
  return coming.filter((m) => {
    if ([...standing, ...coming].some((x) => x !== m && clashOf(m, x, rules) === 'never')) return true;
    return !m.agreed && standing.some((x) => clashOf(m, x, rules) === 'again');
  });
}

/**
 * `marks` (checkFacts), in place. A new result goes against one that stands (what's in the games and isn't coming out by this same answer), or against
 * another new one: `pick` off, `against` (the keys), and `ask`, the question the ones side by side answer. No votes against votes, or with against
 * against, is one thing told two ways: `pair`, as picked and not picked are.
 */
function settlePicks(marks, rules, o = {}) {
  const R = rules || EMPTY;
  const same = (a, b) => lower(a.name) === lower(b.name);
  const stands = marks.filter((m) => m.inGames && !(m.pick && m.mark === 'wrong'));
  const fresh = marks.filter((m) => !m.inGames && (m.mark === 'missed' || m.mark === 'split'));
  const count = (list, c, place) => new Set(list.filter((m) => m.kind === 'event' && m.eventType === c[place]).map((m) => lower(m.name))).size;
  const against = (m, x) => {
    const p = placeOf(m, R);
    const clash = clashOf(m, x, R);
    // Two new ones in the same place: a contest held twice has two winners, and as many seconds.
    if (clash === 'again' && p && !x.inGames) return p.place === 'second' && count([...stands, ...fresh], p.c, 'second') > Math.max(1, count(stands, p.c, 'won') || count(fresh, p.c, 'won'));
    return !!clash || (!!o.again && isExit(m) && isExit(x) && x.inGames && !same(m, x));
  };
  const asked = new Set();
  for (const m of fresh) {
    if ((o.struck || new Set()).has(m.key)) Object.assign(m, { pick: false, struck: true });
    const foes = [...stands, ...fresh].filter((x) => x !== m && against(m, x));
    if (!foes.length) continue;
    Object.assign(m, { pick: false, against: foes.map((x) => x.key) });
    for (const x of [m, ...foes]) {
      const p = placeOf(x, R);
      if (p) asked.add(`${p.c.id}|${p.place}`);
      else if (isExit(x) && isExit(m)) x.exits = true;
    }
    const v = voteOf(m, R);
    const was = v && m.kind === 'event' && foes.find((x) => x.inGames && x.kind === 'event' && !x.pair && voteOf(x, R));
    if (was && !m.pair) {
      m.pair = was.key;
      Object.assign(was, { pair: m.key, mark: 'wrong', pick: false });
    } else if (v && !m.pair) for (const x of [m, ...foes]) x.ask = `How did the vote go for ${x.name}?`;
  }
  // Everybody in a question is in it, whichever answer has them.
  for (const m of [...stands, ...fresh]) {
    const p = placeOf(m, R);
    if (p && asked.has(`${p.c.id}|${p.place}`)) m.ask = `${p.c.name}: ${ASKS[p.place]}`;
  }
  // Who left is settled: everyone it could be is one question.
  if (o.again && marks.some((m) => m.exits)) for (const m of [...stands, ...fresh]) if (isExit(m)) m.exits = true;
  return marks;
}

module.exports = { problemsIn, settlePicks, toHold, bestNight };
