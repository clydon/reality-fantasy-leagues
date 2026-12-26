// How somebody's season ended, as every screen says it: they went home, or they reached the end, and then as what (release 1.2; the user, on
// Survivor 51's finale: "Devin, Eric, and Sharonda are never 'out'. They were final 3. Sharonda won."). Which is the show's own rules'
// (selectors.ts finishOf, from what the rulebook's ways out mean: out, finalist, winner, ending), never a place or a way out's words read here.
// Pure and small, for the phone's pages; what needs a season's state is in exits.ts and selectors.ts.

/** How someone finished who left by reaching the end: they won it ("won"), they were a finalist ("final"), or, on a show nobody wins, they were
 *  there when its season ended ("end"). */
export type Finish = "won" | "final" | "end";

/** Someone who left, as every surface that says how is told it: knocked out or not, their place, and how they finished. */
export interface Exited {
  knocked: boolean;
  place: number | null;
  finish?: Finish | null;
}

/** How they finished; a face made before it carried one goes by `knocked` and its place, as the episode page did. Null for someone who went home. */
export const finishedAs = (c: Exited): Finish | null => (c.finish !== undefined ? c.finish : c.knocked ? null : c.place === 1 ? "won" : "final");
/** Everybody who won it: two can share it. */
export const whoWon = <T extends Exited>(out: T[]): T[] => out.filter((c) => finishedAs(c) === "won");

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

export type ExitTone = "won" | "final" | "out";

/**
 * An exit's tag: Won (the good colour) for each winner, a finalist's place ("2nd", a quiet tag), Finished (quiet) for somebody who was there
 * when a season nobody wins ended, Out (Live Red) only for someone knocked out.
 */
export function exitTag(c: Exited): { word: string; tone: ExitTone } {
  const finish = finishedAs(c);
  if (finish === "won") return { word: "Won", tone: "won" };
  if (finish === "end") return { word: "Finished", tone: "final" };
  if (finish === "final" || !c.knocked) return { word: c.place ? ordinal(c.place) : "Finalist", tone: "final" };
  return { word: "Out", tone: "out" };
}

/** What somebody was, beside how they left: "a Traitor", "an Innocent"; null where nothing tells it, and where how they left has said it already
 *  ("Banished as a Faithful"). */
export function wasA(role: string | null | undefined, how?: string | null): string | null {
  if (!role || (how && new RegExp(`\\b${role.replace(/[^\w ]/g, "")}\\b`, "i").test(how))) return null;
  return `${/^[aeiou]/i.test(role) ? "an" : "a"} ${role}`;
}

/** A story's way out as it's said of somebody: "Character Killed Off", as its rulebook has it, is "Killed off" beside their name. Any other as it is. */
export const plainWay = (how: string): string => (/^characters?\s+\S/i.test(how) ? how.replace(/^characters?\s+/i, "").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : how);

/** Having been there when a season nobody wins ended, as a person's own (a crew's one ending is "Season Ends", which is the season's, not theirs). */
export const FINISHED_IT = "Finished the season";
/** Whoever was there when a season nobody wins ended, by how it ended for them (most shows have the one way), with how many as a sentence:
 *  "8 finished the season"; "3 stayed married", "2 divorced". */
export function endsOf<T extends Exited & { method?: string | null }>(out: T[]): { how: string; said: string; people: T[] }[] {
  const by = new Map<string, T[]>();
  for (const c of out) if (finishedAs(c) === "end") by.set(c.method || FINISHED_IT, [...(by.get(c.method || FINISHED_IT) ?? []), c]);
  return [...by].map(([how, people]) => ({ how, said: `${people.length} ${how.charAt(0).toLowerCase()}${how.slice(1)}`, people }));
}
/** Somebody who reached the end, beside their name: they won it, were there when a season nobody wins ended, or were a finalist. */
export const finishedWords = (c: { won?: boolean; finish?: Finish }): string => (c.won || c.finish === "won" ? "Won" : c.finish === "end" ? FINISHED_IT : "Finalist");
