"use client";

import { epTitle } from "@/lib/game/show-words";
import { useEffect, useState, useSyncExternalStore } from "react";
import { dayPoint } from "@/lib/game/day-only";

const DAY = 86_400_000;
const hour = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/, "");
/** When something's on, as short as it goes and as people say it: "Tonight, 8:00", "Today, 1:00", "Thursday, 8:00", "Jan 14, 8:00". By the phone's own clock, which the server hasn't got, so it's null till the
 *  page is in a phone's hand: whoever says it holds its place. */
export function useWhen(iso: string | null): string | null {
  const [when, set] = useState<string | null>(null);
  useEffect(() => {
    if (!iso) return;
    const at = new Date(iso);
    const days = Math.round((new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() - new Date().setHours(0, 0, 0, 0)) / DAY);
    const day = days <= 0 ? (at.getHours() >= 17 ? "Tonight" : "Today") : days === 1 ? "Tomorrow" : at.toLocaleDateString("en-US", days < 7 ? { weekday: "long" } : { month: "short", day: "numeric" });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the phone's own clock and zone
    set(`${day}, ${hour(at)}`);
  }, [iso]);
  return iso ? when : null;
}
const never = () => () => {};
/** The day an episode aired, which people know one by as much as by its number (the owner, 2026-12-28): "Oct 14", or whole, "Wed, Oct 14, 2026". In the reader's own zone; the server, which can't know it, says the
 *  East's, which for an evening's television is the same day nearly everywhere, so nothing's empty and nothing moves. Null where nobody knows the day. */
export function useDay(): (iso: string | null | undefined, whole?: boolean) => string | null {
  const here = useSyncExternalStore(never, () => true, () => false);
  return (iso, whole = false) => {
    const t = iso ? Date.parse(iso) : NaN;
    if (Number.isNaN(t)) return null;
    return new Date(dayPoint(t)).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(whole ? { weekday: "short", year: "numeric" } : {}), ...(here ? {} : { timeZone: "America/New_York" }) });
  };
}
/** "Episode 4 · Oct 14", and its number alone where the day isn't known. */
export function useEpisodeSaid(): (word: string, e: { n: number; airAt: string | null }) => string {
  const day = useDay();
  return (word, e) => [epTitle({ episode: word }, e.n), day(e.airAt)].filter(Boolean).join(" \u00b7 ");
}
/** Until then, in the middle of a sentence: "before 8:00" where it's today, "before Thursday, 8:00". */
export const before = (when: string) => `before ${when.replace(/^(Tonight|Today), /, "").replace(/^Tomorrow/, "tomorrow")}`;
