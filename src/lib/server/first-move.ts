import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { calledOf } from "@/lib/game/cast-name.js";
import { isSee } from "@/lib/game/game-spec/index.js";
import { answerQuestions } from "./answers";
import type { SessionUser } from "./auth-helpers";
import { plainChange } from "./change-log";
import { HttpError, pool, withLeagueLock } from "./db";
import { lockBlindFor, startDraft } from "./draft";
import { catchingUpMark } from "./late-join";
import { lateMark } from "./own-pace-seats";
import { personName } from "./person-name";
import { saidAhead } from "./story";

// A game's first move, made with it (docs/design-round/first-card-shape.md: "a move is the start"). Start a game's POST carries it as
// `first`, and it's checked and written by the same rules as the move made on the game's own page; refused, the game isn't kept
// (start-spec.ts), so nobody is left with a game whose move didn't take.
//
//   { people: ["Fraser"] }                 a pick for the first episode; or a whole team anybody can share, whose first ones start
//   { answers: { winner: "Fraser" } }      a game of questions: what's answered of its first ones
//   { answers: { see: { "Does Snape lie?": "yes" } } }   an episode's questions, by their words: they've no ids till the game's made
//
// The people are named as the season names them (season_cast.name): the league's own ids don't exist until it's made.

export interface FirstMove {
  people?: string[];
  answers?: Record<string, unknown>;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** `first` as a start sent it, or null for none. */
export function firstMoveOf(v: unknown): FirstMove | null {
  if (v === undefined || v === null) return null;
  if (!isObj(v)) throw new HttpError(400, "first: { people } or { answers }");
  const people = Array.isArray(v.people) && v.people.length && v.people.length <= 20 && v.people.every((x) => typeof x === "string") ? (v.people as string[]) : null;
  const answers = isObj(v.answers) && Object.keys(v.answers).length ? v.answers : null;
  if (!people === !answers) throw new HttpError(400, "first: { people } or { answers }");
  return people ? { people } : { answers: answers! };
}

/** The game's own people for the season's names, in the order given. */
function idsOf(s: LeagueState, people: string[]): string[] {
  return people.map((name) => {
    const c = s.castaways.find((x) => x.name === name) ?? s.castaways.find((x) => calledOf(x) === name);
    if (!c) throw new HttpError(409, `${name} isn't in this game`);
    return c.id;
  });
}

/** A write to a seat's move for an episode, on the copy of the game that seat plays (its own episode, at your own pace) or the game itself. */
async function asSeat(leagueId: string, s: LeagueState, playerId: string, epId: string, write: (v: LeagueState) => string | null) {
  const caught = await catchingUpMark(leagueId, s, playerId);
  const late = caught === null ? await lateMark(leagueId, s, playerId, epId) : null;
  const mark = caught ?? late;
  const problem = mark === null ? write(s) : StateLogic.GhostLogic.applyAs(s, playerId, mark, epId, write, { late: late !== null });
  if (problem) throw new HttpError(409, problem);
}

/** A team just picked, or brought by somebody who came in late (`ids`: as it was picked; theirs as the game has it, when not said): whoever was picked first starts the episode that seat is on
 *  (a full lineup always, the user's 2026-12-20; and so a captain: BACKLOG 1186), as one picked with the game does.
 *  Nothing in a game nobody sets a lineup in, nor for an episode they've started watching: its lineup closed as they did. */
export async function firstOnesStart(leagueId: string, playerId: string, ids?: string[]): Promise<void> {
  await withLeagueLock(leagueId, async (s) => {
    const team = ids ?? StateLogic.PickOrder.drafted(s, playerId);
    const slots = StateLogic.piecesOf(s).hasActiveRoster ? StateLogic.ActiveRosterLogic.activeSlots(s) : 0;
    const mark = slots ? await catchingUpMark(leagueId, s, playerId) : null;
    const at = mark !== null ? mark + 1 : (StateLogic.GhostLogic.startFor(s, playerId) ?? StateLogic.startEpisode(s));
    const ep = slots ? s.episodes.find((e) => e.number === at) : null;
    if (!ep || !team.length) return;
    await asSeat(leagueId, s, playerId, ep.id, (v) => {
      const lineup = team.slice(0, StateLogic.ActiveRosterLogic.activeSlots(v, ep.number));
      const problem = StateLogic.ActiveRosterLogic.validateLineup(v, ep.id, playerId, lineup);
      if (!problem) StateLogic.setActiveRosterLineup(v, ep.id, playerId, lineup);
      return problem;
    }).catch((e) => {
      // (Closed to them: the team's theirs all the same.)
      if (!(e instanceof HttpError)) throw e;
    });
  });
}

/** The maker's first move in the game they've just made. */
export async function makeFirstMove(user: SessionUser, seasonId: string, leagueId: string, playerId: string, first: FirstMove): Promise<void> {
  const G = StateLogic.GhostLogic;
  const actor = { user, membership: { role: "commissioner" as const, playerId } };
  if (first.answers) {
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId]);
    const s = rows[0].state as LeagueState;
    const asks = new Map(StateLogic.AnswerLogic.questions(s).map((q) => [q.id, q]));
    // A question about someone is answered with the game's own id for them.
    const id = (x: unknown) => (typeof x === "string" ? idsOf(s, [x])[0] : x);
    const answers = Object.fromEntries(Object.entries(first.answers).map(([k, v]) => [k, asks.get(k)?.answer === "person" ? (Array.isArray(v) ? v.map(id) : id(v)) : v]));
    // One of a story's, answered before there was a game: that one, as this game asks it. Where it asks others by now there's no answer of theirs, and the game stands.
    for (const k of Object.keys(answers)) {
      const q = asks.get(k);
      // (Somebody by name, where they're in teams to start with and it's asked of those: the page asks that.)
      if (q?.when && !StateLogic.AnswerLogic.opensAt(s, q, StateLogic.startEpisode(s) ?? 1)) delete answers[k];
      if (!q || !isSee(q)) continue;
      const said = await saidAhead(seasonId, leagueId, s, answers[k]);
      if (Object.keys(said).length) answers[k] = said;
      else delete answers[k];
    }
    if (Object.keys(answers).length) await answerQuestions(user, seasonId, leagueId, { answers });
    return;
  }
  const people = first.people!;
  let kind: "pick" | "own" | "blind" = "pick";
  let ids: string[] = [];
  let starters = 0;
  let epId = "";
  await withLeagueLock(
    leagueId,
    async (s) => {
      ids = idsOf(s, people);
      const start = StateLogic.startEpisode(s) ?? 1;
      epId = StateLogic.ensureEpisodeNumber(s, start, false).id;
      const pieces = StateLogic.piecesOf(s);
      starters = pieces.hasActiveRoster ? StateLogic.ActiveRosterLogic.activeSlots(s) : 0;
      if (StateLogic.gameOf(s).get.by === "pick") {
        await asSeat(leagueId, s, playerId, epId, (v) => {
          const el = StateLogic.pickEmEligibility(v, epId, playerId);
          if (ids.some((id) => !el.available.includes(id))) return "Pick someone still in as far as you've watched";
          StateLogic.setPickEmPick(v, epId, playerId, ids[0], ids.length > 1 ? { picks: ids } : undefined);
          return null;
        });
        return;
      }
      if (G.ownTeams(s)) {
        kind = "own";
        const problem = G.pickTeam(s, playerId, ids);
        if (problem) throw new HttpError(409, problem);
        return;
      }
      if (!StateLogic.BlindDraftLogic.on(s)) throw new HttpError(409, "This game's teams are picked together: start it, then draft");
      kind = "blind";
    },
    // As the moves' own routes log them: a team is a line in Recent changes, your own pick or lineup isn't.
    () => (kind === "own" ? plainChange(user.id, "team", `${personName(user)} picked their team`) : null)
  );
  if ((kind as string) === "blind") {
    // Picked in private before the first episode airs: the draft opens and theirs is in, in one go.
    const s = await startDraft(actor, leagueId);
    if (!StateLogic.BlindDraftLogic.hasLocked(s, playerId)) await lockBlindFor(actor, leagueId, playerId, ids);
  }
  // Whoever was picked first starts (a full lineup always, the user's 2026-12-20).
  if ((kind as string) !== "pick" && starters > 0) {
    await withLeagueLock(leagueId, (s) =>
      asSeat(leagueId, s, playerId, epId, (v) => {
        const lineup = ids.slice(0, starters);
        const problem = StateLogic.ActiveRosterLogic.validateLineup(v, epId, playerId, lineup);
        if (!problem) StateLogic.setActiveRosterLineup(v, epId, playerId, lineup);
        return problem;
      })
    );
  }
}
