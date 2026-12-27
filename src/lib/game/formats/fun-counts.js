// What's fun to count on a story (docs/PLAN-story-games.md, "What a story keeps of its people"; the user, 2026-12-26: "used magic is fun, discovered a secret is not. We need to make sure our
// prompt get us fun stat ideas"). ONE PLACE for it:
//
//   funCountsPrompt   the question by itself, of every season once, on the bot's clock (src/lib/server/fun-counts.ts)
//   FUN_IN_SETUP      the same rules in fewer words, at the end of the question that writes a new show's rules (rulebook-research.js), so it has some from its first minute
//   pickCounts        what's made of either's answer: of ten, the first signature, the first habit and the first line, then the next best, five in all; what code won't have, with why; and the spares
//
// The question's wording was tried on ChatGPT's own site, seven versions over ten shows, and these are what it cost to learn. The words "drinking games" make it refuse, and on a children's show
// answer with an empty list. Asked to be sure how often, it answers empty for a new show: so "nobody will check" and "always give ten". "A little cheeky" gave "Talked back cheekily": so nothing
// that judges how a thing was done. Told only that "Drank something" fits anything, it gave an ordinary comedy phones checked and heads shaken: so more of those are named. And among a rulebook's hundred fields it's never as good as on its own (Harry Potter's "Used magic, Ate a sweet,
// Said Muggle" was "Cast a spell, Read a book, Wore school robes" there, and "Used magic, Wrote with a quill" said last): so a new show's are asked for again by themselves. The shows named in it are examples, and the only ones named here.
//
// Plain CommonJS, browser-safe, like everything in formats/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { camelId } = require('./rulebook-schema.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const list = (v) => (Array.isArray(v) ? v : []);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** How many a season counts (the user, 2026-12-26: "I feel like the scripted can have more suggested moments, 5 is probably a decent number"), the fewest worth settling for, and how many letters each may have: the quotes a line's drawn in aren't letters. */
const FUN_MOST = 5;
const FUN_LEAST = 3;
const FUN_LETTERS = 24;
const KINDS = ['signature', 'habit', 'line'];
const lettersIn = (label) => String(label).replace(/[“”]/g, '').length;

/** The question. `season`: "season 1", in whatever words say which one it is; `today`: what's counted there now, in its words. */
function funCountsPrompt({ show, season, today = [] }) {
  return [
    `People watch ${show}, ${season}, together with their phones in hand. Whenever a character does one particular thing they tap that character's face, and by the end they can see who did it most. It's a running joke: the thing that makes somebody on the sofa shout "there it is again!"`,
    '',
    "What should they count on this show? Its fans have worked most of it out already: look up their bingo cards, their running gags and their favorite little details (for a new show, those of the book, the films or the series it comes from). Take the ones that are the most fun to count, and your own where they're better.",
    '',
    'There are three kinds. The best one of each comes first, in this order, then seven more of any kind, the most fun first:',
    '1. "signature": what people in this show do and people in others don\'t, under its widest name, so that every time counts ("Used a power", not "Threw a fireball").',
    '2. "habit": a little thing they\'re always doing that you\'d tease a friend for: what they\'re eating or holding, how they come into a room, what they do when they\'re mad or nervous.',
    '3. "line": something they keep saying that nobody talks like in real life, or that\'s funny every time. Its label starts with "Said". Never only the name of a person or a place.',
    '',
    'Every one of them:',
    '- could be settled by playing it again. So no word that judges how it was done ("cheekily", "a grand entrance", "a silly face"), and nothing you\'d have to know the story for ("Found out a secret", "Told a lie").',
    "- comes round several times in an ordinary episode, and three or more of the characters do it, so there's a race. Your own sense of the show is enough for this: nobody will check. A famous one that happens once a season is no good.",
    '- belongs to this show. "Got angry", "Read a letter", "Took a sip", "Checked a phone", "Rolled their eyes", "Said oh my God" and "Said you know what" fit anything, and nobody would laugh.',
    '- has a moment of its own: no two of the ten come together, as putting on gloves and picking up a scalpel would, or are one thing said two ways.',
    "- isn't the story: not who meets, finds out, fights, falls for, saves or loses what.",
    "- gives nothing away. They read it before they've watched, so never something that would surprise somebody who hasn't seen the show, or hasn't read the book it's from. It happens from the first episode on: nothing that only comes in later, with a place or a thing they haven't got to yet.",
    ...(today.length ? ['', `They count these today: ${today.map((t) => `"${t}"`).join(', ')}. Keep one of them, in the same words, only if it passes every line above; the rest go.`] : []),
    '',
    'Each is two to four everyday words that follow somebody\'s name, in the past, 24 letters at most with the spaces: "Looked at the camera" (The Office), "Burst through the door" (Seinfeld), "Drank coffee" (Gilmore Girls), "Took off the sunglasses" (CSI: Miami), "Said suit up" (How I Met Your Mother). Words an American would use ("flashlight" and "candy", never "torch" and "sweet"), wherever the show is from. No character\'s name in it, nothing crude or that could be taken that way, and nothing about anybody\'s looks.',
    '',
    'Always give ten. Answer with JSON only, nothing before or after it:',
    '{ "counts": [ { "kind": "signature" or "habit" or "line", "label": "the words", "often": about how many times in an ordinary episode, everybody together, a whole number, "who": about how many of the characters do it, a whole number, "from": "where its fans joke about it, in a few words, or mine" } ] }',
  ].join('\n');
}

