import StateLogic from "@/lib/game/state-logic.js";
import type { GameView } from "@/lib/game/game-view";
import { BOT_FACE, faceSeed } from "@/lib/faces";
import { num, ord } from "@/lib/game/glance";
import { colourOf } from "@/lib/people";
import type { LeagueState } from "@/lib/game/types";
import type { PartyGame } from "@/lib/party";
import { holdingsOf } from "@/lib/sports/holdings";
import { readsAtMoment, viewAtMoment } from "@/lib/sports/moment-read";
import { paths } from "@/new/routes";
import { gameQuestions } from "./answers";
import type { SessionUser } from "./auth-helpers";
import { pool } from "./db";
import { facesNear } from "./own-face";
import { providerIdsOf } from "./sports/asks";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { leagueStates } from "./league-states";
import { gamesHere, viewWithCalls } from "./season-games";
import { countedOf, sheetCounted, sideOf, sideQuestion } from "./sports/matchup-couch";
import { NOT_A_CALL } from "./sports/mine";

// Your own games on the match-up a party's on (docs/PLAN-guests.md, "The couch line"), for somebody signed in there and for nobody else in it: the party's page
// draws them on that phone alone, and its room is never told there are any.
//
// They keep to the party's clock, which can be hours behind the app's: a game played back, or a television that's late. `at` is the last play that phone has
// reached and `over` that it's reached the end. A game the server can count part-way (a team's points: moment-read.ts) is counted there; any other says what you
// picked and no place till it's over there, since a place could only be the end's. In doubt it says less.

/** More than anybody has on one match-up. */
const MOST = 6;
/** A table's top, and you. */
const ROWS = 5;

export async function partyGames(user: SessionUser, league: string, event: string, at: number, over: boolean): Promise<PartyGame[]> {
  const { rows } = await pool.query<{ league_id: string; name: string; season_id: string; episode: number; teams: { id?: unknown; name?: unknown }[] | null; couch: string | null; ended: boolean }>(
    `SELECT l.id AS league_id, l.name, ss.id AS season_id, e.episode, e.teams,
            (SELECT c.name FROM couches c JOIN couch_members cm ON cm.couch_id = c.id AND cm.user_id = $1 WHERE c.id = l.couch_id AND c.deleted_at IS NULL) AS couch,
            EXISTS (SELECT 1 FROM sports_events f WHERE f.league = e.league AND f.event_id = e.event_id AND (f.final OR f.state = 'post')) AS ended
       FROM league_memberships m
       JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id AND e.league = $2 AND e.event_id = $3
      WHERE m.user_id = $1 AND ${NOT_A_CALL}
      ORDER BY l.created_at, l.id`,
    [user.id, league, event]
  );
  const states = await leagueStates(rows.map((r) => r.league_id));
  const on = rows.filter((r) => {
    const state = states.get(r.league_id) as (LeagueState & { settings?: { archivedAt?: string | null } }) | undefined;
    if (!state || state.settings?.archivedAt) return false;
    const [from, to] = [StateLogic.startEpisode(state), StateLogic.endEpisode(state)];
    return (from == null || r.episode >= from) && (to == null || r.episode <= to);
  });
  const out = await Promise.all(
    on.slice(0, MOST).map(async (r): Promise<Read | null> => {
      try {
        const only = new Set([r.league_id]);
        const teams = (r.teams ?? []).flatMap((t) => (typeof t?.id === "string" && typeof t.name === "string" ? [{ id: t.id, name: t.name }] : []));
        const base = { id: r.league_id, couch: r.couch, name: plainName(r.name), href: paths.gameOn(r.season_id, r.league_id, event) };
        const read = async (moment?: { at: number; event: string }) => {
          const [h] = (await gamesHere(user, r.season_id, null, null, only, moment ? { moment } : {})).here;
          return h ? { at: h.at, view: await viewWithCalls(user, r.season_id, h) } : null;
        };
        const h = await read({ at, event });
        if (!h) return null;
        const v = h.view;
        if (readsAtMoment(v)) {
          // Counted at the moment asked for, or not at all: a read that wasn't is as it stands now. At the end of it that's the same thing: read there, or as
          // their own app has it, which waits for them where it always does.
          const then = (h.at !== undefined ? (viewAtMoment(v, r.episode) ?? (over && v.through >= r.episode ? v : null)) : null) ?? (over ? ((await read())?.view ?? null) : null);
          const here = new Set(teams.map((t) => t.name));
          // Whoever's done most first, and anybody on the bench after them.
          const people = holdingsOf(then ?? v, r.episode)
            .filter((p) => p.team && here.has(p.team))
            .sort((a, b) => Number(!!a.bench) - Number(!!b.bench) || (then ? (b.points ?? 0) - (a.points ?? 0) : 0));
          const ids = await providerIdsOf(states.get(r.league_id) as LeagueState, r.season_id, people.map((p) => p.id)).catch(() => new Map<string, string>());
          return { ...base, ...standing(then), people: people.map((p) => ({ athlete: /^espn:(\d+)$/.exec(ids.get(p.id) ?? "")?.[1] ?? null, name: p.name, points: then && p.points != null ? num(p.points) : null, ...(p.bench && { bench: true as const }) })), pick: null };
        }
        const q = await gameQuestions(user, r.season_id, r.league_id, r.episode).catch(() => null);
        const side = q ? sideQuestion(q.questions, event) : null;
        const picked = !side ? null : side.each === "game" ? sideOf((side.mine as Record<string, unknown> | null)?.[event]) : sideOf(side.mine);
        // Whether this match-up's in the table already, on a phone that hasn't seen it end: it's over, or a part of it's settled a question.
        const known = r.ended || v.over || !!v.squares || (!!q && ((side?.each === "game" ? countedOf(side, event) : null) ?? sheetCounted(q.questions)) !== null);
        return { ...base, ...standing(over || !known ? v : null), people: [], pick: teams.find((t) => t.id === picked)?.name ?? null };
      } catch (e) {
        console.error(`[party-games] league ${r.league_id}:`, e);
        return null;
      }
    })
  );
  // What says the most first: a place, then who's playing for you, then a pick.
  const says = (g: Read) => (g.place ? 2 : 0) + (g.people.length ? 1 : 0);
  return faced(user.id, out.filter((g) => g !== null).sort((a, b) => says(b) - says(a)));
}

