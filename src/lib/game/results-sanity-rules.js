// Which contests and votes a show has, from its rulebook, for the checks on an episode's results (results-sanity.js): each with its moments as the
// season stores them. Apart from the checks themselves, so a screen that runs those doesn't load the rulebook's code.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as the engine's own files are */
const { hasGroupWin } = require('./formats/rulebook-schema.js');
const { momentsFor } = require('./formats/rulebook-moments.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

function sanityRules(blocks, aliases) {
  const b = blocks || {};
  const { events = {}, exits = {} } = aliases || {};
  const on = new Set(momentsFor(b).map((m) => m.id));
  const kept = (pairs) => Object.fromEntries(pairs.filter(([, id]) => on.has(id)).map(([k, id]) => [k, events[id] || id]));
  const wayName = (w) => String(exits[w.id] || w.name || w.id).toLowerCase();
  const contests = [];
  const votes = [];
  for (const s of list(b.segments)) {
    if (['result', 'judges', 'headToHead'].includes(s.decidedBy)) {
      const at = kept([['won', `${s.id}Won`], ['second', `${s.id}Second`], ['third', `${s.id}Third`], ['first', `${s.id}First`], ['last', `${s.id}Last`], ['lost', `${s.id}Lost`]]);
      if (!Object.keys(at).length) continue;
      // A side's win counted as each of its people's, two who play as one, a draw anybody can be in, and a duel held as often as it takes: many can win those.
      const side = hasGroupWin(s, b) && s.groupWin === 'won';
      const alone = !side && s.decidedBy !== 'headToHead' && s.decides !== 'bestAndWorst' && ['everyone', 'atRisk', 'groupsThenEach'].includes(s.takesPart || 'everyone') && (b.cast || {}).unit !== 'pairs';
      contests.push({ id: s.id, name: s.name, alone, ...at });
    } else if (s.decidedBy === 'vote' && s.voters === 'cast') {
      const ways = list(b.waysOut).filter((w) => w.means === 'out' && w.cause && w.cause.segment === s.id).map(wayName);
      votes.push({ id: s.id, name: s.name, ...kept([['none', `${s.id}ZeroVotes`], ['got', `${s.id}SurvivedVotes`], ['right', `${s.id}VotedWithMajority`], ['wrong', `${s.id}VotedAgainstMajority`]]), exits: ways });
    }
  }
  return { contests, votes, wins: list(b.waysOut).filter((w) => w.means === 'winner').map(wayName) };
}

module.exports = { sanityRules };
