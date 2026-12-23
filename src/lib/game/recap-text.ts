import { fromName, plainName } from "./cast-name.js";
import { fold } from "./formats/cast-listed.js";

/**
 * An episode's write-up as people read it (season_episodes.summary: episode-recaps.ts). The recap search sometimes ends one with
 * its citation in markdown, "[Source: Paramount+ recap](https://…)", which every place that shows a write-up (Tonight's Last
 * time, the reveal's "In this episode", Episodes) would print as-is. This drops a trailing source, keeps any other link's words
 * without its address, drops bare addresses, and tidies the spaces left behind. Applied where write-ups are saved and where
 * they're read, so rows saved before it read clean too (docs/design-round/tonight-writeup-spec.md).
 */
export function plainRecap(text: string): string {
  let t = text.replace(/\s+/g, " ").trim();
  // A trailing source and any links after it, in brackets or parentheses: "[Source: X](url)", "([Source](url))",
  // "[Sources: A](url) [B](url)", "Source: X (url)".
  const trailing =
    /\s*\(?\[(?:sources?|via|from)\b[^\]]*\]\([^)]*\)(?:[\s,;]*\[[^\]]*\]\([^)]*\))*\)?\.?\s*$|\s*\(?\b(?:sources?|via):\s*[^.()]*\(?https?:\/\/\S+\)?\)?\.?\s*$/i;
  for (let before = ""; before !== t; ) {
    before = t;
    t = t.replace(trailing, "").trim();
  }
  return t
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)\s]+\)/g, "$1")
    .replace(/\s*\(?https?:\/\/[^\s)]+\)?/g, "")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** A write-up kept within `max` characters by whole sentences (the last one that fits, when that keeps at least half), else by
 *  whole words with an ellipsis: never cut mid-word ("…sided agai"). */
export function capRecap(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max + 1);
  const end = Math.max(...[". ", "! ", "? ", ".” ", '." '].map((m) => head.lastIndexOf(m)));
  if (end >= max / 2) return head.slice(0, end + 1).replace(/\s+$/, "");
  const space = head.lastIndexOf(" ", max - 1);
  return `${head.slice(0, space > 0 ? space : max - 1).replace(/[\s.,;:!?–—-]+$/, "")}…`;
}

/** Whether a write-up names someone who left (by any part of their name, three letters or more, as a whole word; true when
 *  nobody left). Tonight shows a write-up under the Out plates only when it does, so another episode's write-up never sits under
 *  them (tonight-writeup-check.md). Not everyone: production's results put a finale's every finalist, and a Traitors murder told
 *  an episode later, in the episode's leavers, and no write-up names them all (4 of production's 25 would have been hidden). */
