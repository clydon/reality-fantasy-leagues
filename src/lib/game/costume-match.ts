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
/** What a picture can tell somebody who isn't that far: how it ends, who's there for it, who isn't. */
const TELLS = /\b(finale|final|epilogue|ending|last|graduation|funeral|grave|death|dead|dying|dies|corpse|body|killed|wedding|married|pregnant|baby|older|old|aged|future|years later|after|arrest(ed)?|injured|hospital)\b/;
/** The season a file or a page says it's from. */
export const seasonIn = (title: string): number | null => {
  const m = /\b(?:s|season|series) ?0?(\d{1,2})\b/.exec(plain(title));
  return m ? Number(m[1]) : null;
};
/** A comedy with nothing to find out: a picture of somebody from its last season gives nothing away. (Wednesday's a comedy too, and somebody in it did it.) */
export const nothingToTell = (genres: string[]) => genres.includes("Comedy") && !genres.some((g) => /^(mystery|thriller|crime|horror|war)$/i.test(g));
/** Not part of a name, however a file or a listing puts it. */
const TITLES = new Set(["dr", "doctor", "professor", "prof", "mr", "mrs", "ms", "miss", "sir", "lady", "lord", "captain", "capt", "detective", "det", "agent", "officer", "sergeant", "sgt", "nurse", "king", "queen", "prince", "princess", "aunt", "uncle", "the"]);
/** "Ron" is "Ronald", either way round, never one letter. */
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)));

/**
 * Each character's picture among a page's files: whole and at least 300 px across, taller than it's wide (or near it), named for them and nobody else in the cast. By their whole name,
 * else by a last name or a first name only one of them has. Of several, the one that belongs with the others': the words files share ("promo", "season 2") say they're a set, and the
 * plainest name breaks a tie. Never one marked as another season's, nor one whose own name tells what happens to them; `marked`, only the ones marked as this one's. `show`, its name,
 * which can be somebody's too.
 */
export function matchCostumes(files: WikiFile[], people: string[], o: { show?: string; season?: number; marked?: boolean } = {}): Map<string, string> {
  const cast = people.map((name) => ({ name, w: words(name).filter((x) => !TITLES.has(x)) })).filter((p) => p.w.length);
  const last = (p: { w: string[] }) => p.w[p.w.length - 1];
  const only = (x: string, at: (p: { w: string[] }) => string) => cast.filter((p) => same(at(p), x)).length === 1;
  // "Harry Potter and the ...", "Harry Potter season 1": the show, where its name is theirs. "Ron Weasley season 1" is Ron.
  const theShow = (p: { w: string[] }, name: string) => new RegExp(`\\b${p.w.join(" ")} (and|episode${plain(o.show ?? "").startsWith(p.w.join(" ")) ? "|season|series|s\\d" : ""})\\b`).test(name);
  const hits: { who: string; file: WikiFile; rest: string[]; how: number }[] = [];
  for (const file of files) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.mime) || file.width < 300 || file.height < file.width * 0.95) continue;
    const name = plain(file.title.replace(/^file:/i, "").replace(/\.\w{3,4}$/, ""));
    if (NOT_THEM.test(name) || TELLS.test(name)) continue;
    const from = seasonIn(name);
    if (o.season && (from === null ? o.marked : from !== o.season)) continue;
    const f = name.split(" ");
    const whole = cast.filter((p) => p.w.length > 1 && p.w.every((x, i) => f.some((y) => (i === 0 ? same(x, y) : x === y))));
    const them = whole.filter((p) => !theShow(p, name));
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
