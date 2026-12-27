// A moment of a rulebook's as something to ask about: "Won the Daily Challenge" is "win the Daily Challenge", so "Does Kilby win the Daily Challenge?" (docs/PLAN-story-games.md, "On every show").
// A rulebook says its moments as things that happened, each its own way, and a question that reads wrong is worse than one fewer to pick from: so whatever isn't plainly a verb, or one of the
// few other ways they're written, is null and isn't asked. Pure; tests/story-notes.test.js.

/** The verbs that don't just take "ed" off, as moments use them. */
const BASE: Record<string, string> = {
  won: "win", lost: "lose", got: "get", had: "have", gave: "give", took: "take", went: "go", came: "come", made: "make", found: "find", left: "leave", fell: "fall", broke: "break", sat: "sit", beat: "beat",
  told: "tell", said: "say", began: "begin", became: "become", chose: "choose", ran: "run", kept: "keep", held: "hold", hid: "hide", stole: "steal", threw: "throw", fought: "fight", bought: "buy", sold: "sell",
  caught: "catch", brought: "bring", built: "build", swore: "swear", led: "lead", met: "meet", spoke: "speak", stood: "stand", quit: "quit", split: "split", hit: "hit", cut: "cut", put: "put", bid: "bid", set: "set",
  let: "let", shot: "shoot", drew: "draw", drove: "drive", flew: "fly", wore: "wear", woke: "wake", sent: "send", spent: "spend", slept: "sleep", saw: "see", did: "do", tied: "tie", lied: "lie", died: "die",
};
/** Things done to somebody, where a moment opens on them: "Nominated for the Arena" is to get nominated. */
const DONE_TO = /^(?:nominated|sent|chosen|picked|credited|blamed|targeted|accused|saved|promoted|criticized|criticised|recruited|disqualified|dismissed|warned|banned|named|crowned|medically|put|caught|swapped|exiled|banished|robbed|kicked|replaced)\b/i;
/** Where somebody came or stood, with no verb of its own. */
const PLACE: [RegExp, string][] = [
  [/^(first|last|second|third|fourth|1st|2nd|3rd|4th) (in|at) /i, "come $1 $2 "],
  [/^at risk (at|in) /i, "end up at risk $1 "],
  [/^in the bottom\b/i, "end up in the bottom"],
  [/^received votes at (.+) and survived$/i, "get votes at $1 and stay"],
  [/^zero votes (at|in) /i, "get no votes $1 "],
];
const lower = (s: string) => (/^\p{Lu}\p{Lu}/u.test(s) ? s : s.replace(/^\p{Lu}/u, (c) => c.toLowerCase()));

/** "Won" → "win", "Searched" → "search", "Carried" → "carry", "Dropped" → "drop", "Voted" → "vote". Null for a word that isn't a verb in the past. */
export function baseOf(word: string): string | null {
  const w = word.toLowerCase();
  if (BASE[w]) return BASE[w];
  if (!/^[a-z]{2,}ed$/.test(w) || /^(?:need|speed|seed|bleed|feed|indeed|red)$/.test(w)) return null;
  if (/[^aeiou]ied$/.test(w)) return `${w.slice(0, -3)}y`;
  const stem = w.slice(0, -2);
  // Dropped, planned; never called, missed, buzzed.
  if (/([^aeioulsz])\1$/.test(stem)) return stem.slice(0, -1);
  // The ones whose own e went with the d: voted, used, danced, changed, survived, argued, completed, promised.
  if (/(?:[^aeiou][aiou]t|let|ret|[aeiou]s|rs|c|v|[lrdn]g|ag|ng|u|[^aeiou][aiou]r|quir|[aeiou]k(?<!ook|eak|oak|eek)|[^aeiouls]l|[aeiou]z|[^e]id|[^aeiou][aou]d|[^aeiou][ao]p|[aiu]n(?<!ain|oin|een|awn))$/.test(stem) && !/(?:it|sh|ch|ck|visit|cur|fer|ear|oot|eat|at(?<=[aeiou]at))$/.test(stem)) return `${stem}e`;
  return stem;
}

/**
 * What a moment asks somebody to do, after "Does Kilby": "win the Daily Challenge", "get nominated for the Arena", "come first in the Technical". Null where it can't be said so: a noun, what a
 * whole team did, or two things at once ("Received votes and survived").
 */
