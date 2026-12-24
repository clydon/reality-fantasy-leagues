// What people call a part of a show, and winning it, from the rulebook's own name for it. "Immunity" and "Head of Household" are things somebody wins,
// said bare ("Won Immunity"); a Daily Challenge or a Gulag is something that happens, and keeps its whole name and its "the" ("Won Daily" is nobody's
// English); and one named for one of the show's people is something they're named ("Named Star Baker"). Rules about names, never about a show.
// Pure; tests/part-words.test.js.

/** Something people win by name, whichever show it's on: said without "the", or the challenge it's won at. */
const PRIZE = /^(?:(?:individual|tribe|tribal|team|group|solo|golden)\s+)?(?:immunity|reward|safety|head of household|hoh|power of veto|pov|veto)$/i;
/** A name that's an event, so it's won and not worn ("Team Relay" on a show of teams). */
const EVENT = /(?:challenge|competition|contest|race|relay|battle|duel|off|round|game|mission|trial|task|leg|stop|quest|test|vote|show|showdown|final|finals)$/i;

/** One of several by its number, which nobody says "the" of: "Won Day One", "First in Round 2" (rulebook-moments.js has the same). */
const NUMBERED = /^(?:day|night|round|week|part|stage|heat|game|leg|match)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/i;

/** A part by its name as people say it: "Reward", "Immunity", "Tribal Council", "Daily Challenge". */
export function partName(seg: string): string {
  const bare = seg.replace(/\s+(?:challenge|competition)$/i, "");
  return PRIZE.test(bare.replace(/^the\s+/i, "")) ? bare : seg;
}

/** Winning it: "Won Immunity", "Won the Daily Challenge", "Named Star Baker". `person`: what the show calls one of its people. */
export function wonWords(seg: string, person?: string | null): string {
  const name = partName(seg).replace(/^the\s+/i, "");
  if (PRIZE.test(name)) return `Won ${name}`;
  if (person && !EVENT.test(name) && new RegExp(`\\b${person.replace(/[^\w ]/g, "")}\\b`, "i").test(name)) return `Named ${name}`;
  return NUMBERED.test(name) ? `Won ${name}` : `Won the ${name}`;
}

/** Somebody winning it, after their name: "won the Block Buster", "was named Star Baker". */
export const didWin = (seg: string, person?: string | null) => wonWords(seg, person).replace(/^Won /, "won ").replace(/^Named /, "was named ");

/** The part a moment's amount was scored at ("Each point at the Judges' Total": the Judges' Total). Null for any other moment. */
export const scoredAt = (label: string): string | null => /^each point at (?:the )?(.+)$/i.exec(label)?.[1] ?? null;

/** A part's name as a small mark on a face, for whoever won it ("HOH", "Daily", "Mission"): whole or not at all, so null where nothing that short
 *  names it ("Block Buster"), and it's said in words instead. */
export function partMark(seg: string, fit = 9): string | null {
  const bare = seg.replace(/^the\s+/i, "").replace(/\s+(?:challenge|competition|ceremony)$/i, "");
  return [partName(seg), SHORTER[bare.toLowerCase()]?.replace(/^the /, ""), bare].find((s) => s && s.length <= fit) ?? null;
}

/** How the longest of the prizes are said where there's no room. */
const SHORTER: Record<string, string> = { "head of household": "HOH", "final head of household": "Final HOH", "power of veto": "the Veto", "golden power of veto": "the Veto" };
const PREPOSITION = /\s+(?:for|of|at|in|on|to|from|with|by)\s.*$/i;

/**
 * What somebody did at a part, short enough for a box's one line under their name ("Won HOH", "Won the Daily", "First, Pit Stop", "Among the best"):
 * a rulebook's own short name for it leans on the part it's listed under ("Won", "First", "Picked"), and says nothing alone. Null for a moment that
 * isn't one a part builds; "" for one that nothing short enough says (never half a name: "Won the Lip").
 */
export function resultIn(label: string, person?: string | null, fit = 16): string | null {
  const bare = (seg: string) => seg.replace(/\s+(?:challenge|competition|ceremony)$/i, "");
  const fits = (...said: (string | null)[]) => said.find((s) => s && s.length <= fit) ?? "";
  // The whole name goes without its "the" sooner than half a name with it: "Lost Dance-Off", and "Won the Daily" for a Daily Challenge.
  const at = (did: string, seg: string) => [`${did} the ${bare(seg)}`, bare(seg) === seg ? `${did} ${seg}` : null, `${did} the ${seg.replace(PREPOSITION, "")}`];
  const won = /^(?:\w+\s+)?won the (.+)$/i.exec(label)?.[1];
  if (won) {
    const short = SHORTER[bare(won).toLowerCase()];
    return fits(wonWords(won, person), short ? `Won ${short}` : null, ...(PRIZE.test(bare(won)) ? [] : at("Won", won)), bare(won));
  }
  const lost = /^lost the (.+)$/i.exec(label)?.[1];
  if (lost) return fits(...at("Lost", lost));
  const place = /^(first|last|2nd|3rd) in (?:the )?(.+)$/i.exec(label);
  if (place) return fits(`${place[1]}, ${bare(place[2])}`, `Came ${place[1].toLowerCase()}`);
  if (/^among the (?:best|worst) at /i.test(label)) return label.split(/ at /i)[0];
  if (/^(?:put )?at risk at /i.test(label)) return "At risk";
  return null;
}
