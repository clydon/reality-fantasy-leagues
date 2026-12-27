// Typings for fun-counts.js.

export type FunKind = "signature" | "habit" | "line";
/** One thing to count by eye. `kind` only where an answer to these rules gave it. */
export interface FunCount {
  id: string;
  label: string;
  kind?: FunKind;
}
export type FunSpare = Omit<FunCount, "id">;

export const FUN_MOST: number;
/** The fewest worth settling for: under it, it's asked again. */
export const FUN_LEAST: number;
export const FUN_LETTERS: number;
/** Their place in the shape setup's own question asks for, and what it says of them at its end. */
export const FUN_SHAPE: string;
export const FUN_IN_SETUP: string[];
/** How long a label is, without the quotes a line's drawn in. */
export function lettersIn(label: string): number;
export function funCountsPrompt(q: { show: string; season: string; today?: string[] }): string;
/** An answer to the question; throws where there's nothing in it. */
export function readFunCounts(answer: string): { kind: string | null; label: string; often?: number; mine?: boolean }[];
/** Whether every one of them's its own idea, nothing looked up. */
export function looksMadeUp(said: { mine?: boolean }[]): boolean;
/** What a season counts, of what an answer said; the rest that would do; and what won't, with why. */
export function pickCounts(
  said: unknown,
  o?: { show?: string; names?: string[]; today?: { id: string; label: string }[]; stay?: FunCount[]; taken?: Iterable<string>; refuse?: ((label: string) => boolean) | null }
): { picks: FunCount[]; spares: FunSpare[]; out: { label: string; why: string }[] };
/** Whether two would be tapped for the one moment. */
export function sameMoment(a: string, b: string): boolean;
