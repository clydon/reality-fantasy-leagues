"use client";

// Your games with nobody else on the couch in them, a line each, on a show's Games tab (docs/design-round/show-games-tab-spec.md, 4 and 6): whose you have,
// what the last episode gave you, and your place of how many. A tap is the game's page: whoever you play there is on it, and nobody here needs a bot's
// name. And a friend's, said in one line whatever they are: they're at their friend's own pace, so seen from further on they'd have them last.

import { Check, ChevronRight, X } from "lucide-react";
import { glanceOf } from "@/lib/game/glance";
import { epTitle } from "@/lib/game/show-words";
import { apartIn, bestFirst, heldAtEnd, heldBy, numberWords, soloPlace, type SoloPlace } from "@/lib/game/show-us";
import type { GameView } from "../../data";
import { ordinal } from "../../games";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { Avatar } from "../../ui/bars";
import { gameLine } from "../board";
import type { ShowData } from "../use-show";
import { DuelTile, hasTile } from "../matchup/small";
import { Hands } from "./hands";

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
const GRID = "grid grid-cols-[minmax(0,1fr)_minmax(38px,max-content)_minmax(44px,max-content)_16px] items-center gap-x-1.5";
const Go = () => <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />;

/** What one of your own games says of itself: your place, your number, your people and the last episode's. */
export function ownLine(show: ShowData, g: GameView) {
  const ctx = { next: show.upNext?.number ?? null, watcher: false };
  const gl = glanceOf(g, ctx);
  const l = gameLine(show, g, false);
  // A game in stages: its people are the stage's that played the last episode, or the one that's on.
  const stages = g.plays.kind === "staged" ? (show.play ?? []).filter((x) => x.stageOf === g.leagueId) : [];
  const on = stages.find((x) => x.from !== null && x.from <= g.through && (x.to === null || x.to >= g.through)) ?? stages.find((x) => !x.over) ?? g;
  // (No place where the game has none to say: calls that only the finale settles, or nobody else in it.)
  const place = gl.you && l.chip ? soloPlace(g, { place: gl.you.place, out: gl.you.out }, ordinal) : null;
  const number = place && numberWords(gl, g);
  return { place, n: gl.you?.place ?? 999, says: number || l.fact, cell: place && numberWords(gl, g, true), apart: number ? apartIn(l.fact) : null, night: l.over ? null : l.night, held: !on.you ? [] : on.over ? heldAtEnd(on, on.you) : heldBy(on, on.you), on };
}
export type OwnLine = ReturnType<typeof ownLine>;

/** How your own list reads in a few words, over it: "1st in 4 of 10", of all that are on it. Null where you're first in none, and for one game, whose line
 *  says it. */
const firstsSay = (places: (SoloPlace | null)[]) => ((n) => (n && places.length > 1 ? `1st in ${n} of ${places.length}` : null))(places.filter((p) => p?.first).length);

/** Your number, and how far ahead or behind that is where there's room left on the line: a second line for it would be a taller row in every game. (It's
 *  as wide as the number alone when the line's laid out; what's left over is the other's, which drops out of sight whole where it doesn't fit.) */
const YourNumber = ({ says, apart }: { says: string; apart: string }) => (
  <span className="grid flex-auto grid-cols-[max-content_minmax(0,1fr)] text-detail leading-[18px] text-muted-foreground">
    <span>{says}</span>
    <span data-apart className="flex h-[18px] w-0 min-w-full flex-wrap overflow-hidden whitespace-pre">
      <i className="h-full w-0" />
      <span>{` · ${apart}`}</span>
    </span>
  </span>
);

