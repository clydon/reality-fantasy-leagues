// Who's told about a show, and how that's said to whoever's telling: one rule for everything one person does that the rest of a couch hears of (a game started, a
// call made in an episode's watch along, a poll, a bingo line). Pure (tests/who-hears.test.js); server/who-hears.ts reads the people.
//
//   - Only those who follow the show, or play a game on it here. Being on the couch isn't enough.
//   - About an episode: nobody who's behind it, so nobody hears anything of an episode they aren't up to.
//   - It's said by name, and only of those whoever's asking may already know that of: somebody who watches it privately, or keeps where they are to
//     themselves, is told like anybody, and isn't named. With nobody to name, telling isn't mentioned.

/** Somebody else on the couch, as this goes by them. */
export interface OnTheCouch {
  userId: string;
  name: string;
  /** It's on their shows, privately or not. */
  follows: boolean;
  /** They've a seat in one of the couch's games on it. */
  plays: boolean;
  /** Whoever's asking can see that they watch it, and how far they are (server/guard.ts). */
  shown: boolean;
  /** The last episode they've seen. */
  seen: number;
}

export interface Told {
  userIds: string[];
  /** Those of them who can be named, in the couch's order. */
  named: { userId: string; name: string }[];
}

/** Those who hear of it. `seen`: how far somebody has to be, for something about an episode (one still to watch: the episode before it; what happened in
 *  it: that episode); null: it's about no episode. */
export function whoIsTold(couch: OnTheCouch[], seen: number | null): Told {
  const told = couch.filter((p) => (p.follows || p.plays) && (seen === null || p.seen >= seen));
  return { userIds: told.map((p) => p.userId), named: told.filter((p) => p.shown || (p.plays && seen === null)).map(({ userId, name }) => ({ userId, name })) };
}

/** "Tells Riley and Sam", "Tells Riley and 3 more"; nobody, nothing. */
export const tells = (names: string[]): string | null => (!names.length ? null : `Tells ${names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(" and ")}`);

/** What's just been done, and who hears of it, on the plate its Undo is on: "Made. Tells Riley and Sam in 10 seconds". */
export function doneAndTells(done: string, names: string[], ms: number): string {
  const who = tells(names);
  return who ? `${done}. ${who} in ${Math.round(ms / 1000)} seconds` : done;
}
