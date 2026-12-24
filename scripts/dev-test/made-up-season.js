/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a whole season made up from a show's own rulebook and cast, so any kind of show can be drawn at any point of it without telling anybody what
// really happened (the user is partway through most of them). Pure: no database, nothing real but the names. The same seed makes the same season.
//
//   const { madeUp } = require("./made-up-season");
//   const s = madeUp({ blocks, aliases, cast: [{ name, group?, props? }], episodes: 12, seed: 7, finalists: 4, quiet: [3], phaseStarts: { castle: 1 },
//                      moves: { 6: [["Ann", "Blue Team"], ...] } (or movesAt: { 6: (stillIn, call) => [...] }), going: { 1: 2 } (how many leave each night), never: ["wonReturnToGame"], leaves: null, write: (night) => ({ headline, summary }) });
//   -> { decisions: [{ ep, kind, name, method, type, units, postMerge }], ballots: { [ep]: [{ name, ... }] }, nights: [{ n, out, won, at, votes }] }
//
// What each part of an episode makes is read off the rulebook, as rulebook-moments.js builds it: a contest has a winner (or a group, while there are any),
// a full order a first and a last, a score a number each, a vote adds up (whoever it sends home has the most, everybody's vote is somebody's), a pick puts
// people at risk, and whoever goes home goes by a way out that part causes. `quiet`: episodes nobody leaves in. `leaves`: how many in all, on a show where
// going home isn't the point. `cuts`: how many a part of the finale cuts, by its id. `runs(seg, n)`: whether an optional part is on that night (else by chance). `after(night, tools)`: a last word on a night.
const { momentsFor } = require("../../src/lib/game/formats/rulebook-moments.js");
const { groupsEndAt, phaseRanges, segmentRange } = require("../../src/lib/game/formats/rulebook-compile.js");

const list = (v) => (Array.isArray(v) ? v : []);

/** A small seeded generator (mulberry32), and what's drawn with it. */
function chance(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (xs) => xs[Math.floor(next() * xs.length)];
  const some = (xs, n) => {
    const left = [...xs];
    const out = [];
    while (out.length < n && left.length) out.push(left.splice(Math.floor(next() * left.length), 1)[0]);
    return out;
  };
  return { next, pick, some, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), yes: (p) => next() < p };
}

/** Which episodes each phase covers: from its start to the one before the next's. */
function phaseAt(blocks, starts, n) {
  const from = list(blocks.season?.phases).map((p, i) => ({ p, from: starts[p.id] ?? (p.starts?.type === "episode" ? p.starts.n : i ? null : 1) })).filter((x) => x.from !== null);
  return from.filter((x) => x.from <= n).sort((a, b) => b.from - a.from)[0]?.p ?? null;
}