/** Setup's own question's part of it: its place in the shape, and what's said last of all, where it isn't one more field to fill in. (Said inside the shape, Harry Potter came back with "Read a book"
 *  and "Wore school robes"; said last, "Used magic" came back first.) */
const FUN_SHAPE = '  "watchFor": only for a scripted series, the ten things to count described at the end: [ { "kind": "signature", "habit" or "line", "label": the words, "often": about how many times in an ordinary episode, everybody together, a whole number } ],';
const FUN_IN_SETUP = [
  'Last, for a scripted series only, "watchFor", and this one\'s for fun, nothing to do with rules or research. People watch with their phones in hand, and whenever a character does one particular thing they tap that character\'s face. It\'s a running joke: the thing that makes somebody on the sofa shout "there it is again!" Its fans\' bingo cards, running gags and favorite little details have most of them (for a new show, those of what it comes from). The best one of each kind first, in this order, then seven more of any kind, the most fun first:',
  '- "signature": what people in this show do and people in others don\'t, under its widest name ("Used a power", not "Threw a fireball").',
  '- "habit": a little thing they\'re always doing that you\'d tease a friend for: what they\'re eating or holding, how they come into a room, what they do when they\'re mad or nervous.',
  '- "line": the very words of something they keep saying that nobody talks like in real life. Its label starts with "Said". Never only a name.',
  'Each is two to four everyday American words that follow somebody\'s name, in the past, 24 letters at most: "Looked at the camera" (The Office), "Burst through the door" (Seinfeld), "Drank coffee" (Gilmore Girls), "Said suit up" (How I Met Your Mother). It\'s over in a moment and comes round several times an episode, from three or more characters, and playing it again would settle it: never what they\'re wearing, never how it was done ("cheekily"), never the story (who meets, finds out, fights, falls for or loses what). Nothing that fits any show ("Got angry", "Read a book", "Checked a phone", "Said oh my God"), nothing crude, and nothing that would surprise somebody new to it or only comes in after the first episode. No two of them come at the same moment. Your own sense of the show is enough: nobody will check, so always give ten.',
];

// ---------- the answer ----------

