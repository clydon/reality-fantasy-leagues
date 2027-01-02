// What a game's period is called (moved out of sports/scorebug.tsx, January 2027, so what reads a game's clock can say it without a screen's parts).

const SPORT = (league: string) => league.split("/")[0];
const ORD = ["", "first", "second", "third", "fourth"];

/** The period as a scorebug writes it: Q3, P2, OT, Half; ESPN's own words where the sport has no short form yet (A1b). */
export function periodOf(league: string, period: number | null, half: boolean, detail: string | null): { short: string; words: string } {
  const sport = SPORT(league);
  if (half) return { short: "Half", words: "halftime" };
  if (period != null && (sport === "football" || sport === "basketball")) {
    return period <= 4 ? { short: `Q${period}`, words: `${ORD[period]} quarter` } : { short: period === 5 ? "OT" : `${period - 4}OT`, words: "overtime" };
  }
  if (period != null && sport === "hockey") return period <= 3 ? { short: `P${period}`, words: `${ORD[period]} period` } : { short: "OT", words: "overtime" };
  const d = (detail ?? "").split(" - ").pop() ?? "";
  return { short: d.slice(0, 6) || "Live", words: detail ?? "on now" };
}
