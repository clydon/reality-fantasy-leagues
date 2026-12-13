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
