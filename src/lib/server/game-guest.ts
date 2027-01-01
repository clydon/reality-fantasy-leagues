import { plain } from "@/lib/game/awards/names.js";
import { gameInvite, joinGame } from "./couch-joins";
import { HttpError, pool } from "./db";
import { gameAt } from "./game-invites";
import { makeGuest, mayMake } from "./guest-account";
import { whence } from "./letters-gate";
import { leagueStates } from "./league-states";
import { MAX_NAME } from "./person-name";
import { takeParty } from "./sign-ups";
import { nameWontDo } from "./typed";

// Into a game by its own link with only a name (docs/PLAN-ways-in.md, slice 3; docs/PLAN-award-shows.md, section 6b): somebody at a party points their camera at the host's phone, types what they're
// called, and they're picking. It's an account like any other made by a name (guest-account.ts), signed in on that phone, with a seat in that game and no place on its couch.

/** A game that starts within a day has places of its own, so a houseful on one Wi-Fi all get in (sign-ups.ts). */
const SOON = `SELECT 1 FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
  JOIN season_episodes e ON e.season_id = ss.id AND e.air_at BETWEEN now() - interval '4 hours' AND now() + interval '1 day' WHERE l.id = $1 LIMIT 1`;

export async function comeByName(body: { code?: unknown; name?: unknown; face?: unknown; colour?: unknown }, headers: Headers): Promise<{ joined: Awaited<ReturnType<typeof joinGame>>; cookies: string[] }> {
  const door = await gameAt(body.code);
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > MAX_NAME) throw new HttpError(400, name ? `Keep it under ${MAX_NAME + 1} letters` : "What’s your name?", { field: "name" });
  if (await nameWontDo(name)) throw new HttpError(400, "Not that one. Try another.", { field: "name" });
  const state = (await leagueStates([door.leagueId])).get(door.leagueId);
  if (state?.players.some((p) => !p.disabled && plain(p.name) === plain(name))) throw new HttpError(409, "Somebody’s called that already. Add a letter.", { field: "name" });
  // Whether the game takes anybody, asked before there's an account for nothing.
  const [game] = (await gameInvite(body.code, null)).seasons.flatMap((s) => s.games);
  if (!game || game.ended) throw new HttpError(409, "That game’s over");
  if (game.mode !== "open") throw new HttpError(403, game.mode === "ask" ? "Whoever runs it lets people in. Sign in, then ask." : "Nobody new can join this game");
  const from = whence(headers);
  const party = (await pool.query(SOON, [door.leagueId])).rows.length > 0 && !takeParty(door.leagueId) ? door.leagueId : undefined;
  if (!party) mayMake(from);
  const { userId, cookies } = await makeGuest({ name, face: body.face, colour: body.colour }, from, headers, "game", undefined, party);
  const { rows } = await pool.query('SELECT id, name, username, role, approved FROM "user" WHERE id = $1', [userId]);
  return { joined: await joinGame(rows[0], door, door.leagueId, {}), cookies };
}
