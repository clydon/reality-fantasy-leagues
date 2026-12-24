// What an invitation asks before it lets somebody in, and what it saves of them (welcome/invite.tsx). A show is watched at your own pace, so where you are
// in it comes first and nothing past it shows. A sport is live: there's no place in it to ask after or to keep, its scores show as they come or wait behind
// your own Sports scores switch, and its league is followed (the user, 2026-12-24, of "How far are you in NFL 2026?" on a week's picks).
interface Season {
  seasonId: string;
  aired: number;
  sportsLeague?: string;
}

/** The seasons to ask how far somebody is in: shows with something out. */
export const asksFar = <S extends Season>(seasons: S[]): S[] => seasons.filter((s) => !s.sportsLeague && s.aired > 0);

/** What joining saves: each show at where they said (nothing seen till they do), and each sport's league, once, with no place in it. */
export function placesOf(seasons: Season[], at: Record<string, number>): { follows: { seasonId: string; seenThrough: number }[]; leagues: { league: string }[] } {
  return {
    follows: seasons.filter((s) => !s.sportsLeague).map((s) => ({ seasonId: s.seasonId, seenThrough: Math.min(at[s.seasonId] ?? 0, s.aired) })),
    leagues: [...new Set(seasons.flatMap((s) => (s.sportsLeague ? [s.sportsLeague] : [])))].map((league) => ({ league })),
  };
}
