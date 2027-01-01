// Research a show's rulebook (docs/PLAN-rulebooks-implementation.md 4.9): the prompt a chat (ChatGPT, through
// "Ask ChatGPT for me" or a paste) answers with a rulebook's blocks, the parser for its answer, and the review
// that turns the answer into blocks with every problem located on its row.
//
//   buildRulebookPrompt({ show, season?, airing?, template? }) -> the prompt
//   parseRulebookAnswer(text) -> the JSON object in the answer (chatter and code fences around it are fine)
//   reviewRulebook(answer, { castNames? }) -> { blocks, phaseStarts, problems, warnings, leftOut, approvable }
//
// The prompt is generated from the schema (rulebook-schema.js): every field, its allowed values and each
// value's help, in full. Three rules keep answers usable: only listed values; the show's own names;
// "leftOut" instead of forcing a fit. The review never drops a row: an answer with a bad value keeps it, with
// its problem, so a person can fix it. What it can tidy without changing meaning it does, and says so in
// `warnings`: missing ids made from names, references given by name instead of id.
//
// Plain CommonJS, browser-safe, like everything in formats/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { withoutTrailingCommas } = require('./json-mend.js');
const { FUN_IN_SETUP, FUN_SHAPE } = require('./fun-counts.js');
const { tidyStory } = require('./story-moments.js');
const { OPT, KINDS, SCHEMA_VERSION, TWIST_FIELDS, camelId, groupKinds, dropMisfitRefinements, forbiddenPropertyKind, RESERVED_PROPERTY_KEYS, NOT_STATED } = require('./rulebook-schema.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : []);
const ID = /^[a-z][A-Za-z0-9]*$/;

// ---------- the prompt ----------

// "one of: a | b | c", then each value with its label and help, indented.
function choices(key, { many = false, skip = [] } = {}) {
  const opts = OPT[key].filter((o) => !skip.includes(o[0]));
  const head = `${many ? 'any of' : 'one of'}: ${opts.map((o) => o[0]).join(' | ')}`;
  const lines = opts.map(([v, label, help]) => `      ${v}: ${label}${help ? `. ${help}` : ''}`);
  return [head, ...lines].join('\n');
}

const KIND_LINES = () =>
  Object.entries(KINDS)
    .map(([k, K]) => `      ${k}: ${K.name}. ${K.blurb} Like ${K.like}.${k === 'talk' ? ' Has no ways out and no twists.' : k === 'sport' ? ' Has no twists.' : ''}`)
    .join('\n');

// The rulebook a prompt starts from, as the chat sees it: how research asks (its words for each question) is ours, not
// the chat's to describe or echo back, so it's left out (an answer's is left out too, reviewRulebook).
function shown(template) {
  const rest = { ...template };
  delete rest.research;
  return rest;
}

/** A story's, with only what one keeps now: a season written before would have the next one repeat what it's not asked any more. Never its things to count: another show's would be copied, and its own
 *  from before nobody asked for fun ones would stay. */
function storyShown(template) {
  const out = JSON.parse(JSON.stringify(template));
  tidyStory(out);
  delete out.watchFor;
  return out;
}

function buildRulebookPrompt({ show, season, airing = false, through = null, template, change } = {}) {
  const what = [show, season].filter(Boolean).join(', ');
  const parts = [];
  parts.push(
    `Describe how ${what || 'this TV show'} works, as a rulebook for a fantasy game people play along with at home. Search the web: the show's wiki, its network's pages, recaps. Then answer with ONE JSON object in the shape below. Nothing after the JSON.`,
    '',
    'Four rules:',
    '1. No names and no results, anywhere. People read this before they\'ve watched: never name anyone in the cast, and never say what happened in a particular episode (who won, who left, who found what, when the merge came). Describe how the show works, not what happened in it.',
    '2. Only the listed values, wherever a field says "one of" or "any of". If none fits, choose the closest and say what didn\'t fit in "leftOut".',
    '3. The show\'s own names for its segments, ways out, twists and moments ("Tribal Council", "Pit Stop", "Weekend Update").',
    '4. Anything the choices can\'t describe goes in "leftOut", one sentence each, with no names or results either. Don\'t force it in.',
    '',
    'Describe the game as it is played, not one season\'s story:',
    '- "segments" are the regular parts of a typical episode. A one-time event (a special vote, a mutiny, the opening day) isn\'t a segment: mention it in a phase\'s summary or in "leftOut". A tie, a revote or a tiebreaker is part of its segment, not one of its own. A contest won first as a group and later alone (a tribe\'s immunity, then individual immunity after the merge) is one segment with "takesPart": "groupsThenEach", not two.',
    '- The vote or decision that crowns the winner is "season.finale", not a segment. A final duel that only happens near the end (a fire-making challenge, a final race) is a segment with "often": "onePhase" and "phase": "finale".',
    '- For a talk, variety or awards show: the moments are what might or might not happen tonight, so people can call them (someone breaks character, a surprise cameo, the host sings, a winner cries), never what happens every show (the monologue airs). They\'re answered by "league".',
    '- For a reality series (Below Deck, Real Housewives): a moment is something ONE cast member did or had done to them, that a recap would pin on them by name ("Got in an argument", "Was named in a guest complaint", "Got the captain\'s praise", "Was sent home by the captain"). Things that happen to the show as a whole (the tip is revealed, a guest complains, the weather turns, the crew stays up late) are not moments: leave them out, or write them as what a person did.',
    '- For a scripted series: recaps only ever tell the biggest things that happen to a character, so "customMoments" are these two and no others: "Got together" (two people become a couple, get engaged or marry) and "Broke up". Being killed off or written out are "waysOut". Never anything smaller (who argued, made a friend, found something out, was in danger, used a power): nobody can say for certain from a recap, so leave it out. What this show is known for that somebody could count by eye as they watch goes in "watchFor", which nobody researches. "segments" are the regular parts of the episode\'s structure (a cold open, the ending), not its themes.',
    '- For a sport or live event: "segments" are the parts of one event that decide something (qualifying, the race; for a team sport, the game itself), never each inning, quarter or lap. What competitors do in it (a home run, a goal, a fastest lap, places gained) are "customMoments", counted "eachTime" or "perUnit". "waysOut" are only withdrawals (injured, ejected, did not finish); winning or losing an event is its segment\'s result, and winning the title is the finale.',
    '- "cast.properties" are what the show sorts its people by besides its groups, as the show itself bills them or splits them by: a department and the job inside it (Below Deck: a department of Interior, Deck, Galley or Bridge, and a job such as Chief Stew or Bosun), whether someone is a veteran or a rookie (The Challenge), pro or celebrity (Dancing with the Stars), returning player or new (a returnee season), in the show\'s own terms. Gender isn\'t one to list: the cast\'s research asks it of every show. Never a secret role (that\'s a twist), never the groups again, never a sport\'s position. Never ethnicity, religion, sexuality, health or age, and nothing anyone would guess from a name or a photo. A show that sorts its people by nothing else has "properties": [].',
    '- "twists" are things that recur or last, and each is one of the four types. Similar advantages that score alike are one twist ("Idols and advantages"), with their kinds listed in its summary. Anything else goes in "leftOut".',
    '- "waysOut" lists every way someone can leave or finish on this show, even if nobody has left that way yet this season. Each segment that sends someone home causes a way out of its own ("Lost fire-making", cause: that segment). "outForOne" is only for a sport or live event, where someone misses one race and is back for the next; a reprieve (a non-elimination leg) isn\'t a way out.',
    '- A season can change shape as it goes: in teams, then in pairs, then each on their own. Each of those is a phase of its own, with "groups" saying what they\'re in from it on. A final that runs over several episodes is a phase too, and what happens on each of its days a segment. A part that stops or starts with one of them says which with "from" and "until" (a nominations vote that\'s over by the final).',
    '- A phase "starts" at an "episode" only when the show fixes it in advance (a finale week, a scheduled playoff). A swap or a merge that comes when the show decides is "remaining" or "announced". When a season has already reached a phase, say the episode in "phaseStarts" (outside the blocks), never in a phase\'s summary.',
    '- Every answer builds its own moments, so "customMoments" must not repeat them: a segment decided by the result builds "Won the <segment>" (and 2nd and 3rd for the top three, best and worst, first and last), its group\'s win when groups take part, and what\'s on the line (an advantage, a shared reward, being put at risk); a vote by the cast builds zero votes, received votes and survived, voted with and against the majority (each scores beside what else a vote was); a pick builds picked, picked first and not picked; each way out scores on its own; a jury finale builds each jury vote; each twist builds got, played and one moment per thing it does; a secret role builds being recruited, turning an offer to join down, and every vote by side: voting out somebody of the other side, or one of their own. "customMoments" are for everything else.',
    '- Where somebody\'s secret role is made known as they go, who they turned out to be is part of how they went: a vote that sends people home then has a way out for each role, in the show\'s own word for going ("Sent home as a <role>"), all with the same cause, never one for both.',
    '- One thing that happens scores once. Never two moments where one can\'t happen without the other, or where both describe the same event: "Was accused" and "Was accused several times" (nobody is accused several times without being accused), "Named who they suspect" and "Accused somebody", "Won the prize" and "Shared the prize". Keep the one a recap tells most plainly and leave the other out. Check every moment against each of the others, and against the ones built for you above, before you answer.',
    '- Say how often each moment and each way out "happens", by the show\'s own habit over its seasons. Everything that happens to somebody in a usual episode must be in the rulebook, in the show\'s own word for it: go through a usual episode from its start to its end and check that whoever wins, loses, is put at risk, is made safe or goes home at each step has a way out or a moment (one built for you is enough: never write it again). A prize is what the show calls it: something that keeps one person safe isn\'t the same as something that keeps everybody safe.',
    ''
  );
  if (airing) {
    parts.push(
      'This season is still airing. Describe the game as the show has set it up and as it has aired so far. Never guess what hasn\'t happened: a phase that hasn\'t started keeps its usual condition ("remaining" or "announced"), and leave out anything not yet shown or announced.',
      ''
    );
  }
  // Through an episode (docs/PLAN-rulebook-research.md): only that far is read, so nothing later is given away.
  if (Number.isInteger(through) && through > 0) {
    parts.push(
      `Only Episodes 1 to ${through} of this season have been watched. Describe the game as the show has set it up and as it has aired through Episode ${through}: search only those episodes' recaps, treat Episode ${through} as the latest aired, never add a segment, a twist, a way out or a phase that first appears after it, and give "phaseStarts" only for phases reached by then.`,
      ''
    );
  }
  parts.push(
    'A rulebook says what the show is and what can happen in it. It never says what the game\'s players draft or pick: the game decides that. Every "id" is camelCase, made once from the name ("Tribal Council" -> "tribalCouncil"), and unique across the whole rulebook. Where a field refers to another item, use that item\'s id.',
    '',
    'The shape:',
    '{',
    '  "schema": 1,',
    '  "kind": ' + choices('kind').split('\n')[0],
    KIND_LINES(),
    '  "start": only for a series, ' + choices('start'),
    '  "show": "the show\'s name",',
    '  "tagline": "a few words on what it is, like \'Castaways voted out one by one\'",',
    '  "premise": "two or three sentences a new viewer would understand: who\'s in it, what happens each episode, how it ends",',
    '  "parts": what one part of a sport\'s season is called: { "singular": "race", "plural": "races" }. A show made of episodes leaves those two out, whatever goes on in one (a leg, a round). Any show can give "label", its own heading for what happens in each one ("Each leg", "Each race weekend").',
    '  "cast": {',
    '    "unit": ' + choices('unit'),
    '    "singular": "what one of them is called (castaway, houseguest, driver)",',
    '    "plural": "what more than one are called",',
    '    "usualSize": how many there usually are, a whole number,',
    '    "groups": null when they aren\'t split into groups, else {',
    '      "type": ' + choices('groupType', { skip: ['none'] }),
    '      "singular": "what one group is called (tribe, team, house)",',
    '      "change": ' + choices('groupChange'),
    '    },',
    '    "partner": only when each of them has someone with them who isn\'t playing for themselves, never for two who play as one: { "singular": "what the show calls that one (pro, for a celebrity\'s dancer)" },',
    '    "properties": [ what else the show itself sorts them by, beyond the groups ([] for nothing): {',
    '      "key": camelCase, made from the name ("department"),',
    '      "name": "the show\'s own word for it (Department, Job, Status)",',
    '      "plural": "what more than one are called, if not just the name with an s",',
    '      "values": ["every value it can take, in the show\'s words"], at least two; or null when it\'s free text, like a job title,',
    '      "changes": ' + choices('propertyChanges'),
    '      "main": true on the one property to show under each person\'s name (one at most),',
    '      "of": "<another property\'s key>" when it sits inside that one (a job inside a department)',
    '    } ]',
    '  },',
    '  "season": {',
    '    "phases": [ each stretch of the season that plays differently, in order (at least one): {',
    '      "id", "name",',
    '      "starts": { "type": ' + choices('startType'),
    '                  "n": the episode for "episode", how many are left for "remaining"; leave it out for "announced" },',
    '      "changes": ' + choices('changes', { many: true }),
    '      "groups": only when what they\'re in is different from this phase on: null for each on their own, else the same three answers as cast.groups ("type" couples for pairs who play as one, "singular": "pair"); leave it out where it goes on as it was,',
    '      "summary": "one sentence on how it plays"',
    '    } ],',
    '    "finale": null when the show has no finale or winner, else {',
    '      "decidedBy": ' + choices('finale'),
    '      "finalists": how many reach it, a whole number (leave out if it varies),',
    '      "summary": "one sentence on how it ends"',
    '    }',
    '  },',
    '  "segments": [ the regular parts of an episode, in broadcast order: {',
    '    "id", "name", "summary": "one sentence on what happens in it",',
    '    "decidedBy": ' + choices('decidedBy'),
    '    "voters": only when decidedBy is vote, ' + choices('voters'),
    '    "pickers": only when decidedBy is pick, ' + choices('pickers'),
    '    "takesPart": not when decidedBy is nobody, ' + choices('takesPart'),
    '    "decides": only when decidedBy is result, judges or headToHead, ' + choices('decides'),
    '    "onTheLine": ' + choices('onTheLine'),
    '    "often": ' + choices('often'),
    '    "phase": only when often is onePhase: a phase id, or "finale"',
    '    "from", "until": only for a part that runs through some of the phases and not all: the id of the phase it starts with, and of the one it\'s over by (either or both; never with onePhase)',
    '    "groupWin": only when groups take part and someone wins it, ' + choices('groupWin'),
    '    "places": only when decides is topThree, ' + choices('places'),
    '      or when decides is fullOrder and recaps give everybody\'s place (a race\'s legs): "place"',
    '    "cuts": only for something that sends people home and always sends the same number, more than one: how many, a whole number (the last two in on the final\'s first day)',
    '    "skippedBy": only for a vote by the cast that a group\'s win keeps them out of: the id of the segment that group wins (the tribe that wins immunity skips Tribal Council)',
    '    "picks": only when decidedBy is pick and it always picks the same number: how many, a whole number (Head of Household nominates 2)',
    '    "picked": only when decidedBy is pick and onTheLine is goingHome, what it means to be the one picked: ' + choices('picked'),
    '    "replaced": true only for a pick among those at risk (takesPart atRisk) that keeps one safe (onTheLine safety), when someone else is then put in their place (the Veto meeting\'s replacement nominee)',
    '    "oneMember": true only for a cast of pairs, when one member of each team does it alone (a Roadblock)',
    '    "pickedBy": only when one person picks (pickers onePerson) and that person is whoever won an earlier segment: its id (the Head of Household nominates; the Veto\'s winner holds the Veto meeting)',
    '  } ],',
    '  "waysOut": [ how people leave the game or finish it (none for a talk show): {',
    '    "id", "name",',
    '    "means": ' + choices('means'),
    '    "cause": optional: { "segment": "<a segment id>" } when a segment causes it, else ' + choices('cause'),
    '    "happens": ' + choices('happens'),
    '    "winnerToo": true for a "finalist" way out the winner reached as well (everyone at the final vote, the winner too)',
    '  } ],',
    '  "twists": [ optional, none for a talk show or a sport: {',
    '    "id", "name", "summary": "one sentence",',
    '    "type": ' + choices('twistType'),
    '    for secretRole: "roles": ["the secret role first", "the other"], "revealed": ' + choices('revealed') + ',',
    '      "canSwitch": ' + choices('canSwitch') + ',',
    '      "viewersGuess": true only when the show never tells its viewers who it is either; leave it out when they know from the start',
    '    for advantage: "oneIsCalled": "an idol", "gotBy": ' + choices('gotBy') + ', "wonAt": a segment id when gotBy is wonAt,',
    '      "does": ' + choices('does', { many: true }) + ',',
    '      "lasts": ' + choices('lasts') + ',',
    '      "cancelled": only when it cancels votes, "count" unless nobody ever says how many, ' + choices('cancelled'),
    '      "onWhom": true only when it saves or hurts someone else and recaps say whom it was played on (a U-Turn)',
    '    for comeback: "who": ' + choices('comebackWho') + ', "how": ' + choices('comebackHow') + ',',
    '      "place": only for people who left, and only when the show keeps them somewhere until they are back or out for good: its own name for it, 24 letters at most ("Redemption Island"); leave it out when they just go home',
    '    for sideTrip: "oneIsCalled": "a journey", "who": ' + choices('tripWho') + ', "canGet": ' + choices('canGet', { many: true }) + ',',
    '      "away": (one side trip at most) ' + choices('away'),
    '  } ],',
    '  "customMoments": [ things that can happen and are worth scoring that the segments, ways out and twists don\'t already cover (never a number of points: what each is worth is settled afterwards, on a ladder). Each one is something ONE person did or had done to them, that a recap would pin on them by name: never a happening of the show as a whole. Written the way a recap would say it ("Got in a fight"), and clear on its own: someone who reads only those words knows what happened to that person and whether it was good or bad for them. "Picked at the meeting" fails (picked for what?); "Picked to go home at the meeting" passes. Only what recaps report as yes or no, a count or an amount, never a judgement call ("funniest moment"): {',
    '    "id", "label",',
    '    "short": the label in one to four plain words that still read alone, as the name of a stats column under the part of the show it happens in ("Got in a fight": "Got in a fight"; "Cried on camera": "Cried"), said as a person says it ("Found a secret", never "Found secret"): never an abbreviation ("TC", "Imm."), never over 24 letters and spaces in all, or a phrase cut off part-way ("Received votes" of "Received votes and survived")',
    '    "during": optional: { "segment": "<id>" } or { "twist": "<id>" } when it only happens there,',
    '    "counted": ' + choices('counted'),
    '    "per": only when counted is perUnit, how much one unit is (a tip share in dollars: 1000): ' + choices('per'),
    '    "happens": ' + choices('happens'),
    '    "alwaysWith": [ the exact label of any other moment, built or yours, that the same person has every single time they have this one, with no exception; [] when it can ever happen on its own. A moment with anything here is left out, so rather than fill it in, leave the moment out yourself ],',
    '    "answeredBy": ' + choices('answeredBy'),
    '    "reliability": how reliably recaps report it, ' + choices('reliability') + ',',
    '    "exceptWinners": true when it happens during a segment someone wins and its winners can\'t have it (chosen to join a reward they didn\'t win)',
    '    "who": only for a talk, variety or awards show, when the moment can be about one of the cast (which cast member broke character): ' + choices('who'),
    '  } ],',
    FUN_SHAPE,
    '  "leftOut": ["anything that didn\'t fit the choices above, one sentence each, no names or results"],',
    '  "phaseStarts": only for a season already under way: { "<phase id>": the episode it started in }, for the phases it has reached',
    '}'
  );
  // Something one episode brought that the rulebook may not have (docs/PLAN-new-design.md step 6c part 2: research's note
  // about it, which the couches confirmed is new): only that is added, and the rulebook it starts from is kept as it is.
  if (change && isObj(change) && change.note && template && isObj(template)) {
    parts.push(
      '',
      `Episode ${change.episode} of this season changed how the game is played. Research on it says: "${String(change.note).replace(/"/g, "'")}"`,
      'Add what that describes to the rulebook below, where it belongs: a twist, a way out, a segment or a moment, with the show\'s own name for it. Change nothing else: answer with the rulebook below exactly as it is, plus what you added. If it describes something the rulebook already has, answer with the rulebook unchanged.',
      JSON.stringify(shown(template), null, 1)
    );
  } else if (template && isObj(template)) {
    parts.push(
      '',
      'Start from this rulebook of a similar show and correct it to fit, rather than starting over. Keep what matches; change, add or remove the rest:',
      JSON.stringify(storyShown(shown(template)), null, 1)
    );
  }
  // (Not where the rulebook's to stay as it is but for one thing.)
  if (!change) parts.push('', ...FUN_IN_SETUP);
  return parts.join('\n');
}

// ---------- the answer ----------

/**
 * Every top-level JSON object in a chat's answer, in order, as text: braces counted outside strings. A chat
 * sometimes sends a draft and then a corrected copy back to back.
 */
function jsonObjectsIn(text) {
  const s = String(text || '');
  const out = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      if (depth > 0) inString = true;
    } else if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}' && depth > 0) {
      depth--;
      if (depth === 0) out.push(s.slice(start, i + 1));
    }
  }
  return out;
}

