// What the pick, the list of who came in and a game's rules are drawn from (docs/design-round/replacements-spec.md). Plain data: the server says it, nothing
// here reads anything.

/** Somebody on the show. */
export interface Someone {
  id: string;
  /** What they go by. */
  name: string;
  photo: string | null;
  /** Their points in this game so far. */
  points?: number;
  /** Each episode's, oldest first; null before they were in or once they'd gone. */
  weeks?: (number | null)[];
  /** What scored them the most, in a few words: "2 immunity wins, an idol". */
  why?: string;
}

/** Somebody who plays. */
export interface Friend {
  id: string;
  name: string;
  you?: boolean;
}

/** A place on a team whose person is out: nobody in it yet, somebody in it, or somebody in it whom a friend who goes first could still pick. */
export interface Place {
  out: Someone;
  now?: Someone | null;
  unless?: Friend | null;
  /** Who else has them, where two can: you among them. */
  with?: Friend[];
}

export const andList = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US").replace("-", "−");
