// A game over a span (docs/PLAN-sports-data.md step 6): a game that plays from the next episode to air through a chosen one
// (settings.endEpisode; StateLogic.endEpisode, inPlay, spanView, gameOver), instead of to the season's end. The choices are
// read from the season itself, for any show: the rest of the season (as before), just the next one, any later episode the
// listing has, and, for a sport whose episodes are linked to the provider's games (season_events), "this series": the run of
// consecutive games between the same teams. Nothing here knows a sport. A game can also start later
// (settings.startEpisode; step A3 of docs/PLAN-start-a-game-gpt.md): any later listed episode, from Start a game's Starts or
// Game settings until it airs; the choices here then count from there.

import { isOneNight } from "./show-words";

/** One of the season's episodes, as the choices read it. `teams`: its linked game's teams' ids and names, when it has one. */
export interface SpanEpisode {
  number: number;
  title: string | null;
  teams: { id: string; name: string }[] | null;
}

export interface SpanChoice {
  /** The last episode it plays, or null: to the season's end. */
  to: number | null;
  kind: "rest" | "one" | "series";
  /** "The rest of the season", "Just Game 4", "This series". */
  label: string;
  /** What it covers: "Game 4 to the season's end", "Games 4–6 · Tampa Bay Rays and Milwaukee Brewers". */
  line: string;
}

/** What one part of the season is called ("game", "race", "episode"). */
export interface PartWord {
  singular: string;
  plural: string;
}

/** Where a game starts and its last, as its spec has them (`span`): numbers; null while a stage of the season says, or it runs to the end. */
const edgeAt = (v: unknown): number | null => (typeof v === "number" ? v : typeof (v as { at?: unknown } | null | undefined)?.at === "number" ? (v as { at: number }).at : null);
export const startOf = (s: { span?: { from?: unknown } | null }): number | null => (s.span?.from == null ? 1 : edgeAt(s.span.from));
export const endOf = (s: { span?: { to?: unknown } | null }): number | null => edgeAt(s.span?.to);

const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const sameTeams = (a: SpanEpisode["teams"], b: SpanEpisode["teams"]) =>
  !!a && !!b && a.length >= 2 && a.map((t) => t.id).sort().join("|") === b.map((t) => t.id).sort().join("|");

/** "Game 4", "Games 4–6"; with no end, "Game 4 on". */
/** A game's kind as people name it (Round 3's archive and its chips): its own name without an episode it was named for ("Split the
 *  Pot · Episode 19" is a Split the Pot). The engine's type name won't do: a pot, a majority and a sheet are all "questions". */
/** The kinds a game is named when nobody names it (game-spec/describe.js titleShort): "<kind> · <what it's on>" is a built name. */
const BUILT_KINDS = new Set(["Outlast", "Reverse Outlast", "Best Ball", "Weekly Lineup", "A draft", "Fantasy draft", "Survival Pool", "Weekly Picks", "Weekly Bingo", "Bingo", "Squares", "Co-op", "Predictions", "Pick the winners", "Bracket"]);
const BUILT_BARE = new Set([...BUILT_KINDS].map((k) => k.replace(/^(?:a|an|the)\s+/i, "").toLowerCase()));

