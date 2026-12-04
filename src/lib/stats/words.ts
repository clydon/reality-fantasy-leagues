// A show's stat columns in words everyone can read (docs/design-round/watch-split-spec.md, "Column names everyone can read": the user's
// option D, a show's columns only; a sport's keep their abbreviations). Pure: the tables (stat-table.tsx, stats-table.tsx) and the
// dev-test check of every rulebook's chips (scripts/dev-test/check-moment-shorts.js) read the same rule.

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const PREP = "at|in|of|from|during|on|with|by|using|for";
const ART = "the|a|an";
/** Small words a phrase can't end on and still read whole. */
const SMALL = new Set(["a", "an", "the", "of", "to", "for", "at", "in", "on", "or", "and", "with", "by", "from", "about", "during", "as", "that", "is", "their", "his", "her", "into", "using"]);

/** A column's name in full words, less its chip's own: "Received votes at Tribal Council and survived" under Tribal Council says
 *  "Received votes and survived"; "Won the Immunity challenge", "Won". The chip's words go only as a whole phrase: after a
 *  preposition ("with an Express Pass"), as the label's opening ("Game goes to extra innings"), or as the thing done, right after the
 *  verb ("Won the Game"); else ("completes the entire game"), or when what's left would end on a small word, the label stays whole. */
export function fullWords(label: string, chip: string): string {
  const c = esc(chip.trim());
  const tries = [
    new RegExp(`\\s*\\b(?:${PREP})\\s+(?:(?:${ART})\\s+)?${c}\\b`, "i"),
    new RegExp(`^(?:(?:${ART})\\s+)?${c}\\b\\s*`, "i"),
    new RegExp(`\\s+(?:${ART})\\s+${c}$`, "i"),
    // A deed of one word, the chip its object ("Played Diamond Power of Veto": "Played").
    new RegExp(`(?<=^\\S+)\\s+${c}$`, "i"),
  ];
  for (const re of tries) {
    if (!re.test(label)) continue;
    const s = label
      .replace(re, " ")
      .replace(/\s+([,.;:])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
    const last = s.split(" ").pop()?.toLowerCase() ?? "";
    if (!s || SMALL.has(last)) return label;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  return label;
}

/** Words a short may be made of that look like abbreviations but read alone. */
const READS = new Set(["TV", "OK", "DJ", "MC", "VIP", "HOH", "POV"]);

/**
 * Why a show's short name doesn't read alone under its chip, or [] when it does (the research prompt's rule: one or two plain words,
 * never an abbreviation). An abbreviation: a word cut with a dot or a slash ("Pts/ep", "Imm."), or capitals no word is ("TC", "RC").
 * Cut off: the short is the label's first words with more of the label left, ending where the label's sense doesn't ("Received votes"
 * of "Received votes at Tribal Council and survived"), or on a small word.
 */
export function shortFlags(short: string, label: string, chip = ""): string[] {
  const out: string[] = [];
  const s = short.trim();
  const words = s.split(/\s+/).filter(Boolean);
  if (words.some((w) => /[./]/.test(w.replace(/\.$/, "")) || /^[A-Za-z]{1,4}\.$/.test(w))) out.push("abbreviation");
  else if (words.some((w) => /^[A-Z]{2,4}s?$/.test(w) && !READS.has(w.replace(/s$/, "")))) out.push("abbreviation");
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/^(a|an|the) /, "").replace(/\s+/g, " ").trim();
  const [ns, nl] = [norm(s), norm(label)];
  if (ns && nl !== ns && nl.startsWith(`${ns} `)) {
    // The rest of the label: cut off when it carries more than where it happened (a chip says where), as "and survived" does.
    // What a short leaves out may be the chip's own words ("Won" of "Won the Game"), or a whole phrase after the deed ("Apologized" of
    // "Apologized to another cast member"); a cut mid-phrase ("Host breaks" of "The host breaks character") doesn't read.
    const restS = nl.slice(ns.length + 1);
    const rest = restS.split(" ");
    const chipN = norm(chip);
    const isChip = !!chipN && restS.replace(/^(at|in|of|from|during|on|with|the|a|an)( (the|a|an))? /, "") === chipN;
    const phrase = /^(at|in|during|on|from|to|of|about|with|by|for|as)$/.test(rest[0] ?? "") && !rest.slice(1).some((w) => w === "and" || w === "but" || w === "without");
    if (!isChip && !phrase) out.push("cut off");
  }
  if (words.length > 1 && SMALL.has(words[words.length - 1].toLowerCase())) out.push("cut off");
  return [...new Set(out)];
}
