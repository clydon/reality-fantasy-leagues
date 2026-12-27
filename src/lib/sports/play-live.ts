// What Play live says of itself, on the app's Games page (new/play/live-door.tsx) and on gameyourshow.com/play (play/live-said.ts): one bar on both (new/ui/play-live.tsx), so one set of words.
// By when a game starts and nothing else of it. Pure: tests/play-live.test.js.

const DAY = 86_400_000;
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** When the next one's on, on this phone's clock: "Today, 1 PM", "Tonight, 8:15 PM", "Tomorrow, 1 PM", "Thursday". Null further off than a week: that's no longer the next thing to do. `tbd`: its hour isn't set. */
export function soonLine(starts: number, now: number, tbd = false): string | null {
  const days = Math.round((midnight(starts) - midnight(now)) / DAY);
  if (days > 6) return null;
  if (days > 1) return new Date(starts).toLocaleDateString("en-US", { weekday: "long" });
  const day = days === 1 ? "Tomorrow" : new Date(starts).getHours() >= 17 ? "Tonight" : "Today";
  return tbd ? day : `${day}, ${new Date(starts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "")}`;
}
/** With none this week there's still one that's over to play back. `back`: when there's a live one again, where that's known. */
export const replaysLine = (back: number | null): string => (back ? `Replays till ${new Date(back).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Replays this week");
