import { dayDiff } from "../clock";

/** The day a real game's on, as its page says it: "Today", "Sunday", "Jan 9". */
export function gameDay(at: string | null, now = Date.now()): string {
  if (!at) return "This game";
  const t = Date.parse(at);
  const off = dayDiff(t, now);
  return off === 0 ? "Today" : off === 1 ? "Tomorrow" : new Date(t).toLocaleDateString("en-US", off > 1 && off < 7 ? { weekday: "long" } : { month: "short", day: "numeric" });
}
/** Whose list a real game's is, at its door: "Tonight’s list", "Sunday’s list". Nothing for one too far off to be called by its day. */
export function gameList(at: string | null, now = Date.now()): string {
  const day = gameDay(at, now);
  return day === "Today" ? `${new Date(Date.parse(at!)).getHours() < 17 ? "Today" : "Tonight"}’s list` : /\d|This/.test(day) ? "" : `${day}’s list`;
}
