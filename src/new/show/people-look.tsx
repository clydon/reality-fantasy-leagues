"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { Bot } from "lucide-react";
import { colourOf, paletteColour, PALETTE, pictureUrl } from "@/lib/people";
import { useFaces } from "../data";
import { isBotSeat } from "../ui/bot-seats";

// How the couch's people look on the league page (docs/design-round/game-compare.md, "Noticed": people's colours collided across a
// couch, Jordan and Conor both orange; the mock gives each person one colour in every game): each person's own colour (the one they
// chose, else the one their id picks: people.ts colourOf), and where two on the same couch land on one colour, whoever didn't choose
// it takes the next one nobody here has. Their picture where they've uploaded one. Read from the home read's faces, as Avatar does.
//
// PersonTile is the mock's .pt (a square in their colour, their initial or picture, yours ringed); NamePlate is the stats table's
// player nameplate (stats-table.md: a lower third in miniature, their colour as an angled tag with their initial, then their first
// name; yours YOU in the You badge's bone; Free hueless; +N quiet); Spark is a castaway's last episodes as bars (game-glance.md's
// lineup sheet and My team).


export interface Look {
  colour: (id: string) => string;
  picture: (id: string) => string | null;
}

/** One colour each for these people (user ids, else seat ids), distinct across them wherever the palette allows. */
export function usePeopleLook(ids: string[]): Look {
  const faces = useFaces();
  // Sorted, so a reveal that reorders the standings never repaints anyone.
  const key = [...new Set(ids)].sort().join(",");
  return useMemo(() => {
    const people = key ? key.split(",") : [];
    const colours = new Map<string, string>();
    for (const id of people) {
      const c = paletteColour(faces.get(id)?.colour);
      if (c) colours.set(id, c);
    }
    // Those who didn't choose keep their id's colour while it's theirs alone here, else take the first one nobody here has.
    const taken = new Set(colours.values());
    for (const id of people) {
      if (colours.has(id)) continue;
      const own = colourOf(id);
      const pick = taken.has(own) ? (PALETTE.map((p) => p.hex as string).find((h) => !taken.has(h)) ?? own) : own;
      colours.set(id, pick);
      taken.add(pick);
    }
    return {
      colour: (id: string) => colours.get(id) ?? colourOf(id, faces.get(id)?.colour),
      picture: (id: string) => {
        const p = faces.get(id)?.picture;
        return p != null ? pictureUrl(id, p) : null;
      },
    };
  }, [key, faces]);
}

const LookContext = createContext<Look | null>(null);
/** The page's look for its people, so every tile and plate on it agrees. */
export function LookProvider({ look, children }: { look: Look; children: ReactNode }) {
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}
export function useLook(): Look {
  return useContext(LookContext) ?? FALLBACK;
}
/** The page's look when there is one (the league page), else null: a part today's page shares keeps its own colours there. */
export function useLookOrNull(): Look | null {
  return useContext(LookContext);
}
const FALLBACK: Look = { colour: (id) => colourOf(id), picture: () => null };

/** A person on the couch as the mock's square tile: their colour, their initial or picture; yours ringed in the chyron (the page's
 *  "you"); out, quiet. Always beside their name (a face never stands alone): the tile itself is hidden from screen readers. */
