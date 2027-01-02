import { ordinal } from "./modules";

// The reveal's night slide's headline (src/new/show/reveal.tsx NightBeat): what the episode's (or week's) short games came to for you.
// Pure, for the tests (tests/sports-game-glance.test.js).

export interface NightSum {
  kind: string;
  you: { place: number; rank: string } | null;
  winners: unknown[];
  level?: boolean;
  nobody?: boolean;
}

/** "You won 2 of 3", "You shared 1 of 3", "No wins for you in 3", "Nobody won outright". One game alone says its own outcome by name
 *  (lane 6 part 54: "No wins for you in 1" over the week's Pick'em read as the whole week, and the next slide said "You beat Sam"):
 *  "You won the Pick'em", "You shared the Pick'em", "2nd in the Pick'em", "T2 in the Pick'em". */
/** (A name that's words in a row stands by itself: "You won Out of a hat", "2nd in Pick the winners".) */
const the = (kind: string) => (/\?$|\b(?:a|an|the|and|of)\b/i.test(kind) ? kind : `the ${kind}`);
export function nightsHead(nights: NightSum[]): string {
  const firsts = nights.filter((a) => !!a.you && a.you.place === 1 && !a.level && !a.nobody);
  const outright = firsts.filter((a) => a.winners.length === 1).length;
  const shared = firsts.length - outright;
  if (nights.length === 1) {
    const [a] = nights;
    if (outright) return `You won ${the(a.kind)}`;
    if (shared) return `You shared ${the(a.kind)}`;
    if (a.you && !a.nobody && !a.level) return `${a.you.rank.startsWith("T") ? a.you.rank : ordinal(a.you.place)} in ${the(a.kind)}`;
  }
  return outright
    ? `You won ${outright} of ${nights.length}${shared ? `, and shared ${shared}` : ""}`
    : shared
      ? `You shared ${shared} of ${nights.length}`
      : nights.some((a) => !a.nobody && !a.level)
        ? `No wins for you in ${nights.length}`
        : "Nobody won outright";
}

/** A ranking's news as what the one who left earned you ("+34 for calling Alexis"): "your 4th went home" is a loss's words in every other
 *  game, and here it's good (part 14's check; the slide said it still: BACKLOG 701). Any other headline stands. */
export function rankedHead(head: string, answers: { plain?: boolean; amount?: string | null; said: string }[]): string {
  if (!/^your \S+ went home$/i.test(head)) return head;
  const left = answers.filter((a) => a.plain);
  if (!left.length) return head;
  const got = left.reduce((t, a) => t + (Number((a.amount ?? "0").replace("−", "-").replace(/,/g, "")) || 0), 0);
  const names = left.map((a) => a.said);
  const who = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  return got > 0 ? `+${Math.round(got * 10) / 10} for calling ${who}` : `no points for ${who}`;
}
