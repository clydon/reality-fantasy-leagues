import type { RevealSlide } from "./episode-view";

// "Your night" (docs/design-round/your-night-spec.md, 2026-12-23): one slide after the recap that answers "how did I do?" across every game of
// yours on the show, a line a game, led by a sentence. From the reveal's own slides, so it never says what a game's slide wouldn't.
// Pure; tests/your-night.test.js.

export interface NightLine {
  leagueId: string;
  name: string;
  /** What the night was in it: "You lost to Ivy by 4", "Rachael stayed · 6 in a row", "+4 points · 3 behind Rex". */
  what: string;
  /** Your place after it, or null where there's none to say (nobody has scored, alone, points that come at the end). */
  place: number | null;
  tied: boolean;
  /** Your place before it, only when it changed. */
  was: number | null;
  of: number;
  /** It cost you (someone of yours went home, a call out): said in Live Red. */
  cost: boolean;
  /** What you scored in it. */
  points: number;
  /** Its own slide would only say this again (nothing scored, moved or lost): left out of the tap through, a tap on the line away. */
  quiet: boolean;
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("en-US");
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${num(Math.abs(v))}`;
/** "still 4th", "up to tied 2nd", "down to 3rd": a place's words, which the line's own number says. */
const PLACE = /^(?:your team's )?(?:still|up to|down to|now)?\s*(?:tied )?\d+(?:st|nd|rd|th)$/i;
/** The news and the gap on one line at 390, an arrow and a place beside them: where both don't fit, the gap goes. */
const both = (...xs: (string | null | undefined)[]) => {
  const [first, second] = xs.filter((x): x is string => !!x);
  return second && first.length + second.length <= 35 ? `${first} · ${second}` : first;
};
/** "You 3, Rex 3" as the line says it: "Tied with Rex, 3 to 3", "Lost to Ivy, 14 to 18", "Beat Max, 9 to 4". */
const metOf = (standing: string): string | null => {
  const m = /\bYou ([\d.,]+), (.+?) ([\d.,]+)$/.exec(standing);
  if (!m) return null;
  const [mine, theirs] = [m[1], m[3]].map((x) => Number(x.replace(/,/g, "")));
  return `${mine === theirs ? "Tied with" : mine > theirs ? "Beat" : "Lost to"} ${m[2]}, ${m[1]} to ${m[3]}`;
};
/** A ranking's news ("your 1st went home"), good or bad by its points alone: the line says those. */
const RANKED = /^your \S+ went home$/i;
/** "3 points behind Rex" as "3 behind Rex": the points are said once on a line. */
const gapOf = (x: string) => x.replace(/ points? (behind|ahead)/, " $1").replace(/^([\d.,]+ behind .+) in \d+(?:st|nd|rd|th)$/, "$1");
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export function nightLine(s: RevealSlide): NightLine | null {
  const t = s.table;
  const me = t?.rows.find((r) => r.you) ?? null;
  if (!t || !me) return null;
  const name = s.name ?? t.gameName ?? s.lineup?.gameName ?? s.game?.gameName ?? "Your game";
  const alone = t.rows.length < 2;
  // A couch team's place is its team's.
  const team = t.teams?.find((x) => x.you) ?? null;
  const at = team ?? me;
  const all: { before: { place: number; total: number }; after: { place: number; total: number } }[] = t.teams?.length ? t.teams : t.rows;
  const none = !s.match && all.every((r) => r.after.total === 0) && !me.lives;
  // Before anyone had a place there was nothing to move from.
  const fresh = s.match ? all.every((r) => r.before.place === all[0].before.place) : all.every((r) => r.before.total === 0) && !me.lives;
  const place = alone || none ? null : at.after.place || null;
  const was = place != null && !fresh && at.before.place && at.before.place !== place ? at.before.place : null;
  const points = Math.round((me.after.total - me.before.total) * 10) / 10;
  const nt = s.night ?? null;
  const parts = (nt?.standing ?? "").split(" · ").filter(Boolean);
  // The place is the line's number; what's left of the standing is the night's points and the gap.
  const facts = parts.filter((x) => !PLACE.test(x)).map(gapOf);
  const gap = facts.find((x) => /\b(behind|ahead of|level with)\b/.test(x)) ?? null;
  const scored = facts.find((x) => /^[+−]/.test(x)) ?? null;
  const g = s.game;
  let what: string;
  if (g?.coop) what = g.title;
  else if (s.match) what = metOf(nt?.standing ?? "") ?? s.match.words;
  // (A pick we guessed says so; the lives are on its own slide.)
  else if (g?.streak) what = [g.title, g.line && !/^\d+ (life|lives) left$/.test(g.line) ? (g.guessed ? g.line.replace(/ · \d+ (life|lives) left$/, "") : g.line) : null].filter(Boolean).join(" · ");
  else if (t.unit === "bank") what = both(points ? signed(points) : /^No bets/.test(g?.title ?? "") ? "No bets" : "No change", gap);
  else if (none) what = nt && !PLACE.test(nt.head) ? cap(nt.head) : t.unit === "lines" ? "No lines yet" : "Nobody's scored yet";
  else if (nt && !PLACE.test(nt.head)) what = both(RANKED.test(nt.head) && points ? `${signed(points)} points` : cap(nt.head), gap);
  else what = both(scored ?? (points ? `${signed(points)} ${Math.abs(points) === 1 ? "point" : "points"}` : "No points"), gap);
  const cost = !!(nt?.cost ?? g?.cost) || (!!g?.streak && g.streak.to === 0 && g.streak.from > 0 && !g.saved);
  const quiet =
    !cost &&
    was === null &&
    points === 0 &&
    !s.match &&
    !g?.streak &&
    !g?.coop &&
    !me.lives &&
    !s.note &&
    !s.moved?.length &&
    !s.stages &&
    !s.goals &&
    !s.seasonEnd &&
    // (A set of answers settled tonight is news even at nothing: 0 of 4 right.)
    !/\b\d+ of \d+ right\b/.test(nt?.head ?? "");
  return { leagueId: s.leagueId, name, what, place, tied: place != null && all.some((r) => r !== at && r.after.place === place), was, of: all.length, cost, points, quiet };
}

/** The slide's lines, or none when it isn't one: two games of yours or more. */
export function nightLines(slides: RevealSlide[] | undefined | null): NightLine[] {
  const lines = (slides ?? []).map(nightLine).filter((x): x is NightLine => !!x);
  return lines.length > 1 ? lines : [];
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const few = (n: number) => WORDS[n] ?? String(n);
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const games = (n: number) => plural(n, "game").replace(/^\d+/, few(n));

const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

/**
 * How it went, in two breaths: the big line, then the rest of it. The best true thing leads (the cold readers, 2026-12-23: "Down to 6th" shouted
 * over a night at the top of five games; "You held your place" over two firsts): what went up, else where you're first, else what went down.
 * Every first in the lines is counted, the tied ones said apart, so the words and the list always add up.
 */
export function nightSays(lines: NightLine[], { run = false }: { run?: boolean } = {}): { big: string; rest: string } {
  const placed = lines.filter((x) => x.place != null);
  const up = placed.filter((x) => x.was != null && x.was > x.place!);
  const down = placed.filter((x) => x.was != null && x.was < x.place!);
  const first = placed.filter((x) => x.place === 1 && !x.tied);
  const level = placed.filter((x) => x.place === 1 && x.tied);
  const of = lines.length;
  if (lines.every((x) => x.quiet)) return { big: run ? "Nothing moved" : "A quiet night", rest: `Nothing of yours happened in your ${games(of)}` };
  const one = (x: NightLine, way: string) => `${way} to ${x.tied ? "tied " : ""}${nth(x.place!)} in ${x.name}`;
  /** "First in Outlast", "First in both", "First in all three", "First in two of your ten games". */
  const lead = (xs: NightLine[], word: string) => (xs.length === 1 ? `${word} in ${xs[0].name}` : xs.length === of ? (of === 2 ? `${word} in both` : `${word} in all ${few(of)}`) : `${word} in ${few(xs.length)} of your ${games(of)}`);
  const went = (xs: NightLine[], way: string) => (xs.length === 1 ? one(xs[0], way) : `${way} in ${games(xs.length)}`);
  const top = first.length ? `${lead(first, "First")}${level.length ? `, tied in ${few(level.length)}` : ""}` : level.length ? lead(level, "Tied first") : null;
  const best = [...placed].sort((a, b) => a.place! - b.place! || Number(a.tied) - Number(b.tied))[0];
  const big = up.length ? went(up, "Up") : first.length ? lead(first, "First") : level.length ? lead(level, "Tied first") : down.length ? went(down, "Down") : placed.length ? "No places changed" : "No places yet";
  const rest = [
    // The one that went up to 1st has said it already.
    up.length ? (up.length === 1 && first.length + level.length === 1 && up[0].place === 1 ? null : top) : first.length && level.length ? `Tied first in ${level.length === 1 ? level[0].name : few(level.length)}` : null,
    down.length && (up.length || top) ? went(down, "Down") : null,
    !top && best && !(up.length === 1 && best === up[0]) && !(down.length === 1 && !up.length && best === down[0]) ? `Best: ${best.tied ? "tied " : ""}${nth(best.place!)} in ${best.name}` : null,
    !up.length && !down.length && top ? "No places changed" : null,
  ]
    .filter((x): x is string => !!x)
    .map((x, i) => (i ? low(x) : x))
    .join(" · ");
  return { big, rest };
}

/** Several episodes told in a row, as one: each game from where you stood before the first to where you stand after the last. */
export function runLines(nights: (RevealSlide[] | undefined | null)[]): NightLine[] {
  const last = new Map<string, NightLine>();
  const from = new Map<string, number>();
  const sum = new Map<string, number>();
  for (const slides of nights)
    for (const s of slides ?? []) {
      const x = nightLine(s);
      if (!x) continue;
      const stood = x.was ?? x.place;
      if (!from.has(x.leagueId) && stood != null) from.set(x.leagueId, stood);
      sum.set(x.leagueId, (sum.get(x.leagueId) ?? 0) + x.points);
      last.set(x.leagueId, x);
    }
  const lines = [...last.values()].map((x) => {
    const was = from.get(x.leagueId) ?? null;
    const moved = was != null && x.place != null && was !== x.place;
    const points = Math.round((sum.get(x.leagueId) ?? 0) * 10) / 10;
    const gap = x.what.split(" · ").find((y) => /\b(behind|ahead of|level with)\b/.test(y)) ?? null;
    // (A pool's run is its number: "11 in a row", never "+4 points".)
    const streak = x.what.split(" · ").find((y) => / in a row$/.test(y));
    const what = streak ?? ([points ? `${signed(points)} ${Math.abs(points) === 1 ? "point" : "points"}` : null, gap].filter(Boolean).join(" · ") || x.what);
    return { ...x, was: moved ? was : null, points, what, cost: false, quiet: points === 0 && !moved };
  });
  return lines.length > 1 ? lines : [];
}

/** Past `most`, the ones to show: whatever changed or cost first, back in their own order, and how many more. */
export function linesShown(lines: NightLine[], most = 10): { shown: NightLine[]; more: number } {
  if (lines.length <= most) return { shown: lines, more: 0 };
  const rank = (x: NightLine) => (x.was != null ? 0 : x.cost ? 1 : x.quiet ? 3 : 2);
  const keep = new Set([...lines].sort((a, b) => rank(a) - rank(b)).slice(0, most));
  return { shown: lines.filter((x) => keep.has(x)), more: lines.length - most };
}
