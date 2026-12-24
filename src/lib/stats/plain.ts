// A rulebook's sentence as a person says it (docs/design-round/looks-show.md, 3): "Received praise or recognition from the captain" is "Got praise
// from the captain", "Was late reporting for an assigned duty" is "Late for duty". Rules about English, never about a show: a rulebook is written by
// an AI for any show, so nothing here knows one. What a name leaves out is still said where the stat is opened (every.ts `def`). Pure:
// tests/plain-stats.test.js.

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Gets", "Makes": what a season's count says in the past. Anything else regular is worked out. */
const PAST: Record<string, string> = { gets: "got", has: "had", makes: "made", takes: "took", gives: "gave", leaves: "left", loses: "lost", wins: "won", withdraws: "withdrew", misleads: "misled", receives: "got", goes: "went", sends: "sent", tells: "told", finds: "found", breaks: "broke", falls: "fell", quits: "quit" };
const past = (verb: string): string => {
  const v = verb.toLowerCase();
  if (PAST[v]) return PAST[v];
  if (/(ss|ch|sh|x|zz)es$/.test(v)) return `${v.slice(0, -2)}ed`;
  if (/[^aeiou]ies$/.test(v)) return `${v.slice(0, -3)}ied`;
  const stem = v.replace(/s$/, "");
  return stem.endsWith("e") ? `${stem}d` : `${stem}ed`;
};
/** A sentence with a capital on every word but its small ones ("Team Receives Help from Another Team"): a title, not names. */
const SMALL = /^(?:from|with|into|onto|over|that|than|them|their|under|after|before|during)$/;
const titled = (s: string) => s.split(/\s+/).filter((w) => /^[a-z]/i.test(w) && w.length > 3 && !SMALL.test(w)).every((w) => /^[A-Z]/.test(w));

/** Long enough that its alternatives and its small print are what makes it long. */
const LONG = 34;

export function plainStat(label: string): string {
  // How it was done is never what's counted.
  let s = label.trim().replace(/\b(?:publicly|deliberately|strategically|privately) /i, "").replace(/ (?:publicly|deliberately|strategically|privately)$/i, "");
  // "Team Gets Lost": whoever did it is on the row already, and it's been and gone.
  const team = /^Teams? ([A-Z][a-z]+)\b(.*)$/.exec(s);
  if (team && titled(s)) s = `${past(team[1])}${team[2].toLowerCase()}`;
  else {
    const first = /^([A-Z][a-z]+)\b(.*)$/.exec(s);
    if (first && PAST[first[1].toLowerCase()] && first[2]) s = `${PAST[first[1].toLowerCase()]}${first[2].replace(/ by Choice$/, " by choice")}`;
  }
  s = s
    .replace(/^received /i, "got ")
    .replace(/^was (?:an? )?/i, "")
    .replace(/^accompanied (.+?) on /i, "went with $1 on ")
    .replace(/^contributed to (.+?) earned in /i, "earned $1 in ")
    .replace(/^each (.+?) at (?=the |an? )/i, (_, x: string) => `${x}s at `)
    // Small print after a comma ("alone or tied", "a 10 from every judge").
    .replace(/, (?:such as|alone|when|with|an? \d+)\b.*$/i, "")
    .replace(/ requiring [\w ]+$/i, "")
    .replace(/ (?:with|about) (?:its|their) (?:\w+ )?(?:work|service|duties)$/i, "")
    .replace(/late reporting for (?:an? )?(?:assigned )?/i, "late for ")
    .replace(/ an? (?:\w+ )?act (?=for )/i, " ")
    .replace(/^(?:got in(?:to)?|had) an? (?:\w+ )?(?:argument|confrontation) with /i, "argued with ")
    .replace(/\ba specific /i, "a ")
    .replace(/ by the other \w+(?= in | at |$)/i, "");
  if (s.length > LONG) s = s.replace(/ with (?:the )?other [\w ]+$/i, "").replace(/ or \w+(?=$| (?:that|to|used|from|in|on|with|during)\b)/gi, "");
  return cap(s.trim());
}

/** Whether a plain name says a good deal less than the rulebook's: the whole sentence is worth saying where the stat is opened. */
export const saysLess = (plain: string, full: string) => full.split(/\s+/).length - plain.split(/\s+/).length >= 2;
