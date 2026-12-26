import { dayDiff } from "../clock";

/** When a real game is, as its page says it: "Today · 4:30 PM", "Sunday · 1:00 PM". */
export function gameDay(at: string | null, now = Date.now()): string {
  if (!at) return "This game";
  const t = Date.parse(at);
  const off = dayDiff(t, now);
  const day = off === 0 ? "Today" : off === 1 ? "Tomorrow" : new Date(t).toLocaleDateString("en-US", off > 1 && off < 7 ? { weekday: "long" } : { month: "short", day: "numeric" });
  return `${day} · ${new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}
