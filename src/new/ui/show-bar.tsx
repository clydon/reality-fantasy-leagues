"use client";

import { useState, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, Gamepad2, List, MessageCircle, Tv, Users, type LucideIcon } from "lucide-react";
import { frameStyle, splitFrame, UNFRAMED } from "@/lib/art-frame";
import { NavLink } from "../nav";
import { colourField } from "../sports/team-field";
import { useShowColour } from "../tune-in";
import { paths, type ShowTab } from "../routes";
import { seasonShort, seasonWord } from "@/lib/game/season-name.js";

// A show space's frame (the mock's .sbar and .tabbar, show.js showBar / tabBar): the show bar with the show's art
// behind it, tall on Tonight and compact on the other tabs (sticky, under the Read-only plate while one's on: --nd-top,
// src/new/read-only.tsx), and the tab bar fixed at the bottom. During a
// tab move both hold still while the content nudges (new.css: .nd-showbar, .nd-tabbar, .nd-tabind).

/**
 * A show's art, with data-art so a channel change can find it (nav.tsx grows the tapped one into the show bar). No
 * art: the name set large on a dark plate. The framing its address carries (src/lib/art-frame.ts: the desk's, part 7b)
 * outranks `position`; a zoom scales the image inside a box of its own, so it never spills out of `className`'s.
 */
export function ShowArt({
  seasonId,
  artUrl,
  name,
  className = "",
  position = "center",
  bare,
}: {
  seasonId: string;
  artUrl: string | null;
  name: string;
  className?: string;
  position?: string;
  /** No art: the dark plate alone, without the name set large (where the name is already on it: Tonight's tall bar). */
  bare?: boolean;
}) {
  const { src: at, frame } = splitFrame(artUrl);
  // A picture that doesn't come is the plate with its name, as one there never was.
  const [broken, setBroken] = useState<string | null>(null);
  const src = at !== broken ? at : null;
  if (src && frame && frame.zoom > 1)
    return (
      <span data-art={seasonId} className={`overflow-hidden ${className}`} style={{ display: "block" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- art_url can be an arbitrary external URL */}
        <img src={src} alt="" onError={() => setBroken(src)} className="block size-full object-cover" style={frameStyle(frame)} />
      </span>
    );
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- art_url can be an arbitrary external URL
    <img src={src} alt="" onError={() => setBroken(src)} data-art={seasonId} className={`object-cover ${className}`} style={frame ? frameStyle(frame) : { objectPosition: position }} />
  ) : (
    <span
      data-art={seasonId}
      className={`dark type-caption grid place-items-center overflow-hidden bg-[linear-gradient(135deg,#1a2030,#080a10)] p-3 text-center text-[30px] leading-[.9] text-foreground/25 ${className}`}
    >
      {bare ? null : name}
    </span>
  );
}

export interface ShowBarShow {
  seasonId: string;
  name: string;
  seasonNumber: number | null;
  /** What its network calls it, where that isn't its number (season-name.js). */
  seasonCalled: string | null;
  artUrl: string | null;
  /** A landscape image (TMDB's backdrop, often wordless): when there is one it fills the bar; else the poster does. */
  backdropUrl?: string | null;
}

/**
 * The show bar. `tall`: Tonight's big header, the name large with `below` under it (the couch line); otherwise
 * compact and sticky, with `title` (default "Survivor · S51"). `progress`: along its foot (Getting it ready's line).
 */
export function ShowBar({
  show,
  tall,
  back,
  status,
  menu,
  title,
  below,
  progress,
}: {
  show: ShowBarShow;
  tall?: boolean;
  back: { label: string; onClick: () => void };
  status?: ReactNode;
  menu?: ReactNode;
  title?: ReactNode;
  below?: ReactNode;
  progress?: ReactNode;
}) {
  const season = seasonShort(show);
  // A wide image fills the tall bar under the same fade, so the name sits on its dark left; a poster keeps to the right.
  const wide = !!show.backdropUrl;
  // The show's own colour (Prime Time: a show owns its bar as a team owns its half): its field where the name sits, fading into the
  // art, and a rule of it along the compact bar's foot on every tab.
  const colour = useShowColour(show.seasonId, show.backdropUrl || show.artUrl);
  const field = colourField(colour, "rest");
  return (
    <header
      // The show's art, on its own dark plate.
      className={`nd-showbar dark isolate z-20 flex flex-col overflow-hidden px-2 pb-2.5 pt-[calc(8px+env(safe-area-inset-top,0px))] text-white ${
        tall ? "relative min-h-[250px] pb-4" : "sticky top-[var(--nd-top,0px)] min-h-[96px]"
      }`}
    >
      <ShowArt
        seasonId={show.seasonId}
        artUrl={show.backdropUrl || show.artUrl}
        name={show.name}
        position={wide ? `${UNFRAMED.header.x}% ${UNFRAMED.header.y}%` : tall ? "100% 40%" : "center"}
        bare={tall}
        className={`absolute inset-y-0 -z-[2] h-full ${tall && !wide ? "right-0 w-[70%]" : "inset-x-0 w-full"}`}
      />
      <span
        aria-hidden
        data-show-field
        className="absolute inset-0 -z-[1]"
        style={{
          background: tall
            ? // Tonight's foot carries the progress control's ruler (step 3): the art darkens under it so the ticks and faces read.
              `linear-gradient(180deg, transparent 30%, rgba(11,14,21,.72) 62%, var(--background) 100%), linear-gradient(90deg, ${field} 0%, color-mix(in oklab, ${field} 82%, transparent) 30%, color-mix(in oklab, ${field} 12%, transparent) 65%)`
            : `linear-gradient(90deg, color-mix(in oklab, ${field} 70%, transparent) 0%, transparent 70%), linear-gradient(180deg, rgba(16,14,21,.55), rgba(16,14,21,.92))`,
        }}
      />
      {!tall && <span aria-hidden data-show-rule className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: colourField(colour, "lit") }} />}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={back.onClick}
          className="flex h-10 items-center gap-0.5 rounded-[3px] bg-[rgba(16,14,21,.45)] pl-1 pr-2.5 text-row font-semibold backdrop-blur-sm"
        >
          <ChevronLeft className="size-5" aria-hidden />
          {back.label}
        </button>
        {status && (
          <span className="ml-auto flex items-center gap-1.5 rounded-[2px] bg-[rgba(16,14,21,.6)] px-[9px] py-1.5 text-xs font-bold tabular-nums backdrop-blur-sm">
            {status}
          </span>
        )}
        <span className={status ? "" : "ml-auto"}>{menu}</span>
      </div>
      {tall ? (
        <>
          <h1 className="type-caption mt-auto px-2 pt-6 text-[40px] leading-[.9] [text-shadow:0_2px_20px_rgba(0,0,0,.5)]">
            {show.name.replace(/^The /, "")}
            {show.seasonNumber && (
              <small className="mt-1.5 block text-row font-semibold normal-case tracking-normal opacity-90 [font-stretch:100%]">{seasonWord(show)}</small>
            )}
          </h1>
          {below}
        </>
      ) : (
        <b className="type-caption block px-2 pt-2.5 text-[20px]">{title ?? (season ? `${show.name} · ${season}` : show.name)}</b>
      )}
      {progress}
    </header>
  );
}

