// What's said of people asking a question (docs/design-round/football-questions-spec.md, section 4): who's asking, who to ask it with, and when yours comes. Every sport's, in a room and on a couch.
//
// Among people you know it's by name. Where they're strangers, or more than a dozen, it's only how many: nobody can read a hundred names, and nobody's should be on a stranger's screen (the user,
// 2026-12-31: "we don't need to name people in every menu"). Pure; tests/ask-anybody.test.js.

/** More than this in it, and they're counted among friends too: the table has piles of chips and no faces past it as well. */
export const NAMED_MOST = 12;

/** Whoever's asking, as one screen has them. */
export interface By {
  n: number;
  /** You're one of them; and your own face's name, where it isn't plain "you". */
  you: boolean;
  me?: string;
  /** The rest of them by name, whoever's turn it was first; none where they're only counted. */
  names: string[];
  /** And by their faces. One or two of a crowd would be as good as a name: then none. */
  faces: string[];
}
/** `who`: everybody of them, where that's been said; `some`: a few of their faces. */
export function byOf(x: { n: number; who?: string[]; some?: string[] }, o: { me: string | null; you: boolean; counted: boolean; nameOf: (id: string) => string | undefined }): By {
  const rest = (x.who ?? x.some ?? []).filter((id) => id !== o.me);
  const named = o.counted || !x.who ? [] : rest.flatMap((id) => o.nameOf(id) ?? []);
  return { n: x.n, you: o.you, names: named, faces: named.length || rest.length >= 3 ? rest : [] };
}

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const others = (n: number) => `${n} other${n === 1 ? "" : "s"}`;
/** "Rose", "Rose and Theo", "Rose and 6 others". */
const list = (names: string[], n: number) => (n === 1 ? names[0] : n === 2 && names[1] ? `${names[0]} and ${names[1]}` : `${names[0]} and ${others(n - 1)}`);

/** Over the question itself: "Rose asks", "You and 6 others ask", "7 of you asked". */
export function whoAsks(by: By): string {
  const rest = by.n - 1;
  if (by.you) return rest <= 0 ? "You ask" : `You and ${rest === 1 && by.names[0] ? by.names[0] : others(rest)} ask`;
  if (by.names.length) return `${list(by.names, by.n)} ${by.n === 1 ? "asks" : "ask"}`;
  return by.n === 1 ? "One of you asked" : `${by.n} of you asked`;
}
/** A question with who asks over it, where who it's about would be ("MacKinnon has no shots yet"): "Does he get a shot" has to say who he is. `who`: him, or the two of them ("MacKinnon and Nelson"). */
export const askNamed = (ask: string, who: string | null | undefined): string => (who ? ask.replace(/^Does (he|either)\b/, (_, x: string) => `Does ${x === "he" ? who : who.replace(" and ", " or ")}`) : ask);
/** Under one that's waited on already, in the list: "Ask it with Theo", "7 want this one". */
export const askWith = (by: By): string => (by.names.length ? `Ask it with ${list(by.names, by.n)}` : by.n === 1 ? "Somebody wants this one" : `${by.n} want this one`);
/** Yours, while it waits: whose come before it, where they come, and who else wants it. `ahead`: each of those before it, the next first; `at`: "ad breaks"; `later`: it's after what their friends have had already, further on than they are. */
export function whenYours(by: By, ahead: By[], at: string, later = false): string {
  const k = ahead.length;
  const names = ahead.map((a) => a.names[0]);
  const own = (n: string) => `${n}’s`;
  const when = !k
    ? "It’s next"
    : names.every((n) => n)
      ? `It comes after ${k === 1 ? own(names[0]) : k === 2 ? `${own(names[0])} and ${own(names[1])}` : `${own(names[0])}, ${own(names[1])} and ${k - 2} more`}`
      : `${NUMBERS[k] ?? k} ${k === 1 ? "comes" : "come"} before it`;
  const too = by.n > 1 ? ` ${by.n === 2 && by.names[0] ? by.names[0] : others(by.n - 1)} ${by.n === 2 ? "wants" : "want"} it too.` : "";
  if (later) return `Your friends are further on. It comes up after the ones they’ve had.${too}`;
  return `${when}. There’s one at most ${at}.${too}`;
}
/** The same in the room of two words, under the score: turns, never people. */
export const howMany = (ahead: number): string => (ahead ? `${ahead} before it` : "Up next");
