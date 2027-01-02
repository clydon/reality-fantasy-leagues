// What happened in a game, as lines of its talk (docs/design-round/watch-along-one-spec.md, "The talk": "the same, with the plays"): the app's own, so the talk's whole with nobody else in it. Every play
// of a football game, every batter of a baseball one; where they come every few seconds, what changed the score. Pure: src/new/sports/talk-play.tsx draws it, tests/talk-plays.test.js reads it.
import { surname } from "./matchup-game";
import { footballLog, type LogSide } from "./football-log";
import type { Play } from "./sport";

export interface ToldPlay {
  play: Play;
  /** Whose it was: the offense, whoever's batting or whoever scored. Null for what's nobody's ("Halftime"). */
  team: string | null;
  /** Yards, or a basket's points. */
  n: number | null;
  words: string;
  /** The score it made it, away first; null where it's as it was. */
  score: [number, number] | null;
}

/** One of them as a line with nothing beside it: "Pass, Maye to Boutte, 12 yards". (A basket's points are in its words.) */
export const spoken = (t: ToldPlay): string => (t.n == null || t.play.kind === "three" || t.play.kind === "field-goal" ? t.words : t.n === 0 ? (/^No catch/.test(t.words) ? t.words : `${t.words}, no gain`) : `${t.words}, ${t.n < 0 ? "lost " : ""}${Math.abs(t.n)} yard${Math.abs(t.n) === 1 ? "" : "s"}`);

/** Who it was, by their last names: which way they went is on the grass. */
const whoOf = (who: string, flag: boolean): string => {
  const s = who.replace(/\b[A-Z][a-z]{0,3}\.(?=[A-Z])/g, "").replace(/, (short|deep) (left|middle|right)$/, "").replace(/\.$/, "").replace(/\.,/g, ",");
  return flag ? s.replace(/ \([A-Z&]+\)$/, "").replace(/^[A-Z]/, (c) => c.toLowerCase()) : s.replace(/^(\S+(?: [JS]r\.)?) for /, "$1 to ");
};

export function toldPlays(league: string, plays: Play[], sides: LogSide[]): ToldPlay[] {
  const sport = league.split("/")[0], away = sides.find((s) => !s.home) ?? sides[0], home = sides.find((s) => s.home) ?? sides[1];
  if (!away || !home) return [];
  const scoreOf = (p: Play): [number, number] => [p.score[away.id] ?? 0, p.score[home.id] ?? 0];
  const line = (play: Play, team: string | null, words: string, n: number | null = null, scored = false): ToldPlay => ({ play, team, n, words, score: scored ? scoreOf(play) : null });
  if (sport === "football")
    return footballLog(plays, sides)
      .flatMap((d) => d.rows.map((r) => ({ r, team: d.team })))
      .map(({ r, team }) => {
        if (r.kind === "marker") return line(r.play, null, r.words);
        // The ball gone over is said as that, by who has it now: how far the play had got by then is nobody's gain.
        if (r.noteBad && /^(intercepted|fumble lost)$/.test(r.note ?? "")) {
          const [took, from] = [r.took && whoOf(r.took, false), whoOf(r.who.split(",")[0], false)];
          const words = r.note === "intercepted" ? [`Intercepted${took ? ` by ${took}` : ""}`, from] : [`Fumble${from ? ` by ${from.split(" to ").at(-1)}` : ""}`, took ? `${took} has it` : "lost"];
          return line(r.play, r.scored ?? team, [r.td && "Touchdown", ...words].filter(Boolean).join(", ").replace(/^(Touchdown, )(\w)/, (_, t: string, c: string) => t + c.toLowerCase()), null, !!r.scored);
        }
        // (A kick brought all the way back is his who brought it.)
        if (r.td && r.icon) return line(r.play, r.scored ?? team, `Touchdown, ${whoOf(r.who.replace(/^[^,]*, /, ""), false)}`, null, !!r.scored);
        if (r.type === "Kneel") return line(r.play, team, r.who ? `${whoOf(r.who, false)} takes a knee` : "They take a knee", r.yards);
        const type = r.td ? "Touchdown" : r.type === "Penalty" ? "Flag" : r.note === "incomplete" ? "No catch" : [r.type, r.note === "no play" ? null : r.note].filter(Boolean).join(" ");
        return line(r.play, r.scored ?? team, [type, r.who && whoOf(r.who, r.type === "Penalty")].filter(Boolean).join(", "), r.icon ? null : r.yards, !!r.scored);
      });
  const out: ToldPlay[] = [];
  let was = 0;
  for (const p of plays) {
    if (p.final) continue;
    const now = scoreOf(p).reduce((a, b) => a + b, 0), scored = Object.keys(p.score).length > 0 && now > was;
    if (Object.keys(p.score).length) was = now;
    if (sport === "baseball") {
      // (A batter coming up and each pitch to them are the strip's to say.)
      if (/^(at-bat|strike|ball|in-play|foul|substitution)$/.test(p.kind) || !p.text) continue;
      if (p.kind === "inning") out.push(line(p, null, p.text.replace(/ inning$/, "")));
      else out.push(line(p, p.team, p.text.replace(/(?<! [JS]r)\.( .*)?$/, ""), null, scored));
    } else if (/^(period-end|end-of-half|end-period)$/.test(p.kind)) out.push(line(p, null, p.text.replace(/\bPeriod$/, "period").replace(/\bQuarter$/, "quarter")));
    else if (sport === "basketball") {
      const made = /^(.+?) makes (?:(\d+)-foot )?(.+?)(?: \(.*\))?$/.exec(p.text);
      if ((p.kind === "field-goal" || p.kind === "three") && made) out.push(line(p, p.team, [surname(made[1]), p.kind === "three" ? `three${made[2] ? ` from ${made[2]} feet` : ""}` : made[3]].join(", "), p.kind === "three" ? 3 : 2, true));
    } else if (scored) out.push(line(p, p.team, ((by) => (sport === "hockey" && by ? `Goal, ${surname(by)}` : p.text))(/^(.+?) Goal\b/.exec(p.text)?.[1]), null, true));
    else if (p.kind === "penalty" && p.text) out.push(line(p, p.team, `Penalty, ${p.text.replace(/ (against|served by) .*$/, "")}`));
  }
  return out;
}