export function PersonTile({ id, name, size = 30, you = false, out = false, bot = false }: { id: string; name: string; size?: number; you?: boolean; out?: boolean; bot?: boolean }) {
  const look = useLook();
  const robot = bot || isBotSeat(id);
  const pic = robot ? null : look.picture(id);
  return (
    <span
      aria-hidden
      data-person-tile={you ? "you" : ""}
      className={`type-num relative grid flex-none place-items-center overflow-hidden rounded-[7px] ${out ? "bg-secondary text-muted-foreground" : "text-[#121018]"} ${you ? "shadow-[0_0_0_2px_var(--background),0_0_0_4.5px_var(--chyron-line)]" : ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.55), background: out ? undefined : look.colour(id) }}
    >
      {/* A computer player (slice 5; the user: "a robot nameplate profile picture"): a robot face in its own colour, never an initial. */}
      {robot ? <Bot data-bot-face style={{ width: Math.round(size * 0.62), height: Math.round(size * 0.62) }} strokeWidth={2.2} /> : name.slice(0, 1).toUpperCase()}
      {pic && !out && (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny private picture the browser keeps for good (?v=)
        <img src={pic} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}

/** A player nameplate: their colour as an angled tag with their initial, then their first name in condensed caps; yours YOU. */
export function NamePlate({ id, name, you = false }: { id: string; name: string; you?: boolean }) {
  const look = useLook();
  if (you)
    return (
      <span data-plate="you" className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] bg-foreground px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-background">
        You
      </span>
    );
  return (
    <span data-plate={name} className="type-caption inline-flex h-[18px] flex-none items-stretch overflow-hidden rounded-[2px] bg-secondary text-[11.5px] leading-[18px] tracking-[0.04em]">
      <i aria-hidden className="grid w-4 place-items-center pr-[3px] not-italic text-[#121018] [clip-path:polygon(0_0,100%_0,calc(100%-4px)_100%,0_100%)]" style={{ background: look.colour(id) }}>
        {name.slice(0, 1).toUpperCase()}
      </i>
      <b className="pl-[3px] pr-1.5 font-[inherit] text-foreground">{name.split(" ")[0]}</b>
    </span>
  );
}

/** Free (an exclusive draft's castaway on nobody's team): a hueless outlined plate. +N: the rest, quiet. */
export function FreePlate() {
  return <span data-plate="free" className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-foreground shadow-[inset_0_0_0_1px_var(--foreground)]">Free</span>;
}
export function MorePlate({ n }: { n: number }) {
  return (
    <span aria-label={`and ${n} more`} className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] bg-secondary px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-muted-foreground">
      +{n}
    </span>
  );
}

/** A plate's width at the badge scale (condensed caps), for "two when they fit, else the first and +N". */
export const plateWidth = (name: string, you: boolean) => (you ? 32 : 27 + 6.3 * name.split(" ")[0].length);

/** Who has a castaway, as plates: yours first; two when they fit `room`, else the first and +N; `max` at most. */
export function Plates({ owners, room = 999, max = 2 }: { owners: { id: string; name: string; you: boolean }[]; room?: number; max?: number }) {
  if (!owners.length) return null;
  const list = [...owners.filter((p) => p.you), ...owners.filter((p) => !p.you)];
  let show = list.slice(0, list.length > max ? max - 1 : max);
  const width = (xs: typeof list) => xs.reduce((s, p) => s + plateWidth(p.name, p.you) + 4, 0) + (list.length > xs.length ? 28 : 0);
  while (show.length > 1 && width(show) > room) show = show.slice(0, -1);
  const more = list.length - show.length;
  return (
    <span data-plates className="flex min-w-0 gap-1 overflow-hidden">
      {show.map((p) => (
        <NamePlate key={p.id} id={p.id} name={p.name} you={p.you} />
      ))}
      {more > 0 && <MorePlate n={more} />}
    </span>
  );
}

/** A castaway's last episodes as bars (good up, a loss in muted: red is for leaving), heights by size. */
export function Spark({ points }: { points: (number | null)[] }) {
  return (
    <span aria-hidden data-spark className="flex h-[22px] items-end gap-0.5">
      {points.map((p, i) => (
        <i key={i} className={`w-[5px] rounded-[1px] ${p != null && p > 0 ? "bg-good" : p != null && p < 0 ? "bg-muted-foreground" : "bg-edge"}`} style={{ height: Math.max(3, Math.min(22, Math.abs(p ?? 0) * 4 + 3)) }} />
      ))}
    </span>
  );
}
