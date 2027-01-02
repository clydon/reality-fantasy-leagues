// Projected stat lines (the user, 2026-12-13: "per game expected fantasy points ... translated to our scoring rubric ... it's a pretty
// important stat before a game starts, even during, we'd like to know if they reach their projected stats"). A projection is a stat
// line in the sport's own keys, so any game scores it at its own table (fantasy points, most yards, only touchdowns) as it scores a
// real line (statLine). NFL first, from Sleeper's weekly projections (Rotowire's numbers: api.sleeper.app/projections/nfl/<season>/
// <week>, undocumented; non-commercial terms, the user's call before production); a sport without a source projects nobody.
// Pure: the server reads and stamps them (server/sports/projections.ts), the tests share it.
import type { Stats } from "./sport";

/** Sleeper's NFL stat keys to football.ts's. Several of Sleeper's into one of ours add up (a team defense's touchdowns). */
const SLEEPER_NFL: Record<string, string> = {
  pass_cmp: "CMP",
  pass_att: "PATT",
  pass_yd: "PYDS",
  pass_td: "PTD",
  pass_int: "INT",
  pass_sack: "SACKED",
  pass_2pt: "P2PT",
  rush_att: "RATT",
  rush_yd: "RYDS",
  rush_td: "RTD",
  rush_2pt: "R2PT",
  rec: "REC",
  rec_tgt: "TGT",
  rec_yd: "RECYDS",
  rec_td: "RECTD",
  rec_2pt: "RE2PT",
  fum: "FUM",
  fum_lost: "FUML",
  kr_td: "KRTD",
  pr_td: "PRTD",
  pr_yd: "PRYDS",
  fgm: "FGM",
  fga: "FGA",
  fgm_0_19: "FGM0",
  fgm_20_29: "FGM20",
  fgm_30_39: "FGM30",
  fgm_40_49: "FGM40",
  fgm_50p: "FGM50",
  xpm: "XPM",
  xpa: "XPA",
};
/** A team defense's (Sleeper's DEF rows). */
const SLEEPER_DST: Record<string, string> = {
  gp: "DSTG",
  sack: "DSTSACK",
  int: "DSTINT",
  fum_rec: "DSTFR",
  def_td: "DSTTD",
  def_kr_td: "DSTTD",
  def_pr_td: "DSTTD",
  safe: "DSTSAF",
  blk_kick: "DSTBLK",
  pts_allow: "PA",
};

export interface SleeperRow {
  player_id: string;
  team?: string | null;
  stats?: Record<string, number> | null;
  player?: { first_name?: string | null; last_name?: string | null; position?: string | null; team?: string | null } | null;
}

/**
 * Sleeper's rows cut to what fromSleeper and matchSleeper read (a player's name, position and team, and the stats our keys take,
 * none that are 0): its week is about 2 MB as Sleeper sends it, and was read whole from the cache by every football game's read (the
 * hub's speed pass, 2026-12-13: seconds a load, and Neon's transfer). A row with nothing we score goes.
 */
export function slimSleeper(rows: SleeperRow[]): SleeperRow[] {
  const keep = new Set([...Object.keys(SLEEPER_NFL), ...Object.keys(SLEEPER_DST)]);
  const out: SleeperRow[] = [];
  for (const r of rows) {
    const stats: Record<string, number> = {};
    for (const [k, v] of Object.entries(r.stats ?? {})) if (keep.has(k) && typeof v === "number" && Number.isFinite(v) && v !== 0) stats[k] = v;
    if (!Object.keys(stats).length) continue;
    const p = r.player;
    out.push({ player_id: r.player_id, team: r.team ?? null, stats, player: p ? { first_name: p.first_name ?? null, last_name: p.last_name ?? null, position: p.position ?? null, team: p.team ?? null } : null });
  }
  return out;
}

/** A Sleeper row's stat line in football.ts's keys (a team defense's by its own map); null when it projects nothing. */
export function fromSleeper(row: SleeperRow): Stats | null {
  const s = row.stats;
  if (!s || !Object.keys(s).length) return null;
  const dst = row.player?.position === "DEF" || /^[A-Z]{2,3}$/.test(row.player_id);
  const map = dst ? SLEEPER_DST : SLEEPER_NFL;
  const out: Stats = {};
  for (const [k, v] of Object.entries(s)) {
    const ours = map[k];
    if (!ours || typeof v !== "number" || !Number.isFinite(v)) continue;
    out[ours] = Math.round(((out[ours] ?? 0) + v) * 100) / 100;
  }
  if (dst && out.DSTG === undefined) out.DSTG = 1;
  return Object.keys(out).length ? out : null;
}

/** A name as two lists compare it: lower case, letters and digits only, a suffix kept ("James Cook III" is "jamescookiii"). */
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

/** A person of the season as the match reads them: their id, name, team (its abbreviation, "BUF") and whether they're a team
 *  defense (a row named for the team: "Buffalo Bills D/ST"). */
export interface CastFor {
  id: string;
  name: string;
  team: string | null;
  dst: boolean;
}

/**
 * Each of `cast`'s projected line from Sleeper's rows: a player by name (and team where two share one), a team defense by its team.
 * Someone Sleeper doesn't project is left out (the screens say nothing rather than a 0).
 */
