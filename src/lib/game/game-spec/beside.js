// What a game pays in fixed points beside its moments: a question's worth and what's staked on it, what one worth more early loses, a head start for newcomers, a race's target, a bounty, a secret
// role, a side bet. A show's moments are in points (formats/scale.js: a step is SCALE of them), so all of it is written in steps by whoever makes the game (roll.js, start-gallery) and made points
// here, once, and a game that changes what it's scored by keeps each of them worth as much beside the rest. A sport's points, and a game not scored by what people do, are as they're written.
//
// Pure CommonJS with no engine in it, like the rest of game-spec.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see schema.js */
const { SCALE, scaled } = require('../formats/scale.js');

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** What a step is worth beside this game's own points: SCALE in a show's game scored by its moments' points, else 1 (a hit is a hit: score.hits). */
function besideUnit(spec, sport) {
  if (sport || !isObj(spec) || Array.isArray(spec.stages)) return 1;
  const score = isObj(spec.score) ? spec.score : null;
  if (!score) return spec.preset === 'weekly-lineup' ? SCALE : 1;
  return score.by === 'moments' && score.hits === undefined ? SCALE : 1;
}

const put = (o, key, by, up) => (isObj(o) && typeof o[key] === 'number' ? { ...o, [key]: up ? Math.ceil(scaled(o[key], by)) : scaled(o[key], by) } : o);

/** The spec with everything it pays beside its moments `by` times over (a copy; the rest is the same objects). `up`: whole numbers, the most of the two. Not one in stages: each is its own game. */
function payTimes(spec, by, up = false) {
  if ((by === 1 && !up) || !isObj(spec)) return spec;
  const out = { ...spec };
  if (isObj(spec.score)) {
    out.score = { ...spec.score };
    for (const k of ['bounty', 'roles']) if (isObj(spec.score[k])) out.score[k] = put(spec.score[k], 'points', by);
  }
  if (isObj(spec.rank)) {
    out.rank = { ...spec.rank };
    if (isObj(spec.rank.race)) out.rank.race = put(spec.rank.race, 'to', by, up);
    if (isObj(spec.rank.handicap)) out.rank.handicap = put(spec.rank.handicap, 'points', by, up);
  }
  if (Array.isArray(spec.ask))
    out.ask = spec.ask.map((q) => {
      if (!isObj(q)) return q;
      let x = put(put(q, 'points', by, up), 'wager', by, up);
      if (isObj(q.teams)) x = { ...x, teams: put(q.teams, 'points', by, up) };
      return isObj(x.shrink) ? { ...x, shrink: put(x.shrink, 'points', by, up) } : x;
    });
  if (isObj(spec.extras) && isObj(spec.extras.bets)) out.extras = { ...spec.extras, bets: put(spec.extras.bets, 'points', by, up) };
  return out;
}

/** A game changed by `make`, which writes what it pays in steps: read in steps, changed, and put back in points, by what each is scored by. */
function inSteps(spec, sport, make) {
  const from = besideUnit(spec, sport);
  const out = make(payTimes(spec, 1 / from));
  return beside(out, sport, from);
}
/** One made in steps, in points; a game in stages, each stage its own. `from`: what it was before, so one that no longer counts in points keeps whole numbers. */
function beside(spec, sport, from = 1) {
  if (isObj(spec) && Array.isArray(spec.stages)) return { ...spec, stages: spec.stages.map((x) => (isObj(x) && isObj(x.game) ? { ...x, game: beside(x.game, sport, from) } : x)) };
  const to = besideUnit(spec, sport);
  // (Halves only ever come of dividing, so a game no longer in points is rounded up to what it can hold.)
  return payTimes(spec, to, to < from);
}
/** `after`, which was `before` until something on it was set in points: a change of what it's scored by takes the rest with it. */
function keptBeside(before, after, sport) {
  const [from, to] = [besideUnit(before, sport), besideUnit(after, sport)];
  return from === to || Array.isArray(after && after.stages) || Array.isArray(before && before.stages) ? after : payTimes(after, to / from, to < from);
}

module.exports = { besideUnit, payTimes, inSteps, beside, keptBeside };
