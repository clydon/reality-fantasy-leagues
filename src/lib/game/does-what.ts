// A moment of a rulebook's as something to ask about: "Won the Daily Challenge" is "win the Daily Challenge", so "Does Kilby win the Daily Challenge?" (docs/PLAN-story-games.md, "On every show").
// A rulebook says its moments as things that happened, each its own way, and a question that reads wrong is worse than one fewer to pick from: so whatever isn't plainly a verb, or one of the
// few other ways they're written, is null and isn't asked. Pure; tests/story-shapes.test.js.

/** The verbs that don't just take "ed" off, as moments use them. */
const BASE: Record<string, string> = {
  won: "win", lost: "lose", got: "get", had: "have", gave: "give", took: "take", went: "go", came: "come", made: "make", found: "find", left: "leave", fell: "fall", broke: "break", sat: "sit", beat: "beat",
  told: "tell", said: "say", began: "begin", became: "become", chose: "choose", ran: "run", kept: "keep", held: "hold", hid: "hide", stole: "steal", threw: "throw", fought: "fight", bought: "buy", sold: "sell",
  caught: "catch", brought: "bring", built: "build", swore: "swear", led: "lead", met: "meet", spoke: "speak", stood: "stand", quit: "quit", split: "split", hit: "hit", cut: "cut", put: "put", bid: "bid", set: "set",
  let: "let", shot: "shoot", drew: "draw", drove: "drive", flew: "fly", wore: "wear", woke: "wake", sent: "send", spent: "spend", slept: "sleep", saw: "see", did: "do", tied: "tie", lied: "lie", died: "die",
};
/** Things done to somebody, where a moment opens on them: "Nominated for the Arena" is to get nominated. */
const DONE_TO = /^(?:nominated|sent|chosen|picked|credited|blamed|targeted|accused|saved|promoted|criticized|criticised|recruited|disqualified|dismissed|warned|banned|named|crowned|medically|put|caught|swapped|exiled|banished|robbed|kicked|replaced)\b/i;
const DID_TO = /^(?:(?:nominated|accused|blamed|targeted|saved|robbed|swapped|sent|banished|criticized|criticised|recruited) (?:an?|another|someone|somebody) |named an? .+ as )/i;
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
  const l = label.replace(/\s+/g, " ").split(/, /)[0].replace(/ (?:of the night|that week|this week|that episode)$/i, "").replace(/[.\s]+$/, "").trim();
  if (!l || l.length > 70) return null;
  for (const [is, to] of PLACE) if (is.test(l)) return l.replace(is, to).replace(/^come (\S+)/, (_, x: string) => `come ${x.toLowerCase()}`);
  if (/ (?:and|but) /.test(l)) return null;
  if (/^was |^were /i.test(l)) {
    const rest = l.replace(/^(?:was|were) /i, "");
    return /^[a-z]+(?:ed|en|told|sent|put|caught|made|given|left)\b/i.test(rest) ? `get ${lower(rest)}` : null;
  }
  // (With somebody after it, it's them who did it: "Accused another player", "Named a player as their main suspicion".)
  if (DID_TO.test(l)) return `${/^named/i.test(l) ? "name" : baseOf(l.split(" ")[0])} ${l.split(" ").slice(1).join(" ")}`;
  if (DONE_TO.test(l)) return `get ${lower(l)}`;
  const [first, ...rest] = l.split(" ");
  const verb = baseOf(first);
  return verb && (rest.length || verb === "quit") ? [verb, ...rest].join(" ") : null;
}

/** What somebody does, after "Who": "go home" is "goes home", "win the Immunity challenge" is "wins the Immunity challenge". */
export function doesNow(does: string): string {
  const [verb, ...rest] = does.split(" ");
  const now = NOW[verb] ?? (/(?:ss|x|zz|ch|sh)$/.test(verb) ? `${verb}es` : /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ies` : `${verb}s`);
  return [now, ...rest].join(" ");
}
const NOW: Record<string, string> = { have: "has", do: "does", go: "goes" };
/** And once it's been: "goes home" is "went home", "ends up in the Gulag" is "ended up in the Gulag". */
export function didThen(now: string): string {
  const [verb, ...rest] = now.split(" ");
  const base = Object.keys(NOW).find((b) => NOW[b] === verb) ?? (/[^aeiou]ies$/.test(verb) ? `${verb.slice(0, -3)}y` : /(?:ss|x|zz|ch|sh)es$/.test(verb) ? verb.slice(0, -2) : verb.replace(/s$/, ""));
  const past = Object.keys(BASE).find((w) => BASE[w] === base) ?? (base.endsWith("e") ? `${base}d` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ied` : `${base}ed`);
  return [past, ...rest].join(" ");
}

/** Small print of an episode: true of half of them any week, and nothing anybody would wonder about beforehand. */
export const isSmallPrint = (does: string): boolean => /^(?:sit out|get given|get no votes|learn of|vote (?:with|against)|share|have the lowest|(?:come|finish) (?:third|3rd|second|2nd))\b/i.test(does);

/** The same of a moment that says who does it itself, as a talk show's do: "The host breaks character" is "the host break character", after "Does". Null where it isn't plainly somebody doing something. */
export function doesThat(label: string): string | null {
  const l = label.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
  const m = /^(An?|The) ((?:[a-z][a-z-]* ){1,4}?)([a-z]{2,}[^su]s)( .+)?$/.exec(l);
  if (!m || l.length > 70 || / (?:and|but) /.test(l) || /^(?:is|has|was|does)$/.test(m[3]) || /^ (?:is|are|was|were) /.test(m[4] ?? "") || / between /.test(` ${m[2]}`)) return null;
  const verb = /[^aeiou]ies$/.test(m[3]) ? `${m[3].slice(0, -3)}y` : /(?:ss|x|zz|ch|sh)es$/.test(m[3]) ? m[3].slice(0, -2) : m[3].slice(0, -1);
  return `${m[1].toLowerCase()} ${m[2]}${verb}${m[4] ?? ""}`;
}
