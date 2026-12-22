// Typings for cast-listed.js.

/** A season's people by what they go by, full name → short ({ "Danny Kilby": "Kilby" }). */
export type Called = Record<string, string>;

/** A name or a sentence as compared: accents folded, punctuation a space, case dropped. */
export function fold(text: unknown): string;
/** Someone as a question lists them: "Danny Kilby (the show says Kilby)", or just their name. */
export function listedAs(name: string, goesBy?: string | null): string;
/** A question's list of names. */
export function listed(names: string[], called?: Called | null): string[];
/** What a question adds when its list says what the show calls someone; null when it doesn't. */
export function listedNote(names: string[], called?: Called | null): string | null;
/** Which of `names` an answer's name is: itself, or the one person who goes by it; null for anyone else. */
export function whoIs(said: unknown, names: string[], called?: Called | null): string | null;
/** Names as the engine's own matching reads people (Core.findCastawayByName). */
export function rosterOf(names: string[], called?: Called | null): { castaways: { id: string; name: string; goesBy?: string }[] };
/** `Called` from people who carry it. */
export function calledIn(people: { name: string; goesBy?: string | null }[] | null | undefined): Called;
