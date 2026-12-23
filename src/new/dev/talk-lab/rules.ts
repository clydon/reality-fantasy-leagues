// How the talk is told (docs/design-round/talk/shape.md), pure: which moment a line belongs to, a night as its moments with what was said
// at each, a night's two, and who may be told what. The build would start from these. Local development only.
import type { Line, Moment, Night, PersonId } from "./world";

/** How long after something happened a line's still about it, and how close together people are talking at once. */
const NEAR = 3 * 60_000;
const BURST = 90_000;

export type Said = { line: Line; answers: Line[] };
/** A moment and what was said at it, or (no moment) people talking at a minute. */
export type Part = { key: string; at: number | null; moment: Moment | null; said: Said[] };

/** Lines with their answers under them: an answer lives where the line it answers does. */
export function threads(lines: Line[]): Said[] {
  const by = new Map(lines.map((l) => [l.id, l]));
  const root = (l: Line): Line => (l.answers && by.has(l.answers) ? root(by.get(l.answers)!) : l);
  return lines.filter((l) => root(l) === l).map((line) => ({ line, answers: lines.filter((l) => l !== line && root(l) === line) }));
}

/** The moment a line's about: the one it was said on, or the last thing that happened in the three minutes before it (a game's quarter, for
 *  as long as it lasts). Never guessed from a name in it: "how do you not pick Devin" was about the reward, not what Devin did later. */
export function momentOf(l: Line, moments: Moment[]): Moment | null {
  if (l.on) return moments.find((m) => m.id === l.on) ?? null;
  if (l.at != null) {
    const near = moments.filter((m) => m.at != null && m.at <= l.at! && l.at! - m.at < (/quarter/.test(m.short) ? 5 * NEAR : NEAR));
    if (near.length) return near[near.length - 1];
  }
  return null;
}

/** A night, told: its moments in order with what was said at each, what was said away from any of them at its minute, and what was said
 *  once it was over. */
export function tell(night: Night, lines: Line[]): { parts: Part[]; after: Said[] } {
  const all = threads(lines.filter((l) => l.night === night.key && !l.when));
  const parts: Part[] = night.moments.map((m) => ({ key: m.id, at: m.at, moment: m, said: [] }));
  const after: Said[] = [];
  for (const s of all) {
    const m = momentOf(s.line, night.moments);
    if (m) parts.find((p) => p.moment === m)!.said.push(s);
    else if (s.line.at == null) after.push(s);
    else {
      const burst = parts.find((p) => !p.moment && p.said.some((x) => Math.abs(x.line.at! - s.line.at!) < BURST));
      if (burst) burst.said.push(s);
      else parts.push({ key: `at-${s.line.at}`, at: s.line.at, moment: null, said: [s] });
    }
  }
  for (const p of parts) p.said.sort((a, b) => (a.line.at ?? 0) - (b.line.at ?? 0));
  // What has no minute keeps the page's own order, after what has.
  return { parts: parts.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity)), after };
}

/** What makes one line stand for others: somebody answered it, then somebody tapped an emoji on it, then there's something in it. */
const worth = (s: Said) => s.answers.length * 100 + Object.values(s.line.emoji ?? {}).reduce((n, w) => n + w.length, 0) * 40 + Math.min(60, s.line.text?.length ?? 0);

/** The two lines a night's card shows: never two about one moment, never a picture alone, yours only where there's nothing else (or
 *  somebody answered it). */
export function twoOf(night: Night, lines: Line[], me: PersonId, n = 2): { said: Said; moment: Moment | null }[] {
  const { parts, after } = tell(night, lines);
  const all = [...parts.flatMap((p) => p.said.map((said) => ({ said, moment: p.moment, key: p.key }))), ...after.map((said) => ({ said, moment: null, key: said.line.id }))].filter((x) => x.said.line.text);
  const own = (x: (typeof all)[number]) => Number(x.said.line.by === me && !x.said.answers.length);
  // One said when something happened stands for more than one said on the way there.
  const of = (x: (typeof all)[number]) => worth(x.said) + (x.moment ? 50 : 0);
  all.sort((a, b) => own(a) - own(b) || of(b) - of(a));
  const picked: typeof all = [];
  while (picked.length < n) {
    const left = all.filter((x) => !picked.some((p) => p.key === x.key));
    // Somebody else's each time, where somebody else said anything.
    const next = left.find((x) => !own(x) && !picked.some((p) => p.said.line.by === x.said.line.by)) ?? left[0];
    if (!next) break;
    picked.push(next);
  }
  return picked
    .sort((a, b) => (a.said.line.at ?? Infinity) - (b.said.line.at ?? Infinity));
}

/** The three of a moment's lines that stand for the rest, in the order they were said. An answer to you is never folded away. */
export function threeOf(said: Said[], me: PersonId, n = 3): Said[] {
  if (said.length <= n + 1) return said;
  const you = said.filter((s) => s.line.by === me && s.answers.length);
  const rest = said.filter((s) => !you.includes(s)).sort((a, b) => worth(b) - worth(a));
  return [...you, ...rest].slice(0, Math.max(n, you.length)).sort((a, b) => (a.line.at ?? 0) - (b.line.at ?? 0));
}

/** Who may be named on a night you haven't seen: two at most, and on a big couch nobody. Never how much was said. */
export function whoTalked(names: string[], couch: number): string {
  if (couch > 5) return "The couch";
  return names.length > 2 ? `${names[0]}, ${names[1]} and others` : names.join(" and ");
}
