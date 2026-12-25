/** Compiled rules as somebody who's seen through `seen` may know them: as they were before any change from a later episode (null, Infinity: whole). */
export function toldAt<T extends object | null | undefined>(data: T, seen: number | null | undefined): T;
/** The moments a change they can't know of yet brings. */
export function untoldMoments(data: object | null | undefined, seen: number | null | undefined): string[];
