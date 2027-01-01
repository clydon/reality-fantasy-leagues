// A football play as the field reads it (field-motion.js): its words as they stand, the spot before it and its own, and the score after it. Made from the plays the sport's reader gives, in order; pure, so a test
// or a check can put a whole recorded game through it.
import type { Play, Spot } from "@/lib/sports/sport";

type Side = { id: string; name: string; short: string; abbr: string | null; color: string | null; alt?: string | null; home: boolean };
export type FootballSpot = Extract<Spot, { sport: "football" }>;

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;
/** A spot as ESPN's words say it: "HOU 38", "50". */
export function spotWords(y: number, sides: Side[]) {
  const home = sides.find((s) => s.home), away = sides.find((s) => !s.home);
  return y === 50 ? "50" : `${(y < 50 ? home : away)?.abbr ?? ""} ${y < 50 ? y : 100 - y}`;
}
/** A spot's down and distance as ESPN says it ("2nd & 7 at HOU 36", "1st & Goal at BUF 5"); null without a down. */
export function snapWords(s: FootballSpot, sides: Side[]) {
  if (!s.down || s.yardLine == null || s.distance == null) return null;
  const homeBall = sides.find((x) => x.id === s.ball)?.home;
  const toGo = homeBall ? 100 - s.yardLine : s.yardLine;
  return `${ordinal(s.down)} & ${s.distance >= toGo ? "Goal" : s.distance} at ${spotWords(s.yardLine, sides)}`;
}
/** A marker's kind as ESPN types it ("timeout" Timeout, "end-period" End period, "two-minute-warning" Two-minute warning). */
const typeWords = (kind: string) => {
  const w = kind.replace(/-/g, " ").replace(/^two minute/, "two-minute");
  return w.charAt(0).toUpperCase() + w.slice(1);
};
/** What the field says while nothing's played, as people say it and never as ESPN files it ("Official timeout", "End period"). */
const stopWords = (p: Play) =>
  p.kind === "official-timeout"
    ? "Timeout"
    : p.kind === "end-of-half"
      ? "Halftime"
      : p.kind === "end-of-game"
        ? "Final"
        : p.kind === "end-of-regulation"
          ? "Overtime"
          : /^end/.test(p.kind)
            ? `End of ${p.period > 4 ? "overtime" : `the ${ordinal(p.period)}`}`
            : undefined;

/* ---- The words as they stand ---- */

