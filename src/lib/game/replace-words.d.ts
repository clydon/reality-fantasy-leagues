// Types for replace-words.js.
/** "Replace Brady", "Replace Brady and Patt", and for more than two "Fill your team up". */
export function replaceWords(names: string[]): string;
/** "Pick your three", or "Pick 2 more" with one of them in. */
export function teamWords(places: number, have?: number): string;
