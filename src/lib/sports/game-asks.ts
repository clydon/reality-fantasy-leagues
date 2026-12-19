import { lineOver, makeSpec, partChoices, pointsPerGame, scoreWord, type MakeAsk } from "./make-game";
import { sportOf } from "./index";
import { TeamSport } from "./sport";

// Questions on one game (docs/design-round/matchup-r2-spec.md, the matchup screen's round 2; the user, 2026-12-19: "more ways to
// predict/pick/play should be available on the screen"). The general piece the couch's Call it is the first case of: a question on one
// game, one quiet couch game a question, started by the first answer and joined by each later one, its answers public as they're made.
// Beside who wins (the Call it, the screen's hero) the game's own data offers more: the total ("More than 44 points in all?", from the
// game's line, else the sport's points a game), a part's winner ("Who scores more in the 1st half?", the sport's first part), and who
// has the most of a stat (two leaders' faces, where the read names them). Each is a Make a game question (make-game.ts makeSpec) with
// its own id and plain words, so the server builds its spec from the offer, never from one the phone sends. Pure: the screen and the
// server share it; tests/sports-game-asks.test.js.

/** One answer, as its button says it: a team (its id), Yes or No (over or under), a person (the season's cast id). */
export interface AskAnswer {
  value: string;
  label: string;
}

/** A question the screen offers on one game. */
export interface GameAsk {
  /** Its question's id in its game, and what the couch's game for it is found by: "total", "part.h1", "most.PYDS". */
  id: string;
  /** Its words ("More than 44 points in all?"). */
  ask: string;
  /** Its game's name on the couch's lists: its question, short ("More than 44 points?"), so no list can say the opposite of an
   *  answer (the critique: "You're playing 45+ points" over a No). */
  name: string;
  /** "yesNo" draws Yes and No; "side" the two teams; "person" faces. */
  shape: "yesNo" | "side" | "person";
  answers: AskAnswer[];
  /** What makeSpec builds it from. */
  make: MakeAsk;
  /** The line, for the total (a half point, said as the whole number under it). */
  line: number | null;
  /** For a part: the periods it covers, first to last (the line score's columns the result is read from). */
  periods: [number, number] | null;
}

/** What the offers are built from: the game's two teams (away, home), its line's total, the season's leaders of a stat. */
export interface AskFacts {
  sides: [{ id: string; name: string }, { id: string; name: string }];
  /** The game's line's total points, when the book has one. */
  total?: number | null;
  /** Who leads a stat going in, each side's (as the season's cast ids), with the stat's key and its words ("passing yards"). */
  most?: { stat: string; words: string; people: { id: string; name: string }[] } | null;
}

/** The question ids this module makes: a game whose one question has one is a question on one game. */
export const ASK_ID = /^(total|part\.[a-z0-9]{1,8}|most\.[A-Z0-9_]{1,16})$/;

/** The id of a game's question on one game, from its spec (StateLogic.gameOf): its one question shown as made, with one of our ids. */
export function askIdOf(spec: unknown): string | null {
  const s = (spec && typeof spec === "object" ? spec : {}) as { ask?: unknown; span?: unknown };
  if (!Array.isArray(s.ask) || s.ask.length !== 1) return null;
  const span = s.span && typeof s.span === "object" ? (s.span as { from?: unknown; to?: unknown }) : null;
  if (span && (typeof span.from !== "number" || span.to !== span.from)) return null;
  const q = s.ask[0] as Record<string, unknown> | null;
  return q && typeof q.id === "string" && ASK_ID.test(q.id) && q.shown === "picked" ? q.id : null;
}

/** "More than 44": a half-point line said as the whole number under it, so nobody has to read a half. */
export const moreThan = (line: number) => Math.floor(line);

/** The line for a total: the game's own (as the half point at or under it), else the sport's points a game. */
export function totalLine(league: string, total: number | null | undefined): number | null {
  if (typeof total === "number" && Number.isFinite(total) && total > 0) return Math.floor(total) + 0.5;
  const ppg = pointsPerGame(league);
  return ppg ? lineOver(ppg, 1) : null;
}

