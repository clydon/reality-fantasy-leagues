// A game's plays told as people say them (moved out of live-view.tsx, 2026-11-30, so the live view and its Watch from and Recap
// share them): where a play happened ("Q2 4:52", "Top 3rd"), the plays that scored, the game's time at a moment, and the clocks.
import { playMoment } from "@/lib/sports/clock";
import type { Play } from "@/lib/sports/sport";
import { periodOf } from "@/lib/sports/period";

/** The plays that changed the score, each with the side that scored. */
export function scoringOf(plays: Play[], sides: string[]): { play: Play; by: string | null }[] {
  const out: { play: Play; by: string | null }[] = [];
  let was: Record<string, number> = {};
  for (const p of plays) {
    if (p.final) continue;
    const up = sides.find((s) => (p.score[s] ?? 0) > (was[s] ?? 0));
    if (up) out.push({ play: p, by: up });
    if (Object.keys(p.score).length) was = p.score;
  }
  return out;
}

/** The game's time at a moment: the last play's at or before it ("Q2 3:12"), null before the first. */
export function gameTimeAt(league: string, plays: Play[], at: number): string | null {
  let best: Play | null = null;
  let bestAt = -Infinity;
  for (const p of plays) {
    if (p.final) continue;
    const m = playMoment(p);
    if (m != null && m <= at && m >= bestAt) {
      best = p;
      bestAt = m;
    }
  }
  return best ? whenOf(league, best) : null;
}


/** Where a play happened, as a scorebug says it: "Q2 4:52", "Top 3rd", hockey's time left ("P3 15:33"). */
export function whenOf(league: string, p: Play): string {
  if (p.half) return `${p.half === "top" ? "Top" : "Bot"} ${p.period}`;
  const { short } = periodOf(league, p.period, false, null);
  const secs = clockSecs(p.clock);
  const shown = secs != null && elapsedClock(league) ? mmss(tvSeconds(p.period, secs)) : p.clock;
  return [short, shown].filter(Boolean).join(" ");
}

/** "12:22" (or a last minute's "41.3") as seconds, else null. */
export const clockSecs = (c: string | null | undefined): number | null => {
  const m = /^(\d+):(\d{1,2})/.exec(c ?? "");
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const x = /^(\d{1,2})(?:\.\d+)?$/.exec(c ?? "");
  return x ? Number(x[1]) : null;
};
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s)) % 60).padStart(2, "0")}`;
/** Hockey: ESPN's play clock is the time gone in the period; TV shows the time left (the user's screen: 2026-11-29). */
export const elapsedClock = (league: string) => league.startsWith("hockey/");
/** A period's length in seconds: 20 minutes, a regular season's overtime 5 (a clock past 5:00 there is a playoff's 20). */
export const periodSeconds = (period: number, elapsed: number) => (period <= 3 || elapsed > 300 ? 1200 : 300);
/** Hockey's time gone in a period as TV shows it: the time left. */
export const tvSeconds = (period: number, elapsed: number) => Math.max(0, periodSeconds(period, elapsed) - elapsed);


/** Whether a period's clock runs down (football, basketball) or up, from its own plays. */
export function countsDown(plays: Play[], period: number): boolean {
  const secs = plays
    .filter((p) => p.period === period && /^\d+:\d+/.test(p.clock ?? ""))
    .map((p) => {
      const [m, x] = (p.clock as string).split(":").map(Number);
      return m * 60 + x;
    });
  return secs.length < 2 || secs[0] >= secs[secs.length - 1];
}

/** A count or points as the app writes them: "1,204", "12.5". */
export const fmt = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString("en-US");
