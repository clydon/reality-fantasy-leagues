// Looking for a show by its name, in what's here (Add a show and first run's search: new/watching/search.tsx). A show is one thing to whoever's looking
// for it, however many seasons it has: a row a season put eight Survivors over every other show, and the ninth nowhere. So a show's name finds the show,
// with the season most people mean chosen; its name and a number ("Survivor 12", "Survivor season 12") find that season. tests/find-shows.test.js.

export interface SeasonHere {
  /** The show, as people say it. */
  show: string;
  /** "Survivor 51". */
  label: string;
  seasonNumber: number | null;
  status: "upcoming" | "airing" | "completed";
  premiere: string | null;
  tvmazeId: number | null;
  country: string | null;
}
export interface Found<T> {
  /** The one chosen: the season typed, or the show's own first choice. */
  season: T;
  /** Every season of its show that's here. */
  all: T[];
  /** It has other seasons to pick from, here or in the TV listings. */
  more: boolean;
  /** Found by the season itself and not by its show's name. */
  named: boolean;
}

const plain = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const number = (s: SeasonHere) => s.seasonNumber ?? 0;

/** The season somebody means by a show's name alone: the one on now, else the next to start, else the newest that's finished. */
export function firstSeason<T extends SeasonHere>(all: readonly T[]): T {
  const newest = (xs: T[]) => xs.sort((a, b) => number(b) - number(a))[0];
  const on = all.filter((s) => s.status === "airing");
  if (on.length) return newest(on);
  // (One with no day yet starts after those that have one.)
  const coming = all.filter((s) => s.status === "upcoming").sort((a, b) => (a.premiere ?? "9").localeCompare(b.premiere ?? "9"));
  return coming[0] ?? newest([...all]);
}

export function findShows<T extends SeasonHere>(list: readonly T[], typed: string, limit = 8): Found<T>[] {
  const t = plain(typed);
  if (!t) return [];
  const byShow = new Map<string, T[]>();
  for (const s of list) {
    const key = s.tvmazeId != null ? `tv:${s.tvmazeId}` : `${plain(s.show)}|${s.country ?? ""}`;
    byShow.set(key, [...(byShow.get(key) ?? []), s]);
  }
  // "survivor season 12", "survivor s12": how people say what's called Survivor 12 here.
  const said = t.replace(/\b(?:season |s)(\d+)$/, "$1");
  const shows: Found<T>[] = [];
  const seasons: Found<T>[] = [];
  for (const all of byShow.values()) {
    // Only the listings have the rest of a show whose third season is all that's here.
    const more = all.length > 1 || (all[0].tvmazeId != null && number(all[0]) > 1);
    if (plain(all[0].show).includes(t)) shows.push({ season: firstSeason(all), all, more, named: false });
    else for (const s of all) if ([t, said].some((x) => plain(`${s.show} ${s.label}`).includes(x))) seasons.push({ season: s, all, more, named: true });
  }
  const near = (f: Found<T>) => {
    const name = plain(f.named ? f.season.label : f.season.show);
    return name === t || name === said ? 0 : name.startsWith(t) ? 1 : 2;
  };
  // What's on or coming before what's over, the latest over first, of names as near to what was typed.
  const over = (f: Found<T>) => (f.season.status === "completed" ? 10_000 - Number((f.season.premiere ?? "0").slice(0, 4)) : 0);
  return [...shows.sort((a, b) => near(a) - near(b) || over(a) - over(b)), ...seasons.sort((a, b) => near(a) - near(b))].slice(0, limit);
}