const TAB_META: Record<ShowTab, { label: string; icon: LucideIcon }> = {
  tonight: { label: "Tonight", icon: Tv },
  episodes: { label: "Episodes", icon: CalendarDays },
  games: { label: "Games", icon: Gamepad2 },
  cast: { label: "Cast", icon: Users },
  chat: { label: "Chat", icon: MessageCircle },
};

/** What a tab is called: the show's own word ("Schedule", "Players") where it has one. */
export const tabLabel = (tab: ShowTab, labels?: Partial<Record<ShowTab, string>> | null) => labels?.[tab] ?? TAB_META[tab].label;

/** The show's tabs. A tab move replaces the history entry: back from any tab leaves the show, or returns to the tab a
 *  link jumped from (a jump pushes); tapping that tab goes back to it (NavLink), so it's never in the history twice. */
export function TabBar({
  seasonId,
  tabs,
  current,
  badges = {},
  labels = {},
  sport = false,
}: {
  seasonId: string;
  tabs: readonly ShowTab[];
  current: ShowTab;
  /** How many things wait on a tab: Tonight's are moves to make and a reveal waiting. A quiet count
   *  on a show (yellow is the strip's, red is for leaving), none on the tab you're on; a sport keeps its red. Chat's are lines you haven't read, and
   *  only ever a dot: a watch along is thirty of them. */
  badges?: Partial<Record<ShowTab, number>>;
  sport?: boolean;
  /** The show's own words for a tab ("Schedule", "Players": lib/game/show-words.ts); null until the show's in (its tabs
   *  keep their places, unnamed, rather than saying "Cast" and then "Castaways"). */
  labels?: Partial<Record<ShowTab, string>> | null;
}) {
  const i = tabs.indexOf(current);
  const n = tabs.length;
  return (
    <nav
      aria-label="Show"
      className="nd-tabbar nd-fixed-x fixed bottom-0 z-30 grid h-[calc(66px+env(safe-area-inset-bottom,0px))] border-t border-border bg-panel-menu/94 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-[14px]"
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
    >
      {tabs.map((tab) => {
        // A show's episodes are a list; a sport's tab is its schedule.
        const Icon = tab === "episodes" && !sport ? List : TAB_META[tab].icon;
        const label = tabLabel(tab, labels);
        const on = tab === current;
        const badge = !sport && on ? 0 : badges[tab];
        return (
          <NavLink
            key={tab}
            href={paths.show(seasonId, tab)}
            replace
            aria-current={on ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-[5px] text-[11.5px] font-semibold transition-colors ${on ? "text-foreground" : "text-muted-foreground"}`}
          >
            <Icon
              className={`size-5 transition-transform duration-[350ms] ease-[cubic-bezier(.34,1.45,.64,1)] ${on ? "-translate-y-0.5 text-chyron-line" : ""}`}
              aria-hidden
            />
            {/* Unseen, not gone: the tab keeps its name for a screen reader. */}
            <span className={labels === null ? "opacity-0" : undefined}>{label}</span>
            {!!badge && tab === "chat" && (
              <>
                <i data-tab-badge={badge} aria-hidden className={`absolute left-[calc(50%+7px)] top-2 size-2.5 rounded-full ${sport ? "bg-live" : "bg-foreground"}`} />
                <span className="sr-only">, something new</span>
              </>
            )}
            {!!badge && tab !== "chat" && (
              <span
                data-tab-badge={badge}
                className={`absolute left-[calc(50%+5px)] top-[7px] grid h-[18px] min-w-[18px] place-items-center rounded-[9px] px-[5px] text-badge font-extrabold ${sport ? "bg-live text-live-foreground" : "bg-foreground text-background"}`}
              >
                {badge}
                {!sport && <span className="sr-only"> to do</span>}
              </span>
            )}
          </NavLink>
        );
      })}
      {i >= 0 && (
        <i
          aria-hidden
          className="nd-tabind pointer-events-none absolute -top-px h-[3px] rounded-b-[2px] bg-chyron-line"
          style={{ left: `calc(${i} * 100% / ${n} + 30% / ${n})`, width: `calc(40% / ${n})` }}
        />
      )}
    </nav>
  );
}
