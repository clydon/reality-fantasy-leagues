"use client";

import { ChevronRight, X } from "lucide-react";
import { useCloseChamp, type CouchHub, type Home, type PlayingGame } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { PersonTile } from "../show/people-look";
import { ShowArt } from "../ui/show-bar";
import { PlaceChip } from "../ui/place-chip";
import { toast } from "../ui/toast";
import { openStartGame } from "../couch/start-game";
import { seasonTail, seasonWord } from "@/lib/game/season-name.js";

// Home's champion plate (docs/design-round/l1-views-shape.md §4; the user's answer 2, 2026-12-19: "The champion plate stays until the
// next game on that show starts, and can be dismissed"). After your reveal of a season's last episode, its games' winners: a title
// that says yours first ("YOU WON LINEUP LEAGUE AND 2 MORE"), then a row a game, the title's first: the winner's face (yours ringed), its
// name, and who won and how under it (lane 7 part 13: the faces and their tags stood apart from the lines that named the same games, and
// the title's own game never said how it was won). No yellow (there's no move). It stays until a game on that show starts again or you close it; closing is kept on the
// account (/api/me/champ), with Undo. Read from the couch's hub (couch-hub.ts: each game's life, words and winners as you've seen it),
// so nothing shows past your mark.

export interface Champ {
  seasonId: string;
  /** "Season 51", or the show's name where the season has no number. */
  season: string;
  /** The tag: the show with its season ("Survivor 51"), so someone on two shows knows which. */
  tag: string;
  artUrl: string | null;
  showName: string;
  /** The season itself is over, not only your games on it (short games can end before it does). */
  over: boolean;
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
    // Not while the only games over still wait on someone (Bingo, your own pace): nobody has won yet.
    if (closed.has(seasonId) || !xs.length || !xs.every((g) => g.life === "end") || xs.every((g) => g.waiting)) continue;
    const showId = xs[0].showId;
    if (showId && games.some((g) => g.showId === showId && g.seasonId !== seasonId && playing(g))) continue;
    const s = home.shows.find((x) => x.seasonId === seasonId);
    const named = (s?.show.name ?? xs[0].label).replace(/^The /, "").replace(/\s*\([^)]*\)\s*$/, "");
    out.push({ seasonId, tag: `${named}${seasonTail(s)}`, season: seasonWord(s) || (s?.seasonName ?? xs[0].label), artUrl: s?.show.backdropUrl || s?.show.artUrl || xs[0].artUrl, showName: s?.show.name ?? xs[0].label, over: !s?.episodeCount || Math.max(...xs.map((g) => g.through)) >= s.episodeCount, games: xs });
  }
  return out[0] ?? null;
}

const first = (s: string) => s.split(" ")[0];
const isYou = (meId: string, w: { userId: string | null }) => w.userId === meId;
/** Won by nobody alone: two or more level at the top, not a win you share as a couch or a team. */
const tiedTop = (g: PlayingGame) => !g.together && (g.winners ?? []).length > 1;

/** The title, in caps by its type: your win first ("You won Lineup League and 2 more", every kind of win of yours counted, a tie never),
 *  then your team's, the couch's, a tie of yours ("You and Riley tied in Pool Party"), else the season. */
function titleOf(c: Champ, meId: string): { text: string; game: PlayingGame | null } {
  const mine = c.games.filter((g) => g.won && !g.waiting);
  const wins = mine.filter((g) => !tiedTop(g));
  const game = wins.find((g) => !g.together) ?? wins.find((g) => g.together === "team") ?? wins[0] ?? null;
  if (game) {
    const who = !game.together ? "You" : game.together === "team" ? "Your team" : "The couch";
    return { text: `${who} won ${game.name}${wins.length > 1 ? ` and ${wins.length - 1} more` : ""}`, game };
  }
  const tied = mine[0];
  if (tied) {
    const others = (tied.winners ?? []).filter((w) => !isYou(meId, w)).map((w) => first(w.name));
    return { text: `You and ${others.length === 1 ? others[0] : `${others.length} more`} tied in ${tied.name}`, game: tied };
  }
  // Short games over in a season still going never say the season is (part 13).
  return { text: c.over ? `${c.season} is over` : c.games.length === 1 ? `${c.games[0].name} is over` : "Your games are over", game: null };
}

/** Your finish in a game, for the rows' order: a win first, then by place (the chip: "Won", "2nd"), one still waiting on someone last. */
const finishOf = (g: PlayingGame) => (g.waiting ? 100 : g.won ? 0 : Number.parseInt(g.chip ?? "", 10) || 99);

