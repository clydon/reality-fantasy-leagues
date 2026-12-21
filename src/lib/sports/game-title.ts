import { kindOf } from "@/lib/game/spans";

// A sports game's title (docs/design-round/season-page-proposal.md; decisions.md 2026-11-30, "A game's title" and "A sports game's
// place"): kicked by what it's about, never the season it's filed under; titled by the name someone gave it, else its question.
//   one game:          "Cardinals at 49ers · NFL Week 12" / "Who wins?" (its label: "Pick'em")
//   a team's season:   "49ers · NFL 2026 season" / "Pick'em"
//   a name given:      "Sunday Night Showdown", whatever it's on
// Pure: the game page and its tests (tests/sports-game-title.test.js).

export interface SportsTitleIn {
  /** The game's name as stored: built ("Pick'em · Cardinals at 49ers, Week 12") or given (typed, or renamed). */
  name: string;
  /** Its first and last game (the season's episodes); one game when they're the same. */
  from: number | null;
  to: number | null;
  /** The season's games' names (show words: "Cardinals at 49ers, Week 12" long, "Cardinals at 49ers" short), where it has them. */
  names?: Record<number, { long?: string; short?: string } | undefined> | null;
  /** The season's own name ("49ers, 2026 season"). */
  season: string;
  /** The league's short name ("NFL"), when it's known. */
  league: string | null;
  /** The game's one question ("Who wins?"), when it has exactly one. */
  ask: string | null;
  /** How many it asks you to name (Pick a few's 3): a question of several picks is an instruction, not a headline. */
  pick?: number | null;
  /** The question's kind of answer: a bracket ("Who wins each round of the men's singles?") is an instruction too (lane 6 part 24). */
  answer?: string | null;
}

export interface SportsTitle {
  kicker: string;
  title: string;
  /** What kind of game it is, under a title that's its question ("Pick'em"); null when the title says it already. */
  label: string | null;
}

/** Whether a name was built from the game's kind and what it's on (start-game.ts gameName), not given by someone. */
export function builtName(name: string): boolean {
  return kindOf(name) !== name.trim();
}

export function sportsTitle(o: SportsTitleIn): SportsTitle {
  const one = o.from !== null && o.from === o.to;
  const game = one ? (o.names?.[o.from as number] ?? null) : null;
  const L = o.league ? `${o.league} ` : "";
  let kicker: string;
  if (game?.short) {
    // "Cardinals at 49ers, Week 12": the week after the teams.
    const week = game.long && game.long.startsWith(`${game.short}, `) ? game.long.slice(game.short.length + 2) : "";
    kicker = week ? `${game.short} · ${L}${week}` : `${game.short}${o.league ? ` · ${o.league}` : ""}`;
  } else {
    // A team's season ("49ers, 2026 season"): the team, then the league's season.
    const m = /^(.+), ((?:\d{4}(?:[–-]\d{2,4})? )?season)$/i.exec(o.season.trim());
    kicker = m ? `${m[1]} · ${L}${m[2]}` : o.season;
  }
  if (!builtName(o.name)) return { kicker, title: o.name, label: null };
  const kind = kindOf(o.name);
  // Lane 6 part 22 (S7): a question of several picks ("Pick three: who has the most receiving yards?") is how you play, a sentence
  // too long for a headline in caps: the kind titles it ("Pick a few") and the question goes under it.
  if (one && o.ask && ((o.pick ?? 1) > 1 || o.answer === "bracket")) return { kicker, title: kind, label: o.ask };
  if (one && o.ask) return { kicker, title: o.ask, label: kind };
  return { kicker, title: kind, label: null };
}

/** What a sports game is on, for a list (BACKLOG 305): the row names the game by its kind, then this. */
export interface SportsOn {
  /** "Cowboys at Eagles" (one game), "Every Eagles game" (a team's season), "3 Eagles games" (a run), else the season's own name. */
  what: string;
  /** One game's when, from its long name ("Week 12", "Fri, Jun 5"); null for more than one. */
  when: string | null;
}

/**
 * What a made game is on (BACKLOG 305; decisions.md 2026-11-30, "A game's title"): its span over the season's game names, never the
 * season it's filed under ("Eagles, 2026 season" for a Pick'em on Cowboys at Eagles). Pure.
 */
export function sportsOn(o: { from: number | null; to: number | null; names?: SportsTitleIn["names"]; season: string; count?: number | null }): SportsOn {
  const game = o.from !== null && o.from === o.to ? (o.names?.[o.from] ?? null) : null;
  if (game?.short) {
    const when = game.long && game.long.startsWith(`${game.short}, `) ? game.long.slice(game.short.length + 2) : null;
    return { what: game.short, when };
  }
  const m = /^(.+), (?:\d{4}(?:[–-]\d{2,4})? )?season$/i.exec(o.season.trim());
  if (!m) return { what: o.season, when: null };
  const team = m[1];
  // To the season's end (no end, or its last game): every game from here; a run of them: how many.
  const all = o.from === null || o.to === null || (o.count != null && o.to >= o.count);
  if (all) return { what: `Every ${team} game`, when: null };
  const n = (o.to as number) - (o.from as number) + 1;
  return { what: n > 1 ? `${n} ${team} games` : team, when: null };
}

/** A sports game's name in a list: "Pick'em" (or the name given it), on what. */
export function sportsListName(name: string, on: SportsOn | null): string {
  return on ? `${kindOf(name)} · ${on.what}` : name;
}

/** A sport's games by the matchup they're on (memory: organize by the game), each by its kind: "Eagles at Jets · Call it, More than
 *  41 points?, A draft" (lane 6 part 29: Game settings' rules line said the matchup once a game); a name someone gave a game, and a
 *  game on a season, as itself. At most three rows, then how many more. Pure. */
export function byMatchup(names: string[]): string[] {
  const groups = new Map<string, string[]>();
  for (const n of names) {
    const kind = builtName(n) ? kindOf(n) : null;
    const on = kind ? n.trim().slice(kind.length).replace(/^\s*·\s*/, "").replace(/,\s*(Week|Wk)\s*\d+$/i, "").trim() : "";
    const key = kind && on ? on : "";
    groups.set(key, [...(groups.get(key) ?? []), kind && on ? kind : n]);
  }
  const sorted = [...groups].sort(([a], [b]) => (a ? 0 : 1) - (b ? 0 : 1));
  const rows = sorted.map(([on, kinds]) => (on ? `${on} · ${kinds.join(", ")}` : kinds.join(", ")));
  if (rows.length <= 3) return rows;
  const more = sorted.slice(3).reduce((n, [, k]) => n + k.length, 0);
  return [...rows.slice(0, 3), `and ${more} more ${more === 1 ? "game" : "games"}`];
}
