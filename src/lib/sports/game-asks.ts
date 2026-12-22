import { lineOver, makeSpec, partChoices, pointsPerGame, scoreWord, type MakeAsk } from "./make-game";
import { sportOf } from "./index";
import { totalSaid } from "./play-name";
import { TeamSport } from "./sport";
import type { LeaderRow } from "./matchup-game";
import type { YardStat } from "./projections";

// Questions on one game (docs/design-round/matchup-r2-spec.md, the matchup screen's round 2; the user, 2026-12-19: "more ways to
// predict/pick/play should be available on the screen"). The general piece the couch's Call it is the first case of: a question on one
// game, one quiet couch game a question, started by the first answer and joined by each later one, its answers public as they're made.
// Beside who wins (the Call it, the screen's hero) the game's own data offers more: the total ("More than 44 points in all?", from the
// game's line, else the sport's points a game), a part's winner ("Who scores more in the 1st half?", the sport's first part), who has
// the most of a stat (one question a leaders' category: "Most passing yards?", each team's likeliest for it, faces, or "Who has more
// passing yards?" between two closer: ask-people.ts; with no fair pair, one player at his own projection, "Mahomes gets 246 or more
// passing yards?": lane 6 part 61), and the 2nd half's winner. The first two are open on the screen; the rest are under its fold, More ways to play (`folded`). Each is a Make a
// game question (make-game.ts makeSpec) with its own id and plain words, so the server builds its spec from the offer, never from one
// the phone sends. Pure: the screen and the server share it; tests/sports-game-asks.test.js.
//
// Not offered: a team's own total ("Giants score more than 23?"). The engine settles a game's total and margin, never one side's score
// (answers.js standingIn); BACKLOG 545 says what it would need.

/** One answer, as its button says it: a team (its id), Yes or No (over or under), a person (the provider's id: `espn:930291`; the
 *  server makes it the game's castaway when it's answered). A person carries what their plate shows: number, headshot, and what
 *  they're projected in this game, or the season's number that made them the leader ("3,112 yds"). */
export interface AskAnswer {
  value: string;
  label: string;
  jersey?: string | null;
  photo?: string | null;
  stat?: string | null;
  projected?: number | null;
}

/** A player as a "most" question offers them (ask-people.ts): the provider's id, their surname, number and headshot, and what they were
 *  picked by: their projected number in this game, or, with nobody projected for it, their season's (`stat`, said). */
export interface AskPerson {
  id: string;
  name: string;
  jersey?: string | null;
  photo?: string | null;
  stat?: string | null;
  projected?: number | null;
  /** Their team's id: one player's question says whose they are (a pair's are away's then home's). */
  team?: string | null;
}

/** One most question as a game has it: the stat, its words ("passing yards") and its two people, away's then home's. `between`: they
 *  aren't both the likeliest for it (someone else may lead the game), so it asks who has more, and is settled between the two alone.
 *  `line` (a half point): no two are close enough to compare, so it's the one projected the most, at his own number. */
export interface MostFacts {
  stat: string;
  words: string;
  people: AskPerson[];
  between?: true;
  line?: number;
}

/** A question the screen offers on one game. */
export interface GameAsk {
  /** Its question's id in its game, and what the couch's game for it is found by: "total", "part.h1", "most.PYDS", "line.PYDS". */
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
  /** The line, for the total (a half point, said as the whole number under it) and one player's number (said as the one over it). */
  line: number | null;
  /** One player's question: who. */
  player?: AskPerson;
  /** For a part: the periods it covers, first to last (the line score's columns the result is read from). */
  periods: [number, number] | null;
  /** A part that runs to the game's end (the 2nd half): overtime's periods count in it too, as the engine's window counts them. */
  toEnd: boolean;
  /** Under the screen's fold, More ways to play (the most questions and the 2nd half); the total and the 1st half are open. */
  folded: boolean;
}

/** What the offers are built from: the game's two teams (away, home), its line's total, who each most question is between. */
export interface AskFacts {
  sides: [{ id: string; name: string }, { id: string; name: string }];
  /** The game's line's total points, when the book has one. */
  total?: number | null;
  /** The line's read is still coming: the total waits for it rather than ask the sport's points a game (a quick tap would make the
   *  couch's game on that: the NBA live test's "More than 214" against ESPN's 225.5). */
  lineComing?: boolean;
  /** Who each most question is between (ask-people.ts: the matchup read's `most`), one question a stat, in this order. */
  most?: MostFacts[] | null;
}

