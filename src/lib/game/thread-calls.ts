// The episode thread answers the calls (docs/PLAN-show-calls.md step 7; the user's idea, 2026-12-02): a small open model reads the
// live episode thread's comments in batches and only labels each one (a reaction to something that happened, a prediction, or other,
// and which of the call's answers it names); this code decides. Pure, so the worker, the measuring script and the tests read one set
// of rules. The model is held to its labels by a grammar (llama.cpp's GBNF): it can't write an answer the call doesn't have.
//
// The rule (the user: "multiple comments mentioning what happened to gain confidence ... gauge whether the comment is a prediction or a
// reaction"): an answer counts when at least MIN_REACTIONS different comments react to it having happened (the call's own event: a
// winner's "won", someone leaving's "out") and it holds SHARE of the
// reactions naming any answer; the worker settles it only when two reads in a row agree. Predictions never count. The decision's moment
// is the MIN_REACTIONS-th agreeing reaction's time: never before it happened, so it reaches each person at their own point.

/** How often a read happens while a call is undecided and its episode is on (the user's 1, 2 or 5 minutes; 2 by default). */
export const READ_EVERY_MS = 120_000;
/** Comments asked about at once (a small model's page). */
export const BATCH = 40;
/** A comment's words given to the model, at most. */
export const BODY_MAX = 220;

export const RULE = { minReactions: 3, share: 0.75 };

/** What a comment says happened: someone won, someone's out (voted out, eliminated, murdered, left), a guess before it does, or
 *  other. A reaction to the wrong event (cheering a win, read as a goodbye) is the small model's commonest slip; naming the event
 *  keeps them apart. */
export type Kind = "won" | "out" | "prediction" | "other";
/** What a call counts: a winner's question counts "won" of its own segment, someone leaving "out". */
export type Wants = "won" | "out";

/** A won label for one segment ("won reward"): the episode's winner segments are named, so cheering one isn't read as another. */
export const wonOf = (segment: string) => `won ${segment.toLowerCase().replace(/\s+(challenge|competition)$/i, "").trim()}`;

export interface ThreadComment {
  id: string;
  /** Its time, ms into the episode (the comment's time less the airing's start). */
  atMs: number;
  body: string;
}

export interface Label {
  id: string;
  kind: Kind;
  /** For a win: which segment's ("won reward"), when the episode's segments were named. */
  segment?: string | null;
  /** One of the call's answers, or null. */
  answer: string | null;
}