/**
 * A chat's answer -> the JSON object in it. Chatter and code fences around it are fine; of several objects, the
 * last one that parses (the chat's own correction) wins.
 */
function parseRulebookAnswer(answer) {
  const s = withoutTrailingCommas(answer || '');
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error("There's no JSON object in the answer.");
  let parsed;
  try {
    parsed = JSON.parse(s.slice(start, end + 1));
  } catch (e) {
    for (const candidate of jsonObjectsIn(s).reverse()) {
      try {
        parsed = JSON.parse(candidate);
        break;
      } catch {
        // an earlier one, then
      }
    }
    if (parsed === undefined) throw new Error(`The answer's JSON doesn't parse (${e.message}). Ask the chat to send it again as one JSON object.`);
  }
  if (!isObj(parsed)) throw new Error("The answer's JSON is not an object.");
  return parsed;
}

const GROUP_CHANGE = OPT.groupChange.map((o) => o[0]);
/**
 * What an answer left unsaid about the groups, where the rest of it says: a part of the season's are the season's own but for what it gives, and the season's change at set points if any
 * part changes them, else never. That one word missing from one part held back a whole show, its cast with it (Harry Potter, 2026-12-25). A part split as the season already is says nothing
 * new, and isn't kept: it read as everybody being put on a new one there.
 */
