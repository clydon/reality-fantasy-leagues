// The format registry: which game rules a show plays by (docs/PLAN-show-formats.md). The database
// only says which format a show uses (shows.format); the rules themselves are here, each format a
// data half and a code half put together by define.js (docs/PLAN-ai-generated-show-formats.md).
//
// Plain CommonJS for the same reason state-logic.js is: the browser bundle, the Next routes and the
// bare-node connectors in db/ all read it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see above */
const survivor = require('./survivor.js');
const traitors = require('./traitors.js');
const challenge = require('./challenge.js');
const generic = require('./generic.js');
const { formatProblems, defineFormat } = require('./define.js');
const { buildDataFormat, rolesCode } = require('./custom.js');
const { withChanges, applyChanges, changeProblems } = require('./season-changes.js');
// A14 part 3: who voted for whom, from an episode's research.
const { votesOf, ballotsOf, voteExits, recordOf: voteRecordOf } = require('./votes.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const FORMATS = { survivor, traitors, challenge, generic };

// Every show and league predates formats and has played by Survivor's rules, so that's what an absent
// or unknown id means. Reading it this way (rather than backfilling) matters because league rows are
// read straight out of Postgres without migrateLeagueState running on them.
const DEFAULT_FORMAT = 'survivor';

// Stored formats (docs/PLAN-stage-3-format-proposals.md) built once per data object: a league's state
// hands the same cached object in on every read.
const built = new WeakMap();

function isBuiltInFormat(id) {
  return Object.prototype.hasOwnProperty.call(FORMATS, id);
}

/**
 * The rules for format `id`. A built-in id is always the built-in. Any other id is a stored format, and
 * resolves from `data` -- its data half, cached alongside the id (a league's settings.showFormatData, a
 * show's show_formats row) -- when that's given and is for the same id. Otherwise, as ever, the default.
 */
function formatFor(id, data) {
  if (isBuiltInFormat(id)) return FORMATS[id];
  if (id && data && typeof data === 'object' && data.id === id) {
    let format = built.get(data);
    if (!format) {
      format = buildDataFormat(data);
      built.set(data, format);
    }
    return format;
  }
  return FORMATS[DEFAULT_FORMAT];
}

/** Picker options: [{ id, name }]. */
function formatOptions() {
  return Object.values(FORMATS).map((f) => ({ id: f.id, name: f.name }));
}

// A league's own ruleset copy (db/league-rulesets.js): its data always wins, even when data.id
// matches a built-in's id -- a customised copy of Survivor's rules must never resolve back to the
// hardcoded Survivor object, which is exactly what formatFor's isBuiltInFormat shortcut would do
// (it checks `id` before ever looking at `data`). So this skips that shortcut entirely.
const builtForRuleset = new WeakMap();
function formatForRuleset(data) {
  let format = builtForRuleset.get(data);
  if (!format) {
    format = buildDataFormat(data);
    builtForRuleset.set(data, format);
  }
  return format;
}

// A compiled rulebook's runtime format (docs/PLAN-rulebooks-implementation.md 4.3, decision 6). `reader` is
// the code half that reads its show: one of the built-ins' (BUILT_IN_READERS), whose contradiction
// checks and reviewer notes know that family's own questions -- which is why a rulebook on one compiles on top
// of the family's data (rulebook-compile.js `base`) -- or anything else ('research', 'league', none) for a
// data-only format (custom.js). The family's roleFor goes only with data that has roles; data with roles on a
// family without them (a secret role added to Survivor) gets the generic one. Built once per data and reader.
const BUILT_IN_READERS = ['survivor', 'traitors', 'challenge'];
const builtForRulebook = new WeakMap();
// Data frozen from a family before the family's data said which votes one group goes to at a time (research.groupVotes:
// a legacy row's compile, or a base saved then) reads the family's, for the ones it asks who was at, as the family does.
function withFamilyGroupVotes(data, key) {
  const family = FORMATS[key].data.research.groupVotes;
  const r = data && data.research;
  if (!family || !r || r.groupVotes !== undefined) return data;
  const asked = new Set((r.checklist || []).map((f) => f && f.key));
  const votes = family.filter((v) => asked.has(v.attended));
  return votes.length ? { ...data, research: { ...r, groupVotes: votes } } : data;
}
function formatForRulebook(data, reader) {
  let byReader = builtForRulebook.get(data);
  if (!byReader) builtForRulebook.set(data, (byReader = new Map()));
  const key = BUILT_IN_READERS.includes(reader) ? reader : '';
  if (!byReader.has(key)) {
    let format;
    if (!key) format = buildDataFormat(data);
    else {
      const { roles, ...code } = FORMATS[key].code;
      format = defineFormat(withFamilyGroupVotes(data, key), data && data.roles ? { ...code, roles: roles || rolesCode(data) } : code);
    }
    byReader.set(key, format);
  }
  return byReader.get(key);
}

/**
 * The votes one group goes to at a time (research.groupVotes: who was at each, and the words for a missed move): research
 * reads them to fill in a missed group move, and the computer players as groups voting their own out. Data from before
 * it said so (a league's own copy of a built-in's rules) reads its family's, for the votes it asks who was at, as data read
 * by a built-in reader does (formatForRulebook). [] for none.
 */
function groupVotesOf(format) {
  const data = format && format.data;
  const own = data && data.research && data.research.groupVotes;
  if (own !== undefined || !data || !BUILT_IN_READERS.includes(data.id)) return own || [];
  return (withFamilyGroupVotes(data, data.id).research || {}).groupVotes || [];
}

// Moment tags (moment-tags.js) by event id: what each of the format's events says, else what the built-ins' data says
// for that id. Data from before events carried tags (a legacy rulebook, a base saved then, a league's own copy of a
// built-in's rules, a stored format, a rulebook compiled before) and an event recorded under an id the rules no longer
// build read the built-ins' tags by id, which is what the computer players and the Safety ranking read before tags (lists
// of Survivor's, The Traitors' and The Challenge's ids). It goes with the built-ins (docs/PLAN-start-a-game-gpt.md S3),
// once every stored rulebook carries its own.
const NO_TAGS = Object.freeze([]);
let builtInTags = null;
const tagsByFormat = new WeakMap();
/** A lookup, event id -> its tags ([] for none), for `format`. */
function momentTags(format) {
  if (!builtInTags) {
    builtInTags = new Map();
    for (const f of Object.values(FORMATS)) {
      for (const e of f.data.events) if (Array.isArray(e.tags)) builtInTags.set(e.id, [...new Set([...(builtInTags.get(e.id) || []), ...e.tags])]);
    }
  }
  let lookup = format ? tagsByFormat.get(format) : null;
  if (!lookup) {
    const own = new Map(((format && format.events) || []).filter((e) => Array.isArray(e.tags)).map((e) => [e.id, e.tags]));
    lookup = (id) => own.get(id) || builtInTags.get(id) || NO_TAGS;
    if (format) tagsByFormat.set(format, lookup);
  }
  return lookup;
}

module.exports = {
  FORMATS, DEFAULT_FORMAT, formatFor, formatForRuleset, isBuiltInFormat, formatOptions, formatProblems,
  // Compiled rulebooks (rulebook-compile.js).
  BUILT_IN_READERS, formatForRulebook,
  // What a format's moments and votes say, for the computer players and research (moment-tags.js).
  momentTags, groupVotesOf,
  // Who voted for whom, for a bounty (votes.js).
  votesOf, ballotsOf, voteExits, voteRecordOf,
  // Season rule changes (season-changes.js, docs/PLAN-season-rule-changes.md).
  withChanges, applyChanges, changeProblems,
};
