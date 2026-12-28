import { nameOf, textOf } from "../../../rooms/src/filter";

// One of Reddit's comments for a watch along's tile (docs/PLAN-lobbies.md): shown to people who haven't seen the episode, or the show. So it's from its first two minutes, and it says nothing: nobody's name,
// no number, not a word about who won, left, voted, cried or died, nor anything that sounds like it's been seen before. Whatever's in doubt isn't shown; there's nearly always another, and none is fine.
// Pure; tests/lobby-line.test.js. Whose names, and which comments: server/lobby-nights.ts.

export const LINE_FROM_MS = 2 * 60_000;
const [SHORT, LONG] = [8, 32];

/** What happens to people on these shows, and what only somebody who's seen it would say. By its start: "vote" is voted and votes too. */
const TELLS =
  /^(?:w[io]n(?:s|ner|ners|ning)?|lo[os]s?[et](?:s|r|rs|rt)?|losing|left|leav\w*|vot\w*|out|cry\w*|cried|cries|tears?|sob\w*|weep\w*|di(?:e|es|ed)|dying|dead|death\w*|kill\w*|murder\w*|gone|goes|going|goner|home|sent|exit\w*|eliminat\w*|evict\w*|banish\w*|boot\w*|fired?|firing|quit\w*|safe|saved?|immun\w*|idols?|jury|juror\w*|final\w*|merge\w*|blindsid\w*|swap\w*|traitors?|faithfuls?|goodbye|bye|rip|spoil\w*|end(?:s|ed|ing|ings)?|eventual\w*|later|soon|next|season\w*|episodes?|finale|rewatch\w*|remember\w*|knew|know\w*|hindsight|again|return\w*|back|comes?|coming|came|reveal\w*|twist\w*|engaged|pregnan\w*|baby|wedding|married|marr\w*|hurt|injur\w*|medic\w*|hospital|ambulance|chop\w*|cut|pack\w*|crown\w*|champ\w*|prize|million\w*|bottom|top|last|first|second|third|both|none|nobody|half|pair|couple|dozen|hundred\w*|thousand\w*|one|once|two|twice|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)$/;
/** How a sentence that names nobody begins. A name at the front has its capital like any other word there, so the word has to be one of these. */
const STARTS = new Set(
  ("i i'm i've i'd i'll a an the this that that's these those there there's here here's it it's he he's she she's they they're we we're you you're my your his her their our what what's whats who who's why how when where which is isn't are aren't was wasn't were do don't does doesn't did didn't can can't could couldn't would wouldn't should shouldn't has hasn't have haven't had not no nope yes yeah yep oh ooh ok okay omg lol lmao wow damn dang ugh um uh hmm huh haha hahaha so such too very just really honestly seriously literally actually ok love loving loved hate need want please pls let let's me and but or if as at in on of for with like look looks looking listen wait hold imagine someone somebody anyone anybody everyone everybody something nothing everything all any some more most much many every another other good great best bad worst nice cute pretty weird crazy insane wild amazing gorgeous beautiful hilarious iconic perfect already still also even ever never always maybe surely sorry thank thanks yay hello hi hey never love're holy hot cold same can't").split(" ")
);
/** The words in it, as they were typed. */
const wordsIn = (x: string) => x.replace(/[\u2018\u2019]/g, "'").match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) ?? [];

/** Whether a comment says nothing to anybody. `names`: every name there is to be said, a word of each, in small letters. */
export function saysNothing(raw: string, names: ReadonlySet<string>): boolean {
  const x = raw.trim();
  if (x.length < SHORT || x.length > LONG || !/^[A-Za-z][A-Za-z ,.!?'\u2018\u2019-]*$/.test(x)) return false;
  const words = wordsIn(x);
  if (words.length < 3) return false;
  // Nobody's capital but the first word's and I.
  if (words.some((w, i) => /[A-Z]/.test(w.slice(1)) || (i > 0 && /^[A-Z]/.test(w) && !/^I(?:'|$)/.test(w)))) return false;
  const low = words.map((w) => w.toLowerCase());
  if (!STARTS.has(low[0])) return false;
  // ("Rose's" is Rose.)
  if (low.some((w) => TELLS.test(w) || TELLS.test(w.split("'")[0]) || names.has(w) || names.has(w.replace(/'s$/, "")))) return false;
  // (Nor anything the rooms' own filter wouldn't let somebody type, nor swearing: held to what a name is, on a page anybody opens.)
  return "text" in textOf(x) && nameOf(x) !== null;
}
/** The one to show, of an episode's: the most upvoted that says nothing. `at`: how far into the episode each was said (ms). */
export const lineFrom = <T extends { body: string; score: number; at: number }>(comments: T[], names: ReadonlySet<string>): T | null =>
  comments.filter((c) => c.at >= 0 && c.at <= LINE_FROM_MS && c.score > 0 && saysNothing(c.body, names)).sort((a, b) => b.score - a.score || a.at - b.at)[0] ?? null;
