// Typings for does-what.js.

/** "Won" → "win", "Carried" → "carry"; null for a word that isn't a verb in the past. */
export function baseOf(word: string): string | null;
/** What a moment asks somebody to do, after "Does Kilby": "win the Daily Challenge". Null where it can't be said so. */
export function doesWhat(label: string): string | null;
/** The same as somebody would say it to a friend: "receive praise from a charter guest" is "get praised by a guest". */
export function asAFriend(does: string): string;
/** "win the Daily" → "wins the Daily". */
export function doesNow(does: string): string;
/** "wins the Daily" → "won the Daily". */
export function didThen(now: string): string;
/** Small print of an episode: nothing anybody would wonder about beforehand. */
export function isSmallPrint(does: string): boolean;
/** A moment that says who does it itself: "The host breaks character" → "the host break character". */
export function doesThat(label: string): string | null;

/** A question, as much of it as its words go by. */
type Asked = { ask: string; own?: unknown; asked?: string; each?: unknown; settle?: unknown };
/** What's asked about a moment before it's been: "Who wins the Elimination?", "Does anyone play an idol this episode?". Null where it can't be said so. */
export function askOfMoment(label: string, take: string, how?: { whom?: string; when?: string }): string | null;
/** One way a show sends somebody home: "Who's banished?" and "to be banished"; one that's said as done, as still to come: "Who loses the Jungle?", "to lose the Jungle". */
export function askOfWay(word: string): { who: string; to: string };
/** A game's question as it's asked before it's been, whenever its words were made. */
export function askNow(q: Asked): string;
/** The same once it's been: "Who won the Elimination?". */
export function askThen(q: Asked): string;
