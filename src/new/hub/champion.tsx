"use client";

import { ChevronRight, X } from "lucide-react";
import { useCloseChamp, type CouchHub, type Home, type PlayingGame } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { PersonTile } from "../show/people-look";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";

// Home's champion plate (docs/design-round/l1-views-shape.md §4; the user's answer 2, 2026-12-19: "The champion plate stays until the
// next game on that show starts, and can be dismissed"). After your reveal of a season's last episode, its games' winners: a title
// that says yours first ("YOU WON LINEUP LEAGUE AND 2 MORE"), then a row a game, the title's first: the winner's face (yours ringed), the
// game's name and how it ended. (The faces stood in a row of their own with each game's name in 52 px under them, and long names ran into
// each other: the user, 2026-12-21. The redesign's part 13 has the same rows with more to say; it replaces this one.)
// No yellow (there's no move). It stays until a game on that show starts again or you close it; closing is kept on the
// account (/api/me/champ), with Undo. Read from the couch's hub (couch-hub.ts: each game's life, words and winners as you've seen it),
// so nothing shows past your mark.

export interface Champ {
  seasonId: string;
  /** "Season 51", or the show's name where the season has no number. */
  season: string;
  artUrl: string | null;
  showName: string;
  games: PlayingGame[];
}

/** The season to crown, if any: every game of yours on it over (as you've seen it) and none archived, no game on that show playing in
 *  another season, and not closed. The newest such season. */
export function championOf(home: Home, hub: CouchHub | undefined): Champ | null {
  const games = hub?.games ?? [];
  const closed = new Set(home.user.champClosed ?? []);
  const bySeason = new Map<string, PlayingGame[]>();
  for (const g of games) if (!g.archived) bySeason.set(g.seasonId, [...(bySeason.get(g.seasonId) ?? []), g]);
  const playing = (g: PlayingGame) => g.life === "mid" || g.life === "final";
  const out: Champ[] = [];
  for (const [seasonId, xs] of bySeason) {
    if (closed.has(seasonId) || !xs.length || !xs.every((g) => g.life === "end")) continue;
    const showId = xs[0].showId;
    if (showId && games.some((g) => g.showId === showId && g.seasonId !== seasonId && playing(g))) continue;
    const s = home.shows.find((x) => x.seasonId === seasonId);
    const num = s?.seasonNumber ?? null;
    out.push({ seasonId, season: num ? `Season ${num}` : (s?.seasonName ?? xs[0].label), artUrl: s?.show.backdropUrl || s?.show.artUrl || xs[0].artUrl, showName: s?.show.name ?? xs[0].label, games: xs });
  }
  return out[0] ?? null;
}

const first = (s: string) => s.split(" ")[0];
const isYou = (meId: string, w: { userId: string | null }) => w.userId === meId;

/** The title, in caps by its type: your win first ("You won Lineup League and 2 more", a tie "You and Riley tied in Pool Party"), else the
 *  season. */
function titleOf(c: Champ, meId: string): { text: string; game: PlayingGame | null } {
  const mine = c.games.filter((g) => (g.winners ?? []).some((w) => isYou(meId, w)));
  const alone = mine.find((g) => (g.winners ?? []).length === 1);
  const wins = mine.filter((g) => (g.winners ?? []).length === 1).length;
  if (alone) return { text: `You won ${alone.name}${wins > 1 ? ` and ${wins - 1} more` : ""}`, game: alone };
  const tied = mine[0];
  if (tied) {
    const others = (tied.winners ?? []).filter((w) => !isYou(meId, w)).map((w) => first(w.name));
    return { text: `You and ${others.length === 1 ? others[0] : `${others.length} more`} tied in ${tied.name}`, game: tied };
  }
  return { text: `${c.season} is over`, game: null };
}

export function ChampionPlate({ champ, meId }: { champ: Champ; meId: string }) {
  const close = useCloseChamp();
  const { text, game } = titleOf(champ, meId);
  // The title's game first, then the rest of yours, then everyone else's.
  const mine = (g: PlayingGame) => (g.winners ?? []).some((w) => isYou(meId, w));
  const rows = [...(game ? [game] : []), ...champ.games.filter((g) => g !== game).sort((a, b) => Number(mine(b)) - Number(mine(a)))];
  const shown = rows.slice(0, 4);
  const to = paths.gamePage(champ.seasonId, (game ?? champ.games[0]).leagueId);
  const long = text.length > 18;
  return (
    <section data-champion={champ.seasonId} className="dark relative isolate mx-4 mt-1 overflow-hidden rounded-[4px] text-foreground shadow-[0_18px_40px_rgba(0,0,0,.45)]">
      <span className="absolute inset-0 -z-[2] overflow-hidden">
        <ShowArt seasonId={`champ-${champ.seasonId}`} artUrl={champ.artUrl} name={champ.showName} bare className="size-full" />
      </span>
      <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(16,14,21,.45)_0%,rgba(16,14,21,.78)_42%,rgba(16,14,21,.96)_100%)]" />
      <div className="flex flex-col gap-3 p-3.5 pr-2">
        <div className="flex items-start gap-2">
          <span className="gp-tag-in type-caption mt-1 bg-secondary py-[5px] pl-[9px] pr-[18px] text-detail tracking-[0.06em] text-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_9px)_100%,0_100%)]">{champ.season}</span>
          <span className="flex-1" />
          <button
            type="button"
            data-champion-close
            aria-label={`Close ${champ.season}'s results`}
            onClick={() => {
              close(champ.seasonId);
              toast(`${champ.season}'s results closed`, { undo: () => close(champ.seasonId, true) });
            }}
            className="nd-press -mt-1.5 grid size-11 flex-none place-items-center text-muted-foreground"
          >
            <X className="size-[18px]" strokeWidth={2.5} aria-hidden />
          </button>
        </div>
        <NavLink href={to} data-champion-open className="flex flex-col gap-3 pr-1.5">
          <h2 data-champion-title className={`type-caption italic leading-[0.95] [text-shadow:0_2px_20px_rgba(0,0,0,.5)] motion-safe:animate-[champ-rise_300ms_cubic-bezier(0.16,1,0.3,1)_both] ${long ? "text-[26px]" : "text-[30px]"}`}>
            {text}
          </h2>
        </NavLink>
        <span className="-mt-1 mr-1.5 flex flex-col">
          {shown.map((g, i) => {
            const w = (g.winners ?? []).find((x) => isYou(meId, x)) ?? (g.winners ?? [])[0];
            return (
              <NavLink key={g.leagueId} href={paths.gamePage(champ.seasonId, g.leagueId)} data-champion-line className="nd-press flex min-h-[52px] items-center gap-3 border-t border-white/10 py-2 first:border-t-0">
                <span aria-hidden data-champion-face={g.leagueId} className="roll-in relative size-9 flex-none" style={{ animationDelay: `${120 + i * 60}ms` }}>
                  {w && <PersonTile id={w.userId ?? w.name} name={w.name} size={36} />}
                  {/* Yours ringed in the ink. */}
                  {mine(g) && <i data-champion-yours className="pointer-events-none absolute inset-0 rounded-[6px] shadow-[inset_0_0_0_2.5px_var(--foreground)]" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-px">
                  <b className="text-row font-bold leading-tight">{g.name}</b>
                  <span className="text-body-small leading-snug text-muted-foreground">{g.line ?? ""}</span>
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            );
          })}
          {rows.length > shown.length && <span className="border-t border-white/10 py-2 text-body-small text-muted-foreground">and {rows.length - shown.length} more</span>}
        </span>
      </div>
    </section>
  );
}
