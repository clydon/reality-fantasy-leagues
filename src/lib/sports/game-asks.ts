import { lineOver, makeSpec, partChoices, pointsPerGame, scoreWord, type MakeAsk } from "./make-game";
import { sportOf } from "./index";
import { TeamSport } from "./sport";
import type { LeaderRow } from "./matchup-game";

// Questions on one game (docs/design-round/matchup-r2-spec.md, the matchup screen's round 2; the user, 2026-12-19: "more ways to
// predict/pick/play should be available on the screen"). The general piece the couch's Call it is the first case of: a question on one
// game, one quiet couch game a question, started by the first answer and joined by each later one, its answers public as they're made.
// Beside who wins (the Call it, the screen's hero) the game's own data offers more: the total ("More than 44 points in all?", from the
// game's line, else the sport's points a game), a part's winner ("Who scores more in the 1st half?", the sport's first part), who has
// the most of a stat (one question a leaders' category both teams have: "Most passing yards?", the two leaders' faces), and the 2nd
// half's winner. The first two are open on the screen; the rest are under its fold, More ways to play (`folded`). Each is a Make a
// game question (make-game.ts makeSpec) with its own id and plain words, so the server builds its spec from the offer, never from one
// the phone sends. Pure: the screen and the server share it; tests/sports-game-asks.test.js.
//
// Not offered: a team's own total ("Giants score more than 23?"). The engine settles a game's total and margin, never one side's score
// (answers.js standingIn); BACKLOG 545 says what it would need.

/** One answer, as its button says it: a team (its id), Yes or No (over or under), a person (the provider's id: `espn:930291`; the
 *  server makes it the game's castaway when it's answered). A person carries what their plate shows: number, headshot, and the
 *  season's number that made them the leader ("3,112 yds"). */
export interface AskAnswer {
  value: string;
  label: string;
  jersey?: string | null;
  photo?: string | null;
  stat?: string | null;
}

/** A leader as a "most" question offers them: the provider's id, their surname, number, headshot and season number. */
export interface AskPerson {
  id: string;
  name: string;
  jersey?: string | null;
  photo?: string | null;
  stat?: string | null;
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
  /** A part that runs to the game's end (the 2nd half): overtime's periods count in it too, as the engine's window counts them. */
  toEnd: boolean;
  /** Under the screen's fold, More ways to play (the most questions and the 2nd half); the total and the 1st half are open. */
  folded: boolean;
}

/** What the offers are built from: the game's two teams (away, home), its line's total, the season's leaders going in. */
export interface AskFacts {
  sides: [{ id: string; name: string }, { id: string; name: string }];
  /** The game's line's total points, when the book has one. */
  total?: number | null;
  /** The line's read is still coming: the total waits for it rather than ask the sport's points a game (a quick tap would make the
   *  couch's game on that: the NBA live test's "More than 214" against ESPN's 225.5). */
  lineComing?: boolean;
  /** Who leads each stat going in, away's then home's (mostOf: from the read's leaders), one question a stat, in this order. */
  most?: { stat: string; words: string; people: AskPerson[] }[] | null;
}

/** The leaders' categories a "most" question asks about (the matchup read's, football's three), as the sport's stat and its words. */
export const LEADER_STATS: { key: LeaderRow["key"]; stat: string; words: string }[] = [
  { key: "passing", stat: "PYDS", words: "passing yards" },
  { key: "rushing", stat: "RYDS", words: "rushing yards" },
  { key: "receiving", stat: "RECYDS", words: "receiving yards" },
];

/** The most questions' facts from the read's leaders going in (each category both teams have, away's leader then home's): each
 *  leader by the provider's id (`espn:`, the read's), surname, number, headshot and the season number that leads. */
export function mostOf(rows: LeaderRow[], provider = "espn"): NonNullable<AskFacts["most"]> {
  return LEADER_STATS.flatMap((c) => {
    const row = rows.find((r) => r.key === c.key);
    if (!row || !row.sides[0] || !row.sides[1] || row.sides[0].id === row.sides[1].id) return [];
    return [{ stat: c.stat, words: c.words, people: row.sides.map((l) => ({ id: `${provider}:${l!.id}`, name: l!.name, jersey: l!.jersey, photo: l!.photo, stat: l!.stat || null })) }];
  });
}

/** The question ids this module makes: a game whose one question has one is a question on one game. */
export const ASK_ID = /^(total|part\.[a-z0-9]{1,8}|most\.[A-Z0-9_]{1,16})$/;

