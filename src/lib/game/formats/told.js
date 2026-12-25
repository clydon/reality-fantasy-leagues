// Who may know of a change to a season's rules yet. Plain CommonJS with no dependencies: the browser and the server's scripts both read it.

/**
 * A change a show sprang from episode `n` is told only to somebody who has seen it (docs/SHOW-GAPS.md row 26). Compiled rules carry what
 * they were before each change (`told`: [{ from, data }], the earliest first; put there by db/rulebooks.js compileChain), so a copy at
 * somebody's mark is the season with no such change in it at all, to the byte: nothing counted, nothing missing. `seen`: the last episode
 * they've seen (null or Infinity: all of them, whole).
 */
function toldAt(data, seen) {
  const later = data && Array.isArray(data.told) && Number.isFinite(seen) ? data.told.find((t) => t.from > seen) : null;
  return later ? later.data : data;
}
/** The ids of the moments a change they can't know of yet brings: what a game keeps by a moment's id (its points, from when it counts) goes with them. */
function untoldMoments(data, seen) {
  const now = toldAt(data, seen);
  if (now === data) return [];
  const known = new Set((now.events || []).map((e) => e.id));
  return (data.events || []).map((e) => e.id).filter((id) => !known.has(id));
}

module.exports = { toldAt, untoldMoments };
