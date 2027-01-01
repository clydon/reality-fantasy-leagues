"use client";

import { useMemo } from "react";
import { useMakeOptions, useLeaguePlayers, type Home, type MakePlayer } from "../data";
import * as MG from "@/lib/sports/make-game";
import type { CastStats } from "@/lib/game/cast-stats";
import type { TableRow } from "@/lib/stats/table";
import { useHeldFrom } from "../sports/held";
import { useShowColour } from "../tune-in";
import { isTeamBadge } from "../ui/team-pictures";
import { castFor, hexOf, inTurn, mixed, type CoverFace, type CoverSeat, type CoverTeam, type CoverWorld } from "./cast";

// Who and what the covers are drawn from, read the way the app already has it: a show's cast as far as you've seen (the Cast tab's own read), a sport's players from tonight's two teams or
// its table of the season. Nothing here is asked for a cover alone but those two, once each.

/** You first, then the rest of your couch; on none, you alone. */
export function seatsOf(home: Home | undefined, couchId: string | null | undefined): CoverSeat[] {
  const me = home?.user ? { id: home.user.id, name: home.user.name } : null;
  const members = home?.couches.find((c) => c.id === couchId)?.members ?? [];
  const others = members.filter((m) => m.userId !== me?.id).map((m) => ({ id: m.userId, name: m.name }));
  return me ? [me, ...others] : others;
}

/** A show's. `again`: watched from the start again, so everybody's in it. */
export function useShowWorld({ seasonId, art, stats, seats, again = false }: { seasonId: string; art: string | null; stats: CastStats | undefined; seats: CoverSeat[]; again?: boolean }): CoverWorld {
  const colour = useShowColour(seasonId, art);
  return useMemo(() => {
    // (An award show's people are its nominees: three empty faces stood where they are.)
    const nominees = (stats?.nominees ?? []).map((n) => ({ ...n, out: null }));
    const cast = castFor(nominees.length ? nominees : ((stats?.cast ?? []) as CastStats["cast"]), { again, seen: stats?.through ?? 0 });
    return { sport: false, art, colour, ...cast, couch: seats, teams: [], waiting: !stats };
  }, [stats, again, art, colour, seats]);
}

/** What each sport's counted in, and what somebody does to score, as short as a cover has room for. */
const STATS: Record<string, string[]> = { football: ["YDS", "TD", "REC"], basketball: ["PTS", "REB", "AST"], baseball: ["HR", "RBI", "SB"], hockey: ["G", "A", "SOG"], soccer: ["G", "A", "SOT"] };
const SCORES: Record<string, string> = { football: "TD?", basketball: "3 PT?", baseball: "HR?", hockey: "GOAL?", soccer: "GOAL?" };

const worth = (points: Record<string, number> | null, of: Record<string, number>, games = 1) => (points && games > 0 ? Object.entries(points).reduce((t, [k, v]) => t + (of[k] ?? 0) * v, 0) / games : null);
const round = (n: number | null) => (n == null || n <= 0 ? null : Math.round(n * 10) / 10);

/** The best of a list first by what they're worth, a position at a time, so it isn't every quarterback there is. */
const best = <T extends { pos: string | null; worth: number }>(xs: T[], most: number) => mixed([...xs].sort((a, b) => b.worth - a.worth), (x) => x.pos ?? "").slice(0, most);

/** A sport's. `tonight`: tonight's two teams' own players; else the league's best known, and theirs till there are any. */
export function useSportWorld({ league, teams, sides, line, points, tonight, couchId, seats }: { league: string; teams: CoverTeam[]; /** The two teams' ids, the visitors first. */ sides: string[]; line: number | null; points: Record<string, number> | null; tonight: boolean; couchId: string | null; seats: CoverSeat[] }): CoverWorld {
  const held = useHeldFrom(league, !tonight);
  const table = useLeaguePlayers(league, held.from, !tonight && held.known, null, true);
  const known = useMemo<CoverFace[]>(() => {
    const rows = ((table.data?.rows ?? []) as TableRow[]).filter((r) => r.photo && !isTeamBadge(r.photo) && r.games > 0);
    const most = Math.max(0, ...rows.map((r) => r.games));
    const real = rows.filter((r) => r.games >= most / 2).map((r) => ({ r, pos: r.sub, worth: worth(points, r.stats, r.games) ?? 0 }));
    return best(real, 24).map(({ r, worth: w }) => ({ name: r.short, photo: r.photo, colour: hexOf(r.tag?.colour), points: round(w) }));
  }, [table.data, points]);
  const idle = !tonight && !(table.isFetched && !known.length);
  const opts = useMakeOptions(idle ? null : league, idle ? [] : sides, couchId);
  const theirs = useMemo<CoverFace[]>(() => {
    const colour = new Map(sides.map((id, i) => [id, teams[i]?.color ?? null]));
    const of = (id: string) => {
      const xs = ((opts.data?.players ?? []) as MakePlayer[]).filter((p) => p.team === id && p.headshot && !isTeamBadge(p.headshot) && !/^(o|out|ir)$/i.test(p.injury ?? ""));
      const lead = MG.amountsOf(league)[0]?.key ?? "";
      return best(xs.map((p) => ({ p, pos: p.position, worth: worth(points, p.avg) || (p.avg[lead] ?? 0) })), 8).map(({ p }) => ({ name: p.short, photo: p.headshot, colour: colour.get(id) ?? null, points: round(worth(points, p.avg)) }));
    };
    return sides.length === 2 ? inTurn(of(sides[0]), of(sides[1])) : [];
  }, [opts.data, sides, teams, league, points]);
  const family = league.split("/")[0];
  return useMemo(() => {
    const people = tonight ? theirs : known.length ? known : theirs;
    return { sport: true, art: null, people, gone: [], couch: seats, teams, line, stats: STATS[family], scores: SCORES[family], waiting: !people.length && (tonight ? !opts.isFetched : !table.isFetched) };
  }, [tonight, theirs, known, seats, teams, line, family, opts.isFetched, table.isFetched]);
}