/** A person's answer as the screen sends it: the provider's id for them (`espn:930291`). */
export const PERSON_ID = /^[a-z]+:[\w.-]{1,40}$/;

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
 * The questions on a game before it starts, in the screen's order: the total and the sport's first part open, then under More ways
 * to play (`folded`) the most of each leaders' category and the 2nd half. A team sport only: a race, a bout or a match has no
 * two-sided score to total or halve here.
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
  const line = f.lineComing ? null : totalLine(league, f.total);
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
      toEnd: false,
      folded: false,
    });
  }
  // Who scores more in a part, the two teams its answers.
  const parts = partChoices(league, { status: "pre", period: 1, left: 1, lastPlay: null, moment: 0 }).choices;
  const partAsk = (part: (typeof parts)[number], folded: boolean): GameAsk => ({
    id: `part.${part.id.replace(/[^a-z0-9]/g, "").slice(0, 8)}`,
    ask: `Who scores more in ${part.the}?`,
    name: `Who scores more in ${part.the}?`,
    shape: "side",
    answers: teams,
    make: { kind: "winner", stat: "score", part: part.part, words: { label: part.label, in: part.in, the: part.the, closes: part.closes } },
    line: null,
    periods: part.lit,
    toEnd: part.part?.to.kind === "end",
    folded,
  });
  // The sport's first part after the whole game: the 1st half, the 1st period, the first 5 innings.
  const first = parts.find((c) => c.part !== null);
  if (first?.part) out.push(partAsk(first, false));
  // Who has the most of each leaders' category, the two leaders going in (one apiece: a choice, never one name).
  for (const m of f.most ?? []) {
    if (m.people.length < 2 || !/^[A-Z0-9_]{1,16}$/.test(m.stat) || !sport.stat(m.stat) || out.some((o) => o.id === `most.${m.stat}`)) continue;
    out.push({
      id: `most.${m.stat}`,
      ask: `Most ${m.words}?`,
      name: `Most ${m.words}?`,
      shape: "person",
      answers: m.people.map((p) => ({ value: p.id, label: p.name, jersey: p.jersey ?? null, photo: p.photo ?? null, stat: p.stat ?? null })),
      make: { kind: "most", stat: m.stat, part: null, words: whole },
      line: null,
      periods: null,
      toEnd: false,
      folded: true,
    });
  }
  // The 2nd half, where the sport plays halves (football, basketball, soccer): its kickoff to the end, overtime in it.
  const second = parts.find((c) => c.id === "h2");
  if (second?.part && second.id !== first?.id) out.push(partAsk(second, true));
  return out;
}

/**
 * A most's answer as the game holds it (BACKLOG 543): the castaway for a season_cast row with the leader's provider id, linked to it
 * (castaway.seasonCastId), else, for a castaway never linked, the one of its name (score.ts peopleOf's way); null when none is.
 */
export function castawayFor<C extends { id: string; name: string; seasonCastId?: string | null }>(cast: C[], row: { id: string; name: string }): C | null {
  return cast.find((c) => c.seasonCastId === row.id) ?? cast.find((c) => !c.seasonCastId && c.name.toLowerCase() === row.name.toLowerCase()) ?? null;
}

/** A season_cast row's provider id as a most's answers say it (`espn:930291`): ESPN's, else its first; null without one. */
export function providerKey(ids: Record<string, string> | null | undefined): string | null {
  if (!ids) return null;
  if (ids.espn) return `espn:${ids.espn}`;
  const [k, v] = Object.entries(ids)[0] ?? [];
  return k && v ? `${k}:${v}` : null;
}

/** The part a question's id names ("part.h1": the 1st half), its periods and its words, for reading how it stands (call-settle.ts); null
 *  for any other question. */
export function partOfAsk(league: string, id: string | null | undefined): { periods: [number, number]; toEnd: boolean; the: string } | null {
  if (!id || !/^part\./.test(id)) return null;
  const a = gameAsks(league, { sides: [{ id: "a", name: "a" }, { id: "b", name: "b" }] }).find((o) => o.id === id);
  return a?.periods ? { periods: a.periods, toEnd: a.toEnd, the: a.make.words.the } : null;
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
 * value, "none" where nobody's could be (a part tied), or null while it isn't known (the most's comes from the engine's verdict, on
 * the couch's read: asks.ts). A part to the end (the 2nd half) counts overtime's periods too.
 */
export function askResult(a: Pick<GameAsk, "id" | "line" | "periods" | "shape"> & { toEnd?: boolean }, sides: { id: string; score: number | null; lines: (number | null)[] }[]): string | null {
  if (a.id === "total" && a.line !== null) {
    if (sides.some((s) => s.score == null)) return null;
    return sides.reduce((n, s) => n + (s.score ?? 0), 0) > a.line ? "over" : "under";
  }
  if (a.shape === "side" && a.periods) {
    const [from, to] = a.periods;
    if (sides.some((s) => s.lines.length < to)) return null;
    const sum = (s: (typeof sides)[number]) => s.lines.slice(from - 1, a.toEnd ? undefined : to).reduce<number>((n, x) => n + (x ?? 0), 0);
    const [x, y] = sides.map(sum);
    return x === y ? "none" : x > y ? sides[0].id : sides[1].id;
  }
  return null;
}

/** The part's points each side as the screen reads them (its periods, overtime too for a part to the end), away's then home's. */
export function partPoints(a: Pick<GameAsk, "periods"> & { toEnd?: boolean }, sides: { lines: (number | null)[] }[]): number[] | null {
  if (!a.periods) return null;
  const [from, to] = a.periods;
  return sides.map((s) => s.lines.slice(from - 1, a.toEnd ? undefined : to).reduce<number>((n, x) => n + (x ?? 0), 0));
}
