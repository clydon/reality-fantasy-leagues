// A game's summary cut to what the app reads: the server's (live-proxy.ts, for every phone) and, while ESPN refuses the server, the
// phone's own (direct.ts). ESPN's ~1 MB with its news, videos and win probability, to its header, box score, plays and the like. Pure.

/** The sections of a game's summary the sports' readers read (src/lib/sports: header, boxscore, plays, drives, ...). */
const SUMMARY_KEEPS = ["header", "boxscore", "plays", "drives", "scoringPlays", "rosters", "keyEvents", "format", "commentary"];

/** A summary cut to what's read; its line (pickcenter) to the first, the only one read. */
export function trimSummary(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of SUMMARY_KEEPS) if (raw[k] !== undefined) out[k] = raw[k];
  if (Array.isArray(raw.pickcenter) && raw.pickcenter.length) out.pickcenter = [raw.pickcenter[0]];
  // The game's injury report (the live view's Players card: live-status.ts readInjuries), each line cut to who, the status, when and why.
  type Hurt = { status?: unknown; date?: unknown; athlete?: { id?: unknown; displayName?: unknown; position?: { abbreviation?: unknown } }; details?: { type?: unknown } };
  if (Array.isArray(raw.injuries))
    out.injuries = (raw.injuries as { team?: { id?: unknown }; injuries?: Hurt[] }[]).map((t) => ({
      team: { id: t?.team?.id },
      injuries: (Array.isArray(t?.injuries) ? t.injuries : []).map((i) => ({ status: i?.status, date: i?.date, athlete: { id: i?.athlete?.id, displayName: i?.athlete?.displayName, position: { abbreviation: i?.athlete?.position?.abbreviation } }, details: { type: i?.details?.type } })),
    }));
  // The matchup screen's (src/lib/sports/matchup-game.ts): each team's leaders (before kickoff, the season's: its top passer, rusher
  // and receiver), each category's first only, its athlete cut to who they are; and the predictor's two chances.
  type Lead = { name?: unknown; displayName?: unknown; leaders?: { displayValue?: unknown; value?: unknown; athlete?: { id?: unknown; displayName?: unknown; shortName?: unknown; lastName?: unknown; jersey?: unknown; headshot?: { href?: unknown }; position?: { abbreviation?: unknown } } }[] };
  if (Array.isArray(raw.leaders))
    out.leaders = (raw.leaders as { team?: { id?: unknown }; leaders?: Lead[] }[]).map((t) => ({
      team: { id: t?.team?.id },
      leaders: (Array.isArray(t?.leaders) ? t.leaders : []).map((c) => {
        const top = Array.isArray(c?.leaders) ? c.leaders[0] : undefined;
        const a = top?.athlete;
        return { name: c?.name, displayName: c?.displayName, leaders: top ? [{ displayValue: top.displayValue, value: top.value, athlete: { id: a?.id, displayName: a?.displayName, shortName: a?.shortName, ...(a?.lastName ? { lastName: a.lastName } : {}), jersey: a?.jersey, headshot: { href: a?.headshot?.href }, position: { abbreviation: a?.position?.abbreviation } } }] : [] };
      }),
    }));
  const pr = raw.predictor as { homeTeam?: { id?: unknown; gameProjection?: unknown }; awayTeam?: { id?: unknown; gameProjection?: unknown } } | undefined;
  if (pr && typeof pr === "object") out.predictor = { homeTeam: { id: pr.homeTeam?.id, gameProjection: pr.homeTeam?.gameProjection }, awayTeam: { id: pr.awayTeam?.id, gameProjection: pr.awayTeam?.gameProjection } };
  return out;
}
