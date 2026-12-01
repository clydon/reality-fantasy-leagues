import { NextResponse } from "next/server";
import StateLogic from "@/lib/game/state-logic.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { pointGroups } from "@/lib/game/formats/rulebook-describe.js";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import { apiRoute } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { pool, HttpError } from "@/lib/server/db";
import { leagueState } from "@/lib/server/league-states";
import { readyLeague } from "@/lib/server/league-read";
import { EVERYTHING } from "@/lib/server/guard";
import { seatMark } from "@/lib/server/seat-mark";
import { inForceEdits, rulebookForLeague } from "@db/rulebooks.js";

// A game's points table, for its Rules sheet (docs/design-round/show-games-build.md, "The data": the game's points table, a small add;
// the league page's Rules, game-page-league.md): every moment the game scores and what it's worth here, grouped as How it works groups
// them (rulebook-describe.js pointGroups, as the desk's Scoring does: backstage-games.ts scoringRules), at the rulebook as it stood at
// your mark (a moment the show added later isn't on it yet). Read when the sheet opens, not with the games: it's one game's, rarely read.
//
// GET (a member): { groups: [{ id, label, items: [{ id, momentId, label, points }] }] } for a game scored by moments, else
// { groups: null } (a pool, a game of questions: How it plays says how they score).

export const GET = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string }> }) => {
  const { leagueId } = await params;
  const { user, membership } = await requireLeagueRole(req, leagueId, "member");
  const raw = await leagueState(leagueId);
  if (!raw) throw new HttpError(404, "League not found");
  const state = await readyLeague(leagueId, raw);
  if (StateLogic.piecesOf(state).scores !== "moments") return NextResponse.json({ groups: null });
  const seat = membership.playerId ?? null;
  const mark = await seatMark(user.id, leagueId, state, seat);
  const view = StateLogic.GhostLogic.viewFor(state, seat, mark === EVERYTHING ? null : mark);
  const format = StateLogic.formatOf(view);
  const row = await rulebookForLeague(pool, { leagueId, settings: state.settings });
  const seen = mark === EVERYTHING ? Infinity : mark;
  const book = row?.blocks ? { blocks: blocksAt(row.blocks, await inForceEdits(pool, row.id), seen), aliases: row.aliases } : rulebookFor(format.id, format.data);
  const groups = pointGroups(book.blocks, { compiled: format.data, aliases: book.aliases, points: state.settings.eventPoints, ownership: state.settings.ownershipMode, seen });
  return NextResponse.json({ groups });
});
