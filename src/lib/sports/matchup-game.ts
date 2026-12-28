// One game as its matchup screen reads it (docs/design-round/redesign-map.md, piece 1), from its summary as the live proxy keeps it
// (src/lib/server/sports/live-proxy.ts trimSummary): the two teams with their records, score and line score by period, the state, the
// team stats read across (all of the box's, grouped as the user's reference groups them: the three that lead, then Offense, Defense,
// Discipline), each side's leaders (the game's from its box score once it's begun; the season's from the summary's leaders before),
// and the predictor's split. Pure, so the tests read the 2025 tape's summaries through it. Nothing here is held: the screen holds what
// the spoiler shield says (a record, a score, a line score, a stat and a leader's line are all results).

export interface MatchupTeam {
  id: string;
  /** As people say it ("Eagles"). */
  name: string;
  full: string;
  abbreviation: string | null;
  color: string | null;
  alt?: string | null;
  home: boolean;
  /** Its record as the game's summary gives it ("9-3"), going in before kickoff, after it once it's final. */
  record: string | null;
  score: number | null;
  winner: boolean | null;
  /** Points by period, in order (overtime after the fourth). */
  lines: number[];
}

export type StatGroup = "lead" | "offense" | "defense" | "discipline";

export interface StatRow {
  key: string;
  label: string;
  group: StatGroup;
  /** Each side's figure as said ("7-11", "25:08"), away then home. */
  shown: [string, string];
  /** Each side's figure as a number for the bar (a rate for "7-11", seconds for "25:08"); null when there's none. */
  value: [number | null, number | null];
  /** Fewer is better (turnovers, penalties, sacks taken). */
  lower: boolean;
}

export interface Leader {
  id: string;
  /** Their surname, as a player is named everywhere (memory: athlete-last-name-number). */
  name: string;
  jersey: string | null;
  position: string | null;
  photo: string | null;
  /** The category's number, said ("188 yds", "3,054 yds"): what the row leads with. */
  stat: string;
  /** The rest of their line ("21/34 · 2 TD"). */
  line: string;
  value: number;
}

export interface LeaderRow {
  key: "passing" | "rushing" | "receiving";
  label: string;
  /** Away's then home's. */
  sides: [Leader | null, Leader | null];
}

export interface MatchupGame {
  id: string;
  at: string | null;
  state: "pre" | "in" | "post";
  /** ESPN's short words for where it is ("Q3 4:12", "Final", "Final/OT", "Halftime"). */
  detail: string | null;
  network: string | null;
  /** Away, then home. */
  sides: [MatchupTeam, MatchupTeam];
  /** The game's team stats (empty before kickoff). */
  stats: StatRow[];
  leaders: LeaderRow[];
  /** Whose numbers the leaders are: this game's, or the season's going in. */
  leadersOf: "game" | "season" | null;
  /** Once it's begun, everyone's yards in it by the provider's id, a leaders' category each: a question's two players' numbers, leading
   *  their side or not. */
  yards: Partial<Record<LeaderRow["key"], Record<string, number>>>;
  /** The same people by full name in lower case (two of one name in a game: neither), for a list that knows yours by name alone. */
  yardsByName?: Partial<Record<LeaderRow["key"], Record<string, number>>>;
  /** ESPN's chance of winning before the game, each side's (0-100), away then home; null without one. */
  predictor: [number, number] | null;
  /** While it's on: the last play as ESPN words it, the down and distance ("2nd & 6"), and which team has the ball. */
  live: { play: string | null; down: string | null; ball: string | null } | null;
}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** The team stats the screen shows, in order, with their group, words and direction (football's box: ESPN's `boxscore.teams`). The two
 *  that lead are the stats panel's rows 2 and 3 (docs/design-round/stats-panel-intent.md), the same keys as a season's (season-averages.ts). */
