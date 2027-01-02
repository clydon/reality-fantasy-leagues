// What a show's own rules say its parts and its ways out are, for the pages that tell a night back (the Episodes tab: record/moments.ts), so none of
// them reads it off a label ("Won …", "… vote") that another show words another way. Worked out of the rulebook on the server, sent with an
// episode's shapes (server/score-it.ts). Pure; tests/part-rules.test.js.
import { phaseRanges, segmentRange } from "./formats/rulebook-compile.js";
import { momentsFor } from "./formats/rulebook-moments.js";
import type { RulebookBlocks } from "./formats/rulebook-schema";
import { FINISHED_IT, type Finish } from "./finished";

export interface PartRule {
  /** The results that say who won it, by the season's own names for them: whoever won, their group, or, in an order, whoever came first. None where
   *  nobody can win it: a vote, somebody's pick, a score, a night's best and worst. */
  won: string[];
  /** Winning it keeps you in tonight. */
  safe?: true;
  /** A vote of the cast's: it sends somebody home ("out"), or only puts them up for it ("up": The Challenge's nominations). */
  vote?: "out" | "up";
  /** The result that says whom it put at risk, where that's what it does. */
  puts?: string;
  /** What a night of it puts everybody in it in order by (BoardRule); absent where it doesn't. */
  board?: BoardRule;
}
/** A part that ends in a score (its result's number is it) or an order (its number is where they came): everybody's, by one result. One that only says
 *  its first three (Survivor's Immunity) isn't a board of everybody: it's won, and a second and a third are theirs on their own cards. */
export type BoardRule = { kind: "score" | "order"; key: string };
/** A way out: its words, and how somebody who left by it finished (null: they went home). */
export interface WayRule {
  word: string;
  finish: Finish | null;
}
type Aliases = { events?: Record<string, string>; exits?: Record<string, string> } | null | undefined;

/** Each part of the show, by its id. */
export function partRules(blocks: RulebookBlocks, aliases?: Aliases): Record<string, PartRule> {
  const on = new Set(momentsFor(blocks, { places: true }).map((m) => m.id));
  const ev = (id: string) => aliases?.events?.[id] ?? id;
  const boardOf = (id: string, decides: string | undefined): BoardRule | null => {
    if (decides === "score" && on.has(`${id}PerPoint`)) return { kind: "score", key: ev(`${id}PerPoint`) };
    if (decides === "fullOrder" && on.has(`${id}Place`)) return { kind: "order", key: ev(`${id}Place`) };
    return null;
  };
  const sendsHome = new Set((blocks.waysOut ?? []).flatMap((w) => (w.means === "out" && w.cause && typeof w.cause === "object" ? [w.cause.segment] : [])));
  return Object.fromEntries(
    (blocks.segments ?? []).map((s) => {
      const contest = ["result", "judges", "headToHead"].includes(s.decidedBy);
      const won = (contest ? [`${s.id}GroupWon`, `${s.id}Won`, ...(s.decides === "fullOrder" ? [`${s.id}First`] : [])] : []).filter((id) => on.has(id)).map(ev);
      const vote = s.decidedBy === "vote" && s.voters === "cast" ? (s.onTheLine === "goingHome" || sendsHome.has(s.id) ? ("out" as const) : s.onTheLine === "atRisk" ? ("up" as const) : null) : null;
      const puts = s.onTheLine === "atRisk" ? [`${s.id}Picked`, `${s.id}AtRisk`].find((id) => on.has(id)) : undefined;
      return [s.id, { won, ...(won.length && s.onTheLine === "safety" ? { safe: true as const } : {}), ...(vote ? { vote } : {}), ...(puts ? { puts: ev(puts) } : {}), ...((board) => (board ? { board } : {}))(contest ? boardOf(s.id, s.decides) : null) }];
    })
  );
}

const MEANS: Record<string, Finish> = { winner: "won", finalist: "final", ending: "end" };
/** Each way out, by its name as results say it, in small letters. Where a season has the one ending it's said as a person's ("Finished the season"),
 *  not as the season's ("Season Ends"). */
export function wayRules(blocks: RulebookBlocks, aliases?: Aliases): Record<string, WayRule> {
  const ways = blocks.waysOut ?? [];
  const oneEnding = ways.filter((w) => w.means === "ending").length === 1;
  return Object.fromEntries(
    // (By the season's own name for it, where that isn't the rulebook's: "Lost Final Tribal (Jury Vote)" for a finalist.)
    ways.flatMap((w) =>
      [aliases?.exits?.[w.id], w.name].flatMap((name) => (name ? [[name.toLowerCase(), { word: w.means === "ending" && oneEnding ? FINISHED_IT : name, finish: MEANS[w.means] ?? null }] as const] : []))
    )
  );
}

/**
 * What belongs to a stage of the season somebody at `mark` hasn't come to: a part held in it, or begun with it, and a way out through such a part
 * ("Cut on day one of the final", to somebody in Episode 3). Nobody can have done any of it yet, so a list of what anybody's done leaves it out; the
 * rules themselves list it (How it works). The finale's own parts are never here yet: whoever asks keeps one that has a result.
 */
export function partsToCome(blocks: RulebookBlocks, phaseStarts: Record<string, number> | undefined, mark: number): (from: { segment?: string; wayOut?: string }) => boolean {
  const ranges = phaseRanges(blocks, phaseStarts);
  const later = new Set(
    (blocks.segments ?? []).flatMap((s) => {
      const r = segmentRange(s, ranges);
      return (s.often === "onePhase" && s.phase === "finale") || !r || r.from > Math.max(1, mark) ? [s.id] : [];
    })
  );
  const through = new Map((blocks.waysOut ?? []).flatMap((w) => (w.cause && typeof w.cause === "object" ? [[w.id, w.cause.segment] as const] : [])));
  return (from) => {
    const seg = from.wayOut ? through.get(from.wayOut) : from.segment;
    return !!seg && later.has(seg);
  };
}