/** "Kevin Coleman Jr." as the league writes him: "K.Coleman". */
const initialed = (full: string) => {
  const [first, ...rest] = full.replace(/,? (Jr\.?|Sr\.?|II|III|IV|V)$/, "").trim().split(/\s+/);
  return rest.length && !/\./.test(first) ? `${first[0]}.${rest.join(" ")}` : rest.length ? `${first}${rest.join(" ")}` : first;
};
/** What ESPN says for a minute or two, full names and all, before the league's own words are in ("Malik Willis 1 Yd Run (Riley Patterson PAT failed)"): the same said the league's way. */
function fromPhrase(t: string): string {
  const m = /^(.+?) (\d+) Yds? (pass from (.+?)|Rush|Run|Field Goal|Interception Return|Kickoff Return|Punt Return|Fumble Return)(?: \((.*)\))?\.?$/i.exec(t);
  if (m) {
    const [who, n, what] = [initialed(m[1]), m[2], m[3].toLowerCase()];
    if (what === "field goal") return `${who} ${n} yard field goal is GOOD.`;
    const more = /two-point conversion/i.test(m[5] ?? "") ? " TWO-POINT CONVERSION ATTEMPT. ATTEMPT SUCCEEDS." : / kick$/i.test(m[5] ?? "") ? " extra point is GOOD." : /PAT (failed|blocked|missed)/i.test(m[5] ?? "") ? " extra point is No Good." : "";
    const end = ` for ${n} yards, TOUCHDOWN.${more}`;
    if (m[4]) return `${initialed(m[4])} pass ${+n > 19 ? "deep" : "short"} middle to ${who}${end}`;
    return what === "run" || what === "rush" ? `${who} runs${end}` : `${what.replace(" return", "")} returned. ${who}${end}`;
  }
  let x: RegExpExecArray | null;
  if ((x = /^(.+?) Pass Complete for (-?\d+) Yds? to (.+?)\.?$/.exec(t))) return `${initialed(x[1])} pass short middle to ${initialed(x[3])} for ${x[2]} yards.`;
  if ((x = /^(.+?) Incomplete Pass(?:, Intended For (.+?))?\.?$/.exec(t))) return `${initialed(x[1])} pass incomplete${x[2] ? ` to ${initialed(x[2])}` : ""}.`;
  if ((x = /^(.+?) Safety\.?$/.exec(t))) return `${x[1] === "Team" ? "" : `${initialed(x[1])} `}SAFETY.`;
  return t;
}
/** A college feed's words ("Shotgun #4 D.Hill rush middle for 2 yards gain to the ALA43 (#10 M.Jones)") said the league's way ("D.Hill middle to ALA 43 for 2 yards (M.Jones)"), so one reading does for both. */
function fromCollege(t: string): string {
  const yards = (n: string, how: string) => `${/loss/.test(how) ? "-" : ""}${n} yards`;
  return t
    .replace(/\.?\s*(?:(?:The )?previous play is under|[A-Za-z&' -]+ is challenging the ruling|\(Original Play:).*$/i, "")
    .replace(/#\d+ (?=[A-Z])/g, "")
    .replace(/,? (Jr\.?|Sr\.?|II|III|IV|V)(?=[\s,);.]|$)/g, "")
    .replace(/\b([A-Z]{2,4})(\d{2})\b/g, (_, code: string, n: string) => `${code} ${+n}`)
    .replace(/ caught at [A-Z]+ \d+,/, "")
    .replace(/ pass complete /, " pass ")
    .replace(/(pass|rush)( [a-z ]+?)?( to [A-Z]\.[\w'-]+)? for (?:no gain|(\d+) yards?(?: (gain|loss))?)(?: \(\d+\))? to the ([A-Z]+ \d+)/, (_, k: string, way = "", to = "", n = "0", how = "", at: string) => `${k}${way}${to} to ${at} for ${yards(n, how)}`)
    .replace(/ rush (left|middle|right)?/, (_, way?: string) => (way === "middle" ? " up the middle " : way ? ` ${way} side ` : " runs "))
    .replace(/sacked for loss of (\d+) yards? to the ([A-Z]+ \d+)/, "sacked at $2 for -$1 yards")
    .replace(/ punt (\d+) yards? to the ([A-Z]+ \d+)/, " punts $1 yards to $2")
    .replace(/ kickoff (\d+) yards? to the ([A-Z]+ \d+)/, " kicks $1 yards to $2")
    .replace(/ pass intercepted by (\S+) at ([A-Z]+ \d+)/, " pass INTERCEPTED by $1 at $2.")
    .replace(/ (\S+) return (\d+) yards? to the ([A-Z]+ -?\d+)( TOUCHDOWN)?/, (_, who: string, n: string, at: string, td?: string) => (td ? `. ${who} for ${n} yards, TOUCHDOWN` : `. ${who} to ${at} for ${n} yards`))
    .replace(/field goal attempt from (\d+) yards? (NO GOOD|GOOD)/, (_, n: string, how: string) => `${n} yard field goal is ${how === "GOOD" ? "GOOD" : "No Good"}`)
    .replace(/ pass incomplete, Spike/, " spiked the ball")
    .replace(/,? fumbled by \S+(?: at [A-Z]+ \d+)?.*? recovered by ([A-Z&]+) (\S+)(?: at ([A-Z]+ \d+))?/, (_, team: string, who: string, at?: string) => `. FUMBLES, RECOVERED by ${team}-${who}${at ? ` at ${at}` : ""}`)
    .replace(/^Kneel down by (\S+).*?(?: for loss of (\d+) yards?)?$/, "$1 kneels for -$2 yards")
    .replace(/ kick attempt good/, " extra point is GOOD")
    .replace(/PENALTY ([A-Z&]{2,4}) ([A-Z][A-Za-z: -]+?)(?: \(([^)]*)\))? (\d+) yards from ([A-Z]+ \d+) to [A-Z]+ \d+(.*)$/, (_, team: string, foul: string, who: string | undefined, n: string, at: string, more: string) =>
      `PENALTY on ${team}${who ? `-${who}` : ""}, ${foul.replace(/^[A-Z]{2,3}: /, "")}, ${n} yards, enforced at ${at}${/NO PLAY/.test(more) ? " - No Play" : ""}.`)
    .replace(/ {2,}/g, " ");
}
/** A play's words as they stand: after a review that changed it, only the call that stood; without the clock and the formation in front; and however a feed says it, said the one way. */
export function standing(text: string): string {
  let t = text.replace(/\s+/g, " ").trim();
  const back = t.lastIndexOf("REVERSED.");
  if (back >= 0 && t.slice(back + 9).trim()) t = t.slice(back + 9).trim();
  const clocked = /^\(\d+:\d+\)/.test(t);
  t = t.replace(/^(\([^)]*\)\s*)+/, "");
  if (clocked || /#\d+ [A-Z]/.test(t) || /^(PENALTY|Kneel down by) (?!on )/.test(t)) t = fromCollege(t.replace(/^(?:No Huddle-?)?(?:Shotgun|Pistol|Under Center|Wildcat)?\s*/i, ""));
  return fromPhrase(t)
    .replace(/^(?:\S+ reported in as eligible\. )+/, "")
    .replace(/\.(?=PENALTY|Penalty)/g, ". ")
    .replace(/\s*\*\* Injury Update:.*$/, "");
}

export type FieldPlay = NonNullable<ReturnType<typeof fieldPlay>>;
/** The play and its game as the field takes them: `before` is the play before it. */
export function fieldPlay(play: Play, before: Play | undefined, sides: Side[]) {
  if (play.spot?.sport !== "football") return null;
  const spot = play.spot, prev = before?.spot?.sport === "football" ? before.spot : undefined;
  const away = sides.find((s) => !s.home), home = sides.find((s) => s.home);
  const text = standing(play.text);
  const said = /\bfor (-?\d+) yards?\b/.exec(text) ?? (/for no gain/.test(text) ? ["", "0"] : null);
  const state = (s: FootballSpot | undefined, team: string | null) =>
    s && s.yardLine != null ? { down: s.down ?? 0, distance: s.distance, yardLine: s.yardLine, team, text: snapWords(s, sides) } : null;
  const end = state(spot, spot.ball);
  return {
    p: {
      id: play.id,
      text,
      type: /timeout|two-minute|^end/.test(play.kind) ? typeWords(play.kind) : play.kind,
      say: stopWords(play),
      period: play.period,
      clock: play.clock,
      start: state(prev, play.team ?? prev?.ball ?? null) ?? (play.team ? { down: 0, distance: null, yardLine: null, team: play.team, text: null } : null),
      end,
      next: { start: end },
      awayScore: away ? (play.score[away.id] ?? 0) : 0,
      homeScore: home ? (play.score[home.id] ?? 0) : 0,
      // What it was before it: whose points this play's are.
      before: before?.score ?? null,
      statYardage: said ? Number(said[1]) : null,
      yardsAfterCatch: null,
    },
    game: fieldGame(sides),
  };
}
/** The two sides as the field draws them: letters and a color for each, whatever the feed left out (our own slate, as team-look has it). */
export const fieldGame = (sides: Side[]) => ({ sides: sides.map((s) => ({ ...s, abbr: s.abbr ?? s.short, color: s.color && /^[0-9a-f]{6}$/i.test(s.color) ? s.color : "3a4560" })) });