function madeUp({ blocks, aliases = {}, cast, episodes, seed = 1, finalists, winners = 1, quiet = [], phaseStarts = {}, moves = {}, never = [], only = {}, leaves = null, runs = null, after = null, rare = 0.22, twoHome = [], cuts = {}, groups: dealt = null, going: goingAt = null, movesAt = {}, call = (n) => n.split(" ")[0] }) {
  const R = chance(seed);
  const moments = momentsFor(blocks);
  const has = new Set(moments.map((m) => m.id));
  const eventId = (id) => aliases.events?.[id] ?? id;
  const exitName = (w) => aliases.exits?.[w.id] ?? w.name;
  const ways = list(blocks.waysOut);
  const secret = list(blocks.twists).find((t) => t.type === "secretRole");
  // A second and a third in an order, where a rulebook has them by hand: whoever came second and third in it, never by chance.
  const ordered = new Set(list(blocks.segments).filter((s) => s.decides === "fullOrder").map((s) => s.id));
  const ranked = moments.flatMap((m) => ((i) => (m.custom && i > 0 && ordered.has(m.from.segment) ? [[m, i]] : []))(["", "second", "third"].indexOf(/^(second|third) in\b/i.exec(m.label)?.[1].toLowerCase() ?? "none")));
  const decisions = [];
  const ballots = {};
  const nights = [];
  const seated = new Map(cast.map((c) => [c.name, dealt?.get(c.name) ?? c.group ?? null]));
  let alive = cast.map((c) => c.name);
  const say = (ep, kind, name, o = {}) => decisions.push({ ep, kind, name, method: o.method ?? "", type: o.type ?? "", units: o.units ?? null, postMerge: !!o.postMerge });

  // Who has the secret role: a few at the start, somebody recruited once one of them has gone.
  const role = new Map();
  if (secret) {
    const [hidden, open] = secret.roles;
    for (const n of alive) role.set(n, open);
    for (const n of R.some(alive, 3)) {
      role.set(n, hidden);
      say(1, "role", n, { method: hidden });
    }
  }
  const hidden = () => alive.filter((n) => role.get(n) === secret?.roles[0]);

  const last = finalists ?? blocks.season?.finale?.finalists ?? 3;
  const toLeave = leaves ?? Math.max(0, cast.length - last);
  const homeSegs = list(blocks.segments).filter((s) => s.onTheLine === "goingHome" && s.phase !== "finale");
  const homeOn = (n) => homeSegs.filter((s) => s.often !== "onePhase" || phaseAt(blocks, phaseStarts, n)?.id === s.phase);
  // How many go each night: spread over the episodes there are, never more than there are ways that night (one more on a night in `twoHome`).
  const nightsOn = Array.from({ length: episodes - 1 }, (_, i) => i + 1).filter((n) => !quiet.includes(n));
  const going = new Map();
  let left = toLeave;
  if (goingAt) {
    for (const [n, k] of Object.entries(goingAt)) going.set(Number(n), k);
    left = 0;
  } else if (leaves !== null) for (const n of R.some(nightsOn.filter((n) => n > 1), leaves)) going.set(n, 1);
  else
    for (let turn = 0; left > 0 && turn < 6; turn++)
      for (const n of nightsOn) {
        if (left <= 0) break;
        const room = Math.max(1, homeOn(n).length) + (twoHome.includes(n) ? 1 : 0);
        if ((going.get(n) ?? 0) < Math.min(room, turn + 1)) {
          going.set(n, (going.get(n) ?? 0) + 1);
          left--;
        }
      }
  // (More to go than there's room for: the rest go on the last nights before the finale.)
  for (let i = nightsOn.length - 1; left > 0; i = i > 0 ? i - 1 : nightsOn.length - 1, left--) going.set(nightsOn[i], (going.get(nightsOn[i]) ?? 0) + 1);

  // Whoever's up for it stays up for it till somebody leaves (Big Brother's nominees, over a week of three episodes).
  let carried = [];
  for (let n = 1; n <= episodes; n++) {
    const phase = phaseAt(blocks, phaseStarts, n);
    const finale = n === episodes;
    const ended = groupsEndAt(blocks, phaseStarts, n);
    const night = { n, phase: phase?.id ?? null, finale, out: [], won: [], risk: carried.filter((x) => alive.includes(x)), votes: null, scores: {}, order: null, moments: [] };
    // Whoever changed groups that night.
    for (const [name, group] of moves[n] ?? movesAt[n]?.(alive, call) ?? []) {
      if (!alive.includes(name)) continue;
      seated.set(name, group);
      say(n, "group", name, { method: group ?? "", postMerge: ended });
    }
    const grouped = !!blocks.cast.groups && !ended;
    const groups = () => [...new Set(alive.map((x) => seated.get(x)).filter(Boolean))];
    const inGroup = (g) => alive.filter((x) => seated.get(x) === g);
    // Two who play as one: a pair faces another pair, and goes home together.
    const paired = grouped && groups().length > 1 && groups().every((g) => inGroup(g).length <= 2);
    const did = (id, name, units = null) => {
      if (!has.has(id) || never.includes(id)) return;
      say(n, "event", name, { type: eventId(id), units, postMerge: ended });
      night.moments.push([id, name, units]);
    };
    const leave = (name, way) => {
      say(n, "elimination", name, { method: exitName(way), postMerge: ended });
      night.out.push({ name, way: exitName(way), means: way.means });
      alive = alive.filter((x) => x !== name);
    };
    let toGo = finale ? 0 : (going.get(n) ?? 0);
    const on = (s) => {
      if (s.often === "onePhase") return s.phase === "finale" ? finale : phase?.id === s.phase && !(finale && s.onTheLine === "goingHome");
      if (finale && s.onTheLine === "goingHome") return false;
      const range = segmentRange(s, phaseRanges(blocks, phaseStarts));
      if (!range || n < range.from || (range.until !== null && n > range.until)) return false;
      const said = runs?.(s, n);
      return said ?? (s.often === "everyEpisode" || R.yes(0.45));
    };
    const segs = list(blocks.segments).filter(on);
    const homes = segs.filter((s) => s.onTheLine === "goingHome" && ways.some((w) => w.cause?.segment === s.id));
    let homesLeft = homes.length;
    const wayOf = (s) => ways.filter((w) => w.cause?.segment === s.id);
    /** How many of the night's go home at this part: the rest of them have parts of their own to go at. */
    const share = () => {
      const k = Math.ceil(toGo / Math.max(1, homesLeft));
      homesLeft--;
      const take = Math.min(k, toGo);
      toGo -= take;
      return take;
    };
    // Who's safe tonight, and who won the night's first contest as a group (they skip the vote).
    const safe = new Set();
    let skip = null;

    for (const s of segs) {
      const home = homes.includes(s);
      const contest = ["result", "judges", "headToHead"].includes(s.decidedBy);
      // (The finale's own parts are played below, in their order, on whoever's left.)
      if (finale && s.phase === "finale") continue;
      const asGroups = grouped && ["groups", "groupsThenEach"].includes(s.takesPart) && groups().length > 1;
      if (contest && s.decides === "score") {
        for (const x of alive) {
          const v = R.int(18, 30);
          night.scores[x] = v;
          did(`${s.id}PerPoint`, x, v);
        }
        const by = [...alive].sort((a, b) => night.scores[b] - night.scores[a]);
        night.won.push({ seg: s, names: by.filter((x) => night.scores[x] === night.scores[by[0]]), score: night.scores[by[0]] });
        if (home) for (const x of by.slice(-share() || by.length)) leave(x, R.pick(wayOf(s)));
      } else if (contest && s.decidedBy === "headToHead" && !finale) {
        // Two at a time, from whoever's at risk; the one who loses goes, where it sends somebody home. Pairs face pairs.
        const [ones, homeOf] = paired ? [groups(), (g) => inGroup(g)] : [alive, (x) => [x]];
        const riskOf = new Set(night.risk.map((x) => (paired ? seated.get(x) : x)));
        const isSafe = (one) => homeOf(one).some((x) => safe.has(x));
        // (A night nobody goes on still has its face-off: both stay.)
        const goes = home ? share() : 0;
        const rounds = Math.max(1, Math.round(goes / (paired ? 2 : 1)));
        const fought = new Set();
        for (let k = 0; k < rounds; k++) {
          const free = ones.filter((x) => !fought.has(x) && homeOf(x).length);
          if (free.length < 2) break;
          const two = R.some(free.filter((x) => riskOf.has(x)), 2);
          while (two.length < 2) {
            const rest = free.filter((x) => !two.includes(x));
            two.push(R.pick(rest.filter((x) => !isSafe(x)).length ? rest.filter((x) => !isSafe(x)) : rest));
          }
          two.forEach((x) => fought.add(x));
          const [won, lost] = two.map(homeOf);
          for (const x of won) did(`${s.id}Won`, x);
          night.won.push({ seg: s, names: won, over: lost, ...(paired ? { group: two[0], overGroup: two[1] } : {}) });
          for (const x of lost) {
            if (goes) leave(x, R.pick(wayOf(s)));
            else if (!home) did(`${s.id}Lost`, x);
          }
        }
      } else if (contest) {
        const order = R.some(alive, alive.length);
        if (s.decides === "fullOrder") {
          night.order = { seg: s, names: order };
          did(`${s.id}First`, order[0]);
          did(`${s.id}Last`, order.at(-1));
          order.forEach((x, i) => did(`${s.id}Place`, x, i + 1));
          for (const [m, i] of ranked) if (m.from.segment === s.id && order[i]) did(m.id, order[i]);
          night.won.push({ seg: s, names: [order[0]] });
          if (home) for (const x of order.slice(order.length - share())) leave(x, R.pick(wayOf(s)));
        } else if (asGroups) {
          const g = R.pick(groups());
          const them = inGroup(g);
          for (const x of them) {
            did(s.groupWin === "won" ? `${s.id}Won` : `${s.id}GroupWon`, x);
            did(`${s.id}SharedReward`, x);
            if (s.onTheLine === "safety") safe.add(x);
          }
          skip = { seg: s.id, group: g };
          night.won.push({ seg: s, names: them, group: g });
        } else {
          did(`${s.id}Won`, order[0]);
          if (s.onTheLine === "safety") safe.add(order[0]);
          for (const [suffix, x] of s.decides === "topThree" ? [["Second", order[1]], ["Third", order[2]]] : s.decides === "bestAndWorst" ? [["Best", order[1]], ["Best", order[2]], ["Worst", order.at(-1)], ["Worst", order.at(-2)]] : []) if (x) did(`${s.id}${suffix}`, x);
          did(`${s.id}SharedReward`, order[0]);
          night.won.push({ seg: s, names: [order[0]] });
          if (home) for (const x of order.filter((y) => !safe.has(y)).slice(-share() || order.length)) leave(x, R.pick(wayOf(s)));
        }
        if (s.onTheLine === "advantage") did(`${s.id}EarnedAdvantage`, night.won.at(-1).names[0]);
      } else if (s.decidedBy === "vote" && s.voters === "cast") {
        // Whoever's there votes; a group whose win skips it doesn't come.
        const there = alive.filter((x) => !(skip && s.skippedBy === skip.seg && seated.get(x) === skip.group));
        const sends = home ? share() : 0;
        const atRisk = s.onTheLine === "atRisk";
        // Among those up for it, where the night has some, who don't vote on themselves; else anybody there who isn't safe.
        const block = home ? there.filter((x) => night.risk.includes(x) && !safe.has(x)) : [];
        const up = R.some(block.length > 1 ? block : there.filter((x) => !safe.has(x)), Math.min(3, Math.max(2, sends + 1)));
        if (there.length < 3 || !up.length) continue;
        const wrote = [];
        const target = up[0];
        // (What's cast for whoever it sends home is always the most.)
        for (const x of there.filter((y) => block.length < 2 || !block.includes(y))) {
          const others = up.slice(1).filter((y) => y !== x);
          const to = x !== target && (R.yes(0.68) || !others.length) ? target : (others.length ? R.pick(others) : R.pick(there.filter((y) => y !== x)));
          wrote.push([x, to]);
        }
        const count = new Map();
        for (const [, to] of wrote) count.set(to, (count.get(to) ?? 0) + 1);
        const most = [...count].sort((a, b) => b[1] - a[1]);
        const outs = sends ? most.slice(0, sends).map(([x]) => x) : [];
        if (atRisk) night.risk.push(...most.slice(0, 2).map(([x]) => x));
        const against = outs[0] ?? most[0][0];
        for (const [x, to] of wrote) {
          did(to === against ? `${s.id}VotedWithMajority` : `${s.id}VotedAgainstMajority`, x);
          if (outs.includes(to) && secret) did(role.get(to) === secret.roles[0] && role.get(x) !== secret.roles[0] ? `${secret.id}CaughtAt${s.id[0].toUpperCase()}${s.id.slice(1)}` : role.get(to) !== secret.roles[0] && role.get(x) === secret.roles[0] ? `${secret.id}FooledAt${s.id[0].toUpperCase()}${s.id.slice(1)}` : "", x);
        }
        for (const x of there) if (!outs.includes(x)) did(count.has(x) ? `${s.id}SurvivedVotes` : `${s.id}ZeroVotes`, x);
        if (atRisk) for (const x of most.slice(0, 2).map(([y]) => y)) did(`${s.id}AtRisk`, x);
        night.votes = { seg: s, wrote, count };
        ballots[n] = cast.map((c) => ({ name: c.name, [`${s.id}VotedFor`]: wrote.find(([x]) => x === c.name)?.[1] ?? null, [`${s.id}VotesReceived`]: there.includes(c.name) ? (count.get(c.name) ?? 0) : null, [`${s.id}Attended`]: there.includes(c.name) ? "yes" : "no" }));
        for (const x of outs) leave(x, R.pick(wayOf(s)));
      } else if (s.decidedBy === "vote" && s.voters === "secretGroup") {
        const from = alive.filter((x) => role.get(x) !== secret?.roles[0]);
        const sends = home ? share() : 0;
        if (sends) for (const x of R.some(from, sends)) leave(x, R.pick(wayOf(s)));
        else if (from.length) did(`${s.id}TargetedSurvived`, R.pick(from));
      } else if (s.decidedBy === "vote") {
        const sends = home ? share() : 0;
        const low = R.some(alive, sends + 1);
        for (const x of low.slice(0, sends)) leave(x, R.pick(wayOf(s)));
        if (low.at(-1)) did(`${s.id}Bottom`, low.at(-1));
      } else if (s.decidedBy === "pick") {
        const sends = home ? share() : 0;
        if (home) {
          const from = night.risk.filter((x) => alive.includes(x));
          const outs = R.some(from.length >= sends ? from : alive.filter((x) => !safe.has(x)), sends);
          for (const x of outs) leave(x, R.pick(wayOf(s)));
        } else {
          const up = R.some(alive.filter((x) => !safe.has(x)), s.onTheLine === "atRisk" ? (s.picks ?? 2) : 1);
          for (const x of up) did(`${s.id}Picked`, x);
          if (s.onTheLine === "atRisk") night.risk.push(...up);
        }
      }
    }
    // Anybody still to go (no part of tonight sends anyone home): by a way of their own.
    const own = ways.filter((w) => w.means === "out" && typeof w.cause === "string");
    for (const x of R.some(alive.filter((y) => !safe.has(y)), toGo)) leave(x, R.pick(own.length ? own : ways.filter((w) => w.means === "out")));

    // Twists and moments added by hand: a few a night, to a few people, never one the plan leaves out.
    for (const t of list(blocks.twists)) {
      if (t.type === "secretRole") {
        if (secret.canSwitch === "recruited" && hidden().length === 1 && alive.length > last + 4 && R.yes(0.6)) {
          const x = R.pick(alive.filter((y) => role.get(y) !== secret.roles[0]));
          role.set(x, secret.roles[0]);
          say(n, "role", x, { method: secret.roles[0] });
          did(`${t.id}Recruited`, x);
        }
        continue;
      }
      if (finale || !R.yes(rare * 1.6)) continue;
      const x = R.pick(alive);
      if (t.type === "advantage") did(R.yes(0.6) ? `${t.id}Got` : `${t.id}Played`, x);
      if (t.type === "sideTrip" && t.away !== "yes") did(`${t.id}Went`, x);
    }
    const ran = new Set(segs.map((s) => s.id));
    for (const m of moments.filter((x) => x.custom && x.answeredBy !== "league" && !never.includes(x.id))) {
      if (only[m.id] ? !only[m.id].includes(n) : !R.yes(m.reliability === "patchy" ? rare / 2 : rare)) continue;
      if (m.from.segment && !ran.has(m.from.segment)) continue;
      const people = alive.length ? alive : night.out.map((o) => o.name);
      for (const x of R.some(people, only[m.id] ? 1 : R.int(1, 2))) if (!ranked.some(([r]) => r.id === m.id)) did(m.id, x, m.ask?.type === "number" ? R.int(2, 9) * (m.per ?? 1) : m.ask?.type === "integer" ? 1 : null);
    }

    if (finale) {
      const wins = ways.find((w) => w.means === "winner");
      const over = ways.find((w) => w.means === "ending");
      // The finale's own parts in their order: one that sends somebody home cuts whoever comes last in it (`cuts`: how many).
      const parts = list(blocks.segments).filter((s) => s.phase === "finale");
      const cutBy = (s) => ways.find((w) => w.cause?.segment === s.id);
      const place = (s, order) => {
        if (s.decides === "fullOrder") {
          did(`${s.id}First`, order[0]);
          if (order.length > 1) did(`${s.id}Last`, order.at(-1));
          order.forEach((x, i) => did(`${s.id}Place`, x, i + 1));
        } else if (["result", "judges", "headToHead"].includes(s.decidedBy) && s.decides !== "score") did(`${s.id}Won`, order[0]);
        night.won.push({ seg: s, names: [order[0]] });
      };
      const cut = [];
      for (const s of parts.filter(cutBy)) {
        const order = R.some(alive, alive.length);
        place(s, order);
        for (const x of order.slice(order.length - Math.min(cuts[s.id] ?? s.cuts ?? 1, order.length - winners))) {
          leave(x, cutBy(s));
          cut.unshift(x);
        }
      }
      // The end: whoever's left finishes in some order, the winner last said.
      const order = R.some(alive, alive.length);
      // (Several win only as one side: the secret one where it has the numbers, else the others.)
      if (secret && winners > 1) {
        const side = [hidden(), order.filter((x) => role.get(x) !== secret.roles[0])].find((s) => s.length >= winners);
        if (side) order.sort((a, b) => Number(side.includes(b)) - Number(side.includes(a)));
      }
      const won = order.slice(0, winners);
      const ends = ways.filter((w) => w.means === "finalist" && !w.cause);
      const rest = order.slice(won.length).reverse();
      night.finish = [...order, ...cut];
      for (const s of parts.filter((x) => !cutBy(x) && ["result", "judges", "headToHead"].includes(x.decidedBy))) place(s, order);
      if (wins) {
        for (const [i, x] of rest.entries()) {
          // (A rulebook with more than one way to finish says them lowest place first.)
          const way = ends.length > 1 ? ends[Math.min(ends.length - 1, Math.max(0, ends.length - (rest.length - i)))] : ends[0];
          if (way) leave(x, way);
        }
        for (const x of won) leave(x, wins);
      } else if (over) for (const x of order) leave(x, over);
    } else if (!night.out.length) decisions.push({ ep: n, kind: "noexit", name: "", method: "", type: "", units: null, postMerge: ended });
    carried = night.out.length ? [] : night.risk;
    after?.(night, { R, did, alive, role, say });
    nights.push(night);
  }
  return { decisions, ballots, nights, role };
}

module.exports = { madeUp, chance };
