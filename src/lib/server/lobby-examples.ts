import { BOT_FACE, dealtFace } from "@/lib/faces";
import { colourName, SPREAD } from "@/lib/people";
import type { FrontTile, LobbyEpisode, LobbyFace, LobbyPage, LobbySeason, LobbyTile, MatchPage } from "@/lib/lobbies";
import { HttpError, pool } from "./db";
import { latestAired, seasonSchedules } from "./schedule";
import { seasonHeaders, type SeasonHeader } from "./show-space";

// MADE UP, and here only until the lobbies themselves are (docs/PLAN-lobbies.md, branch `lobbies`): the lobbies of a real season, with real episodes, and numbers nobody counted. In the shape the server will
// answer in, so the pages are built on it and nothing in them changes when it does: lobby-pages.ts is the one place that asks this file for anything, and it goes when that asks the real one.
// Every page drawn from it says its numbers are examples. The same season and episode always have the same ones.

const BOTS = 5;
const SEATS = 10;
/** A number of its own for some words, 0 to 1. */
function dice(of: string): number {
  let h = 2166136261;
  for (const c of of) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x5bd1e995);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const person = (seed: string, i: number): LobbyFace => {
  const colour = SPREAD[(Math.floor(dice(seed) * SPREAD.length) + i) % SPREAD.length];
  return { name: `Quick ${colourName(colour)}`, colour, face: dealtFace(`${seed}:${i}`) };
};
const bot = (): LobbyFace => ({ name: "Bot", colour: "#8590a6", face: BOT_FACE, bot: true });

function tile(seed: string, kind: string, name: string, line: string, more: Partial<LobbyTile> = {}): LobbyTile {
  const t: LobbyTile = { kind, name, line, group: "episode", needs: "name", open: true, playing: 0, seats: null, who: [], you: null, watch: null, closes: null, yours: null, ...more };
  if (t.open !== true || t.group !== "episode") return t;
  const people = Math.floor(dice(`${seed}:${kind}`) * 4);
  const bots = Math.max(0, BOTS - people);
  // Now and then one that a good many have played.
  const playing = dice(`${seed}:${kind}:all`) > 0.62 ? 11 + Math.floor(dice(`${kind}:${seed}`) * 30) : people;
  return { ...t, playing, seats: { people, bots, of: SEATS }, who: [...Array.from({ length: people }, (_, i) => person(`${seed}:${kind}`, i)), ...Array.from({ length: bots }, bot)], you: person(`${seed}:${kind}`, people) };
}
const soon = (kind: string, name: string, line: string, group: LobbyTile["group"]) => tile("", kind, name, line, { open: "soon", group, needs: group === "season" ? "account" : "name" });

/** By its rules alone, as the server's list will be: whether somebody goes home on it. */
const goesHome = (h: SeasonHeader) => h.show.kind === "competition";
function lobbiesOn(h: SeasonHeader, e: LobbyEpisode): LobbyTile[] {
  const seed = `${h.seasonId}:${e.n}`;
  const game = e.state === "played" || e.state === "next";
  const closes = e.state === "next" ? e.airAt : null;
  return [
    tile(seed, "watch", "Watch along", "Just the show, and what everybody said", { group: "watch", watch: { here: Math.floor(dice(`${seed}:here`) * 5), before: Math.floor(dice(`${seed}:before`) * 60), comments: null } }),
    ...(game ? [tile(seed, "few", "Pick 3", "Pick any three. Most points wins", { closes })] : []),
    ...(game && goesHome(h) ? [tile(seed, "pot", "Elimination pool", "Guess who goes home. Everybody right shares it", { closes }), tile(seed, "see", "What happens next?", "Five guesses about it", { closes })] : []),
    tile(seed, "own", "Your own rules", "Thousands of games. You make the rules", { group: "own", needs: "account" }),
    soon("bank", "Betting pool", "500 chips to bet on it", "episode"),
    soon("trivia", "Trivia", "A quiz on the one before", "episode"),
    ...(goesHome(h) ? [soon("pool", "Survival pool", "Pick who stays. Longest run wins", "season")] : []),
    soon("fantasy", "Fantasy league", "Anybody can have anybody", "season"),
    ...(goesHome(h) ? [soon("outlast", "Outlast", "Pick three. The longer they last, the better", "season")] : []),
  ];
}
const seasonOf = (h: SeasonHeader): LobbySeason => ({ id: h.seasonId, name: h.show.name, number: h.seasonNumber, called: h.seasonCalled, artUrl: h.show.artUrl, backdropUrl: h.show.backdropUrl, status: h.status, words: { episode: h.show.terms.episode, people: h.show.terms.people ?? `${h.show.terms.castaway}s` } });

export async function exampleShow(seasonId: string, asked: number | null): Promise<LobbyPage> {
  const now = new Date();
  const [headers, schedules] = await Promise.all([seasonHeaders([seasonId]), seasonSchedules([seasonId], now)]);
  const h = headers.get(seasonId);
  if (!h || h.show.kind === "sport") throw new HttpError(404, "Show not found");
  const s = schedules.get(seasonId);
  const over = h.status === "completed";
  const airs = new Map((s?.episodes ?? []).map((e) => [e.number, e.airAt]));
  const count = h.episodeCount ?? s?.episodeCount ?? null;
  const aired = Math.max(latestAired(s, now), over ? (count ?? 0) : 0);
  const episodes: LobbyEpisode[] = Array.from({ length: aired }, (_, i) => ({ n: i + 1, state: "played", airAt: airs.get(i + 1) ?? null }));
  if (!over && airs.get(aired + 1)) episodes.push({ n: aired + 1, state: "next", airAt: airs.get(aired + 1)! });
  const opens = over ? 1 : (episodes.at(-1)?.n ?? null);
  const episode = episodes.find((e) => e.n === (asked ?? opens));
  if (!episode) throw new HttpError(404, "Episode not found");
  return { season: seasonOf(h), episodes, opens, episode, lobbies: lobbiesOn(h, episode) };
}
/** Eight, one a show, whatever's airing first. */
export async function exampleFront(): Promise<FrontTile[]> {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT id FROM (SELECT DISTINCT ON (ss.show_id) ss.id, ss.status, ss.premiere_date FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       WHERE s.archived = false AND s.set_up_at IS NOT NULL AND s.kind = 'competition' AND ss.cast_approved_at IS NOT NULL AND ss.status IN ('airing', 'completed')
       ORDER BY ss.show_id, ss.status = 'airing' DESC, ss.season_number DESC) x ORDER BY status = 'airing' DESC, premiere_date DESC NULLS LAST LIMIT 8`
  );
  const pages = await Promise.all(rows.map((r) => exampleShow(r.id, null).catch(() => null)));
  return pages.flatMap((p, i): FrontTile[] => {
    const open = p?.lobbies.filter((l) => l.open === true && l.group === "episode") ?? [];
    return p && open.length ? [{ season: p.season, episode: p.episode.n, airs: p.episode.state === "next" ? p.episode.airAt : null, lobby: open[(open.length - 1 + i) % open.length] }] : [];
  });
}
/** A football game's, had it a crowd in it. */
export const exampleCrowd = (event: string) => 90 + Math.floor(dice(event) * 60);
export type { MatchPage };
