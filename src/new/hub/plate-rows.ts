import { chipAndFact } from "@/lib/game/modules";
import type { PlayingGame } from "../data";
import { verbLine } from "../games";
import { paths } from "../routes";

// Your games as rows on Home's set plate (hub/sections.tsx UpNext), apart from their drawing so tests/plate-rows.test.js can hold the words.

/** A game on Home's set plate: its full name, its glance in its own unit, and whether it's in danger (lane 7 part 3). */
export interface PlateRow {
  id: string;
  name: string;
  glance: string;
  danger: boolean;
  /** Before its start: the episode it starts with, and what it asks without it ("First to 50 wins"). */
  starts?: string;
  asks?: string;
  /** Danger's word, in Live Red before the muted glance ("At risk", "Last life"): the colour never says it alone (the check). */
  word?: string;
  to: string;
  /** The next thing to do, under the first: the needs-you dot. */
  due?: boolean;
  /** A place held for a row while the couch's read is on its way (part 15). */
  wait?: boolean;
}

/** A place that can still be lost: below the next cut, or down to the last life. */
export const isDanger = (chip: string | null | undefined) => chip === "At risk" || chip === "1 life";

/** What a game with nothing of its own to say before its start asks, in Join In's words ("Set your lineup each episode"), as the Games
 *  row says it (couch/start-game.tsx factLine). */
export const verbOf = (g: { asks?: "each" | "finale" | null; gameType: string } | undefined) => (g?.asks === "each" ? verbLine(g.gameType) : null);

/** Your games' rows for the set plate: the place and the fact said once (a fact that already says the chip stands alone: "The couch
 *  has 2 lives left"), the finale's "Finale next" dropped (the title says it), a game in danger first, then one that has just ended,
 *  then the hub's own order, a game you're out of last. */
export function plateRows(games: Pick<PlayingGame, "leagueId" | "name" | "chip" | "fact" | "out" | "line" | "life">[], seasonId: string, verb: (leagueId: string) => string | null = () => null): PlateRow[] {
  const rows = games.map((g) => {
    if (g.life === "end") return { row: { id: g.leagueId, name: g.name, glance: g.line ?? "", danger: false, to: paths.gamePage(seasonId, g.leagueId) }, rank: 0.5 };
    // The finale's own words go: the title says it's next, and what it counts is the same for everyone (the Games row says that).
    const fact = (g.fact ?? "").replace(/^Finale (?:next|counts (?:double|triple|[\d.]+×))(?: · )?/, "");
    // In the playoffs it's whom you play; the season's place decides nothing any more.
    const chip = /^In the /.test(fact) ? "" : (g.chip ?? "");
    // A shared place runs on into who shares it ("Tied 1st with Alex": modules.ts chipAndFact, lane 6 part 35), any other fact after a dot.
    const glance = (chip && fact.toLowerCase().includes(chip.toLowerCase()) ? fact : chipAndFact(chip, fact)) || (g.line ?? "");
    // Danger: what can still be lost, below the next cut or down to the last life (a pool's or the couch's). A game you're out of has
    // nothing left to lose: quiet, and last.
    // A game that hasn't started has no standing yet ("Starts Ep 6 · 4 playing"): after the ones that do.
    const danger = isDanger(chip);
    const word = chip === "At risk" ? "At risk" : danger ? "Last life" : undefined;
    // The word says it once: "Last life · Shared by the couch", "Last life · Tied 2nd with Sam".
    const said = word === "At risk" ? glance.replace(/^At risk(?: · )?/, "") : word ? (/^The couch has 1 life/.test(fact) ? "Shared by the couch" : fact) : glance;
    const before = /^Starts Ep (\d+)(?: · (.+))?$/.exec(glance);
    // What's to come, never a job still to do: "You'll set your lineup each episode" under "All set" (the cold read tapped it).
    const does = before && (!before[2] || /^\d+ playing$/.test(before[2])) ? verb(g.leagueId) : null;
    const own = does ? (/^(Set|Pick|Make|Answer) /.test(does) ? `You'll ${does.charAt(0).toLowerCase()}${does.slice(1)}` : does) : (before?.[2] ?? "");
    const row: PlateRow = { id: g.leagueId, name: g.name, glance: said, danger, word, to: paths.gamePage(seasonId, g.leagueId), ...(before ? { starts: before[1], asks: own.charAt(0).toUpperCase() + own.slice(1) } : {}) };
    return { row, rank: danger ? 0 : g.out ? 3 : chip ? 1 : 2 };
  });
  return rows.sort((a, b) => a.rank - b.rank).map((x) => x.row);
}