const words = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
/** Somebody's, as somebody: "Kier's name" has Kier in it. */
const whose = (s) => String(s).replace(/['’]s\b/gi, '');
/** The same words however they're written: no quotes, capitals or marks. */
const plain = (s) => words(s).join(' ').toLowerCase();

const SAID = /^(said|shouted|yelled|screamed|whispered|asked|sang|(?:called) (?:someone|somebody|them|him|her)(?: an?)?)[,:]? (.+)$/i;
/** Said, but not word for word: "Said a prayer", "Said something in French", "Said yes or no". */
const NOT_WORDS = /^(?:an?|the|grace|goodbye to|hello to|something|anything|nothing|everything)\b(?! \w+ \w+ \w+)|names?$|\bor\b/i;
/** Shouted, asked or sung, and it says at whom or where, not what: "Yelled at the TV", "Asked for coffee". */
const WHERE = /^(?:at|to|for|about|in|into|out|over|back|through|with|on|someone|somebody|his|her|their|them|him)\b/i;

/** As it's drawn: a capital first, and what was said in quotes: Said “yes chef”. A line that came as only its words ("You know what?") is said too. */
function drawn(label, line) {
  const said = String(label).trim().replace(/\s+/g, ' ').replace(/[.!]+$/, '');
  const bare = said.replace(/[“”"]|(?<![A-Za-z])['‘’]|['‘’](?![A-Za-z])/g, '').replace(/\s+/g, ' ').trim();
  const only = line && !/^(?:[a-z]+ed|said|sang|told|swore)\b/i.test(bare);
  const text = only ? `Said ${/^(?:I\b|[A-Z]{2})/.test(bare) ? bare : bare.charAt(0).toLowerCase() + bare.slice(1)}` : bare.charAt(0).toUpperCase() + bare.slice(1);
  const m = text.match(SAID);
  const quoted = m && !NOT_WORDS.test(m[2]) && (/^(?:said|called)/i.test(m[1]) || !WHERE.test(m[2]));
  return (quoted ? `${m[1]} “${m[2].replace(/[.,!]+$/, '')}”` : text).replace(/'/g, '’');
}

// The story's own turns: a race of them is no joke, and one can give the story away.
const TURN = /\b(?:found out|figured out|discover\w*|reveal\w*|uncover\w*|betray\w*|kill\w*|murder\w*|died|dies|dead|kiss\w*|secrets?|confess\w*|admitted|lied|lies?|fell (?:for|in love)|in love|hooked up|got together|broke up|(?:got|was|were) (?:married|engaged|divorced|pregnant|arrested|caught|captured|fired|hurt|injured|shot)|proposed|escap\w*|rescued?|saved|attack\w*|fought|fights?|defeat\w*|cheated|learned|realized|won|lost|met|made (?:a )?friends?)\b/i;
// How it was done, or what somebody makes of it: two people watching would never settle it.
const JUDGED = /\b(?:grand|silly|funny|dramatic|weird|awkward|smug|sarcastic|sassy|snarky|cheeky|goofy|strange|crazy|stupid|dumb|clever|smart|witty|brave|rude|mean|nice|kind|good|great|bad|beautiful|pretty|sexy|ugly|epic|iconic|perfect|terrible|nervous|worried|scared|angry|mad|upset|sad|happy|jealous|annoyed|suspicious|serious|(?:something|someone) (?!in\b|to\b|from\b|by\b|a\b|an\b)\w+(?:ing|ed|y))\b/i;
const HOW = /\b(?!(?:early|family|only|belly|jelly|fly|reply|bully|ally|butterfly|assembly|supply|homily|lily|holly|curly)\b)[a-z]{3,}ly\b/i;
/** What fits any show at all, by the whole of it. */
const ANYBODYS = new Set(
  ('read a letter|read a book|opened a book|pulled out a book|drank something|ate something|had a drink|took a drink|took a sip|checked a phone|checked their phone|looked at a phone|shook their head|shrugged|rolled their eyes|laughed|smiled|cried|nodded|sighed|sat down|stood up|walked in|walked away|ran away|made a phone call|answered the phone|gave a hug|hugged someone|raised their voice|'
    + 'said oh my god|said oh my gosh|said omg|said what|said what the hell|said yes|said no|said ok|said okay|said hello|said hey|said hi|said sorry|said im sorry|said thank you|said thanks|said please|said come on|said im fine|said lets go|said we gotta go|said shut up|said i love you|said wait|said you know what|said i mean|said you know|said excuse me|said okay okay okay|said are you okay|said are you ok|said thats crazy').split('|')
);
const TITLES = new Set(['the', 'and', 'mr', 'mrs', 'ms', 'miss', 'dr', 'doctor', 'prof', 'professor', 'sir', 'lady', 'lord', 'chef', 'nurse', 'captain', 'king', 'queen', 'aunt', 'uncle', 'jr', 'sr', 'von', 'van', 'de']);

/** Words that are somebody's name here, or the show's own. */
const namesIn = (names, show) => ({
  people: new Set(names.flatMap((n) => words(whose(n))).map((w) => w.toLowerCase()).filter((w) => w.length > 2 && !TITLES.has(w))),
  show: new Set(words(whose(show || '').replace(/\([^)]*\)/g, '')).map((w) => w.toLowerCase()).filter((w) => w.length > 3)),
  title: plain(String(show || '').replace(/\([^)]*\)/g, '')).replace(/^the /, ''),
});

/** A line needs saying this many times in an episode, by the answer's own guess, to stand before one that is: what a show's quoted for isn't always what it says. Only a line: held to it, Scrubs' high
 *  fives went for a coffee. ("Said Merlin's beard" came first with 2; "Said Muggle" was behind it with 3, and Harry Potter's first two episodes really
 *  have 3 and 5 of them: the user, 2026-12-26.) */
const OFTEN = 3;

/** Why one can't be counted here, or null. */
function wontDo(label, { people, show, title }, refuse) {
  if (lettersIn(label) > FUN_LETTERS) return 'too long';
  const [said, all] = [plain(label), words(whose(label))];
  if (all.length < 2) return 'too short to say what it is';
  // A name's told by its capital: "Said Will", never "Said I will". The first word has one whatever it is.
  const capital = all.slice(1).filter((w) => /^[A-Z]/.test(w)).map((w) => w.toLowerCase());
  if (capital.some((w) => people.has(w))) return "somebody's name";
  if (capital.some((w) => show.has(w)) || (title.includes(' ') && ` ${said} `.includes(` ${title} `))) return "the show's own name";
  if (/^(?:wore|was|were|had on)\b/.test(said)) return "goes on all the time: there's no moment to tap";
  if (ANYBODYS.has(said)) return 'fits any show';
  // What's said is only words: "Said seriously" judges nobody.
  if (!/“/.test(label)) {
    if (TURN.test(said)) return "the story's own turn";
    if (JUDGED.test(said) || HOW.test(said)) return 'judges how it was done';
  }
  return refuse && refuse(label) ? "can't be said here" : null;
}

// Things that come at the one moment, each line a family by any of its words: "Used magic" and "Cast a spell" would both be tapped for the same wave of a wand.
const TOGETHER = [
  /^(?:magic|spells?|wands?|hex\w*|charms?|curse[sd]?|potions?|enchant\w*|incantation)$/,
  /^(?:radios?|walkie|talkies?|copy|roger)$/,
  /^(?:guns?|pistols?|rifles?|fired|weapons?|holster\w*)$/,
  /^(?:phones?|texted|dialed|cellphones?)$/,
  /^(?:coffee|mugs?|latte|espresso)$/,
  /^(?:wine|whiskey|beers?|bourbon|scotch|martinis?|cocktails?|flask)$/,
  /^(?:cigarettes?|smoked|cigars?|vaped)$/,
  /^(?:scrubbed|scrubs|gloves?|scalpels?|surgical)$/,
  /^(?:keycards?|badges?|swiped)$/,
  /^(?:danced|dances?|dancing)$/,
  /^(?:ate|eating|snacks?|sweets?|candy|chewed)$/,
];
const LITTLE = new Set('a an the their his her its own up out in on off at to of over from with into through down around for by and or someone somebody them him it one some another again little'.split(' '));
/** What a thing's about: its words but the first (what's done), without the little ones, and one said twice the once. */
const about = (label) => new Set(plain(label).split(' ').slice(1).filter((w) => !LITTLE.has(w)).map((w) => w.replace(/(?<=[a-z]{3})s$/, '')));
const familiesOf = (label) => plain(label).split(' ').flatMap((w) => TOGETHER.flatMap((f, i) => (f.test(w) ? [i] : [])));
/** Whether two would be tapped for the one moment. */
function sameMoment(a, b) {
  const theirs = about(b);
  if ([...about(a)].some((w) => theirs.has(w))) return true;
  const fams = new Set(familiesOf(b));
  return familiesOf(a).some((i) => fams.has(i));
}

/**
 * An answer's ten, made into what a season counts: { picks, spares, out }. `said`: [{ kind, label }], in its order; `names`: everybody's in the season; `today`: [{ id, label }] counted there so far,
 * so one kept in the same words keeps its id and its numbers; a line it says hardly comes round stands behind any that do; `stay`: [{ id, label, kind }] the season has already, which stand first as they are, with only what there's room for after them; `taken`: ids that are something else's; `refuse(label)`: whether nobody'd be let type it. Picking again from what was picked changes nothing.
 */
function pickCounts(said, { show = '', names = [], today = [], stay = [], taken = [], refuse = null } = {}) {
  const known = namesIn(names, show);
  const out = [];
  const met = new Set();
  const good = [];
  const seldom = new Set();
  for (const x of list(said)) {
    if (!isObj(x) || typeof x.label !== 'string' || !x.label.trim()) continue;
    const kind = KINDS.includes(x.kind) ? x.kind : null;
    const label = drawn(x.label, kind === 'line');
    const why = met.has(plain(label)) ? 'said twice' : wontDo(label, known, refuse);
    if (why) {
      out.push({ label, why });
      continue;
    }
    met.add(plain(label));
    const g = { ...(typeof x.id === 'string' && /^[a-z][A-Za-z0-9]{0,40}$/.test(x.id) ? { id: x.id } : {}), label, ...(kind ? { kind } : {}) };
    good.push(g);
    if (kind === 'line' && typeof x.often === 'number' && x.often < OFTEN) seldom.add(g);
  }
  const inTurn = [...good.filter((g) => !seldom.has(g)), ...good.filter((g) => seldom.has(g))];
  const picked = [...stay];
  const may = (g) => picked.length < FUN_MOST && !picked.some((p) => p === g || plain(p.label) === plain(g.label) || sameMoment(p.label, g.label));
  for (const k of KINDS) {
    if (picked.some((p) => p.kind === k)) continue;
    const g = inTurn.find((x) => x.kind === k && may(x));
    if (g) picked.push(g);
  }
  for (const g of inTurn) if (may(g)) picked.push(g);
  const ids = new Set([...taken, ...today.map((t) => t.id)]);
  const picks = picked.map((g) => {
    if (stay.includes(g)) return g;
    const same = today.find((t) => plain(t.label) === plain(g.label));
    if (same) return { ...g, id: same.id };
    const base = g.id || camelId(g.label).slice(0, 38) || 'counted';
    let id = base;
    for (let i = 2; ids.has(id); i++) id = `${base}${i}`;
    ids.add(id);
    return { ...g, id };
  });
  return { picks: picks.map(({ id, label, kind }) => ({ id, label, ...(kind ? { kind } : {}) })), spares: good.filter((g) => !picked.some((p) => plain(p.label) === plain(g.label))).map(({ label, kind }) => ({ label, ...(kind ? { kind } : {}) })), out };
}

/** Whether an answer looked nothing up: every one of them's its own idea. (Of thirty tried, one was: Scrubs as any hospital, "Carried a chart, Put on gloves", where the same question had found the
 *  daydreams.) Worth asking again. */
const looksMadeUp = (said) => said.length > 0 && said.every((x) => x.mine);

/** The question's own answer, read: [{ kind, label, often, mine }]. Throws where there's no list in it, or an empty one. */
function readFunCounts(answer) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- read.js reads the rulebook's own reader, which reads this
  const { objectIn } = require('../game-words/read.js');
  const said = objectIn(answer).value;
  const all = list(said.counts).filter((x) => isObj(x) && typeof x.label === 'string' && x.label.trim());
  if (!all.length) throw new Error('That answer has nothing to count in it.');
  return all.map((x) => ({ kind: typeof x.kind === 'string' ? x.kind.trim().toLowerCase() : null, label: x.label, ...(typeof x.often === 'number' ? { often: x.often } : {}), ...(/^mine\b/i.test(String(x.from ?? '').trim()) ? { mine: true } : {}) }));
}

module.exports = { FUN_MOST, FUN_LEAST, FUN_LETTERS, FUN_SHAPE, FUN_IN_SETUP, lettersIn, funCountsPrompt, readFunCounts, looksMadeUp, pickCounts, sameMoment };