export function kindOf(name: string): string {
  // Lane 6 part 24: a built kind on an event named by itself ("Bracket · US Open": a tennis or golf tour's event, start-spec.ts).
  const ev = /^([^·]+?)\s*·\s*[^·]+$/.exec(name.trim());
  if (ev && BUILT_KINDS.has(ev[1].replace(/\s+\d+$/, ""))) return ev[1];
  // A second of a kind carries its maker's name ("Jordan's Bracket · US Open": start-game.ts gameName, lane 6 part 28).
  if (ev && BUILT_BARE.has(ev[1].replace(/\s+\d+$/, "").replace(/^[^\s·]+'s\s+/, "").toLowerCase())) return ev[1];
  // A team's game named by its two teams ("Prop sheet · Chiefs at Bills, Week 12", "· 49ers vs Rams, Fri, Jun 5": sports/game-names.ts;
  // the first form, "· Week 11 at Bengals", too).
  const team = name.replace(/\s*·\s*(?:[A-Z0-9][\w' ]{0,30}?\s)?(?:at|vs) [A-Z0-9][^·]{0,40}$/, "").trim();
  if (team && team !== name.trim()) return team;
  return name.replace(/\s*·\s*[A-Za-z][A-Za-z' ]{0,24}?\s\d+(\s\d+)?\s*$/, "").replace(/\s*[:-]\s*(Episode|Ep|Week|Game|Night)\s*\d+\s*$/i, "").trim() || name;
}

/** A game's own name, on its own page: without the one episode it's over in ("Who's going home · Episode 7"), since the line under it says that. In a list the name keeps it,
 *  where two of a kind sit side by side. A number somebody typed that isn't its episode stays. */
export function nameAlone(g: { name: string; from: number | null; to: number | null }): string {
  if (g.from === null || g.from !== g.to) return g.name;
  const m = /^(.*\S)\s*·\s*[A-Za-z][A-Za-z' ]{0,24}?\s(\d+)\s*$/.exec(g.name);
  return m && Number(m[2]) === g.from ? m[1] : g.name;
}

export function spanName(from: number, to: number | null, part: PartWord): string {
  // (An award show has one night, never a "Show 1": show-words.ts.)
  if (isOneNight({ episode: cap(part.singular) })) return "The show";
  if (to === null) return `${cap(part.singular)} ${from} on`;
  return to === from ? `${cap(part.singular)} ${from}` : `${cap(part.plural)} ${from}–${to}`;
}

/** The last of the consecutive episodes from `from` whose linked games are between the same teams, or null (no run of two). */
export function seriesEnd(eps: SpanEpisode[], from: number): number | null {
  const at = new Map(eps.map((e) => [e.number, e]));
  const first = at.get(from);
  if (!first?.teams) return null;
  let k = from;
  while (sameTeams(at.get(k + 1)?.teams ?? null, first.teams)) k++;
  return k > from ? k : null;
}

/** "Tampa Bay Rays and Milwaukee Brewers". */
const teamsOf = (e: SpanEpisode | undefined) => (e?.teams ?? []).map((t) => t.name).join(" and ");

/**
 * The spans a game starting at `from` can run: the rest of the season first (the default), just `from` when the listing has
 * it, and this series when its linked games say there is one. Any later listed episode can be the end too (`ends`).
 */
export function spanChoices(eps: SpanEpisode[], from: number, part: PartWord): SpanChoice[] {
  const first = eps.find((e) => e.number === from);
  const out: SpanChoice[] = [{ to: null, kind: "rest", label: "The rest of the season", line: `${cap(part.singular)} ${from} to the season's end` }];
  if (!first) return out;
  const title = first.title && first.title.trim().toLowerCase() !== `${part.singular} ${from}` ? first.title.trim() : null;
  out.push({ to: from, kind: "one", label: `Just ${cap(part.singular)} ${from}`, line: title ?? `One ${part.singular}` });
  const end = seriesEnd(eps, from);
  if (end !== null) out.push({ to: end, kind: "series", label: "This series", line: `${spanName(from, end, part)} · ${teamsOf(first)}` });
  return out;
}

/**
 * Play it again on a span that's over (`last`): the next one, starting at `from` (the next episode to air). When it was a series
 * (its linked games all between the same teams), the next series; else (or when the next series isn't listed yet) the same
 * number of episodes again, as far as the listing goes. Its last episode, or null when the listing has nothing from `from`.
 */
export function nextSpan(eps: SpanEpisode[], from: number, last: { from: number; to: number }): number | null {
  const listed = eps.filter((e) => e.number >= from).map((e) => e.number);
  if (!listed.includes(from)) return null;
  const wasSeries = last.to > last.from && (seriesEnd(eps, last.from) ?? 0) >= last.to;
  const series = wasSeries ? seriesEnd(eps, from) : null;
  if (series !== null) return series;
  return Math.min(from + (last.to - last.from), Math.max(...listed));
}

/** The later episodes a span can end with: every listed one after `from`, in order. */
export function spanEnds(eps: SpanEpisode[], from: number): { number: number; title: string | null }[] {
  return eps.filter((e) => e.number > from).sort((a, b) => a.number - b.number).map((e) => ({ number: e.number, title: e.title }));
}

/** BACKLOG 345: whether a game's picks lock game by game (a slate's Pick'em: every question asked of each game, nothing drafted),
 *  so it can start on a week under way (start-game.ts underway; Start a game's sheet offers the rest of the week: BACKLOG 383) with the games already begun locked and scoring nothing. */
export function locksByGame(spec: unknown): boolean {
  const s = spec as { ask?: { each?: unknown }[]; get?: { by?: unknown } } | null;
  return !!s && Array.isArray(s.ask) && s.ask.length > 0 && s.ask.every((q) => q?.each === "game") && (s.get?.by ?? "none") === "none";
}
