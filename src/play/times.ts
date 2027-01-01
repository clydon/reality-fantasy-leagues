// A game's own time, by its sport, as this page says it: "Q3 5:12", "P2 14:03", "3rd quarter", "OT". The plays have hockey's clock as time gone, and television and the day's scores as time left. Pure; tests/play-times.test.js.
import type { Play } from "../lib/sports/sport";
import { ordinal } from "../lib/sports/team-season";

interface Times {
  parts: number;
  /** A part's seconds, and overtime's. */
  secs: number;
  extra: number;
  short: string;
  word: string;
  /** The plays' clock is time gone. */
  up?: true;
  /** There's a half-time. */
  half?: true;
}
const OF: Record<string, Times> = {
  football: { parts: 4, secs: 900, extra: 600, short: "Q", word: "quarter", half: true },
  basketball: { parts: 4, secs: 720, extra: 300, short: "Q", word: "quarter", half: true },
  hockey: { parts: 3, secs: 1200, extra: 300, short: "P", word: "period", up: true },
};
export const timesOf = (league: string): Times => OF[league.split("/")[0]] ?? OF.football;
/** "5:12", or a last minute's "45.3", in seconds. */
export const secsOf = (clock: string | null | undefined): number | null => ((m) => (m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : null))(/^(?:(\d+):)?(\d{1,2})(?:\.\d+)?$/.exec(clock ?? ""));
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

/** Past its last part. */
export const extraTime = (league: string, n: number) => n > timesOf(league).parts;
/** "Q3", "P3", "OT", "OT 2". */
export const partShort = (league: string, n: number) => ((t) => (n <= t.parts ? `${t.short}${n}` : n > t.parts + 1 ? `OT ${n - t.parts}` : "OT"))(timesOf(league));
/** "3rd quarter", "3rd period"; "overtime". */
export const partWords = (league: string, n: number) => ((t) => (n <= t.parts ? `${ordinal(n)} ${t.word}` : "overtime"))(timesOf(league));
/** Whether a part's just ended by this play, and if it's the half. */
export const endedBy = (league: string, p: Play | undefined): "end" | "half" | null => (!p || !/^(period-)?end/.test(p.kind) ? null : p.period === 2 && timesOf(league).half && /^(end-of-half|period-end)$/.test(p.kind) ? "half" : "end");
/** The clock at a play as it's on television: time left. */
export function clockAt(league: string, p: Play): string | null {
  const [t, s] = [timesOf(league), secsOf(p.clock)];
  // (A playoff's overtime is a whole period: past the short one's five minutes, it's one of those.)
  return t.up && s != null ? mmss(Math.max(0, (p.period <= t.parts || s > t.extra ? t.secs : t.extra) - s)) : p.clock;
}
/** How far into a game a clock is, in seconds, to hold one against another. `left`: as the day's scores have it, and not the plays. */
export function goneBy(league: string, period: number, clock: string | null, o: { ended: boolean; left: boolean }): number {
  const t = timesOf(league);
  const long = period <= t.parts ? t.secs : t.extra;
  const s = secsOf(clock);
  return (period - 1) * t.secs + (o.ended ? long : s == null ? 0 : t.up && !o.left ? s : long - s);
}
