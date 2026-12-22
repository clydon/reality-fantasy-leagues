// A game's own colour and letters, one everywhere on its show: the watch along's chips, the reveal, the strip, a draft's tabs.

/** A game's mark from its name ("Lineup League" LL) on a colour of its own, the same every night. Content hues only (Home's round,
 *  BACKLOG 572 (4)): no gold (a second yellow, the move's) and no red-pink (Live's); each holds 4.5:1 with the mark's ink. */
const MARKS = ["#5b8def", "#a76bb0", "#35b5a5", "#e88a3c", "#7fb069", "#8fe6d8"];
const hashOf = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
/** The show's games, each on a colour no other of them has (up to six): set when a show is read (show-space.tsx), so two games side by side
 *  never share a square (lane 1 part 5, BACKLOG 576 (o): Lineup League and Pool Party were both teal). Every game of the couch's on the
 *  show, finished and archived ones too (lane 7 part 20): worked out over the ones still going, a game that ended moved another's colour,
 *  and the reveal and the watch along drew one game in two. */
let ALLOC = new Map<string, string>();
let ALLOC_KEY = "";
export function markGames(ids: readonly string[]) {
  const sorted = [...new Set(ids)].sort();
  const key = sorted.join(",");
  if (key === ALLOC_KEY) return;
  const out = new Map<string, string>();
  const used = new Set<number>();
  for (const id of sorted) {
    let k = hashOf(id) % MARKS.length;
    for (let i = 0; i < MARKS.length && used.has(k); i++) k = (k + 1) % MARKS.length;
    used.add(k);
    if (used.size >= MARKS.length) used.clear();
    out.set(id, MARKS[k]);
  }
  ALLOC = out;
  ALLOC_KEY = key;
}
export function gameMark(id: string, name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean);
  const letters = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
  return { letters, color: ALLOC.get(id) ?? MARKS[hashOf(id) % MARKS.length] };
}