const FOOTBALL: { key: string; label: string; group: StatGroup; lower?: boolean; as?: "rate" | "clock" | "first" }[] = [
  { key: "totalYards", label: "Total yards", group: "lead" },
  { key: "netPassingYards", label: "Passing yards", group: "offense" },
  { key: "rushingYards", label: "Rushing yards", group: "offense" },
  { key: "firstDowns", label: "First downs", group: "offense" },
  { key: "thirdDownEff", label: "3rd down", group: "offense", as: "rate" },
  { key: "fourthDownEff", label: "4th down", group: "offense", as: "rate" },
  { key: "redZoneAttempts", label: "Red zone", group: "offense", as: "rate" },
  { key: "yardsPerPlay", label: "Yards a play", group: "offense" },
  { key: "totalOffensivePlays", label: "Plays", group: "offense" },
  { key: "possessionTime", label: "Time with the ball", group: "offense", as: "clock" },
  { key: "turnovers", label: "Turnovers", group: "lead", lower: true },
  { key: "interceptions", label: "Interceptions thrown", group: "defense", lower: true },
  { key: "fumblesLost", label: "Fumbles lost", group: "defense", lower: true },
  { key: "sacksYardsLost", label: "Sacked", group: "defense", lower: true, as: "first" },
  { key: "defensiveTouchdowns", label: "Defense and special teams TDs", group: "defense" },
  { key: "totalPenaltiesYards", label: "Penalties", group: "discipline", lower: true, as: "first" },
];

/** A box figure as a number for its bar: "7-11" a rate (7 of 11), "25:08" seconds, "4-42" its first part (the count). */
function valueOf(shown: string, as?: "rate" | "clock" | "first"): number | null {
  if (as === "clock") {
    const m = /^(\d+):(\d{2})$/.exec(shown);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }
  if (as === "rate") {
    const m = /^(\d+)-(\d+)$/.exec(shown);
    return m ? (Number(m[2]) ? Number(m[1]) / Number(m[2]) : 0) : null;
  }
  if (as === "first") return num(shown.split("-")[0]);
  return num(shown);
}

/** Their surname: the provider's last name where it gives one, with what follows it in the full name ("John Michael Schmitz Jr."
 *  with "Schmitz" reads "Schmitz Jr."; "J. Michael Sturdivant" with "Sturdivant" reads "Sturdivant": lane 6 part 53, a two-word
 *  first name read as the surname's start); without one, everything after the first name ("Amon-Ra St. Brown" keeps "St. Brown",
 *  "James Cook III" keeps "Cook III", as the page's castName does: one name for a player everywhere). */
export function surname(full: string, last?: string | null): string {
  const name = full.trim();
  const l = last?.trim();
  if (l) {
    const at = name === l ? 0 : name.lastIndexOf(` ${l}`) + 1;
    if (at > 0 || name === l) return name.slice(at);
  }
  const parts = name.split(/\s+/);
  return parts.length < 2 ? name : parts.slice(1).join(" ");
}

function teamOf(c: Raw): MatchupTeam {
  const t = obj(c.team);
  const records = arr(c.record).map(obj);
  const total = records.find((r) => r.type === "total") ?? records[0];
  const score = num(c.score);
  return {
    id: str(t.id) ?? "",
    name: str(t.name) ?? str(t.shortDisplayName) ?? str(t.nickname) ?? str(t.displayName) ?? "",
    full: str(t.displayName) ?? str(t.name) ?? "",
    abbreviation: str(t.abbreviation),
    color: str(t.color), alt: str(t.alternateColor),
    home: c.homeAway === "home",
    record: total ? (str(total.summary) ?? str(total.displayValue)) : null,
    score,
    winner: typeof c.winner === "boolean" ? c.winner : null,
    lines: arr(c.linescores).map((l) => num(obj(l).displayValue) ?? num(obj(l).value) ?? 0),
  };
}

function statsOf(box: Raw, sides: [MatchupTeam, MatchupTeam]): StatRow[] {
  const teams = arr(box.teams).map(obj);
  const byTeam = (id: string) => {
    const t = teams.find((x) => str(obj(x.team).id) === id);
    const m = new Map<string, string>();
    // A key ESPN lists twice ("interceptions") keeps its first.
    for (const s of arr(t?.statistics).map(obj)) if (str(s.name) && !m.has(str(s.name)!)) m.set(str(s.name)!, str(s.displayValue) ?? "");
    return m;
  };
  const [a, h] = [byTeam(sides[0].id), byTeam(sides[1].id)];
  if (!a.size && !h.size) return [];
  return FOOTBALL.flatMap((d) => {
    const sa = a.get(d.key);
    const sh = h.get(d.key);
    if (sa == null || sh == null) return [];
    // Said as people read them (the cold read took "9-15" and "3-29" for scores or dates): a rate "9 of 15", a count-and-yards its count.
    const say = (s: string) => (d.as === "rate" ? s.replace(/^(\d+)-(\d+)$/, "$1 of $2") : d.as === "first" ? s.split("-")[0] : s);
    return [{ key: d.key, label: d.label, group: d.group, shown: [say(sa), say(sh)] as [string, string], value: [valueOf(sa, d.as), valueOf(sh, d.as)] as [number | null, number | null], lower: !!d.lower }];
  });
}

