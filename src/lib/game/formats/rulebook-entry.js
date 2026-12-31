// Score it's answer types, from a rulebook's blocks (docs/PLAN-casual-backend.md 2.8g). The designs it serves:
// docs/design-round/casual-r2f-spec.md (the types and their pictures) and Round 2l's approach B (decisions.md, 2026-11-28: the
// picker is the editor, who and what either first, Big Brother's Veto meeting on one screen). What someone watching can record
// in one go, and how: the UI maps each type to its picture and its screen once, for every show, with no show's own code.
//
//   entryShapes(blocks) -> { unit, segments: [{ id, name, often, phase?, stake?, entries }], anyTime: [entry] }
//
// An entry: { key, label, type, moments: [moment ids it records], who, picker?, count?, places?, orOne?, records?, wayOut?,
//             replacement?, whom? }. Every result maps back to its entry by its moment (approach B: tap a result, its picker).
//   type     lands      nothing more to ask (a talk show's yes or no)
//            tally      +1 for the night, no one named (a talk show's each-time moment)
//            tallyWho   +1, naming one of the cast if it was one (who: 'optional', 2.8e)
//            one        one person or team (won it)
//            any        any number of them (got votes, played an advantage)
//            exactly    exactly `count` of them, the last tap saves (picks, 2.8a: Big Brother's nominees)
//            count      +1 to someone each time (cried)
//            amount     a number for someone (a tip share, a judge's score)
//            votes      a vote by the cast: whose name, vote by vote, then who's out (`wayOut`: the ways out it causes)
//            faceOff    one of two (head to head; `wayOut`: the ways out it causes, when the one who loses goes home)
//            order      finishing places (`places`: 3 for the top three, 'full' for first to last)
//            group      a group wins (`orOne`: until the groups end, then one person: groupsThenEach)
//            save       one of them saved, or none ("Not used"), then whoever's named in their place (`replacement`: its own
//                       who and picker; replaced, 2.8b)
//            member     a team, then which of its two (oneMember, 2.8c; `records`: the question it's recorded under)
//            whom       who played it, then on whom (onWhom, 2.8d; `whom`: who it can be played on)
//   who      who can be the answer:
//            { among: 'everyone' | 'episode' | 'named', named?: { in: [moment ids], out: [moment ids] }, except?: [rule], because? }
//            'named' is whoever tonight's results named in `in` (picked at the Nomination Ceremony, named as the replacement),
//            less whoever they named in `out` (saved at the Veto Meeting, won the Blockbuster), from the segments before this
//            one: only where the rulebook's own blocks say a segment is for them. The words are the show's own segments', never a
//            word of ours for that set (the user, 2026-11-28: "at risk" isn't every show's).
//            A rule is { wonAt: segment } (won it alone), { groupWonAt: segment } (in the group that won it), { named: [moment
//            ids] } (named by any of tonight's results for them) or 'self' (whoever played it, for whom).
//   picker   whose winner picks ({ wonAt: segment }: pickedBy), so a screen can name them ("Angela holds the Veto").
//
//   storedNames(blocks, aliases) -> { moments, ways }   what a season keeps those by, for whoever puts one in by hand: the entries' moments as
//                    its events (a Set: the rulebook's own id, or the one an older format had for it), and the ways out by their words, lower
//                    case, as it writes them (a Map). A way out's own moment isn't a moment to put in: leaving is, and it follows.
//
// Only moments that are on are recorded (momentsFor); a segment with nothing to record has no entries. Plain CommonJS,
// browser-safe, like everything in formats/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { kindOf, groupKinds, hasGroupWin, winsOf, cap } = require('./rulebook-schema.js');
const { momentsFor, the } = require('./rulebook-moments.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v : []);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// "a, b or c".
const orList = (xs) => (xs.length < 3 ? xs.join(' or ') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);

/** What the ways out of one vote have in common, as the show says it: "Banished as a Faithful" and "Banished as a Traitor" are "Banished". */
function sharedWay(names) {
  const split = names.map((n) => String(n || '').trim().split(/\s+/));
  if (!split.length) return '';
  const same = [];
  for (let i = 0; i < split[0].length && split.every((w) => (w[i] || '').toLowerCase() === split[0][i].toLowerCase()); i++) same.push(split[0][i]);
  while (same.length > 1 && /^(as|by|a|an|the|for|at|in|on|of)$/i.test(same[same.length - 1])) same.pop();
  return same.join(' ');
}
/** The thing itself, from having had it done to you: "Banished" is a Banishment, "Eliminated" an Elimination, "Voted out" a Vote out. '' for a word this can't turn. */
function nounOfWay(way) {
  const w = String(way || '').trim();
  if (/^voted\b/i.test(w)) return cap(w.replace(/^voted/i, 'vote').toLowerCase());
  if (/^\w+ished$/i.test(w)) return cap(w.toLowerCase().replace(/ed$/, 'ment'));
  if (/^\w+[ai]ted$/i.test(w) || /^\w+cted$/i.test(w)) return cap(w.toLowerCase().replace(/ed$/, 'ion'));
  if (/^\w+elled$/i.test(w)) return cap(w.toLowerCase().replace(/elled$/, 'ulsion'));
  if (/^\w+dered$/i.test(w)) return cap(w.toLowerCase().replace(/ed$/, ''));
  return '';
}

function entryShapes(blocks) {
  const b = isObj(blocks) ? blocks : {};
  const talk = kindOf(b) === 'talk';
  const unit = talk ? 'episode' : (b.cast && b.cast.unit) || 'people';
  const on = new Map(momentsFor(b).map((m) => [m.id, m]));
  const has = (id) => on.has(id);
  const ids = (...xs) => xs.filter(has);
  const segs = list(b.segments).filter(isObj);
  const groupWord = (groupKinds(b)[0] || {}).singular || 'group';
  const everyone = { among: 'everyone' };
  const byId = new Map(segs.map((s) => [s.id, s]));

  // Who a pick names: picked, or, with the pick's own moments off, whoever it puts on the line.
  const pickedOf = (s) => (has(`${s.id}Picked`) ? `${s.id}Picked` : s.onTheLine === 'atRisk' && has(`${s.id}AtRisk`) ? `${s.id}AtRisk` : null);
  // What one segment's results do to who's named: who they add (and in what words), who they take off.
  const namesOf = (s) => {
    const add = [];
    const off = [];
    if (s.decidedBy === 'pick' && s.replaced === true) {
      if (has(`${s.id}Saved`)) off.push([`${s.id}Saved`, `was saved at ${the(s.name)}`]);
      if (has(`${s.id}Replacement`)) add.push([`${s.id}Replacement`, `was named as the replacement at ${the(s.name)}`]);
    } else if (s.decidedBy === 'pick' && s.onTheLine === 'atRisk' && pickedOf(s)) add.push([pickedOf(s), `was picked at ${the(s.name)}`]);
    else if (s.onTheLine === 'atRisk' && has(`${s.id}AtRisk`)) add.push([`${s.id}AtRisk`, `was named at ${the(s.name)}`]);
    // A contest only they're in, for safety: its winner comes off (Big Brother's Blockbuster).
    if (s.takesPart === 'atRisk' && s.onTheLine === 'safety' && winsOf(s) && has(`${s.id}Won`)) off.push([`${s.id}Won`, `won ${the(s.name)}`]);
    return { add, off };
  };
  // Whoever the segments before `s` named, less whoever they took off: null when none of them names anyone.
  const namedBefore = (s) => {
    const add = [];
    const off = [];
    for (const x of segs.slice(0, segs.indexOf(s))) {
      const n = namesOf(x);
      add.push(...n.add);
      off.push(...n.off);
    }
    if (!add.length) return null;
    const words = (xs) => orList(xs.map(([, w], i) => (i ? w.replace(/^was /, '') : w)));
    return {
      among: 'named', named: { in: add.map(([id]) => id), out: off.map(([id]) => id) },
      because: `Whoever ${words(add)}${off.length ? `, less whoever ${words(off)}` : ''}`,
    };
  };
  // A segment for whoever the ones before it named (the rulebook's own takesPart), when one did; else null.
  const forNamed = (s) => (s.takesPart === 'atRisk' ? namedBefore(s) : null);

  const custom = (m) => {
    const ask = m.ask || {};
    if (talk) {
      if (ask.type === 'answer') return { key: m.id, label: m.label, type: 'lands', moments: [m.id], who: { among: 'episode' } };
      return { key: m.id, label: m.label, type: m.who === 'optional' ? 'tallyWho' : 'tally', moments: [m.id], who: { among: 'episode' } };
    }
    const type = ask.type === 'answer' ? 'any' : ask.type === 'number' ? 'amount' : 'count';
    const seg = m.from.segment ? byId.get(m.from.segment) : null;
    const except = list(m.unless).length && seg ? [{ wonAt: seg.id }, ...(hasGroupWin(seg, b) ? [{ groupWonAt: seg.id }] : [])] : null;
    return { key: m.id, label: m.label, type, moments: [m.id], who: except ? { among: 'everyone', except, because: `Not whoever won ${the(seg.name)}` } : everyone };
  };

  // The show's own word for going home by a vote ("Banished", and its Banishment), where it isn't being voted out.
  const outWord = (ways) => {
    const word = sharedWay(list(b.waysOut).filter((w) => isObj(w) && ways.includes(w.id)).map((w) => w.name));
    const noun = nounOfWay(word);
    return noun && !/^vote out$/i.test(noun) ? { out: { word, noun } } : {};
  };

  const segmentEntries = (s) => {
    const out = [];
    const add = (e) => out.push(e);
    const picker = s.decidedBy === 'pick' && typeof s.pickedBy === 'string' && byId.has(s.pickedBy) ? { picker: { wonAt: s.pickedBy } } : {};
    if (['result', 'judges', 'headToHead'].includes(s.decidedBy)) {
      const won = ids(`${s.id}Won`);
      const groupWon = ids(`${s.id}GroupWon`);
      // A contest only the ones named before it are in (Big Brother's Blockbuster): only they can win it.
      const contest = forNamed(s) || everyone;
      // Head to head: the one who loses goes home where a way out says this segment causes it (Survivor's fire-making).
      const ways = list(b.waysOut).filter((w) => isObj(w) && w.means === 'out' && isObj(w.cause) && w.cause.segment === s.id).map((w) => w.id);
      if (s.decidedBy === 'headToHead') add({ key: s.id, label: s.name, type: 'faceOff', moments: ids(`${s.id}Won`, `${s.id}Lost`), ...(ways.length ? { wayOut: ways } : {}), who: contest });
      else if (s.decides === 'topThree') add({ key: s.id, label: s.name, type: 'order', places: 3, moments: ids(`${s.id}Won`, `${s.id}Second`, `${s.id}Third`), who: contest });
      else if (s.decides === 'fullOrder') add({ key: s.id, label: s.name, type: 'order', places: 'full', moments: ids(`${s.id}First`, `${s.id}Last`), who: contest });
      else if (s.decides === 'score') add({ key: s.id, label: s.name, type: 'amount', moments: ids(`${s.id}PerPoint`), who: contest });
      else if (s.decides === 'bestAndWorst') {
        add({ key: `${s.id}Best`, label: `Best at ${s.name}`, type: 'any', moments: ids(`${s.id}Best`), who: contest });
        add({ key: `${s.id}Worst`, label: `Worst at ${s.name}`, type: 'any', moments: ids(`${s.id}Worst`), who: contest });
      } else if (hasGroupWin(s, b) && (won.length || groupWon.length)) {
        add({ key: s.id, label: s.name, type: 'group', orOne: s.takesPart === 'groupsThenEach', moments: [...groupWon, ...won], who: everyone });
      } else if (won.length) add({ key: s.id, label: s.name, type: s.takesPart === 'drawn' ? 'any' : 'one', moments: won, who: contest });
      // A won segment's group win of its own, when it's both (a group's win scored apart from winning alone).
      if (hasGroupWin(s, b) && groupWon.length && out[0] && out[0].type !== 'group') add({ key: `${s.id}Group`, label: `${cap(groupWord)} won ${s.name}`, type: 'group', moments: groupWon, who: everyone });
    } else if (s.decidedBy === 'vote' && s.voters === 'cast') {
      const wayOut = list(b.waysOut).filter((w) => isObj(w) && w.means === 'out' && isObj(w.cause) && w.cause.segment === s.id).map((w) => w.id);
      const skips = s.skippedBy ? byId.get(s.skippedBy) : null;
      const who = forNamed(s)
        || (skips ? { among: 'everyone', except: [{ groupWonAt: skips.id }], because: `The ${groupWord} that wins ${the(skips.name)} skips ${s.name}` } : everyone);
      add({ key: s.id, label: s.name, type: 'votes', moments: ids(`${s.id}ZeroVotes`, `${s.id}SurvivedVotes`, `${s.id}VotedWithMajority`, `${s.id}VotedAgainstMajority`), wayOut, ...outWord(wayOut), who });
    } else if (s.decidedBy === 'vote') {
      const who = forNamed(s) || everyone;
      if (has(`${s.id}TargetedSurvived`)) add({ key: s.id, label: s.name, type: 'any', moments: [`${s.id}TargetedSurvived`], who });
      if (has(`${s.id}Bottom`)) add({ key: `${s.id}Bottom`, label: `In the bottom at ${s.name}`, type: 'any', moments: [`${s.id}Bottom`], who });
      if (has(`${s.id}Saved`)) add({ key: `${s.id}Saved`, label: `Saved at ${s.name}`, type: 'any', moments: [`${s.id}Saved`], who });
    } else if (s.decidedBy === 'pick' && s.replaced === true) {
      // One of them saved (or none), then someone named in their place by whoever picked them: not anyone picked or named
      // before, not whoever picks either time, not anyone who won a segment that kept them safe (Big Brother's: "not Taylor,
      // Angela, or the two who were up").
      const before = segs.slice(0, segs.indexOf(s));
      const putBy = before.filter((x) => namesOf(x).add.length);
      const named = putBy.flatMap((x) => namesOf(x).add.map(([id]) => id));
      const pickers = [...new Set([...putBy.map((x) => x.pickedBy), s.pickedBy].filter((id) => typeof id === 'string' && byId.has(id)))];
      const safe = before.filter((x) => x.onTheLine === 'safety' && winsOf(x) && !pickers.includes(x.id) && has(`${x.id}Won`)).map((x) => x.id);
      const notWon = [...pickers, ...safe].map((id) => `whoever won ${the(byId.get(id).name)}`);
      const notNamed = putBy.map((x) => `anyone ${namesOf(x).add[0][1].replace(/^was /, '')}`);
      const lastPick = [...putBy].reverse().find((x) => x.decidedBy === 'pick' && typeof x.pickedBy === 'string' && byId.has(x.pickedBy));
      add({
        key: s.id, label: s.name, type: 'save', moments: ids(`${s.id}Saved`, `${s.id}Replacement`), ...picker,
        who: namedBefore(s) || everyone,
        replacement: {
          among: 'everyone', except: [...(named.length ? [{ named }] : []), ...[...pickers, ...safe].map((id) => ({ wonAt: id }))],
          because: `Not ${orList([...notWon, ...notNamed])}`,
          ...(lastPick ? { picker: { wonAt: lastPick.pickedBy } } : {}),
        },
      });
    } else if (s.decidedBy === 'pick') {
      const picked = pickedOf(s);
      const who = forNamed(s) || everyone;
      if (picked) add({ key: s.id, label: s.name, ...(Number.isInteger(s.picks) ? { type: 'exactly', count: s.picks } : { type: 'any' }), moments: [picked], who, ...picker });
      if (has(`${s.id}PickedFirst`)) add({ key: `${s.id}First`, label: `Picked first at ${s.name}`, type: 'one', moments: [`${s.id}PickedFirst`], who, ...picker });
      if (has(`${s.id}NotPicked`)) add({ key: `${s.id}Not`, label: `Not picked at ${s.name}`, type: 'any', moments: [`${s.id}NotPicked`], who, ...picker });
    }
    // Going home by it, however it's settled (the Traitors' own murder, a chef sent home by the judges): each way out it causes, by the show's name for it.
    // A vote by the cast and a face-off ask it themselves (`wayOut`).
    const asked = new Set(out.flatMap((e) => e.wayOut || []));
    for (const w of list(b.waysOut)) if (isObj(w) && w.means === 'out' && isObj(w.cause) && w.cause.segment === s.id && !asked.has(w.id) && has(w.id)) add({ key: w.id, label: w.name, type: 'one', moments: [w.id], who: forNamed(s) || everyone });
    // What's on the line, beyond the result itself.
    if (has(`${s.id}EarnedAdvantage`)) add({ key: `${s.id}Advantage`, label: on.get(`${s.id}EarnedAdvantage`).label, type: 'one', moments: [`${s.id}EarnedAdvantage`], who: everyone });
    if (has(`${s.id}SharedReward`)) add({ key: `${s.id}Shared`, label: on.get(`${s.id}SharedReward`).label, type: 'any', moments: [`${s.id}SharedReward`], who: everyone });
    if (has(`${s.id}AtRisk`) && s.decidedBy !== 'pick') add({ key: `${s.id}Named`, label: on.get(`${s.id}AtRisk`).label, type: 'any', moments: [`${s.id}AtRisk`], who: everyone });
    // One member of each team does it: the team, then which of its two (recorded, scoring nothing).
    if (s.oneMember === true && unit === 'pairs') add({ key: `${s.id}Member`, label: s.name, type: 'member', moments: [], records: [`${s.id}Member`], who: everyone });
    // The moments added by hand during it.
    for (const m of on.values()) if (m.custom && m.from.segment === s.id) add(custom(m));
    return out.filter((e) => e.moments.length || e.type === 'member');
  };

  const segments = segs.map((s) => ({
    id: s.id, name: s.name, often: s.often, ...(s.phase ? { phase: s.phase } : {}), ...(s.onTheLine && s.onTheLine !== 'nothing' ? { stake: s.onTheLine } : {}),
    entries: segmentEntries(s),
  }));

  // Any time: the twists' moments (who, then on whom where it's known), the ways out no segment causes, the moments added by hand.
  const anyTime = [];
  for (const t of list(b.twists).filter(isObj)) {
    const mine = [...on.values()].filter((m) => !m.custom && m.from.twist === t.id && (m.ask || m.instead));
    const pair = t.type === 'advantage' && t.onWhom === true
      ? [[`${t.id}SavedSomeone`, `${t.id}SavedByOther`], [`${t.id}PlayedOnSomeone`, `${t.id}UsedAgainst`]].filter(([by, to]) => has(by) && has(to))
      : [];
    const paired = new Set(pair.flat());
    for (const [by, to] of pair) anyTime.push({ key: by, label: on.get(by).label, type: 'whom', moments: [by, to], records: [`${t.id}PlayedOn`], who: everyone, whom: { among: 'everyone', except: ['self'] } });
    for (const m of mine) if (!paired.has(m.id)) anyTime.push({ key: m.id, label: m.label, type: 'any', moments: [m.id], who: everyone });
    for (const m of on.values()) if (m.custom && m.from.twist === t.id) anyTime.push(custom(m));
  }
  for (const w of list(b.waysOut).filter(isObj)) {
    if (w.means !== 'out' || isObj(w.cause)) continue;
    if (has(w.id)) anyTime.push({ key: w.id, label: w.name, type: 'one', moments: [w.id], who: everyone });
  }
  for (const m of on.values()) if (m.custom && !m.from.segment && !m.from.twist) anyTime.push(custom(m));

  // How often each comes up, as the rulebook says of a moment added by hand or a way out.
  const often = new Map([...list(b.customMoments), ...list(b.waysOut)].filter((x) => isObj(x) && x.happens).map((x) => [x.id, x.happens]));
  if (often.size) for (const e of [...segments.flatMap((s) => s.entries), ...anyTime]) if (often.has(e.key)) e.happens = often.get(e.key);

  return { unit, segments, anyTime };
}

function storedNames(blocks, aliases) {
  const { events = {}, exits = {} } = isObj(aliases) ? aliases : {};
  const ways = list(isObj(blocks) && blocks.waysOut).filter((w) => isObj(w) && typeof w.id === 'string');
  const leaving = new Set(ways.map((w) => w.id));
  const { segments, anyTime } = entryShapes(blocks);
  const moments = [...segments.flatMap((s) => s.entries), ...anyTime].flatMap((e) => e.moments).filter((m) => !leaving.has(m));
  return { moments: new Set(moments.map((m) => events[m] || m)), ways: new Map(ways.map((w) => [String(w.name || w.id).toLowerCase(), exits[w.id] || w.name || w.id])) };
}

module.exports = { entryShapes, storedNames };
