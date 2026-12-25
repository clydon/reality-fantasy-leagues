import type { PickFace, PickPlace } from "@/lib/game/pick-view";

// What the pick and the list of replacements are drawn from (docs/design-round/replacements-spec.md): the server's own reading of a game (pick-view.ts).

/** Somebody on the show. */
export type Someone = PickFace;
/** A place on a team whose person is out (or who's being swapped): nobody in it yet, or somebody. */
export type Place = Pick<PickPlace, "out" | "now">;

export const andList = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US").replace("-", "−");
