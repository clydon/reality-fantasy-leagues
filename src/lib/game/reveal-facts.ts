import type { Castaway, LeagueState } from "./types";
import StateLogic from "./state-logic.js";
import { calledOf } from "./cast-name.js";
import { telling, toldItems, type RevealPart, type RevealSheet, type RevealTable } from "./episode-view";
import { momentNamer, nightSays } from "./moment-names";
import { nothingYet } from "./glance";
import { finishOf, placeOf, publicMediaSrc } from "./selectors";
import { teamEpisodeBreakdown, wholeTeamScores, type TeamEpisodeLine } from "./team-episode-breakdown";

// What everybody did in one game on one episode, for its card in the reveal (docs/design-round/reveal-and-bets-spec.md; the user's yes, 2027-01-01): facts, and none of the card's words
// (reveal-cards.ts has those). **Nothing of an episode somebody hasn't watched is ever in it**: who they had, what they said and what they put on it are left out here, where it's made, and their
// total is the one they'd see themselves. Somebody can copy an answer that's still open, and nobody wants to be told their night before they've had it.

/** Which picture tells it, by what there is to show. */
export type FactKind = "stack" | "bets" | "rank" | "grid" | "weeks" | "bingo";
/** One of theirs, and what it came to. `why`: each thing they did, with its points. */
export interface FactScore {
  id: string;
  points: number;
  why: { label: string; points: number }[];
  /** On the bench, or the ones that didn't count: what they'd have made. */
  bench?: true;
  /** Counted more than once ("×2"). */
  times?: number;
  /** A place a whole group fills: its name, for its people (`id` is the first of them). */
  group?: string;
  /** What it says of it when it's opened, where no moment does (a price's move). */
  note?: string;
  /** They went home, and this was paid for them: it's there to spend again (a game you pay for people in, while there's an episode left). */
  back?: number;
}
/** An answer to one question: somebody, or a word. */
export interface FactSaid {
  ask: string;
  /** In `cast`, or the answer itself ("yes", "3"). Two or more: one answer that names them all. */
  ids: string[];
  right: boolean | null;
  /** What it came to, and what was put on it where there was something to put. */
  net: number;
  stake?: number;
  /** How high they had them, of `of`. */
  at?: number;
  /** A bet on several at once: the questions it's on. */
  on?: string[];
  /** They left this one, and it was filled in for them: it counts, and it's never called theirs. */
  left?: true;
}
/** One episode's pick: who, and whether it came good. */
export interface FactWeek {
  episode: number;
  ids: string[];
  stayed: boolean | null;
  points?: number[];
  guessed?: true;
}
export interface FactPerson {
  id: string;
  /** Whose face: their account, or their seat where nobody's on it. */
  face: string;
  name: string;
  you?: true;
  bot?: true;
  /** What they have after it and had before, in the game's own number; and their place, among the ones who've watched it (0: nobody has one). */
  total: number;
  before: number;
  place: number;
  was: number;
  /** What's said in place of the number ("2–0–2"). */
  said?: string;
  /** Hasn't watched this episode: how far they've got (null: that's not for telling). Nothing else of theirs is here. */
  late?: { upTo: number | null };
  /** The lowest went out, and this was them: after which episode. */
  cut?: number;
  /** Their night, in points. */
  night?: number;
  scored?: FactScore[];
  /** What their night had besides (a prediction, a bonus). */
  more?: { label: string; points: number }[];
  answers?: FactSaid[];
  weeks?: (FactWeek | null)[];
  /** How many in a row they're on, and how many they've still to use. */
  run?: number;
  left?: number;
  lives?: { to: number; of: number };
  /** Their card of nine: what came up, the squares of its lines that count, and (yours) what each says. */
  bingo?: { on: number[]; line: number[]; words?: string[] };
  /** Their people. */
  team?: string[];
  /** Everybody they had was gone before it began, and nobody comes in. */
  spent?: true;
  /** They left it, and this is the guess put in for them. */
  guessed?: true;
}
export interface FactAsk {
  id: string;
  ask: string;
  /** What was right: in `cast`, or words. Null: still to settle; `off`: it didn't count. */
  was: string[] | null;
  off?: true;
  /** A bet on other bets. */
  ticket?: true;
  /** Asked once, for the season: how many it names. */
  once?: number;
  /** It's about staying in (who wins, who makes the final three): one of yours going home is news. */
  lasts?: true;
  /** It can still be changed: only your own answer is here. */
  open?: true;
  /** One of a pair to outlast the other: paid as soon as one of them goes. */
  pair?: true;
  /** An order of going: whoever went tonight was the nth. */
  nth?: number;
}
export interface RevealFacts {
  leagueId: string;
  name: string;
  kind: FactKind;
  episode: number;
  /** Only who left is known yet: its points are still to come. */
  soFar?: true;
  unit: "points" | "bank" | "lines" | "calls" | "streak" | "episodes" | "worth" | "none";
  /** Where one pick an episode scores what they do: who did best that episode, whoever had them. */
  best?: { ids: string[]; points: number };
  /** The sooner yours go, the more they score. */
  reverse?: true;
  /** The couch in teams: each one's, its people and what it has. */
  teams?: { name: string; you: boolean; ids: string[]; mean: boolean; before: number; after: number; place: number; was: number }[];
  /** Everybody it names, and the episode each went home in, as far as you've seen. */
  cast: Record<string, { name: string; photo: string | null; out?: number; /** Where a finalist finished. */ place?: number }>;
  people: FactPerson[];
  asks?: FactAsk[];
  /** Played with an award show's films, which were dealt: nobody guessed, so nothing of theirs is "right". */
  films?: true;
  /** What a list is out of; what everybody has free to bet with an episode. */
  of?: number;
  free?: number;
  /** Everybody together: the hearts before and after. */
  hearts?: { from: number; to: number; of: number; result: "won" | "lost" | null };
  /** An episode's own winner (player ids). */
  won?: string[];
  /** Your full lines on a card that wait on somebody else to say it happened. */
  waits?: number;
  /** The night's news in the game's own words, where the card's picture can't say it. */
  news?: string;
  /** Who won the season in this episode. Nobody in it "went home" by winning, and who stayed is them. */
  crown?: string[];
  /** It asks who goes home, stays or lasts; the finale's crowned somebody. */
  lasts?: true;
}

