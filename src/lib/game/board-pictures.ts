import type { BoardFace, BoardPerson, BoardPictures, Spec } from "./game-board";
import { castawayPoints } from "./classic-view";
import { calledOf } from "./cast-name.js";
import { finishOf, publicMediaSrc } from "./selectors";
import StateLogic from "./state-logic.js";
import type { Castaway, LeagueState } from "./types";

// Who a game's settings are drawn with (game-board.ts BoardPictures), worked out from one person's own copy of it: `view` is the game as far as they've watched (GhostLogic.viewFor,
// spanView), so nobody here is struck out, knocked out or crowned that they haven't seen. **What a picture says of somebody is so, or it's nobody:** each of these is there only once the
// game says it, and a blank's drawn in its place till then. Pure: the server hands it the view (src/lib/server/game-board.ts), tests/board-pictures.test.js holds it to the rule.

/** The most of anything that's drawn as a crowd. */
const SOME = 9;

/** Everybody playing: you first, then by their seat, and never in the order they stand. */
export function peopleOf(view: LeagueState, me: string | null, userOf: (playerId: string) => string | null): BoardPerson[] {
  const knocked = StateLogic.KnockoutLogic.on(view) ? StateLogic.KnockoutLogic.outs(view) : null;
  const lives = (StateLogic.gameOf(view) as { score?: { lives?: number } }).score?.lives && StateLogic.piecesOf(view).hasWeeklyPicks ? StateLogic.PickEmLogic.histories(view) : null;
  const seats = view.players
    .filter((p) => !p.disabled)
    .map((p): BoardPerson => ({
      id: p.id,
      userId: p.automated ? null : userOf(p.id),
      name: p.name,
      ...(p.id === me ? { you: true as const } : {}),
      ...(p.automated ? { bot: true as const } : {}),
      ...(knocked?.has(p.id) || lives?.get(p.id)?.out != null ? { out: true as const } : {}),
    }));
  return [...seats.filter((p) => p.you), ...seats.filter((p) => !p.you)];
}

export function picturesOf(view: LeagueState, me: string | null, userOf: (playerId: string) => string | null, o: { /** A sport's players, each on their team's colour. */ sport?: boolean } = {}): BoardPictures {
  const s = StateLogic.gameOf(view) as unknown as Spec;
  const pieces = StateLogic.piecesOf(view);
  const A = StateLogic.ActiveRosterLogic;
  const people = peopleOf(view, me, userOf);
  const colours = new Map((o.sport ? (view.tribes ?? []) : []).map((t) => [t.id, t.color]));
  // Out of it for good, as they've seen: never whoever reached the end.
  const gone = (c: Castaway) => c.status === "eliminated" && finishOf(view, c) === null;
  const face = (c: Castaway): BoardFace => ({ id: c.id, name: o.sport ? c.name : calledOf(c) || c.name, photo: publicMediaSrc(c.photoUrl), ...(o.sport ? { colour: colours.get(c.tribeId ?? "") ?? null } : {}), ...(gone(c) ? { out: true as const } : {}) });
  const byId = new Map(view.castaways.map((c) => [c.id, c]));
  const faceOf = (id: string | null | undefined) => (id && byId.has(id) ? face(byId.get(id)!) : null);
  const ownedBy = (c: Castaway, id: string | null) => !!id && (c.ownerIds ?? []).includes(id);
  const last = (c: Castaway) => view.episodes.find((e) => e.id === c.exitEpisodeId)?.number ?? 0;
  const mine = view.castaways.filter((c) => ownedBy(c, me));
  const ep = StateLogic.currentEpisode(view);

  // Yours: whoever plays first, with a gap where nobody's been put in, then whoever sits; gone ones last.
  const yours = () => {
    const prices = priceOf(view, s, me);
    const said = (c: Castaway | null | undefined, best?: Set<string>) => (c ? { ...face(c), ...(prices.has(c.id) ? { price: prices.get(c.id)! } : {}), ...(best?.has(c.id) ? { best: true as const } : {}) } : null);
    const rest = [...mine.filter((c) => !gone(c)), ...mine.filter(gone)];
    if (!mine.length) return [];
    if (pieces.hasBestBall) {
      const scored = [...view.episodes].filter((e) => StateLogic.episodeHasResults(e) && StateLogic.inPlay(view, e.number)).sort((a, b) => b.number - a.number)[0];
      const best = new Set(scored && me ? A.episodeScore(view, scored, me).lines.filter((l) => l.counted).map((l) => l.castawayId) : []);
      return rest.map((c) => said(c, best));
    }
    const play = A.activeSlots(view);
    // Everybody plays where the team's no bigger than who does: there's nobody to put in.
    if (!pieces.hasActiveRoster || play >= StateLogic.rosterSize(view)) return rest.map((c) => said(c));
    // The next to play, or the last it did once it's over.
    const now = ep && StateLogic.inPlay(view, ep.number) ? ep : [...view.episodes].filter((e) => StateLogic.inPlay(view, e.number)).sort((a, b) => b.number - a.number)[0];
    const line = now && me ? StateLogic.activeRosterLineupFor(view, now.id, me) : [];
    return [...Array.from({ length: now ? A.activeSlots(view, now.number) : play }, (_, i) => said(byId.get(line[i] ?? ""))), ...rest.filter((c) => !line.includes(c.id)).map((c) => said(c))];
  };

  const someIn = view.castaways.filter((c) => c.status !== "eliminated");
  const free = someIn.filter((c) => !ownedBy(c, me));
  const some = (free.length ? free : someIn).filter((c) => !o.sport || !!publicMediaSrc(c.photoUrl));
  const swap = lastSwap(view, me);
  const left = [...mine.filter(gone), ...view.castaways.filter((c) => gone(c) && !ownedBy(c, me))].sort((a, b) => Number(ownedBy(b, me)) - Number(ownedBy(a, me)) || last(b) - last(a))[0];
  const captain = me && ep && A.captainTimes(view) ? A.captainFor(view, ep.id, me) : null;
  // Somebody else's who's gone: the last to go of all who were on another team and never on yours.
  const seats = new Set(people.map((p) => p.id));
  const theirs = view.castaways.filter((c) => gone(c) && !ownedBy(c, me) && (c.ownerIds ?? []).some((x) => seats.has(x))).sort((a, b) => last(b) - last(a))[0];

  return {
    people,
    team: yours(),
    captain: faceOf(captain),
    others: some.slice(0, SOME).map(face),
    gone: swap ? faceOf(swap.gone) : left ? face(left) : null,
    came: swap ? faceOf(swap.came) : null,
    theirs: theirs ? { face: face(theirs), who: (theirs.ownerIds ?? []).find((x) => seats.has(x))! } : null,
    ...(s.score?.by === "survive" ? { picks: picksOf(view, me).map((x) => ({ ...faceOf(x.id)!, right: x.right })) } : {}),
    ...(s.score?.by === "place" ? { places: placesOf(view, mine, face) } : {}),
    sides: sidesOf(view, me),
    order: s.get?.order === "snake" && StateLogic.DraftLogic.isStarted(view) ? ((view as { draftOrder?: string[] }).draftOrder ?? []).filter((id) => people.some((p) => p.id === id)) : null,
    weeks: (StateLogic.WeekLogic.on(view) ? (StateLogic.WeekLogic.run(view)?.weeks ?? []) : []).slice(-4).map((w) => ({ at: w.number, who: w.winners.length === 1 ? w.winners[0] : null })),
    finals: finalsOf(view),
    worth: s.rank?.by === "worth" && me ? Math.round(StateLogic.MarketLogic.worth(view, me)) : null,
  };
}

