"use client";

import { useEffect, useState } from "react";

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
/** The same in the middle of a sentence: "tonight, 8:00", and a day's name as it is. */
export const midway = (when: string) => when.replace(/^(Tonight|Today|Tomorrow)/, (w) => w.toLowerCase());
