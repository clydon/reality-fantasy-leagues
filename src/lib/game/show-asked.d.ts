/** A show's name for a question to an AI, with its country and network unless it's American or its name says: "The Traitors (Australia, Network 10)". */
export function askedAs(show: { name: string; listing?: unknown }): string;
export function countryWord(w: string): string | null;
export function saysCountry(name: string): boolean;
/** A show's name with its country after it, as people say it: "The Traitors Australia", "The Traitors UK". */
export function withCountry(name: string, code: string | null | undefined): string;
/** What a show goes by everywhere but here, where it says its country only to be told from another: its listing's name; any other name is its own. */
export function bareName(show: { name: string; listing?: unknown }): string;
