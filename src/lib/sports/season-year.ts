// The year a sport's season is known by, from its name ("NFL 2026", "Eagles, 2026 season", "Celtics, 2026–27 season"), else from the day it starts: one
// game's season ("Chiefs at Rams, Jan 5") is its league's year, and a league that plays over the new year is known by the year it began.

/** Leagues whose season starts in the summer or the fall and ends the year after. */
const OVER_NEW_YEAR = /^(?:football|basketball|hockey)\/(?!wnba\b)|^soccer\/(?!usa\.|bra\.|arg\.|jpn\.|nor\.|swe\.)/;

export function seasonYear(league: string, name: string | null, start: string | null): number | null {
  const said = /\b(20\d\d)(?:[–-]\d{2,4})?\b/.exec(name ?? "");
  if (said) return Number(said[1]);
  const on = /^(\d{4})-(\d{2})/.exec(start ?? "");
  if (!on) return null;
  return Number(on[1]) - (OVER_NEW_YEAR.test(league) && Number(on[2]) < 7 ? 1 : 0);
}