function tidyGroups(blocks, warnings) {
  const own = isObj(blocks.cast) && isObj(blocks.cast.groups) ? blocks.cast.groups : null;
  const phases = (isObj(blocks.season) ? list(blocks.season.phases) : []).filter(isObj);
  const word = (g) => String(g.singular || '').trim().toLowerCase();
  for (const p of phases) if (own && isObj(p.groups) && p.groups.type === own.type && (!word(p.groups) || word(p.groups) === word(own))) delete p.groups;
  const fill = (g, at, name, change, singular) => {
    if (!GROUP_CHANGE.includes(g.change)) {
      g.change = change;
      warnings.push({ at: `${at}.change`, message: `${name}: it didn't say whether the groups change, so ${change === 'never' ? 'never' : 'at set points'}` });
    }
    if (singular && !(typeof g.singular === 'string' && g.singular.trim())) g.singular = singular;
  };
  if (own) fill(own, 'cast.groups', "Who's playing", phases.some((p) => p.groups !== undefined || [].concat(p.changes || []).some((c) => /^groups/.test(String(c)))) ? 'atPhases' : 'never', null);
  for (const [i, p] of phases.entries()) if (isObj(p.groups)) fill(p.groups, `season.phases[${p.id || i}].groups`, p.name || 'A phase', own ? own.change : 'never', own && own.singular);
}