/** What a game of questions was asked that episode, and by everybody: from the sheet as you've now seen it (server/answers.ts revealAnswers). */
export interface AskedNight {
  asks: FactAsk[];
  by: Record<string, FactSaid[]>;
  guessed: string[];
  /** One list of everybody, the surest first: a place on it each, not a tick. */
  ranked?: number;
  /** Something was put on every one of them. */
  staked?: true;
  cast: RevealFacts["cast"];
  /** What the free chips covered of each one's losing bets. */
  covered: Record<string, number>;
}

const round = (x: number) => Math.round(x * 10) / 10;

/** Everybody's seat that hasn't watched episode `n`, and how far it's got: `marks` is how far each has (own-pace-seats.ts paceMarks). Where they couldn't be read, everybody else is taken for one. */
export function lateSeats(full: LeagueState, me: string, n: number, marks: ReadonlyMap<string, number> | null): Map<string, number | null> {
  const out = new Map<string, number | null>();
  for (const p of full.players) {
    if (p.id === me || p.automated || p.ghost) continue;
    const lj = StateLogic.GhostLogic.lateJoinOf(full, p.id);
    const own = lj?.catchingUp && Number.isInteger(lj.seenThrough) ? (lj.seenThrough as number) : Number.POSITIVE_INFINITY;
    const mark = marks ? Math.min(marks.get(p.id) ?? Number.POSITIVE_INFINITY, own) : own === Number.POSITIVE_INFINITY ? null : own;
    if (mark === null || mark < n) out.set(p.id, mark);
  }
  return out;
}

