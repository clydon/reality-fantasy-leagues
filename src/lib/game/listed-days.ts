// A listing's episode as it's kept (docs/BACKLOG.md 1097; season_episodes.no_hour and listed_day, 0538): when it's out, whether that's an hour anybody gave, and the day its listing has. Pure:
// src/lib/server/air-hours.ts writes what it says. tests/air-hour.test.js.

import { dayBegun, dayPoint } from "./day-only";
import type { ListedEpisode } from "./listing";

/** One that's here already, from its listing. */
export interface KeptEpisode {
  at: number | null;
  noHour: boolean;
  /** The day its listing gave, where it gave no hour. */
  day: string | null;
}

export interface PlacedEpisode extends KeptEpisode {
  /** An episode to come that was on another day: what's known of the hour was about that one. */
  moved: boolean;
}

/** (A mark is for whoever reads one, day-only.js: what's kept is the whole minute under it, and no_hour beside it.) */
const whole = (t: number) => Math.floor(t / 60_000) * 60_000;

/**
 * Where a listing's episode goes. One with an hour, at it. One without: as it is, while its day's the same (its evening, the hour we've found, or the noon of one that was out before any of this);
 * on another day, that day's evening. One whose day has begun by `now` never moves off the moment it had.
 */
export function placeListed(had: KeptEpisode | null, e: Pick<ListedEpisode, "airAt" | "day">, now: number): PlacedEpisode {
  const at = e.airAt ? whole(Date.parse(e.airAt)) : null;
  if (!e.day || at === null) return { at, noHour: false, day: null, moved: false };
  if (had?.at != null && had.day === e.day) return { ...had, moved: false };
  // Here from before it was kept so: its listing's noon, that same day.
  if (had?.at != null && had.day === null && had.at === whole(dayPoint(Date.parse(e.airAt!))) && dayBegun(e.day).getTime() <= now) return { at: had.at, noHour: true, day: e.day, moved: false };
  return { at, noHour: true, day: e.day, moved: had?.day != null && dayBegun(e.day).getTime() > now };
}