/**
 * An answer -> blocks to review. Tidies what it can without changing meaning (and says so in `warnings`):
 * the schema number, missing or non-camelCase ids (made from names, kept unique), references given by a name
 * instead of an id, groups given as "none". Every row is kept, problems and all.
 */
function reviewRulebook(answer, { castNames = [], keep = [] } = {}) {
  const blocks = JSON.parse(JSON.stringify(isObj(answer) ? answer : {}));
  const warnings = [];
  if (blocks.schema !== SCHEMA_VERSION) {
    if (blocks.schema !== undefined) warnings.push({ at: 'schema', message: `Read as schema ${SCHEMA_VERSION}` });
    blocks.schema = SCHEMA_VERSION;
  }
  if (isObj(blocks.cast) && isObj(blocks.cast.groups) && (blocks.cast.groups.type === 'none' || blocks.cast.groups.type == null)) {
    blocks.cast.groups = null;
    warnings.push({ at: 'cast.groups', message: 'No groups' });
  }
  if (isObj(blocks.cast)) tidyProperties(blocks, warnings);
  if (isObj(blocks.cast) && typeof blocks.cast.partner === 'string' && blocks.cast.partner.trim()) blocks.cast.partner = { singular: blocks.cast.partner.trim() };
  if (isObj(blocks.cast) && blocks.cast.partner === null) delete blocks.cast.partner;
  // A phase's own groups given as "none" is everyone on their own.
  for (const p of isObj(blocks.season) ? list(blocks.season.phases) : []) if (isObj(p) && isObj(p.groups) && (p.groups.type === 'none' || p.groups.type == null)) p.groups = null;
  tidyGroups(blocks, warnings);

  // Ids, made from names where missing or not camelCase, and unique across the rulebook.
  const used = new Set();
  const byName = { segments: new Map(), phases: new Map(), twists: new Map() };
  const fix = (item, at, nameField, kind) => {
    if (!isObj(item)) return;
    const name = item[nameField];
    let id = typeof item.id === 'string' && ID.test(item.id) ? item.id : camelId(item.id || name || '');
    if (!id) return;
    const base = id;
    for (let i = 2; used.has(id); i++) id = `${base}${i}`;
    if (id !== item.id) warnings.push({ at, message: `${name || 'An item'} gets the id "${id}"` });
    item.id = id;
    used.add(id);
    if (kind && typeof name === 'string') {
      byName[kind].set(name.trim().toLowerCase(), id);
      byName[kind].set(String(id).toLowerCase(), id);
    }
  };
  const phases = isObj(blocks.season) ? list(blocks.season.phases) : [];
  phases.forEach((p, i) => fix(p, `season.phases[${i}]`, 'name', 'phases'));
  list(blocks.segments).forEach((s, i) => fix(s, `segments[${i}]`, 'name', 'segments'));
  list(blocks.waysOut).forEach((w, i) => fix(w, `waysOut[${i}]`, 'name'));
  list(blocks.twists).forEach((t, i) => fix(t, `twists[${i}]`, 'name', 'twists'));
  list(blocks.customMoments).forEach((m, i) => fix(m, `customMoments[${i}]`, 'label'));

  // References by name ("Tribal Council") instead of id.
  const resolve = (kind, v) => (typeof v === 'string' ? byName[kind].get(v.trim().toLowerCase()) : undefined);
  const segValues = new Set(byName.segments.values());
  for (const w of list(blocks.waysOut)) {
    if (!isObj(w)) continue;
    if (typeof w.cause === 'string' && !OPT.cause.some((o) => o[0] === w.cause) && resolve('segments', w.cause)) {
      w.cause = { segment: resolve('segments', w.cause) };
      warnings.push({ at: `waysOut[${w.id}].cause`, message: `${w.name}: caused by ${w.cause.segment}` });
    } else if (isObj(w.cause) && typeof w.cause.segment === 'string' && !segValues.has(w.cause.segment) && resolve('segments', w.cause.segment)) {
      w.cause.segment = resolve('segments', w.cause.segment);
    }
  }
  for (const s of list(blocks.segments)) {
    if (isObj(s) && typeof s.skippedBy === 'string' && !segValues.has(s.skippedBy) && resolve('segments', s.skippedBy)) s.skippedBy = resolve('segments', s.skippedBy);
    if (isObj(s) && typeof s.pickedBy === 'string' && !segValues.has(s.pickedBy) && resolve('segments', s.pickedBy)) s.pickedBy = resolve('segments', s.pickedBy);
    if (isObj(s) && typeof s.phase === 'string' && s.phase !== 'finale' && !new Set(byName.phases.values()).has(s.phase) && resolve('phases', s.phase)) s.phase = resolve('phases', s.phase);
    for (const f of ['from', 'until']) if (isObj(s) && typeof s[f] === 'string' && !new Set(byName.phases.values()).has(s[f]) && resolve('phases', s[f])) s[f] = resolve('phases', s[f]);
  }
  for (const t of list(blocks.twists)) {
    if (isObj(t) && typeof t.wonAt === 'string' && !segValues.has(t.wonAt) && resolve('segments', t.wonAt)) t.wonAt = resolve('segments', t.wonAt);
    // A list answer given as one value.
    for (const [field, key] of Object.entries(TWIST_FIELDS[t && t.type] || {})) {
      if (Array.isArray(key) && typeof t[field] === 'string') t[field] = [t[field]];
    }
  }
  for (const m of list(blocks.customMoments)) {
    if (!isObj(m) || !isObj(m.during)) continue;
    if (typeof m.during.segment === 'string' && !segValues.has(m.during.segment) && resolve('segments', m.during.segment)) m.during.segment = resolve('segments', m.during.segment);
    if (typeof m.during.twist === 'string' && !new Set(byName.twists.values()).has(m.during.twist) && resolve('twists', m.during.twist)) m.during.twist = resolve('twists', m.during.twist);
  }
  for (const p of phases) if (isObj(p) && typeof p.changes === 'string') p.changes = [p.changes];
  // "When this many are left" with no number is "when the show says so"; the first phase starts at the premiere.
  for (const p of phases) {
    if (isObj(p) && isObj(p.starts) && p.starts.type === 'remaining' && !(Number.isInteger(p.starts.n) && p.starts.n >= 1)) {
      p.starts = { type: 'announced' };
      warnings.push({ at: `season.phases[${p.id}].starts`, message: `${p.name}: when the show says so (no number for how many are left)` });
    }
  }
  if (isObj(phases[0]) && !(isObj(phases[0].starts) && phases[0].starts.type === 'episode' && phases[0].starts.n === 1)) {
    phases[0].starts = { type: 'episode', n: 1 };
    warnings.push({ at: `season.phases[${phases[0].id}].starts`, message: `${phases[0].name}: from the first episode` });
  }

  // When phases actually started is the season's, not the rulebook's: it comes back beside the blocks, for a
  // person to confirm (How it works shows each one only to someone who has seen it).
  const phaseStarts = {};
  if (isObj(blocks.phaseStarts)) {
    const phaseIds = new Set(byName.phases.values());
    for (const [k, v] of Object.entries(blocks.phaseStarts)) {
      const id = phaseIds.has(k) ? k : resolve('phases', k);
      if (id && Number.isInteger(v) && v >= 1) phaseStarts[id] = v;
      else warnings.push({ at: `phaseStarts.${k}`, message: `Left out: "${k}" isn't a phase, or ${JSON.stringify(v)} isn't an episode` });
    }
  }
  delete blocks.phaseStarts;
  // A phase the answer says started at a given episode came when the show decided, whatever its type says: in
  // the rulebook it's "when the show says so", so How it works never gives its episode away early.
  for (const p of phases) {
    if (isObj(p) && phaseStarts[p.id] && isObj(p.starts) && p.starts.type === 'episode' && p.starts.n > 1) {
      p.starts = { type: 'announced' };
      warnings.push({ at: `season.phases[${p.id}].starts`, message: `${p.name}: when the show says so (it started in episode ${phaseStarts[p.id]}: season data)` });
    }
  }

  const segs = list(blocks.segments);
  // Answers that don't go with who decides a segment are left out ("who takes part" in something nobody decides).
  const FIELDS_FOR = { voters: ['vote'], pickers: ['pick'], decides: ['result', 'judges', 'headToHead'], takesPart: ['result', 'judges', 'vote', 'pick', 'headToHead'] };
  for (const s of segs) {
    if (!isObj(s) || !OPT.decidedBy.some((o) => o[0] === s.decidedBy)) continue;
    for (const [field, ok] of Object.entries(FIELDS_FOR)) {
      if (s[field] !== undefined && !ok.includes(s.decidedBy)) {
        delete s[field];
        warnings.push({ at: `segments[${s.id}].${field}`, message: `${s.name}: left out ${field}, which doesn't go with ${s.decidedBy}` });
      }
    }
    // Who takes part, left unsaid: everyone, as it nearly always is. Without it the whole segment was lost (The Bachelor's rose ceremony
    // and The Traitors' murder both came back without it, 2026-12-16).
    if (s.takesPart === undefined && FIELDS_FOR.takesPart.includes(s.decidedBy)) {
      s.takesPart = 'everyone';
      warnings.push({ at: `segments[${s.id}].takesPart`, message: `${s.name}: it didn't say who takes part, so everyone` });
    }
  }
  // The jury vote that crowns the winner is the finale; as a segment it would build bottom-and-saved moments.
  const finale = isObj(blocks.season) && isObj(blocks.season.finale) ? blocks.season.finale : null;
  if (finale && finale.decidedBy === 'juryVote') {
    const jury = segs.filter((s) => isObj(s) && s.decidedBy === 'vote' && s.voters === 'jury' && s.phase === 'finale');
    for (const s of jury) warnings.push({ at: `segments[${s.id}]`, message: `${s.name}: left out, the finale's jury vote` });
    if (jury.length) {
      const gone = new Set(jury.map((s) => s.id));
      blocks.segments = segs.filter((s) => !jury.includes(s));
      // What happens during it still happens: in the finale, not in one segment.
      for (const m of list(blocks.customMoments)) if (isObj(m) && isObj(m.during) && gone.has(m.during.segment)) delete m.during;
    }
  }

  // How research asks is the rulebook's own (the compiler's words, or ours), never an answer's: left out.
  if (blocks.research !== undefined) {
    delete blocks.research;
    warnings.push({ at: 'research', message: 'Left out how research asks: that comes from the rulebook' });
  }
  // A story keeps only what every recap says of its people (story-moments.js), whatever was answered.
  const small = tidyStory(blocks, { keep, names: castNames });
  if (small.length) warnings.push({ at: 'customMoments', message: `Left out, too small for a recap to be sure of: ${small.join(', ')}` });
  // A refinement that doesn't go with its item (a finishing place for a segment that doesn't decide the top three) is
  // left out, never the item: it only adds to what the item already says.
  const { dropped, problems } = dropMisfitRefinements(blocks);
  warnings.push(...dropped.map((p) => ({ at: p.at, message: `Left out: ${p.message}` })));
  problems.push(...spoilers(blocks, castNames, warnings));
  // One that says it never comes without another would score twice for one thing (alwaysWith): left out, unless what it comes with was left out for coming
  // with it. An answer's own word for that, so it goes with the answer: the rulebook doesn't keep it.
  const twice = comesWithAnother(blocks, keep);
  if (twice.length) {
    const gone = new Set(twice.map((r) => r.id));
    blocks.customMoments = list(blocks.customMoments).filter((m) => !(isObj(m) && gone.has(m.id)));
    if (isObj(blocks.points)) for (const id of gone) delete blocks.points[id];
    warnings.push(...twice.map(({ at, message }) => ({ at, message })));
  }
  for (const m of list(blocks.customMoments)) if (isObj(m)) delete m.alwaysWith;
  // A column's name too long for its column: the label's own is used, never the whole answer sent back for it.
  for (const m of list(blocks.customMoments)) if (isObj(m) && typeof m.short === 'string' && m.short.trim().length > 24) {
    warnings.push({ at: `customMoments[${m.id}].short`, message: `${m.label}: left out its short name, over 24 letters` });
    delete m.short;
  }
  // How often it happens, said in a word that isn't one of the choices: left unsaid, never the moment.
  for (const x of [...list(blocks.customMoments), ...list(blocks.waysOut)]) if (isObj(x) && x.happens !== undefined && !OPT.happens.some((o) => o[0] === x.happens)) delete x.happens;
  // A moment added by hand that a built one already is would score twice: left out. One the rulebook being checked
  // already has (`keep`, by label) was a person's call, kept.
  const repeats = repeatedMoments(blocks, keep);
  if (repeats.length) {
    const gone = new Set(repeats.map((r) => r.id));
    blocks.customMoments = list(blocks.customMoments).filter((m) => !(isObj(m) && gone.has(m.id)));
    if (isObj(blocks.points)) for (const id of gone) delete blocks.points[id];
    warnings.push(...repeats.map(({ at, message }) => ({ at, message })));
  }
  // A segment that sends someone home should have the way out it causes.
  for (const s of list(blocks.segments)) {
    if (!isObj(s) || s.onTheLine !== 'goingHome') continue;
    if (!list(blocks.waysOut).some((w) => isObj(w) && isObj(w.cause) && w.cause.segment === s.id)) {
      warnings.push({ at: `segments[${s.id}]`, message: `${s.name} sends someone home, but no way out says it's the cause` });
    }
  }
  const leftOut = list(blocks.leftOut).filter((x) => typeof x === 'string');
  return { blocks, phaseStarts, problems, warnings, leftOut, approvable: problems.length === 0 };
}