/** Who won a game, at the row's start: one face, yours ringed in the ink; a game won together or tied, two of them overlapped. */
function WinnerFaces({ g, meId, delay }: { g: PlayingGame; meId: string; delay: number }) {
  const all = g.winners ?? [];
  // You where you're one of them, drawn over the other: a win of yours wears your face.
  const you = all.find((w) => isYou(meId, w));
  const two = you && all.length > 1 ? [all.find((w) => w !== you)!, you] : all.slice(0, 2);
  const yours = !!g.won && !g.waiting;
  if (two.length < 2)
    return (
      <span aria-hidden data-champion-face={g.leagueId} className={`roll-in relative flex-none ${g.waiting ? "opacity-50" : ""}`} style={{ animationDelay: `${delay}ms` }}>
        {two[0] ? <PersonTile id={two[0].userId ?? two[0].name} name={two[0].name} size={36} /> : <span className="block size-9" />}
        {yours && <i data-champion-yours className="pointer-events-none absolute inset-0 rounded-[6px] shadow-[inset_0_0_0_2.5px_var(--foreground)]" />}
      </span>
    );
  return (
    <span aria-hidden data-champion-face={g.leagueId} className="roll-in relative size-9 flex-none" style={{ animationDelay: `${delay}ms` }}>
      {two.map((w, i) => (
        <span key={w.userId ?? w.name} className={`absolute rounded-[5px] shadow-[0_0_0_2px_var(--background)] ${i ? "bottom-0 right-0" : "left-0 top-0"}`}>
          <PersonTile id={w.userId ?? w.name} name={w.name} size={24} />
          {yours && w === you && <i data-champion-yours className="pointer-events-none absolute inset-0 rounded-[5px] shadow-[inset_0_0_0_2px_var(--foreground)]" />}
        </span>
      ))}
    </span>
  );
}

export function ChampionPlate({ champ, meId, couchId = null }: { champ: Champ; meId: string; couchId?: string | null }) {
  const close = useCloseChamp();
  const { text, game } = titleOf(champ, meId);
  // The title's game first, so its how is said; then your wins, then your best places (the check: two losses were named while three wins
  // hid in "and 9 more").
  const rows = [...(game ? [game] : []), ...champ.games.filter((g) => g !== game).sort((a, b) => finishOf(a) - finishOf(b))];
  const shown = rows.slice(0, 3);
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
          <span className="gp-tag-in type-caption mt-1 bg-secondary py-[5px] pl-[9px] pr-[18px] text-detail tracking-[0.06em] text-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_9px)_100%,0_100%)]">{champ.tag}</span>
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
          <h2 data-champion-title className={`type-caption italic leading-[0.95] text-balance [text-shadow:0_2px_20px_rgba(0,0,0,.5)] motion-safe:animate-[champ-rise_300ms_cubic-bezier(0.16,1,0.3,1)_both] ${long ? "text-[26px]" : "text-[30px]"}`}>
            {/* The game's name whole on a line ("You won Bank / Night" broke it in two). */}
            {game && game.name.length <= 18 && text.includes(game.name) ? (
              <>
                {text.slice(0, text.indexOf(game.name))}
                <span className="whitespace-nowrap">{game.name}</span>
                {text.slice(text.indexOf(game.name) + game.name.length)}
              </>
            ) : (
              text
            )}
          </h2>
        </NavLink>
        {/* A row a game, each its own way in (the check: every line opened the title's game), the set plate's own form; the count opens the
            Games sheet, as the set plate's does. */}
        <span className="-mt-1 mr-1.5 flex flex-col">
          {shown.map((g, i) => (
            <NavLink key={g.leagueId} href={paths.gamePage(champ.seasonId, g.leagueId)} data-champion-line className="nd-press flex min-h-[52px] items-center gap-3 border-t border-white/10 py-2 first:border-t-0">
              <WinnerFaces g={g} meId={meId} delay={120 + i * 60} />
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <b className="text-row font-bold leading-tight">{g.name}</b>
                <span className="text-body-small leading-snug text-muted-foreground">{g.fact ?? g.line ?? ""}</span>
              </span>
              {/* Your finish where the Games row has it, never the line's tail (part 13's check: it was what wrapped); a win says itself. */}
              {g.chip && !g.won && <PlaceChip form={g.chip} tone="muted" />}
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </NavLink>
          ))}
          {rows.length > shown.length && (
            <button type="button" data-champion-more onClick={() => openStartGame({ couchId })} className="nd-press flex min-h-11 items-center gap-1 border-t border-white/10 text-left text-body-small font-semibold text-muted-foreground">
              and {rows.length - shown.length} more {rows.length - shown.length === 1 ? "game" : "games"}
              <ChevronRight className="size-4 flex-none" aria-hidden />
            </button>
          )}
        </span>
      </div>
    </section>
  );
}
