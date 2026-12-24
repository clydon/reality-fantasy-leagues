import { fieldOf, type GameStanding, type StandingRow } from "@/lib/game/couch-standings";
import type { GameView } from "@/lib/game/game-view";
import { amountOf } from "@/lib/game/modules";
import { seasonTail } from "@/lib/game/season-name.js";
import { epName, showWords } from "@/lib/game/show-words";
import { kindOf } from "@/lib/game/spans";
import type { WonBand, WonIn, WonRowIn } from "@/lib/game/whos-won";
import { leagueName } from "@/lib/sports/matchup";
import { seasonYear } from "@/lib/sports/season-year";
import type { SeasonHeader } from "./show-space";

// A game as Who's won counts it (lib/game/whos-won.ts), from the two ways the app reads one: a couch's standing (couch-hub.ts: every game on the couch, as
// the reader may see it) and a season's view (season-games.ts: a Games tab's own, for its door, and for somebody on no couch, whose games are only there).

/** Its season's band: a show's season by its own name, or every season of a sport's year as one ("NFL 2026"): its teams' and matchups' are a season each. */
function bandOf(h: SeasonHeader): WonBand {
  const wide = h.show.backdropUrl ?? null;
  if (!h.sportsLeague) return { id: h.seasonId, name: `${h.show.name.replace(/^The /, "")}${seasonTail(h)}`, art: h.show.artUrl, wide };
  const year = seasonYear(h.sportsLeague, h.seasonName, h.premiereDate);
  return { id: `${h.sportsLeague}:${year ?? ""}`, name: [leagueName(h.sportsLeague), year].filter(Boolean).join(" "), art: h.show.artUrl, wide, league: h.sportsLeague };
}

const wordsOf = (h: SeasonHeader) => showWords(h.show.terms, h.gameNames);
/** How it was won, after who won it has been said: "won by 6 points" is "by 6 points", "won · last one standing" its end, "won the final" "in the final". */
const howOf = (how: string | null | undefined): string | null => how?.replace(/^won\s*·\s*/, "").replace(/^won\s+/, "").replace(/^the /, "in the ") || null;
/** Level at the top: on what, where the game is won on an amount. */
const levelOn = (top: { total: number; side?: unknown }[], unit: string | null): string | null =>
  top.length > 1 && unit && top.every((r) => r.total === top[0].total) && top[0].total ? `level on ${amountOf(top[0].total, unit as Parameters<typeof amountOf>[1])}` : null;

interface Told {
  id: string;
  name: string;
  header: SeasonHeader;
  rows: WonRowIn[];
  over: boolean;
  /** The episode it started counting with, the last it's counted, and the last it could. */
  from: number;
  through: number;
  last: number | null;
  /** What it's on, where that isn't its season ("Every Eagles game"), and its run of episodes ("Episodes 4–6"). */
  what: string | null;
  span: string | null;
  at: number;
  how: string | null;
  coop: WonIn["coop"];
  twice?: boolean;
}

function told(t: Told): WonIn {
  const band = bandOf(t.header);
  const w = wordsOf(t.header);
  // One episode, one week or one game: where it ended, or, while it's on, all it could be.
  const only = t.over ? t.from === t.through : t.last !== null && t.from === t.last;
  return {
    id: t.id,
    seasonId: t.header.seasonId,
    name: t.name,
    kind: kindOf(t.name),
    on: t.what && t.what !== band.name ? t.what : t.span,
    band,
    rows: t.rows,
    over: t.over,
    one: !only ? null : t.what && t.header.sportsLeague && !t.header.sportsSlate ? t.what : epName(w, t.through, "short"),
    part: [w.episode.toLowerCase(), w.episodes.toLowerCase()],
    through: epName(w, t.through, "long"),
    at: t.at,
    // How it was won, once somebody has.
    how: t.over ? t.how : null,
    coop: t.coop,
    ...(t.twice ? { twice: true } : {}),
  };
}

const scored = (r: StandingRow) => !!r.total || !!r.record?.wins || !!r.weeks || !!r.sidePoints;

/** A couch's game, as whoever's reading may see it; null for one with nobody else in it, or that hasn't counted anything yet. */
export function wonInOf(g: GameStanding, header: SeasonHeader, o: { airAt: string | null; madeAt?: number; how: string | null; twice: boolean }): WonIn | null {
  if (g.from == null || g.through < Math.max(1, g.from) || fieldOf(g.rows) < 2) return null;
  const top = g.rows.filter((r) => r.place === 1);
  const unit = g.lead && g.lead.module !== "points-race" ? null : (g.lead?.unit ?? "points");
  return told({
    id: g.leagueId,
    name: g.name || g.gameName,
    header,
    rows: g.rows.map((r) => ({ userId: r.userId, name: r.name, place: r.place, seat: r.seat, side: r.side, scored: scored(r), ...(r.bot ? { bot: true } : {}) })),
    // Over once it is for them, whoever could still move it has watched, and, for one put away, they've got as far as it went.
    over: g.ended && !g.waiting?.length && !g.further,
    from: g.from,
    through: g.through,
    last: g.span?.to ?? header.episodeCount,
    what: header.sportsLeague ? g.label : null,
    span: g.span?.name ?? null,
    // The day its last episode aired, or, for a season that was over already, the day it was made.
    at: Math.max(o.airAt ? Date.parse(o.airAt) : 0, o.madeAt ?? 0),
    how: howOf(o.how) ?? (g.coop || g.matchups || g.teams || g.pool ? null : levelOn(top, unit)),
    coop: g.coop ? (g.coop.result ?? "open") : null,
    twice: o.twice,
  });
}

/** What a season's view of a game needs to say who won it: the whole view, or what its card keeps of one (season-games.ts SeenView). */
export type WonView = Pick<GameView, "leagueId" | "name" | "gameName" | "from" | "to" | "through"> & {
  table: (Pick<GameView["table"][number], "place" | "total" | "name" | "userId" | "playerId" | "bot"> & { record?: { wins: number } | null; side?: { id: string; place: number; points: number } | null })[];
  coop?: { result?: "won" | "lost" | null } | null;
  wonBy: string | null;
};

/** A season's game that's over for whoever's reading, from its view. */
export function wonInOfView(g: WonView, header: SeasonHeader, o: { ended: number; airAt: string | null; madeAt?: number; what?: string | null; span?: string | null }): WonIn {
  const teams = g.table.some((r) => r.side);
  const last = Math.max(0, ...g.table.map((r) => r.side?.place ?? 0));
  let lone = 0;
  return told({
    id: g.leagueId,
    name: g.name || g.gameName,
    header,
    // A team's people share its place; whoever's on none comes after the teams (hub-standing.ts standingOf).
    rows: g.table.map((r) => ({ userId: r.userId ?? null, name: r.name, place: r.side ? r.side.place : teams ? last + ++lone : r.place, seat: r.playerId, scored: !!r.total || !!r.record?.wins || !!r.side?.points, ...(r.bot ? { bot: true } : {}), ...(r.side ? { side: r.side.id } : {}) })),
    over: true,
    from: g.from ?? 1,
    through: o.ended,
    last: g.to ?? header.episodeCount,
    what: header.sportsLeague ? (o.what ?? null) : null,
    span: o.span ?? null,
    at: Math.max(o.airAt ? Date.parse(o.airAt) : 0, o.madeAt ?? 0),
    how: howOf(g.wonBy),
    coop: g.coop ? (g.coop.result ?? "open") : null,
  });
}
