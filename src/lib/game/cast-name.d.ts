// Typings for cast-name.js.

/** Notes a season's names on the phone (full name → what they go by); nothing on a server. */
export function noteCalled(names: Record<string, string> | null | undefined): void;
/** Anyone's name where room is short, from the name alone: a cast member's by what they go by, everyone else's first name. */
export function called(name: string | null | undefined): string;
/** The same for a person or a face that carries it (`goesBy`); "" for nobody. */
export function calledOf(c: { name: string; goesBy?: string | null } | null | undefined): string;