// A research answer's cast properties, tidied without changing what they say (each tidy a warning): keys made from names, a
// reference given by a name, "not stated" taken out of the values, main: false dropped. A property no game may use (one a
// property may never be, a secret role, the groups again, a sport's position) is left out, said. What's left is checked by
// blocksProblems like the rest of the rulebook.
function tidyProperties(blocks, warnings) {
  const cast = blocks.cast;
  if (cast.properties === undefined || cast.properties === null) {
    delete cast.properties;
    return;
  }
  if (!Array.isArray(cast.properties)) return;
  const roles = new Set(
    list(blocks.twists)
      .filter((t) => isObj(t) && t.type === 'secretRole')
      .flatMap((t) => list(t.roles))
      .map((r) => String(r).trim().toLowerCase())
  );
  const groupWord = isObj(cast.groups) && typeof cast.groups.singular === 'string' ? cast.groups.singular.trim().toLowerCase() : null;
  const used = new Set();
  const byName = new Map();
  const kept = [];
  for (const prop of cast.properties) {
    if (!isObj(prop)) continue;
    const name = typeof prop.name === 'string' ? prop.name.trim() : '';
    const at = `cast.properties[${prop.key || name || kept.length}]`;
    const forbidden = forbiddenPropertyKind(prop);
    const lowerValues = list(prop.values).map((v) => String(v).trim().toLowerCase());
    const why = forbidden
      ? `a property is only what the show itself bills or splits by, never ${forbidden}`
      : RESERVED_PROPERTY_KEYS.includes(prop.key) || (groupWord && name.toLowerCase() === groupWord)
        ? prop.key === 'position' ? "a sport's position comes from its roster" : "that's the groups, which have their own question"
        : lowerValues.some((v) => roles.has(v))
          ? "a secret role is a twist, never a property"
          : null;
    if (why) {
      warnings.push({ at, message: `Left out ${name || 'a property'}: ${why}` });
      continue;
    }
    let key = typeof prop.key === 'string' && ID.test(prop.key) ? prop.key : camelId(prop.key || name || '');
    if (key) {
      const base = key;
      for (let i = 2; used.has(key); i++) key = `${base}${i}`;
      if (key !== prop.key) warnings.push({ at, message: `${name || 'A property'} gets the key "${key}"` });
      prop.key = key;
      used.add(key);
      if (name) byName.set(name.toLowerCase(), key);
      byName.set(key.toLowerCase(), key);
    }
    if (typeof prop.values === 'string') prop.values = prop.values.split(/\s*[,;|]\s*/).filter(Boolean);
    if (Array.isArray(prop.values)) {
      const values = prop.values.filter((v) => !(typeof v === 'string' && NOT_STATED.includes(v.trim().toLowerCase())));
      if (values.length !== prop.values.length) warnings.push({ at: `${at}.values`, message: `${name}: "not stated" isn't a value; it's left empty on the person` });
      prop.values = values.map((v) => (typeof v === 'string' ? v.trim() : v));
      if (!prop.values.length) prop.values = null;
    } else if (prop.values === undefined) prop.values = null;
    if (prop.main === false) delete prop.main;
    if (prop.of === null || prop.of === '') delete prop.of;
    kept.push(prop);
  }
  for (const prop of kept) {
    if (typeof prop.of === 'string' && !used.has(prop.of) && byName.has(prop.of.trim().toLowerCase())) prop.of = byName.get(prop.of.trim().toLowerCase());
  }
  cast.properties = kept;
}

