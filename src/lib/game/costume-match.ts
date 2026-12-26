// Which of a page's pictures is which character, as they look in the show (the user, 2026-12-26: "we want the photos to be the show's cast photos ... it'd feel more
// immersive"): a show's own wiki names its files for who's in them ("Severus Snape The First Year Begins.jpg"). Pure; tests/costume-match.test.js. Read by
// server/costume-photos.ts, which has found the page.

export interface WikiFile {
  /** "File:Albus Dumbledore promo HPTV.jpg" */
  title: string;
  width: number;
  height: number;
  mime: string;
  url: string;
}

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const words = (s: string) => plain(s).split(" ").filter(Boolean);
/** What isn't somebody in it: a title card, a poster of them all, a page of a script, a night out in their own clothes. */
const NOT_THEM = /\b(logo|poster|cover|title ?card|titlecard|intro|soundtrack|dvd|blu ?ray|script|concept|costume design|id card|badge|art ?work|fan ?art|teaser|trailer|bts|behind the scenes|premiere|comic ?con|interview|actors?|filming|set photo|map|book|quote)\b/;
/** Not part of a name, however a file or a listing puts it. */
const TITLES = new Set(["dr", "doctor", "professor", "prof", "mr", "mrs", "ms", "miss", "sir", "lady", "lord", "captain", "capt", "detective", "det", "agent", "officer", "sergeant", "sgt", "nurse", "king", "queen", "prince", "princess", "aunt", "uncle", "the"]);
/** "Ron" is "Ronald", either way round, never one letter. */
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)));

/**
 * Each character's picture among a page's files: whole and at least 300 px across, taller than it's wide (or near it), named for them and nobody else in the cast. By their whole name,
 * else by a last name or a first name only one of them has. Of several, the one that belongs with the others': the words files share ("promo", "season 2") say they're a set, and the
 * plainest name breaks a tie.
 */
export function matchCostumes(files: WikiFile[], people: string[]): Map<string, string> {
  const cast = people.map((name) => ({ name, w: words(name).filter((x) => !TITLES.has(x)) })).filter((p) => p.w.length);
  const last = (p: { w: string[] }) => p.w[p.w.length - 1];
  const only = (x: string, at: (p: { w: string[] }) => string) => cast.filter((p) => same(at(p), x)).length === 1;
  const hits: { who: string; file: WikiFile; rest: string[]; how: number }[] = [];
  for (const file of files) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.mime) || file.width < 300 || file.height < file.width * 0.95) continue;
    const name = plain(file.title.replace(/^file:/i, "").replace(/\.\w{3,4}$/, ""));
    if (NOT_THEM.test(name)) continue;
    const f = name.split(" ");
    const whole = cast.filter((p) => p.w.length > 1 && p.w.every((x, i) => f.some((y) => (i === 0 ? same(x, y) : x === y))));
    // "Harry Potter and the ..." is the show, when its name is somebody's too.
    const them = whole.filter((p) => !new RegExp(`\\b${p.w.join(" ")} (and|season|s\\d|episode)\\b`).test(name));
    if (whole.length && !them.length) continue;
    const found = them.length ? them : cast.filter((p) => (f.includes(last(p)) && only(last(p), last)) || (f.includes(p.w[0]) && p.w[0].length > 2 && only(p.w[0], (q) => q.w[0])));
    if (found.length !== 1) continue;
    // With somebody else in it ("Aegon and Criston"), it's neither's.
    if (cast.some((p) => p.name !== found[0].name && p.w.some((x) => x.length > 3 && f.includes(x) && !found[0].w.some((y) => same(x, y))))) continue;
    hits.push({ who: found[0].name, file, rest: f.filter((x) => !found[0].w.some((y) => same(x, y)) && !/^\d+$/.test(x)), how: them.length ? 2 : 1 });
  }
  // How many different people each leftover word goes with.
  const sets = new Map<string, Set<string>>();
  for (const h of hits) for (const x of new Set(h.rest)) sets.set(x, (sets.get(x) ?? new Set()).add(h.who));
  const score = (h: (typeof hits)[number]) => h.how * 1000 + Math.max(0, ...h.rest.map((x) => sets.get(x)!.size)) * 10 - h.rest.length;
  const out = new Map<string, string>();
  for (const h of hits.sort((a, b) => score(b) - score(a) || a.file.title.localeCompare(b.file.title))) if (!out.has(h.who)) out.set(h.who, h.file.url.split("/revision/")[0]);
  return out;
}

/** The names a show's wiki goes by at Fandom, likeliest first: "The Pitt" is thepitt, pitt, the-pitt. */
export function wikiNames(show: string): string[] {
  const w = words(show.replace(/&/g, " and ").replace(/\s*\([^)]*\)\s*$/, ""));
  const bare = w[0] === "the" ? w.slice(1) : w;
  return [...new Set([w.join(""), bare.join(""), w.join("-"), bare.join("-"), `${bare.join("")}tv`, `${bare.join("-")}-series`, `${bare.join("-")}-tv`].filter((x) => x.length > 2))];
}
