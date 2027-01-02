import { airedWithAds } from "./watch-along";

// How long each episode was on television for. A listing gives that as a rule, ads and all, and for some episodes gives how long the show is by itself instead: 67, 68 and 70 minutes in a
// season of ninety-minute nights. Taken for the airing, everything timed by it is out by all of its ads: January 1, 2027, somebody fifty-four minutes into a finale read what Reddit had
// said at the fifty-fourth minute of an airing they were seventy-one minutes into. And the night was over, here, with a third of an hour of it still to come.
//
// The season says which it is: its usual night, and the ones about a quarter short of that. Only ever longer, by what the others were. Pure: tests/airing-length.test.js.

/** A show's share of its airing: 0.72 to 0.80 as a rule, and a bit either side for a night with more of them or fewer. */
const [LEAST, MOST] = [0.6, 0.87];
/** Television starts and ends on the five minutes: a length that isn't one of those is somebody's stopwatch, or a night that ran a minute over. */
const onTheClock = (min: number): boolean => min % 5 === 0;
/** One that could be either (70 minutes) is the show's own when it's this near the ones that can't be a night's. */
const NEAR = 4;

/** A channel whose ads are measured: 43 minutes of show to an hour, to half a minute, in 582 episodes of 613 (CBS's; ninety minutes of it is 1:04). */
const KNOWN = /^cbs$/i;
/** How long a show is by itself, in whole minutes as its player says it, where that's known: the listing gave that and not its airing, or it's on a channel that's measured. Null: nobody's said. */
export function showAlone(listed: number | null, aired: number | null, network: string | null | undefined): number | null {
  if (listed !== null && aired !== null && listed < aired) return listed;
  return aired !== null && aired >= 30 && onTheClock(aired) && KNOWN.test((network ?? "").trim()) ? Math.floor((aired * 43) / 60) : null;
}

/** `minutes`: each episode's, in order, as listed (null: not said). `network`: where it airs. */
export function airingLengths(minutes: readonly (number | null)[], network: string | null | undefined): (number | null)[] {
  // (With no ads of its own, or nobody knows: then how long it is, is how long it was on.)
  if (airedWithAds(network) !== true) return [...minutes];
  const many = new Map<number, number>();
  for (const m of minutes) if (m !== null && m >= 30 && onTheClock(m)) many.set(m, (many.get(m) ?? 0) + 1);
  const [usual, times] = [...many].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] ?? [0, 0];
  if (times < 2) return [...minutes];
  const short = (m: number) => m >= usual * LEAST && m <= usual * MOST;
  const alone = minutes.filter((m): m is number => m !== null && short(m) && !onTheClock(m)).sort((a, b) => a - b);
  const middle = alone.length > 1 ? alone[alone.length >> 1] : null;
  return minutes.map((m) => (m !== null && short(m) && (!onTheClock(m) || (middle !== null && Math.abs(m - middle) <= NEAR)) ? usual : m));
}