/** A game before its people have their faces. */
type Read = Omit<PartyGame, "table"> & { table: (Omit<PartyGame["table"][number], "face" | "colour"> & { seat: string; userId: string | null; bot: boolean })[] };
/** Everybody in the tables as the app draws them for this reader: a face and a color each, the ones they are on every page of theirs. */
async function faced(me: string, games: Read[]): Promise<PartyGame[]> {
  const ids = [...new Set(games.flatMap((g) => g.table.flatMap((r) => r.userId ?? [])))];
  const [near, { rows }] = await Promise.all([
    ids.length ? facesNear(me) : null,
    ids.length ? pool.query<{ user_id: string; face: string | null; colour: string | null }>("SELECT user_id, face, colour FROM user_settings WHERE user_id = ANY($1)", [ids]) : { rows: [] },
  ]);
  const own = new Map(rows.map((r) => [r.user_id, r]));
  return games.map((g) => ({
    ...g,
    table: g.table.map(({ seat, userId, bot, ...r }) => ({
      ...r,
      face: bot ? BOT_FACE : userId ? faceSeed(userId, near?.drawn.get(userId) ?? own.get(userId)?.face ?? null) : null,
      // A computer's on a quiet tile, as the app has it.
      colour: bot ? "var(--secondary)" : ((userId && near?.colours.get(userId)) || colourOf(userId ?? seat, userId ? own.get(userId)?.colour : null)),
    })),
  }));
}

/** "A draft · Cardinals at 49ers, Week 12" is a draft: which game it's on is the page it's said on. */
const plainName = (name: string) => name.replace(/ · [^·]+ at [^·]+$/, "");

/** Where you are in it, with how much, and the table; nothing before anybody has anything. */
function standing(v: GameView | null): Pick<Read, "place" | "points" | "table"> {
  const counted = v?.table.some((r) => r.total || (r.record && r.record.wins + r.record.losses + r.record.ties > 0));
  if (!v || !counted) return { place: null, points: null, table: [] };
  // Points are what's said where points are what it goes by.
  const by = !v.categories && !v.weeksWon && !v.table.some((r) => r.record);
  const said = (r: GameView["table"][number]) => ({ seat: r.playerId, userId: r.userId, bot: r.bot, place: r.place, name: r.name, points: by ? num(r.total) : null, ...(r.you && { you: true as const }) });
  const you = v.table.find((r) => r.you) ?? null;
  const top = v.table.slice(0, ROWS);
  return {
    place: you ? (v.table.filter((r) => r.place === you.place).length > 1 ? `Tied ${ord(you.place)}` : ord(you.place)) : null,
    points: you && by ? num(you.total) : null,
    table: [...top, ...(you && !top.includes(you) ? [you] : [])].map(said),
  };
}