const CATEGORIES: { key: LeaderRow["key"]; label: string; season: string }[] = [
  { key: "passing", label: "Passing", season: "passingYards" },
  { key: "rushing", label: "Rushing", season: "rushingYards" },
  { key: "receiving", label: "Receiving", season: "receivingYards" },
];

function athleteOf(a: Raw): Omit<Leader, "stat" | "line" | "value"> {
  const full = str(a.displayName) ?? str(a.shortName) ?? "";
  return { id: str(a.id) ?? full, name: surname(full, str(a.lastName)), jersey: str(a.jersey), position: str(obj(a.position).abbreviation), photo: str(obj(a.headshot).href) };
}

/** A box table's columns by ESPN's names (`keys`; a box with its labels only, "C/ATT", "YDS", is read by them), and its yards'. */
function columnsOf(g: Raw, key: LeaderRow["key"]): { keys: string[]; yds: number } {
  const byLabel: Record<string, string> = { "C/ATT": "completions/passingAttempts", YDS: `${key}Yards`, TD: `${key}Touchdowns`, INT: "interceptions", CAR: "rushingAttempts", REC: "receptions" };
  const keys = arr(g.keys).length ? arr(g.keys).map((k) => String(k)) : arr(g.labels).map((l) => byLabel[String(l)] ?? String(l));
  return { keys, yds: keys.findIndex((k) => /Yards$/.test(k) && !/sack/i.test(k)) };
}

/** Everyone's yards in the box, a leaders' category each (MatchupGame.yards), by the provider's id or by name. */
function yardsOf(box: Raw, by: "id" | "name" = "id"): MatchupGame["yards"] {
  const out: MatchupGame["yards"] = {};
  const twice = new Set<string>();
  for (const team of arr(box.players).map(obj))
    for (const g of arr(team.statistics).map(obj)) {
      const c = CATEGORIES.find((x) => x.key === g.name);
      const at = c ? columnsOf(g, c.key).yds : -1;
      if (!c || at < 0) continue;
      for (const row of arr(g.athletes).map(obj)) {
        const id = by === "id" ? str(obj(row.athlete).id) : (str(obj(row.athlete).displayName)?.toLowerCase() ?? null);
        const n = num(arr(row.stats)[at]);
        if (!id || n === null) continue;
        if (by === "name" && out[c.key]?.[id] !== undefined) twice.add(`${c.key}:${id}`);
        (out[c.key] ??= {})[id] = n;
      }
    }
  for (const x of twice) delete out[x.split(":")[0] as LeaderRow["key"]]![x.slice(x.indexOf(":") + 1)];
  return out;
}

/** The game's leaders from its box score: the most yards a side, passing, rushing and receiving, each with their line. */
function gameLeaders(box: Raw, sides: [MatchupTeam, MatchupTeam]): LeaderRow[] {
  const players = arr(box.players).map(obj);
  const groupOf = (team: string, key: string) => obj(arr(players.find((p) => str(obj(p.team).id) === team)?.statistics).map(obj).find((g) => g.name === key));
  const best = (team: string, key: LeaderRow["key"]): Leader | null => {
    const g = groupOf(team, key);
    const { keys, yds } = columnsOf(g, key);
    if (yds < 0) return null;
    let top: { a: Raw; stats: string[]; v: number } | null = null;
    for (const row of arr(g.athletes).map(obj)) {
      const stats = arr(row.stats).map((s) => String(s));
      const v = num(stats[yds]) ?? 0;
      if (!top || v > top.v) top = { a: obj(row.athlete), stats, v };
    }
    if (!top) return null;
    const at = (k: string) => top!.stats[keys.indexOf(k)];
    const td = Number(at(`${key}Touchdowns`) ?? 0);
    const rest =
      key === "passing"
        ? [at("completions/passingAttempts"), td ? `${td} TD` : null, Number(at("interceptions") ?? 0) ? `${at("interceptions")} INT` : null]
        : key === "rushing"
          ? [`${at("rushingAttempts")} car`, td ? `${td} TD` : null]
          : [`${at("receptions")} rec`, td ? `${td} TD` : null];
    return { ...athleteOf(top.a), stat: `${top.v.toLocaleString("en-US")} yds`, line: rest.filter(Boolean).join(" · "), value: top.v };
  };
  const rows = CATEGORIES.map((c) => ({ key: c.key, label: c.label, sides: [best(sides[0].id, c.key), best(sides[1].id, c.key)] as [Leader | null, Leader | null] }));
  return rows.filter((r) => r.sides[0] || r.sides[1]);
}