export function namesAnyone(text: string, names: string[]): boolean {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return !names.length || names.some((name) =>
    name
      .split(/\s+/)
      .map((part) => part.replace(/[^\p{L}'-]/gu, "").replace(/^'+|'+$/g, ""))
      .filter((part) => part.length >= 3)
      .some((part) => new RegExp(`(^|[^\\p{L}])${esc(part)}([^\\p{L}]|$)`, "iu").test(text))
  );
}

/**
 * An episode headline's limit: 45 characters, the one number everything uses (the user, 2026-11-23: "a stated character limit so
 * we aren't struggling with formatting down the line"). The recap search is asked for it (episode-recaps.ts recapPrompt), so is
 * the one-time ask (scripts/headlines-once.js), readHeadlines and the one-time apply drop anything longer, and the database refuses
 * it (season_episodes.headline's check, migration 0456). Last time's caption caps (18 px) hold about 44 characters on the panel's
 * 330 px at a 390 px phone and about 35 on its 260 px at 320, so 45 is one line on an ordinary phone and never more than two (the
 * bolder round's check measured 60 wrapping to two lines at 390: tonight-writeup-bolder.md).
 */
export const HEADLINE_MAX = 45;

/** An episode's headline as people read it: the write-up's cleaning, no full stop at the end, and one line of at most
 *  HEADLINE_MAX characters. A longer one isn't cut (a cut headline reads broken): it's dropped, and the write-up shows without
 *  one. Null for anything that isn't a usable line. */
export function plainHeadline(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const t = plainRecap(text).replace(/[\s.]+$/, "").replace(/^["“]+|["”]+$/g, "").trim();
  return t.length >= 4 && t.length <= HEADLINE_MAX && !/[\n\r]/.test(t) ? t : null;
}

/** The vote counts in a text ("6–5", "13–7–1"), dashes made one kind, so a headline's can be found in its write-up. */
const countsIn = (s: string) => (s.match(/\d+(?:\s*[–-]\s*\d+)+/g) ?? []).map((c) => c.replace(/\s+/g, "").replace(/-/g, "–"));

/** Whether a headline may show over its write-up in Last time (the bolder round's check): it names someone who left, as the
 *  write-up must (namesAnyone), and every count it gives is in the write-up too. A headline that doesn't is left off and the
 *  write-up shows alone, so the loudest AI line on the page never contradicts the accepted results under it. */
export function headlineAgrees(headline: string, summary: string, out: string[]): boolean {
  const inSummary = new Set(countsIn(summary));
  return namesAnyone(headline, out) && countsIn(headline).every((c) => inSummary.has(c));
}

/** A word without what's around it, or its 's. */
const bare = (w: string) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "").replace(/['’]s$/i, "");

/** The words these write-ups use as names of something: capitals that open a sentence say nothing, every other one does. */
export const namesIn = (texts: string[]): Set<string> =>
  new Set(texts.flatMap((t) => t.split(/(?<=[.!?:]["”’]?)\s+/).flatMap((s) => s.split(/\s+/).slice(1))).map(bare).filter((w) => /^\p{Lu}/u.test(w)));

/** A headline in sentence case: research sometimes writes one in title case ("Chef Moe Defended the Crew on Their Night Off"), which
 *  reads loud under a caps headline. Only where most of its long words are capitalised; the first word, names and whatever the
 *  write-up itself capitalises mid-sentence ("Tribal Council", "Chef") keep theirs, as do words in capitals ("JP", "FBI"). */
export function sentenceCase(headline: string, summary: string, names: string[] = []): string {
  const words = headline.split(" ");
  const long = words.slice(1).filter((w) => bare(w).length > 3);
  if (long.length < 2 || long.filter((w) => /^\p{Lu}/u.test(bare(w))).length < long.length * 0.6) return headline;
  const kept = new Set([...names.flatMap((n) => n.split(/\s+/)).map(bare).filter((w) => /^\p{Lu}/u.test(w)), ...namesIn([summary])]);
  return words.map((w, i) => (!i || kept.has(bare(w)) || /^\p{Lu}{2,}$/u.test(bare(w)) ? w : w.replace(/\p{L}/u, (c) => c.toLowerCase()))).join(" ");
}

/** Whether a headline only says again who left ("Kristin and Kilby Were Voted Out Together" under "Kristin and Kilby out"): their names
 *  and the plain words for leaving, nothing else. */
export function onlyWhoLeft(headline: string, out: string[]): boolean {
  if (!out.length) return false;
  const plain = new Set("and was were is are has have been got voted out eliminated banished murdered sent home left leaves leave the island game show castle tribal council at in from both together".split(" "));
  const names = new Set(out.flatMap((n) => n.toLowerCase().split(/\s+/)));
  return headline.toLowerCase().split(/[\s,]+/).map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")).filter(Boolean).every((w) => plain.has(w) || names.has(w));
}

/** A count never breaks across lines at its dash ("8–3–" / "3–1"): a word joiner each side of the dash. */
export const keepCounts = (s: string) => s.replace(/(\d)\s*([–-])\s*(?=\d)/g, "$1⁠$2⁠");

/**
 * A write-up or headline without its vote tallies ("voted out 6–5", "banished by a 13–7–1 vote", "with 10 votes"). The AI's
 * counts vary between asks (Survivor 51's Ep 1 came back 6–2, 5–3 and 2–1) and nothing checks them against the results yet
 * (BACKLOG 259), so a show's write-ups say who left and how, never the tally (the user, 2026-11-23). Applied where write-ups are
 * read, so what's saved keeps them for when they can be checked; the recap search is asked to leave them out too.
 */
export function withoutTallies(text: string): string {
  return text
    .replace(/,?\s*\b(?:by|in|with)\s+an?\s+\d+(?:\s*[–-]\s*\d+)+\s+(?:vote|decision|split)\b/gi, "")
    .replace(/,?\s*\b(?:by|with)\s+\d+\s+votes?\b/gi, "")
    .replace(/\s*\(?\b\d+(?:\s*[–-]\s*\d+)+\)?(?=[\s.,;:!?)]|$)/g, "")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,;:]+$/, "")
    .trim();
}

/** A write-up or headline as a show's people read it: a sport keeps its score (that's the point of its write-up); any other show
 *  loses its vote tallies (withoutTallies). */
export const asShown = (text: string, kind: string | null | undefined) => (kind === "sport" ? text : withoutTallies(text));

/** A write-up's sentences: split where one ends and the next begins with a capital (or a number, or a quote), never after a
 *  title or an abbreviation ("Dr. Ava", "Ep. 4"). */
export const sentencesOf = (t: string): string[] =>
  t
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?…])\s+(?=["“'‘(]?[A-Z0-9])/)
    .filter(Boolean)
    .reduce<string[]>((out, part) => {
      const last = out[out.length - 1];
      if (last && /\b(Dr|Mr|Mrs|Ms|Mx|St|Jr|Sr|vs|No|Ep|Vol|Pt)\.$/i.test(last)) out[out.length - 1] = `${last} ${part}`;
      else out.push(part);
      return out;
    }, []);

/** Someone a write-up can name: their whole name, and what the show calls them where that isn't their first name. */
export type Named = { name: string; goesBy?: string | null };
/** Little words a short form is never taken for ("The" opens a sentence, and Theo's name). */
const NOT_SHORT = /^(the|and|but|for|her|his|she|all|one|two|ten|not|who|how|why|out|off|new)$/i;

/**
 * The first of a season's people a line names, and the words it names them by (`said`, from `at`): their whole name, else what the show
 * calls them, else their first name or surname, else a short form of the first name ("Matt" for Matthew Fitzpatrick-Buck) where the
 * write-ups use that word as a name (`known`: namesIn). A name two of them share is nobody's: "unsure", never a guess, and whoever is
 * named after it isn't who the line is about.
 */
export function firstNamed(line: string, cast: Named[], known: Set<string> = new Set()): { name: string; said: string; at: number } | "unsure" | null {
  const forms = cast.map((c) => {
    const [first = "", ...rest] = fold(plainName(c.name)).split(" ");
    return { name: c.name, first, whole: [fold(c.name), fold(plainName(c.name))], called: [fold(c.goesBy || fromName(c.name))], part: [first, rest.join(" "), rest.at(-1) ?? ""].filter((x) => x.length > 2) };
  });
  for (const m of line.matchAll(/\p{Lu}[\p{L}\p{N}'’.-]*/gu)) {
    const at = m.index;
    if (at && /[\p{L}\p{N}'’]/u.test(line[at - 1])) continue;
    const rest = `${fold(line.slice(at))} `;
    const word = bare(m[0]);
    const short = word.length > 2 && known.has(word) && !NOT_SHORT.test(word) ? fold(word) : null;
    const starts = (xs: string[]) => xs.find((x) => x && rest.startsWith(`${x} `));
    for (const by of [(f: (typeof forms)[number]) => starts(f.whole), (f: (typeof forms)[number]) => starts(f.called), (f: (typeof forms)[number]) => starts(f.part), (f: (typeof forms)[number]) => (short && f.first !== short && f.first.startsWith(short) ? short : undefined)]) {
      const hits = forms.flatMap((f) => (by(f) ? [{ name: f.name, form: by(f)! }] : []));
      if (hits.length > 1) return "unsure";
      if (!hits.length) continue;
      // The words as the line has them: up to where they've said that name, and on through any more of it ("Cara Maria" for Cara Maria Sorbello).
      let end = at + hits[0].form.length;
      while (end < line.length && fold(line.slice(at, end)) !== hits[0].form) end++;
      const words = fold(plainName(hits[0].name)).split(" ");
      for (let more; (more = /^ (\p{Lu}[\p{L}\p{N}-]*)/u.exec(line.slice(end))) && fold(more[1]).split(" ").every((w) => words.includes(w)); ) end += more[0].length;
      return { name: hits[0].name, said: line.slice(at, end), at };
    }
  }
  return null;
}

/** Who an episode's write-up is about, in its own words: the first of the cast its headline names, else (a headline that names nobody, or
 *  none) its first sentence. Null when it names nobody, or a name two of them share. */
export function writtenAbout(e: { headline?: string | null; summary?: string | null }, cast: Named[], known: Set<string> = new Set()): { name: string; said: string; at: number; line: string } | null {
  const head = e.headline ? sentenceCase(e.headline, e.summary ?? "", cast.map((c) => c.name)) : null;
  for (const line of [head, sentencesOf(e.summary ?? "")[0]]) {
    const who = line ? firstNamed(line, cast, known) : null;
    if (who === "unsure") return null;
    if (who) return { ...who, line: line! };
  }
  return null;
}