export function doesWhat(label: string): string | null {
  // (What it adds after a comma is for whoever scores it: "the highest judges' score of the night, alone or tied".)
  const l = label.replace(/\s+/g, " ").split(/, /)[0].replace(/ of the night$/i, "").replace(/[.\s]+$/, "").trim();
  if (!l || l.length > 70) return null;
  for (const [is, to] of PLACE) if (is.test(l)) return l.replace(is, to).replace(/^come (\S+)/, (_, x: string) => `come ${x.toLowerCase()}`);
  if (/ (?:and|but) /.test(l)) return null;
  if (/^was |^were /i.test(l)) {
    const rest = l.replace(/^(?:was|were) /i, "");
    return /^[a-z]+(?:ed|en|told|sent|put|caught|made|given|left)\b/i.test(rest) ? `get ${lower(rest)}` : null;
  }
  if (DONE_TO.test(l)) return `get ${lower(l)}`;
  const [first, ...rest] = l.split(" ");
  const verb = baseOf(first);
  return verb && (rest.length || verb === "quit") ? [verb, ...rest].join(" ") : null;
}

/** Small print of an episode: true of half of them any week, and nothing anybody would wonder about beforehand. */
export const isSmallPrint = (does: string): boolean => /^(?:sit out|get no votes|learn of|vote (?:with|against)|share|have the lowest|(?:come|finish) (?:third|3rd|second|2nd))\b/i.test(does);

/** What happened to them, in a sentence, for a person to read: "Leo, Brad and Keanu were put at risk at the Secret Vote", "Kit won the duel", "Kit was first in the Technical Challenge". */
export function didWhat(names: string, many: boolean, label: string): string {
  const l = label.split(/, /)[0].replace(/^received votes at (.+) and survived$/i, "got votes at $1 and stayed");
  const be = many ? "were" : "was";
  const rest = lower(l);
  if (/^(?:was|were) /i.test(l)) return `${names} ${rest.replace(/^(?:was|were)/, be)}`;
  if (DONE_TO.test(l) || /^(?:first|last|second|third|fourth|1st|2nd|3rd|4th|at risk|in) /i.test(l)) return `${names} ${be} ${rest}`;
  return baseOf(l.split(" ")[0]) ? `${names} ${rest}` : `${names}: ${rest}`;
}

/** The same of a moment that says who does it itself, as a talk show's do: "The host breaks character" is "the host break character", after "Does". Null where it isn't plainly somebody doing something. */
export function doesThat(label: string): string | null {
  const l = label.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
  const m = /^(An?|The) ((?:[a-z][a-z-]* ){1,4}?)([a-z]{2,}[^su]s)( .+)?$/.exec(l);
  if (!m || l.length > 70 || / (?:and|but) /.test(l) || /^(?:is|has|was|does)$/.test(m[3]) || /^ (?:is|are|was|were) /.test(m[4] ?? "") || / between /.test(` ${m[2]}`)) return null;
  const verb = /[^aeiou]ies$/.test(m[3]) ? `${m[3].slice(0, -3)}y` : /(?:ss|x|zz|ch|sh)es$/.test(m[3]) ? m[3].slice(0, -2) : m[3].slice(0, -1);
  return `${m[1].toLowerCase()} ${m[2]}${verb}${m[4] ?? ""}`;
}

/** The words of a line that mean something, each cut to what it shares with its other forms ("wins", "winning" and "won" are "win"), so two ways of saying a thing are found to be one. */
export function stemsOf(text: string): string[] {
  return (text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’]s\b/g, "").match(/[a-z]+/g) ?? []).filter((w) => w.length > 1 && !LITTLE.has(w)).map(stem);
}
export function stem(w: string): string {
  const past = BASE[w] ?? (w.endsWith("ed") ? baseOf(w) : null);
  if (past) return stem1(past);
  if (/ing$/.test(w) && w.length > 5) {
    const s = w.slice(0, -3);
    return stem1(/([^aeiouls])\1$/.test(s) ? s.slice(0, -1) : s);
  }
  if (/[^aeiou]ies$/.test(w)) return stem1(`${w.slice(0, -3)}y`);
  if (/(?:ss|x|zz|ch|sh)es$/.test(w)) return stem1(w.slice(0, -2));
  return stem1(/[^su]s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w);
}
// (Said without its last e, since "voting" has lost it already.)
const stem1 = (w: string) => (w.length > 3 && w.endsWith("e") ? w.slice(0, -1) : w);
/** Words that say nothing of what happens. */
const LITTLE = new Set(
  "a an the of to in on at by for from with without into onto up down out off over under as and or but if so than then that this these those it its he she they him her them his hers their theirs who whom whose what which when where why how is are was were be been being do does did done has have had having not no any some all both each every other another one two three somebody someone anybody anyone nobody everybody everyone again next time more most less least get gets got go goes come comes end ends still ever just also only own very about after before during between against back there here will would can could"
    .split(" ")
);