/** `ep`: the last episode you've seen. `under`: there's a table of all of us over it, so it says whose these are. */
export function Solo({ show, games, ep, under }: { show: ShowData; games: { g: GameView; name: string }[]; ep: number | null; under: boolean }) {
  const seasonId = show.header?.seasonId ?? "";
  const xs = bestFirst(games.map((x) => ({ ...x, ...ownLine(show, x.g) })));
  const firsts = firstsSay(xs.map((x) => x.place));
  return (
    <div data-solo={xs.length} className="overflow-hidden rounded-[4px] bg-card">
      <div className={`${GRID} min-h-10 px-3.5 py-1.5 text-badge font-semibold text-muted-foreground`}>
        <span className="leading-tight">
          {under ? "You and the bots" : firsts && <span data-solo-firsts className="text-detail text-foreground">{firsts}</span>}
          {xs.length > 1 && <span className="mt-0.5 block font-normal">Best first</span>}
        </span>
        <span className="whitespace-nowrap text-right">{ep ? epTitle(show.words, ep, "short") : ""}</span>
        <span className="text-right">Place</span>
        <span />
      </div>
      {xs.map((x) => {
        // (Its own last episode, where it isn't the column's: a game that hasn't counted it, or ended before it.)
        const night = x.g.through === ep ? x.night : null;
        const said = [x.name, x.place && (x.place.word === "Level" ? "level with everybody" : `${x.place.word}${x.place.of ? ` of ${x.place.of}` : ""}${x.place.tied ? ", tied" : ""}`), x.says, x.apart, night && ep != null ? `${epTitle(show.words, ep, "short")}: ${night.say}` : null];
        return (
          <NavLink key={x.g.leagueId} href={paths.gamePage(seasonId, x.g.leagueId)} id={`game-${x.g.leagueId}`} data-own-game={x.g.leagueId} aria-label={said.filter(Boolean).join(". ")} className={`nd-press ${GRID} min-h-[62px] border-t border-border px-3.5 py-2.5 ${FOCUS}`}>
            <span className="min-w-0">
              <b className="type-row block text-pretty [overflow-wrap:anywhere]">{x.name}</b>
              {!hasTile(x.g) && <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <Hands g={x.on} held={x.held} size={24} />
                {x.apart ? <YourNumber says={x.says} apart={x.apart} /> : <span className="text-pretty text-detail text-muted-foreground">{x.says}</span>}
              </span>}
            </span>
            <span data-own-night className="flex justify-end">
              {!night ? (
                <span aria-hidden className="block h-[3px] w-3 rounded-full bg-foreground/[0.12]" />
              ) : night.mark ? (
                night.mark === "right" ? <Check className="size-[22px] text-good" strokeWidth={3} aria-hidden /> : <X className="size-[22px] text-muted-foreground" strokeWidth={3} aria-hidden />
              ) : (
                <b className={`type-num whitespace-nowrap text-num-row ${/^(0|–)$/.test(night.text) ? "text-foreground/60" : ""}`}>{{ W: "Won", L: "Lost", T: "Tied" }[night.text] ?? night.text}</b>
              )}
            </span>
            <span data-own-place className="flex flex-col items-end">
              {x.place && (
                <>
                  <b className={`type-num whitespace-nowrap ${/^\d/.test(x.place.word) ? "text-num" : "text-body"} ${x.place.word === "Won" ? "text-good" : x.place.first ? "" : "text-foreground/60"}`}>{x.place.word}</b>
                  {x.place.of && <span className="mt-1 whitespace-nowrap text-badge leading-none text-muted-foreground">{x.place.tied ? "tied" : `of ${x.place.of}`}</span>}
                </>
              )}
            </span>
            <Go />
            {/* Head to head: who you've got next is what it's about. */}
            {hasTile(x.g) && <span className="col-span-full pb-1"><DuelTile show={show} g={x.g} /></span>}
          </NavLink>
        );
      })}
    </div>
  );
}

/** A friend's games with nobody else on the couch in them: one line for all of them, and the page it opens (friend-games.tsx). `seen`: where a friend who's
 *  behind you has got to; nothing's said of one who's further on, or who doesn't share it. */
export function FriendsAlone({ xs, onOpen }: { xs: { userId: string; name: string; n: number; /** They've all ended. */ over: boolean; seen: string | null }[]; onOpen: (userId: string) => void }) {
  if (!xs.length) return null;
  return (
    <div data-friends-alone={xs.length} className="overflow-hidden rounded-[4px] bg-card">
      {xs.map((x) => (
        <button key={x.userId} type="button" data-alone-of={x.userId} onClick={() => onOpen(x.userId)} className={`nd-press flex min-h-[62px] w-full items-center gap-2.5 border-t border-border px-3.5 py-2 text-left first:border-t-0 ${FOCUS}`}>
          <Avatar id={x.userId} name={x.name} size={36} />
          <span className="min-w-0 flex-1">
            <b className="type-row block text-pretty">{`${x.name} ${x.over ? "played" : "plays"} ${x.n} ${x.n === 1 ? "game" : "games"} against bots`}</b>
            {x.seen && <span className="mt-0.5 block text-detail text-muted-foreground">{x.seen}</span>}
          </span>
          <Go />
        </button>
      ))}
    </div>
  );
}