/** The season's leaders going in (the summary's `leaders` before kickoff: each team's top passer, rusher and receiver this season). */
function seasonLeaders(raw: unknown, sides: [MatchupTeam, MatchupTeam]): LeaderRow[] {
  const teams = arr(raw).map(obj);
  const of = (team: string, name: string): Leader | null => {
    const t = teams.find((x) => str(obj(x.team).id) === team);
    const cat = arr(t?.leaders).map(obj).find((c) => c.name === name);
    const top = obj(arr(cat?.leaders)[0]);
    if (!Object.keys(top).length) return null;
    // "3,054 YDS, 21 TD, 8 INT" read as people say it: the yards to lead ("3,054 yds"), the rest under it ("21 TD · 8 INT").
    const parts = (str(top.displayValue) ?? "").split(/,\s+/).map((p) => p.replace(/\bYDS\b/, "yds").replace(/\bCAR\b/, "car").replace(/\bREC\b/, "rec"));
    const yds = Math.max(0, parts.findIndex((p) => /yds$/.test(p)));
    return { ...athleteOf(obj(top.athlete)), stat: parts[yds] ?? "", line: parts.filter((_, i) => i !== yds).join(" · "), value: num(top.value) ?? 0 };
  };
  const rows = CATEGORIES.map((c) => ({ key: c.key, label: c.label, sides: [of(sides[0].id, c.season), of(sides[1].id, c.season)] as [Leader | null, Leader | null] }));
  return rows.filter((r) => r.sides[0] || r.sides[1]);
}

/** ESPN's predictor ({ homeTeam: { gameProjection }, awayTeam }) as away's and home's chance, summing to 100. */
function predictorOf(raw: unknown): [number, number] | null {
  const p = obj(raw);
  const h = num(obj(p.homeTeam).gameProjection);
  const a = num(obj(p.awayTeam).gameProjection);
  if (h == null && a == null) return null;
  const home = h ?? 100 - (a ?? 0);
  const away = a ?? 100 - home;
  const sum = home + away || 100;
  const awayPct = Math.round((away / sum) * 100);
  return [awayPct, 100 - awayPct];
}

/** A game's summary (as the live proxy keeps it) read for its matchup screen; null when it names no two teams. */
export function matchupGameOf(summary: unknown, event: string): MatchupGame | null {
  const s = obj(summary);
  const comp = obj(arr(obj(s.header).competitions)[0]);
  const cs = arr(comp.competitors).map(obj);
  if (cs.length < 2) return null;
  const teams = cs.map(teamOf);
  const away = teams.find((t) => !t.home) ?? teams[0];
  const home = teams.find((t) => t.home && t !== away) ?? teams.find((t) => t !== away)!;
  const sides: [MatchupTeam, MatchupTeam] = [away, home];
  const type = obj(obj(comp.status).type);
  const state = type.state === "in" ? "in" : type.state === "post" ? "post" : "pre";
  const box = obj(s.boxscore);
  const begun = state !== "pre";
  const leaders = begun ? gameLeaders(box, sides) : seasonLeaders(s.leaders, sides);
  const tv = arr(comp.broadcasts).map(obj).find((b) => str(obj(b.media).shortName));
  // The last play: the current drive's last (football), else the play log's last.
  const drivePlays = arr(obj(obj(s.drives).current).plays).map(obj);
  const lastPlay = drivePlays[drivePlays.length - 1] ?? arr(s.plays).map(obj).slice(-1)[0] ?? null;
  const ball = cs.find((c) => c.possession === true);
  return {
    id: str(comp.id) ?? event,
    at: str(comp.date),
    state,
    detail: str(type.shortDetail) ?? str(type.detail),
    network: tv ? str(obj(tv.media).shortName) : null,
    sides,
    stats: begun ? statsOf(box, sides) : [],
    leaders,
    leadersOf: leaders.length ? (begun ? "game" : "season") : null,
    yards: begun ? yardsOf(box) : {},
    ...(begun ? { yardsByName: yardsOf(box, "name") } : {}),
    predictor: begun ? null : predictorOf(s.predictor),
    live:
      state === "in"
        ? { play: lastPlay ? str(lastPlay.text) : null, down: lastPlay ? str(obj(lastPlay.end).shortDownDistanceText) : null, ball: ball ? str(obj(ball.team).id) : null }
        : null,
  };
}