/** What each of yours costs, in a game with prices: what you paid at an auction, else today's. */
function priceOf(view: LeagueState, s: Spec, me: string | null): Map<string, number> {
  if (!s.get?.budget || !me) return new Map();
  if (s.get.order === "auction") return new Map(((view as { draftLog?: { playerId: string; castawayId: string; price?: number }[] }).draftLog ?? []).flatMap((e) => (e.playerId === me && typeof e.price === "number" ? [[e.castawayId, e.price] as const] : [])));
  return StateLogic.PriceLogic.prices(view) as Map<string, number>;
}

/** Somebody who's gone and whoever came in for them, the last time it happened: yours before anybody's. */
function lastSwap(view: LeagueState, me: string | null): { gone: string; came: string } | null {
  const got = StateLogic.WaiverLogic.periods(view)
    .flatMap((p) => p.run?.results ?? [])
    .filter((r) => r.outcome === "got" && r.castawayId && r.droppedCastawayId && view.castaways.find((c) => c.id === r.droppedCastawayId)?.status === "eliminated")
    .reverse();
  const r = got.find((x) => x.playerId === me) ?? got[0];
  return r ? { gone: r.droppedCastawayId!, came: r.castawayId! } : null;
}

/** Your last three, oldest first: whether each was right. */
function picksOf(view: LeagueState, me: string | null): { id: string; right: boolean }[] {
  if (!me || !StateLogic.piecesOf(view).hasWeeklyPicks) return [];
  return (StateLogic.PickEmLogic.histories(view).get(me)?.rows ?? []).flatMap((r) => (r.castawayId && r.correct !== null ? [{ id: r.castawayId, right: r.correct }] : [])).slice(-3);
}

/** A point for everybody who's gone before them: three of yours, how far each has got; with no team yet, what a place is worth (the winner, the middle, the first to go). */
function placesOf(view: LeagueState, mine: Castaway[], face: (c: Castaway) => BoardFace): NonNullable<BoardPictures["places"]> {
  // (Whoever was gone before it started is nobody anybody's outlasted.)
  const most = Math.max(1, view.castaways.length - StateLogic.EliminationOrderScoringStrategy.baseOf(view));
  const rows = mine.map((c) => ({ face: face(c), points: castawayPoints(view, c) })).sort((a, b) => b.points - a.points);
  if (rows.length) return [rows[0], ...rows.slice(1, -1).slice(0, 1), ...(rows.length > 1 ? [rows[rows.length - 1]] : [])].map((r) => ({ ...r, far: Math.min(1, r.points / most) }));
  const reverse = !!(StateLogic.gameOf(view) as unknown as Spec).score?.reverse;
  return [most, Math.ceil(most / 2), 1].map((points, i) => ({ face: null, points, far: reverse ? [0.04, 0.5, 1][i] : points / most }));
}

/** Who's on each side, once there are sides: yours first. */
function sidesOf(view: LeagueState, me: string | null): string[][] | null {
  const t = StateLogic.TeamLogic.on(view) ? StateLogic.TeamLogic.view(view, me) : null;
  if (!t?.set) return null;
  return [...t.teams].sort((a, b) => Number(b.id === t.yours) - Number(a.id === t.yours)).map((x) => x.members);
}

/** Who plays for it at the end, once that's known: whoever's made the playoffs, then the two in the final. Teams of players aren't anybody by themselves. */
function finalsOf(view: LeagueState): string[] | null {
  if (!StateLogic.MatchupLogic.on(view) || StateLogic.TeamLogic.on(view)) return null;
  const run = StateLogic.MatchupLogic.run(view);
  if (!run?.seeds) return null;
  const final = run.rounds.at(-1);
  const g = final && final.games.length === 1 ? final.games[0] : null;
  return g?.a && g.b ? [g.a, g.b] : run.seeds;
}