// Every sentence a rulebook shows people, with where it is.
function textsOf(blocks) {
  const out = [];
  const add = (at, v) => typeof v === 'string' && v.trim() && out.push({ at, text: v });
  for (const f of ['show', 'tagline', 'premise']) add(f, blocks[f]);
  const season = isObj(blocks.season) ? blocks.season : {};
  list(season.phases).forEach((p) => isObj(p) && (add(`season.phases[${p.id}].name`, p.name), add(`season.phases[${p.id}].summary`, p.summary)));
  if (isObj(season.finale)) add('season.finale.summary', season.finale.summary);
  for (const key of ['segments', 'waysOut', 'twists']) {
    list(blocks[key]).forEach((x) => isObj(x) && (add(`${key}[${x.id}].name`, x.name), add(`${key}[${x.id}].summary`, x.summary)));
  }
  list(blocks.customMoments).forEach((m) => isObj(m) && (add(`customMoments[${m.id}].label`, m.label), add(`customMoments[${m.id}].question`, m.question)));
  list(blocks.leftOut).forEach((x, i) => add(`leftOut[${i}]`, x));
  return out;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A rulebook is read before anyone's watched, so it can't carry results. Any cast member's name is a problem
 * (with `castNames`, the season's cast: a full name, or a surname of four letters or more); a sentence about a
 * particular episode ("in Episode 5", "the premiere") is a warning, since it often is one.
 */
function spoilers(blocks, castNames, warnings) {
  const problems = [];
  const names = [];
  for (const full of list(castNames)) {
    if (typeof full !== 'string' || !full.trim()) continue;
    names.push(full.trim());
    const last = full.trim().split(/\s+/).slice(1).join(' ');
    if (last.length >= 4) names.push(last);
  }
  const res = names.map((n) => ({ n, re: new RegExp(`(^|[^\\p{L}])${escapeRe(n)}($|[^\\p{L}])`, 'iu') }));
  for (const { at, text } of textsOf(blocks)) {
    const hit = res.find((r) => r.re.test(text));
    if (hit) problems.push({ at, message: `Names ${hit.n}: a rulebook can't say what happened to anyone` });
    else if (/\b(episode|ep\.?|week)\s+\d+\b|\bthe premiere\b/i.test(text) && !/^season\.phases\[[^\]]+\]\.name$/.test(at)) {
      warnings.push({ at, message: 'Says what happened in an episode? A rulebook only says how the show works' });
    }
  }
  return problems;
}

// "Won a reward challenge" -> { won: 1, reward: 1, challeng: 1 }: the words that matter, roughly stemmed ("receiving" and
// "received", "vote" and "votes", read alike), counted, to tell a repeat.
const STOP = new Set(['a', 'an', 'the', 'was', 'were', 'is', 'got', 'each', 'their', 'at', 'in', 'of', 'by', 'for', 'to', 'as', 'and', 'on', 'with', 'from', 'despite']);
const stem = (w) => w.replace(/(ing|ed)$/, '').replace(/e?s$/, '').replace(/e$/, '');
const wordsOf = (s) => {
  const out = new Map();
  for (const w of String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((x) => x && !STOP.has(x))
    .map(stem)) {
    out.set(w, (out.get(w) || 0) + 1);
  }
  return out;
};
const size = (a) => [...a.values()].reduce((n, c) => n + c, 0);
// What `big` says beyond `small`, when `small` says nothing `big` doesn't (each word as many times); else null.
const beyond = (small, big) => {
  if ([...small].some(([w, c]) => (big.get(w) || 0) < c)) return null;
  return [...big.keys()].filter((w) => big.get(w) > (small.get(w) || 0));
};
// One says all the other does ("Received a jury vote" and "Each jury vote received"), in two words or more, and whatever
// the longer one says beyond it never names a role or a group: "As a Faithful, voted out a Faithful" isn't "As a Faithful,
// voted out a Traitor at Round Table" (a word said twice counts twice), and "Voted out a Faithful" isn't "As a Traitor,
// voted out a Faithful" (the longer one names who did it).
const repeats = (a, b, nouns) => {
  if (size(a) < 2 || size(b) < 2) return false;
  const extra = beyond(a, b) ?? beyond(b, a);
  return !!extra && !extra.some((w) => nouns.has(w));
};

// The same thing in other words ("Received the dagger", "Got the dagger"; "Rejected an offer to join", "Refused to join"): each everyday way of saying it
// is one word, and then the two are the same to the word.
const SAID = new Map([
  ...['got', 'get', 'received', 'earned', 'obtained', 'gained', 'found', 'given'].map((w) => [w, 'got']),
  ...['played', 'used'].map((w) => [w, 'played']),
  ...['refused', 'rejected', 'declined'].map((w) => [w, 'refused']),
]);
const plainly = (s) =>
  [...new Set(String(s || '').toLowerCase().replace(/\bturned down\b/g, 'refused').replace(/[^a-z0-9]+/g, ' ').split(' ')
    .map((w) => SAID.get(w) || (STOP.has(w) || w === 'offer' ? '' : stem(w)))
    .filter(Boolean))].sort().join(' ');

/** The words that tell people apart in a rulebook: its secret roles, and what its groups and cast are called. */
function nounsOf(blocks) {
  const out = new Set();
  const add = (s) => {
    for (const w of wordsOf(s).keys()) out.add(w);
  };
  for (const t of list(blocks.twists)) if (isObj(t) && t.type === 'secretRole') list(t.roles).forEach(add);
  for (const g of groupKinds(blocks)) add(g.singular);
  return out;
}

/**
 * The built moment a label says over again, where somebody's vote sent home one of their own side or of the other: every such vote is built (a secret role's CaughtAt, FooledAt,
 * WrongAt, TurnedAt), and an answer finds many ways of saying it ("Voted out a fellow Faithful", "Helped banish an innocent person", "As a Faithful, voted to banish a
 * Faithful"). So is a vote for somebody with the secret role that didn't send them home (SpottedAt: "Voted for a Traitor who stayed"). Never one about a vote against the person
 * themselves, or one that doesn't say whose side the voter was on. Null when it isn't one.
 */
function builtTwin(blocks, label, built) {
  const t = ` ${String(label || '').toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9']+/g, ' ')} `;
  const spotted = spottedTwin(blocks, t, built);
  if (spotted) return spotted;
  if (!/ (voted out|voted off|banished|eliminated|(voted|voting|helped|helping)( to)? (banish|eliminate|send home|vote out|vote off)|(voted|helped)( to)? send) /.test(t)) return null;
  if (/ (not|never|n't|was|were|got|been|being|survived|stayed|who|without|despite|instead|against|first|last|only|accused) |n't /.test(t)) return null;
  for (const twist of list(blocks.twists)) {
    if (!isObj(twist) || twist.type !== 'secretRole' || list(twist.roles).length < 2) continue;
    const [secret, other] = twist.roles.map((r) => String(r).toLowerCase());
    const said = [...t.matchAll(new RegExp(` (${escapeRe(secret)}|${escapeRe(other)})(?=s? )`, 'g'))].map((m) => m[1]);
    const own = / (another|fellow|own|innocent|wrong) /.test(t);
    const pair = said.length === 2 ? said : said.length === 1 && own ? [said[0], said[0]] : !said.length && / (innocent|wrong) /.test(t) ? [other, other] : null;
    if (!pair) continue;
    const kind = pair[0] === secret ? (pair[1] === secret ? 'TurnedAt' : 'FooledAt') : pair[1] === secret ? 'CaughtAt' : 'WrongAt';
    const it = list(built).find((m) => m.from && m.from.twist === twist.id && m.id.startsWith(`${twist.id}${kind}`));
    if (it) return it;
  }
  return null;
}

/** `t`, a label's words: a vote for somebody with the secret role, by somebody without it, however it's said and whether or not it says they stayed. */
function spottedTwin(blocks, t, built) {
  for (const twist of list(blocks.twists)) {
    if (!isObj(twist) || twist.type !== 'secretRole' || list(twist.roles).length < 2) continue;
    const secret = escapeRe(String(twist.roles[0]).toLowerCase());
    if (new RegExp(` (as|by|from) (an? |the )?${secret}s? | ${secret}s? (voted|votes|voting) | (another|fellow|own|zero|no|never|not|didn't|were|was|got|received|with) .*${secret}`).test(t)) continue;
    if (!new RegExp(` (voted|votes|voting|vote) (for|against) (an? |the |at least one |actual |real |correct )*${secret}s? `).test(t)) continue;
    const it = list(built).find((m) => m.from && m.from.twist === twist.id && m.id.startsWith(`${twist.id}SpottedAt`));
    if (it) return it;
  }
  return null;
}

/** A moment added by hand that its answer says never comes without another one (bar `keep`'s labels): `alwaysWith`, by label or id. */
function comesWithAnother(blocks, keep = []) {
  const key = (s) => String(s || '').trim().toLowerCase();
  const kept = new Set(keep.map(key));
  const customs = list(blocks.customMoments).filter(isObj);
  let built = [];
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js
    built = require('./rulebook-moments.js').momentsFor(blocks).filter((m) => !m.custom);
  } catch {
    // (Blocks no moments can be read from: their problems are said elsewhere.)
  }
  const nouns = nounsOf(blocks);
  const out = [];
  const gone = new Set();
  for (const m of customs) {
    if (kept.has(key(m.label))) continue;
    const said = (Array.isArray(m.alwaysWith) ? m.alwaysWith : [m.alwaysWith]).map(key).filter(Boolean);
    // (By its label, its id, or most of its words: an answer rarely has a built one's label to the letter. One with a built one's own id is that one.)
    const isIt = (x) => said.some((s) => s === key(x.label) || s === key(x.id) || repeats(wordsOf(s), wordsOf(x.label), nouns));
    const other = built.find((x) => x.id === m.id) || [...built, ...customs].find((x) => x.id !== m.id && !gone.has(x.id) && isIt(x));
    if (!other) continue;
    gone.add(m.id);
    out.push({ id: m.id, at: `customMoments[${m.id}]`, message: `${m.label}: left out, it never comes without "${other.label}"` });
  }
  return out;
}

/** A moment added by hand that says what a built one already does (bar `keep`'s labels). */
function repeatedMoments(blocks, keep = []) {
  const kept = new Set(keep.map((l) => String(l).trim().toLowerCase()));
  let built;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js
    built = require('./rulebook-moments.js').momentsFor(blocks, { includeOff: true, places: false }).filter((m) => !m.custom);
  } catch {
    return [];
  }
  const nouns = nounsOf(blocks);
  const out = [];
  for (const m of list(blocks.customMoments)) {
    if (!isObj(m) || kept.has(String(m.label || '').trim().toLowerCase())) continue;
    const w = wordsOf(m.label);
    const same = built.find((b) => plainly(b.label) === plainly(m.label) || repeats(w, wordsOf(b.label), nouns)) || builtTwin(blocks, m.label, built);
    if (same) out.push({ id: m.id, at: `customMoments[${m.id}]`, message: `${m.label}: left out, already built as "${same.label}"` });
  }
  return out;
}

module.exports = { buildRulebookPrompt, parseRulebookAnswer, reviewRulebook, jsonObjectsIn, builtTwin };