export interface Verdict {
  answer: string | null;
  /** When it was decided: the MIN_REACTIONS-th agreeing reaction's time. */
  atMs: number | null;
  /** Reactions naming it, and naming any other answer. */
  support: number;
  against: number;
}

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, BODY_MAX);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Does a comment name one of the call's answers (a whole name, or any part of one of three letters or more: "Dina", "dina's",
 * "WHITE")? A call's answer is someone, so a comment naming nobody can't count for it: those never go to the model (on a 4-core
 * server, most of a read's time). A nickname or a misspelling is missed: the price of the speed.
 */
export function namesSomeone(body: string, options: string[]): boolean {
  const words = [...new Set(options.flatMap((o) => [o, ...o.split(/\s+/)]).filter((w) => w.length >= 3))];
  if (!words.length) return true;
  return new RegExp(`(^|[^\\p{L}])(${words.map(esc).join("|")})(?![\\p{L}])`, "iu").test(body);
}

/**
 * The model's page: what the comments are, the call's question and its answers, the three labels with examples, then the comments
 * numbered from 1. Its answer starts on the line after "Labels:", one line a comment (labelGrammar holds it to that).
 */
export function labelPrompt(q: { question: string; options: string[]; show?: string | null; event?: string | null; wins?: string[] }, comments: ThreadComment[], only = false): string {
  const event = q.event || "it";
  const wins = (q.wins ?? []).map(wonOf);
  if (only) return reactionsPrompt(q, comments, event);
  return [
    `Viewers are commenting live while they watch${q.show ? ` ${q.show}` : " a TV episode"}. A friend asked: "${q.question}" That's about ${event} in tonight's episode.`,
    `The people: ${q.options.join(", ")}.`,
    "",
    "Label every comment, one line each: its number, then what it says just happened on screen:",
    ...(wins.length
      ? wins.map((w) => `- "${w}" if it says someone just ${w.replace(/^won /, "won the ")} ("MIKE WON ${w.replace(/^won /, "").toUpperCase()}", "yes Dina takes ${w.replace(/^won /, "")}!");`)
      : [`- "won" if it says someone just won something ("MIKE WON IT", "yes Dina takes immunity!", "Savu wins reward");`]),
    `- "out" if it says someone just left: voted out, eliminated, murdered, banished, quit ("bye Kim", "noooo Carter", "they blindsided Brady");`,
    `- "guess" if it guesses, hopes, pleads or fears before it happens ("Mike will win this", "Kim is going home tonight", "please don't vote Mike out");`,
    `- "other" for everything else: who will win the whole season, edits, strategy, or not saying;`,
    "then the person it's about, exactly as written above (a first name means that person), or none.",
    "",
    "Comments:",
    ...comments.map((c, i) => `${i + 1}. ${oneLine(c.body)}`),
    "",
    "Labels:",
  ].join("\n");
}

/**
 * The faster page (onlyReactions): the model lists only the comments reacting to someone having just won or left, then "done". Its
 * answer is a handful of lines, not one a comment: on a CPU, writing is most of a read's time. What it leaves out is "other".
 */
function reactionsPrompt(q: { question: string; options: string[]; show?: string | null }, comments: ThreadComment[], event: string): string {
  return [
    `Viewers are commenting live while they watch${q.show ? ` ${q.show}` : " a TV episode"}. A friend asked: "${q.question}" That's about ${event} in tonight's episode.`,
    `The people: ${q.options.join(", ")}.`,
    "",
    "List only the comments that say it just happened on screen, one line each: the comment's number, then",
    `- "won" if it says someone just won something ("MIKE WON IT", "yes Dina takes immunity!", "Savu wins reward"), or`,
    `- "out" if it says someone just left: voted out, eliminated, murdered, banished, quit ("bye Kim", "noooo Carter", "they blindsided Brady"),`,
    "then the person, exactly as written above (a first name means that person).",
    "Leave out guesses, hopes and fears before it happens (\"Mike will win this\", \"please don't vote Mike out\"), who will win the whole season, edits, strategy, and everything else.",
    'When you have listed them all, write "done". If there are none, write only "done".',
    "",
    "Comments:",
    ...comments.map((c, i) => `${i + 1}. ${oneLine(c.body)}`),
    "",
    "Reactions:",
  ].join("\n");
}

/** The faster page's grammar: any number of "n: won|out person" lines, n one of the comments', then "done". */
export function reactionsGrammar(options: string[], count: number): string {
  return [
    `root ::= line* "done"`,
    `line ::= num ": " kind " " ans "\\n"`,
    `num ::= ${Array.from({ length: count }, (_, i) => lit(String(i + 1))).join(" | ")}`,
    `kind ::= "won" | "out"`,
    `ans ::= ${options.map(lit).join(" | ")}`,
  ].join("\n");
}

/**
 * The short names the short-code page writes: a first name, or the whole name where two people share one (a group's name is
 * itself). The model writes a name it read, never a number it has to map: numbered people ("W3") shifted to someone else when the
 * batch changed by two comments (Survivor 51 E10: Mike 19 to 0 became Carter 21 to 0).
 */
export function shortNames(options: string[]): string[] {
  const first = options.map((o) => o.trim().split(/\s+/)[0]);
  return options.map((o, i) => (first.filter((f) => f.toLowerCase() === first[i].toLowerCase()).length > 1 ? o : first[i]));
}

/**
 * The short-code page: still a line for every comment (judging each one is what finds a thin thread's few reactions), but each line
 * is a short code, not words: "12 W Mike" (Mike just won), "12 O Dina" (Dina just left), "12 G" (a guess), "12 -" (anything else).
 * About half the writing of the words page: on a CPU, writing is most of a read's time.
 */
export function codesPrompt(q: { question: string; options: string[]; show?: string | null; event?: string | null }, comments: ThreadComment[]): string {
  return [
    `Viewers are commenting live while they watch${q.show ? ` ${q.show}` : " a TV episode"}. A friend asked: "${q.question}" That's about ${q.event || "it"} in tonight's episode.`,
    `The people: ${shortNames(q.options).join(", ")}.`,
    "",
    "Give every comment one line: its number, a space, then a code for what it says just happened on screen:",
    `- W and the person if it says that person just won something ("MIKE WON IT", "yes Dina takes immunity!", "Savu wins reward"): W Mike, W Dina, ...`,
    `- O and the person if it says that person just left: voted out, eliminated, murdered, banished, quit ("bye Kim", "noooo Carter", "they blindsided Brady"): O Kim, O Carter, ...`,
    `- G if it guesses, hopes, pleads or fears before it happens ("Mike will win this", "Kim is going home tonight", "please don't vote Mike out");`,
    `- a dash (-) for everything else: who will win the whole season, edits, strategy, or not saying who.`,
    "",
    "Comments:",
    ...comments.map((c, i) => `${i + 1}. ${oneLine(c.body)}`),
    "",
    "Codes:",
  ].join("\n");
}

/** The short-code page's grammar: exactly `count` lines, "n code", the person one of the call's short names. */
export function codesGrammar(options: string[], count: number): string {
  const lines = Array.from({ length: count }, (_, i) => `l${i + 1}`);
  return [
    `root ::= ${lines.join(" ")}`,
    ...lines.map((l, i) => `${l} ::= ${lit(`${i + 1} `)} code "\n"`),
    `code ::= "-" | "G" | ("W " | "O ") who`,
    `who ::= ${shortNames(options).map(lit).join(" | ")}`,
  ].join("\n");
}

/** The short codes read back as labels: a line it skipped, garbled or naming no one of the call's is "other" or names no one. */
export function parseCodes(text: string, comments: ThreadComment[], options: string[]): Label[] {
  const short = shortNames(options).map((x) => x.toLowerCase());
  const byNum = new Map<number, { kind: Kind; answer: string | null }>();
  for (const line of String(text || "").split(/\r?\n/)) {
    const m = /^\s*(\d+)\s*[:.)]?\s*(-|G|([WO])\s+(.+?))\s*$/i.exec(line);
    if (!m) continue;
    const code = m[2].toUpperCase();
    if (code === "-") byNum.set(Number(m[1]), { kind: "other", answer: null });
    else if (code === "G") byNum.set(Number(m[1]), { kind: "prediction", answer: null });
    else byNum.set(Number(m[1]), { kind: m[3].toUpperCase() === "W" ? "won" : "out", answer: options[short.indexOf(m[4].toLowerCase())] ?? null });
  }
  return comments.map((c, i) => ({ id: c.id, segment: null, ...(byNum.get(i + 1) ?? { kind: "other" as Kind, answer: null }) }));
}

