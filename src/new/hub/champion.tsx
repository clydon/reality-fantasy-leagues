"use client";

import { ChevronRight, X } from "lucide-react";
import { useCloseChamp, type CouchHub, type Home, type PlayingGame } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Tag } from "../show/watch-overview";
import { PersonTile } from "../show/people-look";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { openStartGame } from "../couch/start-game";

// Home's champion plate (docs/design-round/l1-views-shape.md §4; the user's answer 2, 2026-12-19: "The champion plate stays until the
// next game on that show starts, and can be dismissed"). After your reveal of a season's last episode, its games' winners: a title
// that says yours first ("YOU WON LINEUP LEAGUE"), a face a game (the winner, the game's word under it, yours ringed), then a line a
// game. No yellow (there's no move). It stays until a game on that show starts again or you close it; closing is kept on the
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

/** The title, in caps by its type: your win first ("You won Lineup League", a tie "You and Riley tied in Pool Party"), else the season. */
function titleOf(c: Champ, meId: string): { text: string; game: PlayingGame | null } {
  const mine = c.games.filter((g) => (g.winners ?? []).some((w) => isYou(meId, w)));
  const alone = mine.find((g) => (g.winners ?? []).length === 1);
  // The tally of your other wins with it (lane 7 part 3's check: five wins, the plate named two): "You won Couch Cup and 4 more".
  const more = mine.filter((g) => g !== alone && (g.winners ?? []).length === 1).length;
  if (alone) return { text: `You won ${alone.name}${more ? ` and ${more} more` : ""}`, game: alone };
  const tied = mine[0];
  if (tied) {
    const others = (tied.winners ?? []).filter((w) => !isYou(meId, w)).map((w) => first(w.name));
    return { text: `You and ${others.length === 1 ? others[0] : `${others.length} more`} tied in ${tied.name}`, game: tied };
  }
  return { text: `${c.season} is over`, game: null };
}

/** Your finish in a game, for the lines' order: a win first, then by place (the chip: "Won", "2nd"), a game with none last. */
const finishOf = (g: PlayingGame) => (g.won ? 0 : Number.parseInt(g.chip ?? "", 10) || 99);

export function ChampionPlate({ champ, meId, couchId = null }: { champ: Champ; meId: string; couchId?: string | null }) {
  const close = useCloseChamp();
  const { text, game } = titleOf(champ, meId);
  // Your wins first, then your best places (the check: two losses were named while three wins hid in "and 9 more").
  const lines = champ.games.filter((g) => g !== game).sort((a, b) => finishOf(a) - finishOf(b));
  const shown = lines.slice(0, 3);
  // Faces for the games the plate names, one row at most (lane 7 part 3: thirteen games drew three rows of faces before a word).
  const faced = [game ?? champ.games[0], ...shown].filter((g, i, all) => g && all.indexOf(g) === i);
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
          <span aria-hidden className="flex flex-wrap gap-x-3.5 gap-y-2">
            {faced.map((g, i) => {
              const w = (g.winners ?? [])[0];
              if (!w) return null;
              const you = isYou(meId, w);
              return (
                <span key={g.leagueId} data-champion-face={g.leagueId} className="roll-in flex w-[52px] flex-col items-center gap-1" style={{ animationDelay: `${120 + i * 60}ms` }}>
                  <span className="relative">
                    <PersonTile id={w.userId ?? w.name} name={w.name} size={36} />
                    {/* Yours ringed in the ink, drawn last. */}
                    {you && (
                      <i
                        data-champion-yours
                        className="pointer-events-none absolute inset-0 rounded-[7px] shadow-[0_0_0_2px_var(--background),0_0_0_4.5px_var(--foreground)] motion-safe:animate-[nd-fade-in_240ms_ease-out_both]"
                        style={{ animationDelay: `${180 + faced.length * 60}ms` }}
                      />
                    )}
                  </span>
                  <Tag id={g.leagueId} name={g.name} square on={you} wrap />
                </span>
              );
            })}
          </span>
        </NavLink>
        {/* A line a game, each its own way in (the check: every line opened the title's game); the count opens the Games sheet, as the
            set plate's does. */}
        {shown.length > 0 && (
          <span className="-mt-1 flex flex-col text-body-small leading-snug">
            {shown.map((g) => (
              <NavLink key={g.leagueId} href={paths.gamePage(champ.seasonId, g.leagueId)} data-champion-line className="nd-press flex min-h-11 items-center gap-2 pr-1.5">
                <span className="min-w-0 flex-1">
                  <b className="font-semibold">{g.name}</b>
                  <span className="text-muted-foreground"> · {g.line ?? ""}</span>
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            ))}
            {lines.length > shown.length && (
              <button type="button" data-champion-more onClick={() => openStartGame({ couchId })} className="nd-press flex min-h-11 items-center gap-1 text-left font-semibold text-muted-foreground">
                and {lines.length - shown.length} more {lines.length - shown.length === 1 ? "game" : "games"}
                <ChevronRight className="size-4 flex-none" aria-hidden />
              </button>
            )}
          </span>
        )}
      </div>
    </section>
  );
}
