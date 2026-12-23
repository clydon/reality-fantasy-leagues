// A moment's mark under a small face (the watch along's cast rail, 50 px wide; lane 7 part 11, from the main session: "IMMUNI…",
// "LEARNE…", "GOT AN…"): one short name that's read whole, from the rulebook, any show's. What it belongs to says it where the show has a
// name for it, since the mark is under the person who did it: a segment's ("Immunity"), a twist's thing ("Idol" for Idols and
// advantages, "Journey", "Express Pass"); a moment on its own is its short name ("Apologized"). A secret role's moments say their own
// short name, never the role's. Pure.

/** A twist's name as the one thing it is: its first part, in the singular ("Idols and advantages": "Idol"; "Journeys": "Journey"). */
export function thingOf(twist: string): string {
  const first = twist.trim().split(/\s+(?:and|or|&)\s+|\s*[,/]\s*/i)[0];
  return first.replace(/([a-z]{3,})s$/, (w, stem: string) => (/(ss|us|is)$/.test(w) ? w : /ie$/.test(stem) ? `${stem.slice(0, -2)}y` : /(sh|ch|x|ss)e$/.test(stem) ? stem.slice(0, -1) : stem));
}

/** A short name that leans on its twist's: "Got one", "Went". */
export const leans = (short: string) => /(^| )one$|^went$/i.test(short.trim());

export function markOf(m: { label: string; short?: string | null; from?: { segment?: string; twist?: string } | null }, twists: { id: string; name?: string | null; type?: string | null }[] = []): string {
  const t = m.from?.twist ? twists.find((x) => x.id === m.from!.twist) : null;
  const own = m.short?.trim() || m.label;
  // Its short name leans on the twist's ("Got one", "Went"): the thing says it. One that reads alone says what happened ("Learned",
  // "Lost their vote": never "Idol" under someone who only heard of one).
  if (t?.name && t.type !== "secretRole" && leans(own)) return thingOf(t.name);
  return own;
}

// Words a mark never ends on ("Was promoted or" → "Was promoted").
const LOOSE = /^(or|and|a|an|the|to|of|was|is|be|on|in|at|with|for|by|from|their|his|her)$/i;

/** The whole words of a mark that fit `room` letters, its small words dropped first ("Lost their vote": "Lost vote"), never ending on
 *  one: the first word always, however long. */
export function markWords(mark: string, room = 14): string {
  const all = mark.trim();
  if (all.length <= room) return all;
  const kept: string[] = [];
  for (const w of all.split(/\s+/).filter((x) => !/^(a|an|the|their|his|her)$/i.test(x))) {
    if (kept.length && [...kept, w].join(" ").length > room) break;
    kept.push(w);
  }
  while (kept.length > 1 && LOOSE.test(kept[kept.length - 1])) kept.pop();
  return kept.join(" ");
}
