import { lineFrom, LINE_FROM_MS } from "@/lib/game/lobby-line";
import { Made } from "./letters-gate";
import { standing } from "./lines-down";
import { pool } from "./pool";
import { redditOn, windowComments } from "./reddit";
import { episodeThreads } from "./reddit-episode";

// The night an episode aired, for its watch along's tile (docs/PLAN-lobbies.md; migration 0550): how many comments Reddit had, and one of them. Looked for once somebody's opened an episode's lobbies, after
// they've been answered, and only if nobody has these two days: found and read just as the watch along itself does it (reddit-episode.ts, reddit.ts). A page that only lists it never asks.

export interface NightSaid {
  comments: number | null;
  /** One that gives nothing away (lib/game/lobby-line.ts), and how far into the episode it was said (ms). */
  comment: { at: number; text: string } | null;
}
export async function nightSaid(seasonId: string, n: number): Promise<NightSaid> {
  const { rows } = await pool.query<{ comments: number | null; line: { id: string; at: number; text: string } | null }>(
    "SELECT comments, CASE WHEN line_at > now() - interval '2 days' THEN line END AS line FROM lobby_nights WHERE season_id = $1 AND episode = $2",
    [seasonId, n]
  );
  const line = rows[0]?.line ? (await standing([rows[0].line]))[0] : undefined;
  return { comments: rows[0]?.comments ?? null, comment: line ? { at: line.at, text: line.text } : null };
}

/** Episodes looked for in an hour, whoever's opening them: Reddit's allowance is the watch alongs'. */
const AN_HOUR = 40;
const asked = ((globalThis as { gysLobbyNights?: number[] }).gysLobbyNights ??= []);
/** And of those, for one connection: one phone opening every episode there is mustn't have all of them. */
const EACH_AN_HOUR = 6;
const each = ((globalThis as { gysLobbyNightsFrom?: Made }).gysLobbyNightsFrom ??= new Made(EACH_AN_HOUR));
let names: { at: number; words: Promise<ReadonlySet<string>> } | null = null;
/** Every name anybody on any of our shows has, a word each: "Jeff" is somebody whichever show it's said of. */
function everyName(): Promise<ReadonlySet<string>> {
  if (names && Date.now() - names.at < 3_600_000) return names.words;
  const words = pool
    .query<{ name: string }>("SELECT name FROM season_cast UNION SELECT goes_by FROM season_cast WHERE goes_by IS NOT NULL")
    .then(({ rows }) => new Set(rows.flatMap((r) => r.name.toLowerCase().split(/[^\p{L}']+/u)).filter((w) => w.length > 1)));
  names = { at: Date.now(), words };
  words.catch(() => (names = null));
  return words;
}

/** After somebody's opened an episode's lobbies. `airAt`: when it was on. Never throws: a tile with no number is a tile. */
export async function lookAtNight(seasonId: string, n: number, airAt: string | null, from: string, base?: string): Promise<void> {
  if (!airAt || Date.parse(airAt) > Date.now() || !redditOn(base)) return;
  while (asked.length && asked[0] < Date.now() - 3_600_000) asked.shift();
  if (asked.length >= AN_HOUR || !each.may(from)) return;
  try {
    // Taken as it's asked: two people at once are one look. (One looked at on its night is looked at again once the talk's over: they were still coming.)
    const { rowCount } = await pool.query(
      `INSERT INTO lobby_nights AS l (season_id, episode) VALUES ($1, $2) ON CONFLICT (season_id, episode) DO UPDATE SET looked_at = now()
        WHERE l.looked_at < now() - interval '2 days' OR (l.looked_at < $3::timestamptz + interval '12 hours' AND now() > $3::timestamptz + interval '12 hours')`,
      [seasonId, n, airAt]
    );
    if (!rowCount) return;
    asked.push(Date.now());
    each.one(from);
    const { threads, at } = await episodeThreads(seasonId, n, base);
    if (!threads.length) return;
    const said = (await Promise.all(threads.map((t) => windowComments(t, at, at + LINE_FROM_MS, base)))).flat();
    const line = lineFrom(said.map((c) => ({ ...c, at: c.at - at })), await everyName());
    const many = threads.reduce((k, t) => k + (t.count ?? 0), 0);
    await pool.query("UPDATE lobby_nights SET comments = GREATEST(comments, NULLIF($3::int, 0)), line = $4, line_at = CASE WHEN $4::jsonb IS NULL THEN NULL ELSE now() END WHERE season_id = $1 AND episode = $2", [
      seasonId, n, many, line && JSON.stringify({ id: line.id, at: line.at, text: line.body.trim() }),
    ]);
  } catch (e) {
    console.warn("[lobby-nights]", (e as Error).message);
    // (Reddit was busy: again in an hour.)
    await pool.query("UPDATE lobby_nights SET looked_at = now() - interval '47 hours' WHERE season_id = $1 AND episode = $2", [seasonId, n]).catch(() => undefined);
  }
}
/** A comment's gone as Reddit's own copy of it here does (the daily job: reddit.ts clearOldThreads). */
export const forgetLines = async (): Promise<void> => void (await pool.query("UPDATE lobby_nights SET line = NULL, line_at = NULL WHERE line_at < now() - interval '2 days'"));