export function factsIn(o: {
  full: LeagueState;
  me: string;
  n: number;
  part: RevealPart;
  sheet?: RevealSheet;
  /** Who hasn't watched it (lateSeats), and whether how far they've got is for telling. What they have there is the table's (episode-view.ts revealIn). */
  late: ReadonlyMap<string, number | null>;
  tells: (playerId: string) => boolean;
  /** A game in stages is told by its stage, and counted by the whole. */
  table?: RevealTable;
}): RevealFacts | null {
  const { full, me, n, part, late } = o;
  if (part.ended) return null;
  const view = StateLogic.GhostLogic.viewFor(full, me, n);
  const ep = view.episodes.find((e) => e.number === n);
  if (!ep || !StateLogic.inPlay(view, n)) return null;
  // (It was over before tonight: the last heart's gone, one's left, a race is won.)
  const last = StateLogic.lastEpisode(view);
  if (last !== null && last < n) return null;
  const pieces = StateLogic.piecesOf(view);
  const g = StateLogic.gameOf(view) as { ask?: { films?: string }[]; get?: { repeat?: string }; score?: { by?: string; bank?: { start?: number; bonus?: number } }; rank?: { by?: string } };
  const table = o.table ?? part.table;
  const here = new Set(table.rows.filter((r) => !late.has(r.playerId)).map((r) => r.playerId));
  const byWeeks = !!table.rows[0]?.weeks;
  const exit = StateLogic.StintLogic.at(view);
  const goneAt = (c: Castaway) => (c.status === "eliminated" ? (exit.exit(c, n)?.episode ?? null) : null);
  const cast: RevealFacts["cast"] = {};
  const face = (c: Castaway | undefined | null, id = c?.id ?? "") => {
    if (c && !cast[id]) {
      const out = goneAt(c), place = finishOf(view, c) ? placeOf(view, c) : null;
      cast[id] = { name: calledOf(c), photo: publicMediaSrc(c.photoUrl), ...(out !== null ? { out } : {}), ...(place ? { place } : {}) };
    }
    return id;
  };
  const byId = (id: string) => view.castaways.find((c) => c.id === id);
  const named = (id: string) => face(byId(id), id);

  // (Everybody level on a bank that isn't the one they started with has been counted. And nobody had a place before anything was: the first episode moves nobody up or down.)
  const start = g.score?.bank?.start;
  const level = (k: "before" | "after") => {
    const rows = table.rows.filter((r) => here.has(r.playerId)).map((r) => ({ place: r[k].place, value: byWeeks ? (r.weeks?.[k] ?? 0) : r[k].total, lives: r.lives?.[k] ?? null }));
    return nothingYet(rows, typeof start === "number") && (typeof start !== "number" || rows[0].value === start);
  };
  const yet = level("after"), first = level("before");
  const among = (r: RevealTable["rows"][number], k: "before" | "after") => 1 + table.rows.filter((x) => here.has(x.playerId) && x[k].place < r[k].place).length;
  const people: FactPerson[] = table.rows.map((r) => {
    const seat = view.players.find((p) => p.id === r.playerId);
    const isLate = late.has(r.playerId);
    const at = late.get(r.playerId) ?? null;
    return {
      id: r.playerId,
      face: r.userId ?? r.playerId,
      name: r.name,
      ...(r.you ? { you: true as const } : {}),
      ...(seat?.automated ? { bot: true as const } : {}),
      total: byWeeks ? (r.weeks?.after ?? 0) : r.after.total,
      before: byWeeks ? (r.weeks?.before ?? 0) : r.before.total,
      place: isLate || yet || pieces.hasCoop ? 0 : among(r, "after"),
      was: isLate || yet || first || pieces.hasCoop ? 0 : among(r, "before"),
      ...(r.record ? { said: r.record } : {}),
      ...(isLate ? { late: { upTo: at !== null && o.tells(r.playerId) ? at : null } } : { night: round(r.after.total - r.before.total), ...(r.lives ? { lives: { to: r.lives.after, of: r.lives.of } } : {}) }),
    };
  });
  // (Whoever's cut tonight goes by what everybody made, so it waits for everybody.)
  const cuts = StateLogic.KnockoutLogic.on(view) ? (StateLogic.KnockoutLogic.outs(view) as Map<string, number>) : null;
  for (const p of people) { const at = p.late ? undefined : cuts?.get(p.id); if (at !== undefined && (at < n || !late.size)) p.cut = at; }
  const each = (f: (p: FactPerson) => Partial<FactPerson>) => people.forEach((p) => !p.late && Object.assign(p, f(p)));
  const base = { leagueId: part.leagueId, name: part.name ?? table.gameName, episode: n, people, cast, ...(part.stage === "early" ? { soFar: true as const } : {}), ...(table.won?.length ? { won: table.won.filter((id) => here.has(id)) } : {}) };
  const unit: RevealFacts["unit"] = byWeeks ? "episodes" : table.unit === "lines" || table.unit === "calls" || table.unit === "bank" || table.unit === "worth" ? table.unit : "points";
  const teams = table.teams && !late.size ? table.teams.map((t) => ({ name: t.name, you: !!t.you, ids: t.members.map((m) => m.id), mean: !!t.mean, before: t.before.total, after: t.after.total, place: t.after.place, was: t.before.place })) : null;
  const crown = view.castaways.filter((c) => StateLogic.isWinnerExit(view, c.exitMethod) && goneAt(c) === n).map((c) => face(c));
  const as = (kind: FactKind, more: Partial<RevealFacts> = {}): RevealFacts => ({ ...base, unit, kind, ...(teams ? { teams } : {}), ...(crown.length ? { crown } : {}), ...more });

  // Everybody together: a row of what each of them said, and the hearts.
  const coop = part.game?.coop;
  if (pieces.hasCoop) {
    if (!coop?.people) return as("stack", { unit: "none" });
    const night = o.sheet?.now?.walk?.coop?.nights?.find((x) => x.episode === n);
    const said = new Map((night?.answers ?? []).map((a) => [a.seat, a]));
    each((p) => {
      const a = said.get(p.id);
      const ids = a ? (Array.isArray(a.answer) ? a.answer : [a.answer]).map(String) : [];
      ids.forEach(named);
      return a ? { answers: [{ ask: "night", ids, right: a.right === true, net: 0 }], ...(a.guessed ? { guessed: true as const } : {}) } : {};
    });
    const ended = o.sheet?.now?.walk?.coop?.result ?? null;
    return as("grid", { unit: "none", asks: [{ id: "night", ask: coop.ask ?? "", was: outsAt(view, n).map((c) => face(c)) }], hearts: { from: coop.from, to: coop.to, of: coop.of, result: ended === "won" || ended === "lost" ? ended : null } });
  }

  if (pieces.hasBingo) {
    each((p) => {
      const c = o.sheet?.now?.cards?.[p.id]?.find((x) => x.episode === n);
      return c ? { bingo: { on: c.ticked, line: c.counted, ...(p.you && o.sheet?.card ? { words: o.sheet.card.words } : {}) } } : p.you && o.sheet?.card ? { bingo: { on: [], line: [], words: o.sheet.card.words } } : {};
    });
    return as("bingo", o.sheet?.card?.waits ? { waits: o.sheet.card.waits } : {});
  }

  // What was asked, and what everybody said to it.
  const asked = o.sheet?.asked ?? null;
  const sheetGame = (pieces.hasQuestions || pieces.hasCalls) && !pieces.hasRoster && !pieces.hasActiveRoster && !pieces.hasWeeklyPicks;
  if (sheetGame && asked) {
    Object.assign(cast, asked.cast);
    each((p) => ({ answers: asked.by[p.id] ?? [], ...(asked.covered[p.id] ? { more: [{ label: "Free chips", points: asked.covered[p.id] }] } : {}), ...(asked.guessed.includes(p.id) ? { guessed: true as const } : {}) }));
    const bank = typeof g.score?.bank?.start === "number";
    if (bank || asked.staked) return as("bets", { asks: asked.asks, free: g.score?.bank?.bonus ?? 0 });
    return as(asked.ranked ? "rank" : "grid", { asks: asked.asks, ...(g.ask?.[0]?.films ? { films: true as const } : {}), ...(asked.ranked ? { of: asked.ranked } : {}) });
  }

  if (pieces.hasWeeklyPicks) {
    const scores = g.score?.by === "moments";
    const never = !!StateLogic.PickEmLogic.parts(view)?.never;
    const from = StateLogic.startEpisode(view) ?? 1;
    const nights = view.episodes.filter((e) => e.number >= from && e.number <= n && StateLogic.inPlay(view, e.number)).sort((a, b) => a.number - b.number);
    const pickOn = (e: (typeof nights)[number], id: string) => StateLogic.pickEmPickFor(view, e.id, id) as { castawayId: string; more?: string[]; guessed?: true } | null;
    const worth = (e: (typeof nights)[number], id: string) => StateLogic.ActiveRosterLogic.episodeScore(view, e, id) as { total: number; lines: { castawayId: string; points: number }[] } | null;
    // (Anybody, every time: one night's pick, and nothing to see in the ones before it.)
    if (scores && !never && g.get?.repeat === "any") {
      const nameOf = momentNamer(view), says = nightSays(view), tells = telling(view);
      const evs = StateLogic.ActiveRosterLogic.episodeEvents(view, ep) as { castawayId: string; type: string; units?: number }[];
      each((p) => {
        const pick = pickOn(ep, p.id), made = worth(ep, p.id);
        const times = StateLogic.ActiveRosterLogic.timesFor(view, n) as number;
        return {
          scored: [pick?.castawayId, ...(pick?.more ?? [])].filter((x): x is string => !!x && !!byId(x)).map((id) => {
            const mine = evs.filter((e) => e.castawayId === id), words = says(mine);
            const items = mine.flatMap((e, i) => (words[i] === null ? [] : [{ type: e.type, label: words[i] || nameOf(e.type), points: StateLogic.ActiveRosterLogic.eventPoints(view, e, n) as number }]));
            return { id: named(id), points: made?.lines.find((l) => l.castawayId === id)?.points ?? 0, why: toldItems(items, (t) => tells(byId(id)!, t)).filter((x) => x.points), ...(times !== 1 ? { times } : {}) };
          }),
          ...(pick?.guessed ? { guessed: true as const } : {}),
        };
      });
      return as("stack");
    }
    each((p) => {
      const h = StateLogic.pickEmHistory(view, p.id) as { rows: { episode: number; castawayId: string | null; correct: boolean | null; guessed?: true; second?: { castawayId: string; correct: boolean | null } | null }[]; currentStreak?: number };
      const weeks = nights.map((e): FactWeek | null => {
        if (scores) {
          const pick = pickOn(e, p.id);
          const ids = [pick?.castawayId, ...(pick?.more ?? [])].filter((x): x is string => !!x);
          const made = ids.length ? worth(e, p.id) : null;
          return ids.length ? { episode: e.number, ids: ids.map(named), stayed: null, points: ids.map((id) => made?.lines.find((l) => l.castawayId === id)?.points ?? 0), ...(pick?.guessed ? { guessed: true as const } : {}) } : null;
        }
        const r = h.rows.find((x) => x.episode === e.number);
        if (!r?.castawayId) return null;
        return { episode: e.number, ids: [r.castawayId, ...(r.second ? [r.second.castawayId] : [])].map(named), stayed: r.correct === null ? null : r.correct && (r.second?.correct ?? true), ...(r.guessed ? { guessed: true as const } : {}) };
      });
      const used = new Set(weeks.flatMap((w) => w?.ids ?? [])), next = view.episodes.find((e) => e.number === n + 1);
      return {
        weeks,
        run: h.currentStreak ?? 0,
        ...(weeks.at(-1)?.guessed ? { guessed: true as const } : {}),
        // (As its own page counts them for the next one.)
        ...(never || scores ? { left: next ? StateLogic.pickEmEligibility(view, next.id, p.id).available.length : view.castaways.filter((c) => c.status !== "eliminated" && !used.has(c.id)).length } : {}),
      };
    });
    // (Whoever had it, picked by anybody or not.)
    const nightOf = new Map<string, number>();
    if (scores) for (const e of StateLogic.ActiveRosterLogic.episodeEvents(view, ep) as { castawayId: string; type: string }[]) nightOf.set(e.castawayId, (nightOf.get(e.castawayId) ?? 0) + StateLogic.ActiveRosterLogic.eventPoints(view, e, n));
    const top = Math.max(0, ...nightOf.values()), best = top > 0 ? [...nightOf].filter(([, x]) => x === top).map(([id]) => named(id)) : [];
    return as("weeks", { ...(scores ? { best: { ids: best, points: round(top) } } : {}), asks: [{ id: "night", ask: scores ? "" : "Who stays?", was: outsAt(view, n).map((c) => face(c)) }], ...(scores ? {} : { lasts: true as const, unit: g.rank?.by === "standing" ? ("points" as const) : ("streak" as const) }) });
  }

  const moments = pieces.hasActiveRoster || pieces.hasBestBall || wholeTeamScores(pieces);
  if (moments) {
    const tells = telling(view);
    // A market's night is what everybody's people went up and down by, and what trading cost.
    const prices = table.unit === "worth" ? [Math.max(0, n - 1), n].map((k) => StateLogic.PriceLogic.prices(StateLogic.GhostLogic.viewFor(full, me, k)) as Map<string, number>) : null;
    const pays = StateLogic.PaidLogic.on(view) && !StateLogic.gameOver(view);
    each((p) => {
      if (p.cut !== undefined && p.cut < n) return {};
      const back = pays ? new Map((StateLogic.PaidLogic.seat(view, p.id, n)?.gone ?? []).map((h) => [h.id, h.paid] as const)) : null;
      const b = teamEpisodeBreakdown(view, ep.id, p.id);
      if (prices) {
        const scored = [...b.started, ...b.benched].map(({ c }): FactScore => { const [was, now] = prices.map((x) => x.get(c.id) ?? 0); return { id: face(c), points: round(now - was), why: [], note: now === was ? `Still $${now}` : `$${was} to $${now}` }; });
        const rest = round((p.night ?? 0) - scored.reduce((t, x) => t + x.points, 0));
        return { scored, ...(rest ? { more: [{ label: "Trades", points: rest }] } : {}) };
      }
      const times = (c: Castaway) => (b.captain === c.id ? b.captainTimes * b.times : b.times);
      const line = (l: TeamEpisodeLine, bench = false): FactScore => ({ id: face(l.c), points: l.points, why: toldItems(l.items, (t) => tells(l.c, t)).filter((x) => x.points), ...(bench ? { bench: true as const } : {}), ...(!bench && times(l.c) !== 1 ? { times: times(l.c) } : {}), ...(!bench && back?.has(l.c.id) ? { back: back.get(l.c.id)! } : {}) });
      const groups = b.slots.filter((s) => s.members.length).map((s): FactScore => ({ id: face(s.members[0]), points: s.points, why: [], ...(s.group ? { group: s.group } : {}) }));
      const scored = [...b.started.map((l) => line(l)), ...groups];
      const rest = round((p.night ?? 0) - scored.reduce((t, x) => t + x.points, 0) - b.predictions);
      const more = [...(b.predictions ? [{ label: "Predictions", points: round(b.predictions) }] : []), ...(rest && !byWeeks && !p.said ? [{ label: "Everything else", points: rest }] : [])];
      const bench = b.benched.filter((l) => l.c.status !== "eliminated" || (goneAt(l.c) ?? n) >= n).map((l) => line(l, true));
      const theirs = view.castaways.filter((c) => c.ownerIds.includes(p.id));
      const spent = !scored.length && theirs.length > 0 && theirs.every((c) => c.status === "eliminated" && (goneAt(c) ?? n) < n);
      return { scored: [...scored, ...bench], ...(more.length ? { more } : {}), ...(spent ? { spent: true as const } : {}) };
    });
    return as("stack", {});
  }

  if (pieces.hasRoster) {
    each((p) => ({ team: view.castaways.filter((c) => c.ownerIds.includes(p.id)).map((c) => face(c)) }));
    return as("grid", { lasts: true, ...((g.score as { reverse?: boolean } | undefined)?.reverse ? { reverse: true as const } : {}), asks: [{ id: "night", ask: "", was: outsAt(view, n).map((c) => face(c)) }] });
  }
  // Nothing of it to picture but what everybody made.
  return as("stack", part.night?.head ? { news: part.night.head } : {});
}

/** Who went home in it. */
function outsAt(view: LeagueState, n: number): Castaway[] {
  const at = StateLogic.StintLogic.at(view);
  return view.castaways.filter((c) => c.status === "eliminated" && at.exit(c, n)?.episode === n && !StateLogic.isWinnerExit(view, c.exitMethod));
}
