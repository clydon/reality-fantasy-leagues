/** A copy of a league's state that shares nothing with it: structuredClone, its roster copied person by person (about 20 times cheaper). */
export function copyState<S>(state: S): S;
/** As JSON.parse(JSON.stringify(state)), its roster copied person by person. */
export function copyJson<S>(state: S): S;