/** The leaders' categories a "most" question asks about (the matchup read's, football's three), as the sport's stat and its words. */
export const LEADER_STATS: { key: LeaderRow["key"]; stat: YardStat; words: string }[] = [
  { key: "passing", stat: "PYDS", words: "passing yards" },
  { key: "rushing", stat: "RYDS", words: "rushing yards" },
  { key: "receiving", stat: "RECYDS", words: "receiving yards" },
];

/** Whether a league's games ask them: a sport that keeps those stats (football's). */
export function asksMost(league: string): boolean {
  const sport = sportOf(league);
  return sport instanceof TeamSport && LEADER_STATS.some((c) => !!sport.stat(c.stat));
}

/** The question ids this module makes: a game whose one question has one is a question on one game. */
export const ASK_ID = /^(total|part\.[a-z0-9]{1,8}|(most|line)\.[A-Z0-9_]{1,16})$/;

/** The stat a player question is about ("most.PYDS", "line.PYDS": passing yards), its leaders' category with its words; undefined for
 *  any other question. */
export const leaderOfAsk = (id: string) => LEADER_STATS.find((c) => id === `most.${c.stat}` || id === `line.${c.stat}`);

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
    // One question, one name (lane 6 part 63): the matchup asked "Who scores more in the 1st half?" of what every list called this.
    ask: `Who wins ${part.the}?`,
    name: `Who wins ${part.the}?`,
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
  // Who has the most of each leaders' category, one player a team (a choice, never one name), or who has more between two closer ones.
  for (const m of f.most ?? []) {
    // One player at his own projection, where no two are close enough to compare: a line of his, answered in its whole numbers.
    if (m.line !== undefined && m.people.length === 1 && /^[A-Z0-9_]{1,16}$/.test(m.stat) && sport.stat(m.stat) && !out.some((o) => o.id === `line.${m.stat}`)) {
      const who = m.people[0];
      const ask = `${who.name} gets ${totalSaid("over", m.line, "reach")} ${m.words}?`;
      out.push({
        id: `line.${m.stat}`,
        ask,
        // Short enough to stay whole beside the matchup and its week (60 letters: start-game.ts gameName).
        name: `${who.name} ${Math.ceil(m.line)}+ ${m.words}`,
        shape: "yesNo",
        answers: ["over", "under"].map((v) => ({ value: v, label: totalSaid(v, m.line!, "reach") })),
        make: { kind: "ou", stat: m.stat, line: m.line, of: who.id, ofName: who.name, part: null, words: whole },
        line: m.line,
        player: who,
        periods: null,
        toEnd: false,
        folded: true,
      });
      continue;
    }
    if (m.people.length < 2 || !/^[A-Z0-9_]{1,16}$/.test(m.stat) || !sport.stat(m.stat) || out.some((o) => o.id === `most.${m.stat}`)) continue;
    const ask = m.between ? `Who has more ${m.words}?` : `Most ${m.words}?`;
    out.push({
      id: `most.${m.stat}`,
      ask,
      name: ask,
      shape: "person",
      answers: m.people.map((p) => ({ value: p.id, label: p.name, jersey: p.jersey ?? null, photo: p.photo ?? null, stat: p.stat ?? null, ...(p.projected != null ? { projected: p.projected } : {}) })),
      make: { kind: "most", stat: m.stat, part: null, words: whole, ...(m.between ? { between: m.people.map((p) => p.id) } : {}) },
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

/** Who can answer a question between the players it names ("Who has more rushing yards?": a list in settle.of), as castaway ids, from the
 *  two its game keeps (settings.askPeople, each with their castaway: asks.ts); null for any other question, or none kept: anyone. */
export function askCast(settings: unknown, q: { settle?: unknown }): Set<string> | null {
  if (!Array.isArray((q.settle as { of?: unknown } | null | undefined)?.of)) return null;
  const kept = (settings as { askPeople?: unknown } | null | undefined)?.askPeople;
  const ids = (Array.isArray(kept) ? kept : []).flatMap((p: { castaway?: unknown } | null) => (typeof p?.castaway === "string" ? [p.castaway] : []));
  return ids.length ? new Set(ids) : null;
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