/**
 * The questions on a game before it starts, in the screen's order (the first two open, the rest under More ways to play). A team sport
 * only: a race, a bout or a match has no two-sided score to total or halve here.
 */
export function gameAsks(league: string, f: AskFacts): GameAsk[] {
  const sport = sportOf(league);
  if (!(sport instanceof TeamSport)) return [];
  const [away, home] = f.sides;
  const teams: AskAnswer[] = [
    { value: away.id, label: away.name },
    { value: home.id, label: home.name },
  ];
  const out: GameAsk[] = [];
  const whole = { label: "Whole game", in: "in the game", the: "the game", closes: "at the start" };
  const line = totalLine(league, f.total);
  if (line !== null) {
    const word = scoreWord(league);
    out.push({
      id: "total",
      ask: `More than ${moreThan(line)} ${word} in all?`,
      name: `More than ${moreThan(line)} ${word}?`,
      shape: "yesNo",
      answers: [
        { value: "over", label: "Yes" },
        { value: "under", label: "No" },
      ],
      make: { kind: "ou", stat: "score", line, part: null, words: whole },
      line,
      periods: null,
    });
  }
  // The sport's first part after the whole game: the 1st half, the 1st period, the first 5 innings.
  const part = partChoices(league, { status: "pre", period: 1, left: 1, lastPlay: null, moment: 0 }).choices.find((c) => c.part !== null);
  if (part?.part) {
    out.push({
      id: `part.${part.id.replace(/[^a-z0-9]/g, "").slice(0, 8)}`,
      ask: `Who scores more in ${part.the}?`,
      name: `Who scores more in ${part.the}?`,
      shape: "side",
      answers: teams,
      make: { kind: "winner", stat: "score", part: part.part, words: { label: part.label, in: part.in, the: part.the, closes: part.closes } },
      line: null,
      periods: part.lit,
    });
  }
  const most = f.most;
  if (most && most.people.length >= 2 && /^[A-Z0-9_]{1,16}$/.test(most.stat) && sport.stat(most.stat)) {
    out.push({
      id: `most.${most.stat}`,
      ask: `Most ${most.words}?`,
      name: `Most ${most.words}?`,
      shape: "person",
      answers: most.people.map((p) => ({ value: p.id, label: p.name })),
      make: { kind: "most", stat: most.stat, part: null, words: whole },
      line: null,
      periods: null,
    });
  }
  return out;
}

/** The spec a question makes (its span is the starter's: the one game): Make a game's, with the question's own id and words. */
export function askSpec(league: string, a: GameAsk): Record<string, unknown> | null {
  const made = makeSpec(league, a.make);
  if ("why" in made) return null;
  const ask = (made.spec.ask as Record<string, unknown>[]).map((q) => ({ ...q, id: a.id, ask: a.ask, shown: "picked" }));
  return { ...made.spec, ask };
}

/**
 * How a question came out, from the game's final as the screen has it (its score, each side's points a period): the right answer's
 * value, "none" where nobody's could be (a part tied), or null while it isn't known (the most's comes from the engine's verdict).
 */
export function askResult(a: Pick<GameAsk, "id" | "line" | "periods" | "shape">, sides: { id: string; score: number | null; lines: (number | null)[] }[]): string | null {
  if (a.id === "total" && a.line !== null) {
    if (sides.some((s) => s.score == null)) return null;
    return sides.reduce((n, s) => n + (s.score ?? 0), 0) > a.line ? "over" : "under";
  }
  if (a.shape === "side" && a.periods) {
    const [from, to] = a.periods;
    const sum = (s: (typeof sides)[number]) => s.lines.slice(from - 1, to).reduce<number>((n, x) => n + (x ?? 0), 0);
    if (sides.some((s) => s.lines.length < to)) return null;
    const [x, y] = sides.map(sum);
    return x === y ? "none" : x > y ? sides[0].id : sides[1].id;
  }
  return null;
}
