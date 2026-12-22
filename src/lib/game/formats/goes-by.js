// What a season's people go by, asked by itself (src/lib/server/goes-by.ts asks it, on the bot's clock, of every season without anyone
// doing anything): a short question about the names we have, never the whole cast again, in the words that worked when it was tried
// (cast-prompt.js GOES_BY). Asked twice each time and kept where either finds it: one ask in two missed someone the other found, and
// neither gave a wrong name (four seasons, eight asks, 2026-12-22; the answers are tests/fixtures/goes-by).
//
// An answer is believed only where it shows its work: each name comes with a sentence from a page that uses it, and the sentence has to
// have the name in it. That sentence is kept with the change, so a person can see why. Pure. Plain CommonJS: scripts/goes-by-question.js
// runs it on plain node.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see ../game-spec/schema.js */
const { calledOf } = require('../cast-name.js');
const { objectIn } = require('../game-words/read.js');
const { cleanGoesBy, GOES_BY } = require('./cast-prompt.js');
const { fold, whoIs } = require('./cast-listed.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');

/**
 * The question. `show` as an AI is asked about it (show-asked.js: with its country where it isn't the American one), `number` and `name`
 * the season's ("Cutthroat"), `network` and `year` which one it is, `names` who to ask about.
 */
function buildGoesByPrompt({ show, number, name = null, network = null, year = null, names }) {
  const own = text(name);
  // A season numbered by its year is its name ("Summer 2026"); else its number, and its own name beside it.
  const season = number > 1900 ? own || `season ${number}` : `season ${number}${own && !/^season\b/i.test(own) ? `, "${own}"` : ''}`;
  const where = [network && !show.includes(network) ? network : null, year].filter(Boolean).join(', ');
  return [
    `Search the web, then answer about the cast of ${show} ${season}${where ? ` (${where})` : ''}.`,
    '',
    `For each person below, what does the show itself call them, ${GOES_BY.ask}? Give it ONLY when it isn't their first name: ${GOES_BY.only}. ${GOES_BY.none}`,
    '',
    GOES_BY.strict,
    '',
    ...names.map((n) => `- ${n}`),
    '',
    'Answer with ONE JSON object and nothing else: each full name exactly as given above, what the show calls them, and "says": a short sentence from a page about the show that uses it ("" where the name is "").',
    '{"<full name>": {"goesBy": "", "says": ""}}',
  ].join('\n');
}

/**
 * One answer read: { heard: [{ id, name, goesBy, says }], left: [{ name, said, why }] }. `cast` is everyone in the season, [{ id, name,
 * goesBy, ask }]; only those asked about can be heard of. A name counts when it's 30 letters or fewer, isn't their first name or their
 * whole one (cleanGoesBy), and the sentence given with it has it as words of its own; anything else is left, with why. Throws when
 * there's no JSON in it, or nobody we asked about.
 */
function readGoesBy(answer, cast) {
  let raw = objectIn(answer).value;
  // The names under a key of their own ({ "cast": { … } }).
  const inner = isObj(raw) ? Object.values(raw) : [];
  if (inner.length === 1 && isObj(inner[0]) && !('goesBy' in inner[0])) raw = inner[0];
  const asked = cast.filter((c) => c.ask);
  const names = asked.map((c) => c.name);
  const heard = [];
  const left = [];
  const met = new Set();
  for (const [key, value] of Object.entries(isObj(raw) ? raw : {})) {
    const said = text(isObj(value) ? value.goesBy : value);
    const says = text(isObj(value) ? value.says : '');
    const c = asked.find((x) => x.name === whoIs(key, names));
    if (!c) {
      if (said) left.push({ name: key, said, why: "isn't someone we asked about" });
      continue;
    }
    if (met.has(c)) continue;
    met.add(c);
    if (!said) continue;
    const goesBy = cleanGoesBy(said, c.name);
    if (!goesBy) left.push({ name: c.name, said, why: said.length > 30 ? 'is too long to go by' : 'is only the name we have' });
    else if (!` ${fold(says)} `.includes(` ${fold(goesBy) || '\n'} `)) left.push({ name: c.name, said, why: says ? "isn't in the sentence given for it" : 'came with no sentence that uses it' });
    else heard.push({ id: c.id, name: c.name, goesBy, says });
  }
  if (!met.size) throw new Error('That answer names nobody we asked about.');
  return { heard, left };
}

/**
 * Two answers as one: { fills: [{ id, name, goesBy, says }], left }. Whoever either heard of, unless the two give them different names
 * (neither, then). And nobody whom it would leave reading the same as someone else in the cast: each goes back to their first name,
 * both of them where it's said of both (a screen can add an initial, moves.ts castName, but a name said alone can't).
 */
function agreeGoesBy(first, second, cast) {
  const left = [];
  const fills = new Map();
  for (const c of cast) {
    if (!c.ask) continue;
    const [a, b] = [first, second].map((xs) => xs.find((x) => x.id === c.id));
    if (a && b && fold(a.goesBy) !== fold(b.goesBy)) left.push({ name: c.name, said: `${a.goesBy}, then ${b.goesBy}`, why: 'is two different names' });
    else if (a || b) fills.set(c, a || b);
  }
  for (;;) {
    const reads = cast.map((c) => fold(fills.has(c) ? fills.get(c).goesBy : calledOf(c)));
    const twice = [...fills].filter(([c, f]) => reads.filter((r) => r === fold(f.goesBy)).length > 1 || cast.some((x) => x !== c && fold(x.name) === fold(f.goesBy)));
    if (!twice.length) break;
    for (const [c, f] of twice) {
      fills.delete(c);
      left.push({ name: c.name, said: f.goesBy, why: 'is what someone else in the cast is called' });
    }
  }
  return { fills: [...fills].map(([c, f]) => ({ id: c.id, name: c.name, goesBy: f.goesBy, says: f.says })), left };
}

module.exports = { buildGoesByPrompt, readGoesBy, agreeGoesBy };
