/** A show's name for a question to an AI, with its country and network unless it's American or its name says: "The Traitors (Australia, Network 10)". */
export function askedAs(show: { name: string; listing?: unknown }): string;
export function countryWord(w: string): string | null;
export function saysCountry(name: string): boolean;