export function matchSleeper(rows: SleeperRow[], cast: CastFor[]): Map<string, Stats> {
  const byName = new Map<string, SleeperRow[]>();
  const byTeam = new Map<string, SleeperRow>();
  for (const r of rows) {
    if (r.player?.position === "DEF" || /^[A-Z]{2,3}$/.test(r.player_id)) {
      byTeam.set(String(r.team ?? r.player_id), r);
      continue;
    }
    const n = norm(`${r.player?.first_name ?? ""}${r.player?.last_name ?? ""}`);
    if (!n) continue;
    byName.set(n, [...(byName.get(n) ?? []), r]);
  }
  const out = new Map<string, Stats>();
  for (const c of cast) {
    const row = c.dst ? (c.team ? byTeam.get(c.team) : undefined) : ((list) => (list && list.length > 1 && c.team ? list.find((x) => x.team === c.team) : list?.[0]))(byName.get(norm(c.name)));
    const line = row ? fromSleeper(row) : null;
    if (line) out.set(c.id, line);
  }
  return out;
}

/** A player's projected yards in one game, for the matchup's most questions (BACKLOG 551: "each leader's projected yards"): their name
 *  as Sleeper has it, their team (a side's id), position, and the yards each way, as projected (a screen says them whole). `id`: who they
 *  are on their team's roster (the provider's id), once matched there (onRoster); null for someone it doesn't have. */
export interface ProjectedPlayer {
  id?: string | null;
  name: string;
  side: string;
  position: string | null;
  PYDS: number;
  RYDS: number;
  RECYDS: number;
  /** What he makes a game this season and in how many, for a sport that asks by that and not by yards (pace-breaks.ts averagesOf). */
  makes?: Stats;
}

/** The yards a most question asks about, each a projection's own number. */
export type YardStat = "PYDS" | "RYDS" | "RECYDS";

/** A name's first and last, for two lists that write one another way: no suffix ("Walker III", "Harrison Jr.") or punctuation ("D.J."). */
function nameParts(name: string): { first: string; last: string; full: string } {
  const words = name.replace(/[.,]/g, "").trim().split(/\s+/);
  if (words.length > 2 && /^(jr|sr|ii|iii|iv|v)$/i.test(words[words.length - 1])) words.pop();
  return { first: norm(words[0] ?? ""), last: norm(words.slice(1).join(" ")), full: norm(words.join("")) };
}

/**
 * Who on a team's roster a projected player is: their whole name first, then their surname and first initial ("Joshua Palmer" is "Josh
 * Palmer"), by position where two share those. Null when nobody there is them, or two still could be: never a guess.
 */
export function onRoster<P extends { name: string; position?: string | null }>(player: { name: string; position?: string | null }, roster: P[] | null | undefined): P | null {
  const me = nameParts(player.name);
  if (!me.full || !roster?.length) return null;
  const one = (hits: P[]): P | null => {
    if (hits.length < 2) return hits[0] ?? null;
    const same = hits.filter((p) => !!p.position && p.position === player.position);
    return same.length === 1 ? same[0] : null;
  };
  const whole = roster.filter((p) => nameParts(p.name).full === me.full);
  if (whole.length || !me.last) return one(whole);
  return one(roster.filter((p) => ((x) => x.last === me.last && x.first[0] === me.first[0])(nameParts(p.name))));
}

/** ESPN's abbreviations Sleeper writes another way. */
const SLEEPER_TEAM: Record<string, string> = { WSH: "WAS" };

/** The two teams' players with projected yards (passing, rushing or receiving), each side's most first, a dozen a side at most, each
 *  with who they are on their team's roster (`roster`, where it's been read). */
export function playersOf(rows: SleeperRow[], sides: { id: string; abbreviation: string | null; roster?: { id: string; name: string; position?: string | null }[] | null }[]): ProjectedPlayer[] {
  const out: ProjectedPlayer[] = [];
  for (const side of sides) {
    const team = side.abbreviation ? (SLEEPER_TEAM[side.abbreviation.toUpperCase()] ?? side.abbreviation.toUpperCase()) : null;
    if (!team) continue;
    const mine = rows
      .filter((r) => r.player?.position !== "DEF" && !/^[A-Z]{2,3}$/.test(r.player_id) && String(r.team ?? r.player?.team ?? "").toUpperCase() === team)
      .map((r) => ({
        name: `${r.player?.first_name ?? ""} ${r.player?.last_name ?? ""}`.trim(),
        side: side.id,
        position: r.player?.position ?? null,
        PYDS: r.stats?.pass_yd ?? 0,
        RYDS: r.stats?.rush_yd ?? 0,
        RECYDS: r.stats?.rec_yd ?? 0,
      }))
      .filter((p) => p.name && p.PYDS + p.RYDS + p.RECYDS >= 1)
      .sort((a, b) => b.PYDS + b.RYDS + b.RECYDS - (a.PYDS + a.RYDS + a.RECYDS))
      .slice(0, 12)
      .map((p) => ({ id: onRoster(p, side.roster)?.id ?? null, ...p }));
    out.push(...mine);
  }
  return out;
}

/** A person's projected number of a stat (PYDS, RYDS, RECYDS), whole, from the two teams' players: theirs by who they are (`id`, the
 *  provider's) where the players say, else by their side and surname (a suffix either way: "Walker" is "Walker III"), the most of that
 *  stat where two share one; null when nobody matches or they're projected none. */
export function projectedYards(players: ProjectedPlayer[] | null | undefined, side: string, surname: string, stat: string, id?: string | null): number | null {
  if (!players?.length || !["PYDS", "RYDS", "RECYDS"].includes(stat)) return null;
  const want = norm(surname);
  if (!want) return null;
  const last = (n: string) => norm(n.split(" ").slice(1).join(" ") || n);
  const hits = players.filter((p) => p.side === side && (id && p.id ? p.id === id : ((l) => l === want || l.startsWith(want) || want.startsWith(l))(last(p.name))));
  const best = Math.round(Math.max(0, ...hits.map((p) => p[stat as YardStat])));
  return best > 0 ? best : null;
}
