// What a story keeps of its people (docs/PLAN-story-games.md; the user, 2026-12-26: "So many small nuances aren't covered in recaps"). On a scripted show our AI is believed only on what
// every recap says of a character: killed off, written out, back again, got together, broke up. Anything finer ("Used magic", "Began a friendship") came back wrong or half told, so it isn't
// asked, counted or shown, whoever's rulebook has it: one written before this has eight of them. A moment a person added is theirs, and stays.
//
// ONE PLACE. rulebook-moments.js momentsFor asks it of every moment a rulebook builds, and switches off what doesn't hold (`off`, as a moment a rulebook switches off itself), so the weekly
// question, the read of an answer, stats, episodes, calls and new games are all without them by themselves. Rules compiled before are read through heldData (db/rulebooks.js), and a season's
// results through goneIds (season-stats.ts): nothing saved is changed or deleted, and no show is named.
//
// A GAME BEING PLAYED KEEPS ITS RULES. One whose copy of the rules has any of them reads them whole to its end (`blocks.everything`, only ever put on in memory: db/rulebooks.js).
//
// Plain CommonJS, browser-safe, like everything in formats/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { isReturn } = require('../stints.js');
const { FUN_LETTERS, FUN_MOST, lettersIn, pickCounts } = require('./fun-counts.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v : []);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Things a story's known for that whoever's watching can count by eye ("Used magic"): how many it has at most, and how long each may be. Our AI names them (fun-counts.js: which are any fun) and
 *  never counts one. */
const WATCH_MOST = FUN_MOST;
const WATCH_LETTERS = FUN_LETTERS;

/** Whether a rulebook is a story's: a scripted series. */
const isStory = (blocks) => isObj(blocks) && blocks.kind === 'series' && blocks.start === 'scripted';

/** The two things every recap says of two people, as a story's rulebook has them from now on. */
const TOGETHER = [
  { id: 'gotTogether', label: 'Got together', question: 'This episode, who became a couple with someone (a first romance between them, an engagement or a wedding), as recaps say it plainly?' },
  { id: 'brokeUp', label: 'Broke up', question: 'This episode, who broke up with someone they were a couple with, as recaps say it plainly?' },
].map((m) => ({ ...m, counted: 'yesNo', answeredBy: 'research', reliability: 'reliable' }));

// "A romantic relationship begins", "Got together", "Ended a romance": the same said another way, in a rulebook from before. Never "Engaged in a fight", nor what's only about a relationship.
const COUPLE = /\bromances?\b|\bromantic\b|\b(?:got|gets?|getting) (?:back )?together\b|\b(?:broke|breaks?|split) up\b|\b(?:got|gets?|became|becomes?|is|are) engaged\b(?! in\b)|\b(?:got|gets?) (?:married|divorced)\b|\bmarrie[sd]\b|\bbecame a couple\b/i;
const TURN = /\b(?:beg[ia]n|begins|start(?:s|ed)?|end(?:s|ed)?|new|got|gets?|broke|breaks?|split|became|becomes?|is|are|marrie[sd])\b/i;

const OVER = /\b(?:end(?:s|ed)?|broke|breaks?|split|divorced)\b/i;

/** Whether a moment says two people got together or broke up, however it's put. */
const ofACouple = (label) => COUPLE.test(label) && TURN.test(label);

/**
 * A story's rulebook as our AI is to have it, in place, whatever it answered: the two moments of a couple and no other of its own, and three things to count by eye (`watchFor`, picked from the
 * eight it gave: fun-counts.js; the rest that would do are `watchSpares`). `keep`: labels a rulebook being checked has already, which stay in it as they are (one that doesn't hold is only not
 * read). `names`: everybody in it, so nobody's name is one of the things. -> what was left out, by name.
 */
function tidyStory(blocks, { keep = [], names = [] } = {}) {
  if (!isStory(blocks)) {
    if (isObj(blocks)) {
      delete blocks.watchFor;
      delete blocks.watchSpares;
    }
    return [];
  }
  const had = new Set(keep.map((l) => String(l).trim().toLowerCase()));
  const all = list(blocks.customMoments).filter((m) => isObj(m) && typeof m.label === 'string');
  const stay = all.filter((m) => had.has(m.label.trim().toLowerCase()));
  for (const t of TOGETHER) if (!stay.some((m) => ofACouple(m.label) && OVER.test(m.label) === OVER.test(t.label))) stay.push({ ...t });
  blocks.customMoments = stay;
  const fun = pickCounts(
    list(blocks.watchFor).filter((w) => isObj(w) && !ofACouple(String(w.label))),
    { show: blocks.show, names, taken: stay.map((m) => m.id) }
  );
  if (fun.picks.length) blocks.watchFor = fun.picks;
  else delete blocks.watchFor;
  // (Picked already, and here again: what was spare then still is.)
  if (fun.spares.length) blocks.watchSpares = fun.spares;
  else if (!fun.picks.length || !list(blocks.watchSpares).length) delete blocks.watchSpares;
  const ids = new Set(stay.map((m) => m.id));
  const points = isObj(blocks.points) ? blocks.points : {};
  const gone = all.filter((m) => !stay.includes(m));
  for (const m of gone) if (!ids.has(m.id)) delete points[m.id];
  return gone.filter((m) => !ofACouple(m.label)).map((m) => m.label);
}

/** Whether a moment added to a rulebook is a person's: looked up for a couch or a season from an episode on, or with no word on how well recaps tell it, which our AI's always have. */
const byHand = (m) => !!m.custom && (m.addedFrom !== undefined || m.aiFrom !== undefined || !m.reliability);

/** Whether a moment a story's rulebook builds (rulebook-moments.js) is one our AI is believed on, or a person's own. */
function holdsOnStory(m, blocks) {
  if (m.from.wayOut) return ['out', 'outForOne'].includes((list(blocks.waysOut).find((w) => w && w.id === m.from.wayOut) || {}).means);
  if (!m.custom) return isReturn(m.id);
  return byHand(m) || ofACouple(m.label);
}

/**
 * What a story's rules have for whoever's watching to count by eye, up to three: what setup asked for (`watchFor`); on a rulebook from before it asked, what our AI had thought of counting each time
 * it happened, only never something to be sure of from a recap. [] for any other show. A season's own three, once it has them, stand before these (src/lib/server/fun-counts.ts watchOn).
 */
function watchOf(blocks) {
  if (!isStory(blocks)) return [];
  if (list(blocks.watchFor).length) return blocks.watchFor.slice(0, WATCH_MOST).map((w) => ({ id: w.id, label: w.label, ...(w.kind ? { kind: w.kind } : {}) }));
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the two read each other
  const { momentsFor } = require('./rulebook-moments.js');
  const counted = new Map(list(blocks.customMoments).flatMap((m, i) => (m && m.counted === 'eachTime' ? [[m.id, i]] : [])));
  return momentsFor({ ...blocks, everything: true })
    .filter((m) => m.custom && counted.has(m.id) && !holdsOnStory(m, blocks))
    // (In the order it thought of them: what the show's known for came first, what anybody does last.)
    .sort((a, b) => counted.get(a.id) - counted.get(b.id))
    .map((m) => ({ id: m.id, label: m.label.length <= WATCH_LETTERS ? m.label : m.short }))
    .filter((w) => lettersIn(w.label) <= WATCH_LETTERS)
    .slice(0, WATCH_MOST);
}

/** What several people's counts come to: the middle number, so nobody runs it up by themselves; between two in the middle the higher, since a tap's forgotten far oftener than it's made by
 *  mistake (the user's yes, 2026-12-26). */
function middleOf(counts) {
  const s = [...counts].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

/** Whether a story's rulebook is to be read with only what holds: not for a game that keeps the rules it was made with. */
const pares = (blocks) => isStory(blocks) && blocks.everything !== true;

/** The ids results are recorded under (`aliases`: the rulebook's own) of the moments a story's rulebook has that don't hold. Empty for any other show. */
function goneIds(blocks, aliases) {
  if (!isStory(blocks)) return new Set();
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the two read each other
  const { momentsFor } = require('./rulebook-moments.js');
  const events = (aliases && aliases.events) || {};
  return new Set(momentsFor({ ...blocks, everything: true }, { includeOff: true }).filter((m) => !holdsOnStory(m, blocks)).map((m) => events[m.id] || m.id));
}

const kept = new WeakMap();
/** Rules compiled before (`data`), with only what holds: no moment that doesn't, its rule, its question or its place in a list. The same object back where there's nothing to take out. */
function heldData(data, blocks, aliases) {
  if (!isObj(data) || !pares(blocks)) return data;
  if (kept.has(data)) return kept.get(data);
  const gone = goneIds(blocks, aliases);
  const without = (d) => {
    if (!isObj(d) || !list(d.events).some((e) => gone.has(e.id))) return d;
    const rules = isObj(d.rules) ? d.rules : {};
    const stays = (r) => !gone.has(r.award);
    // A question goes with the last rule that read it.
    const asks = (rs) => new Set(JSON.stringify(rs).match(/"[^"]+"/g)?.map((s) => s.slice(1, -1)) ?? []);
    const [were, are] = [asks(list(rules.research).filter((r) => !stays(r)).map((r) => [r.when, r.per])), asks(list(rules.research).filter(stays).map((r) => [r.when, r.per]))];
    const unasked = (k) => were.has(k) && !are.has(k);
    const research = isObj(d.research) ? { ...d.research, checklist: list(d.research.checklist).filter((f) => !unasked(f.key)), ...(Array.isArray(d.research.claims) ? { claims: d.research.claims.filter((k) => !unasked(k)) } : {}) } : d.research;
    return {
      ...d,
      events: d.events.filter((e) => !gone.has(e.id)),
      eventCategories: list(d.eventCategories).map((c) => ({ ...c, events: list(c.events).filter((id) => !gone.has(id)) })).filter((c) => c.events.length),
      rules: { ...rules, implied: list(rules.implied).filter(stays), research: list(rules.research).filter(stays) },
      recap: list(d.recap).map((r) => ({ ...r, events: list(r.events).filter((id) => !gone.has(id)) })).filter((r) => r.events.length),
      ...(research ? { research } : {}),
    };
  };
  let out = without(data);
  if (Array.isArray(data.told)) out = { ...out, told: data.told.map((t) => ({ ...t, data: without(t.data) })) };
  kept.set(data, out);
  return out;
}

module.exports = { isStory, TOGETHER, WATCH_MOST, WATCH_LETTERS, tidyStory, byHand, holdsOnStory, watchOf, middleOf, pares, goneIds, heldData };