/** A GBNF string literal. */
const lit = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/** The grammar: exactly `count` lines, each "n: kind answer", the answer one of the call's or none. */
export function labelGrammar(options: string[], count: number, wins: string[] = []): string {
  const lines = Array.from({ length: count }, (_, i) => `l${i + 1}`);
  return [
    `root ::= ${lines.join(" ")}`,
    ...lines.map((l, i) => `${l} ::= ${lit(`${i + 1}: `)} kind " " ans "\\n"`),
    `kind ::= ${(wins.length ? wins.map(wonOf) : ["won"]).map(lit).join(" | ")} | "out" | "guess" | "other"`,
    `ans ::= "none" | ${options.map(lit).join(" | ")}`,
  ].join("\n");
}

/** The model's lines read back: a line it skipped or garbled is "other", an answer the call doesn't have is none. */
export function parseLabels(text: string, comments: ThreadComment[], options: string[], wins: string[] = []): Label[] {
  const named = wins.map(wonOf);
  const byNum = new Map<number, { kind: Kind; answer: string | null; segment: string | null }>();
  for (const line of String(text || "").split(/\r?\n/)) {
    const m = /^\s*(\d+)\s*[:.)]\s*(.*)$/.exec(line);
    if (!m) continue;
    const rest = m[2].trim();
    const w = [...named].sort((a, b) => b.length - a.length).find((x) => rest.toLowerCase().startsWith(`${x} `) || rest.toLowerCase() === x);
    const k = w ?? /^(won|out|guess|prediction|other)\b/i.exec(rest)?.[1]?.toLowerCase() ?? null;
    if (!k) continue;
    const said = rest.slice(k.length).trim().replace(/^"|"$/g, "");
    const answer = options.find((o) => o.toLowerCase() === said.toLowerCase()) ?? null;
    // The model's "guess" is the rules' prediction; a named win is a win of that segment.
    const kind: Kind = w || k === "won" ? "won" : k === "out" ? "out" : k === "guess" || k === "prediction" ? "prediction" : "other";
    byNum.set(Number(m[1]), { kind, answer, segment: w ? wins[named.indexOf(w)] : null });
  }
  return comments.map((c, i) => ({ id: c.id, ...(byNum.get(i + 1) ?? { kind: "other" as Kind, answer: null, segment: null }) }));
}

/**
 * What the labels say: the answer most reactions name, if at least MIN_REACTIONS different comments react to it and it holds SHARE of
 * the reactions naming any answer; its moment the MIN_REACTIONS-th of them. Predictions and "other" never count.
 */
export function threadVerdict(labels: Label[], comments: ThreadComment[], rule = RULE, wants: Wants = "won", segment: string | null = null): Verdict {
  const at = new Map(comments.map((c) => [c.id, c.atMs]));
  const by = new Map<string, number[]>();
  const seen = new Set<string>();
  for (const l of labels) {
    if (l.kind !== wants || !l.answer || seen.has(l.id)) continue;
    // A win counts for its own segment only, when the labels named segments.
    if (wants === "won" && segment && l.segment && l.segment !== segment) continue;
    seen.add(l.id);
    by.set(l.answer, [...(by.get(l.answer) ?? []), at.get(l.id) ?? 0]);
  }
  const total = [...by.values()].reduce((n, xs) => n + xs.length, 0);
  const top = [...by.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  if (!top) return { answer: null, atMs: null, support: 0, against: 0 };
  const [answer, times] = top;
  const support = times.length;
  const against = total - support;
  if (support < rule.minReactions || support / total < rule.share) return { answer: null, atMs: null, support, against };
  return { answer, atMs: [...times].sort((a, b) => a - b)[rule.minReactions - 1], support, against };
}

/** Two reads in a row agree on an answer: the worker settles the call (with the earlier read's moment, the first it was sure). */
export const agreed = (before: Verdict | null, now: Verdict): boolean => !!before?.answer && before.answer === now.answer;
