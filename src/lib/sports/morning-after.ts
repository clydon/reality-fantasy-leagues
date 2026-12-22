import { addDays, localDate, zonedToUtc } from "@/lib/game/air-schedule";

/** 9 AM on someone's clock, the morning after a game ends at `now`: the first one more than four hours off (a west coast game over at 2 AM
 *  is that same morning's). */
export function morningAfter(now: number, tz: string | null | undefined): number {
  const zone = tz || "America/New_York";
  for (let day = localDate(new Date(now), zone); ; day = addDays(day, 1)) {
    const at = zonedToUtc(day, "09:00", zone).getTime();
    if (at - now > 4 * 3_600_000) return at;
  }
}
