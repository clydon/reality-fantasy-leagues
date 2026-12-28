"use client";

// How a lobby's drawn wherever there are several to choose from (docs/PLAN-lobbies.md; the user, 2026-12-28, turned down faces, "5/10" and "5 players", and wants nothing over a game's picture): a row, its cover going
// into it, its name, what you do in it in a few words, and what a tap does with how many it's with. ALL OF THAT IS THIS ONE FILE, so another way of drawing one (tiles, offered beside it) is a change here and to the
// front page's own `rowOf` (lib/server/front-wall.ts), and nowhere else.
import type { ReactNode } from "react";
import { howMany, inFew, nameSaid, others, type LobbyTile } from "@/lib/lobbies";
import { NavLink } from "../nav";
import { Cover } from "../covers/cover";
import { FitLine } from "../ui/fit-line";
import { dotsOf } from "./dots";

/** How much of a row its cover has: less on the narrowest phones, so its name's whole. */
const ART = "w-[120px] max-[379px]:w-[96px] max-[339px]:w-[78px]";
/** A real person each (dots.ts), along the foot of whatever says Join. */
export const Dots = ({ n }: { n: number }) =>
  n > 0 ? (
    <span aria-hidden data-dots={n} className="absolute inset-x-0 bottom-1 flex justify-center gap-1">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className="block size-[3px] rounded-full bg-white opacity-35" />
      ))}
    </span>
  ) : null;

/** `quiet`: how many isn't known yet for the episode that's just been picked. */
export function LobbyRow({ t, href, own = false, lead = false, quiet = false, cover, sub }: { /** Said under its name in place of what you do: where rows are on different shows, which. */ sub?: string; /** Its picture, where the kind's own would have nobody in it. */ cover?: ReactNode; t: LobbyTile; href: string; /** They're choosing one to play with friends: nobody's in it yet. */ own?: boolean; /** The first of all, and larger. */ lead?: boolean; quiet?: boolean }) {
  const soon = t.open !== true;
  const n = own ? 0 : howMany(t);
  const dots = own || quiet ? 0 : dotsOf(t);
  const h = lead ? 104 : 84;
  const inside = (
    <>
      <span className={`absolute inset-y-0 left-0 block overflow-hidden [mask-image:linear-gradient(90deg,#000_84%,transparent)] ${ART} ${soon ? "opacity-35" : ""}`}>
        <span className="absolute left-0 top-0 block w-full" style={{ height: h / 0.8, zoom: 0.8 }}>
          {cover ?? <Cover kind={t.kind} n={t.kind === "bank" ? 500 : undefined} />}
        </span>
      </span>
      <span className={`${ART} mr-1.5 flex-none`} />
      <span className="relative min-w-0 flex-1 pr-1.5">
        <span className="block min-w-0 overflow-visible">
          <FitLine sizes={lead ? [28, 26, 24, 22, 20] : [20, 19, 18, 17, 16, 15]} two className={`type-title !leading-none ${soon ? "text-foreground/80" : ""}`} style={{ wordSpacing: ".08em", letterSpacing: 0 }}>
            {nameSaid(t)}
          </FitLine>
        </span>
        <span className="mt-1.5 block text-balance text-detail font-medium leading-tight text-foreground/80">{sub ?? inFew(t)}</span>
      </span>
      {soon ? (
        <span className="relative mr-3 flex-none text-right text-detail font-bold leading-tight">
          Opens
          <br />
          next week
        </span>
      ) : (
        <span data-join={n || undefined} data-started={t.started || undefined} className="relative mr-[9px] grid h-[60px] w-[78px] flex-none max-[379px]:w-[66px] content-center justify-items-center gap-[3px] rounded-[3px] bg-[#33405f] leading-none">
          {/* One you're in already opens it, and says so where Join was. */}
          <span className={`font-bold leading-none ${own || t.yours || t.started ? "text-body-small" : "text-detail"}`}>{own ? "Pick" : t.yours ? "You’re in" : t.started ? "Started" : "Join"}</span>
          {n > 0 && !t.yours && !t.started && (
            <span className={`flex items-baseline gap-1 text-detail font-bold leading-none ${quiet ? "invisible" : ""}`}>
              <b className="type-num leading-none" style={{ fontSize: n > 99 ? 23 : 27 }}>
                {n.toLocaleString("en-US")}
              </b>
              {others(n)}
            </span>
          )}
          <Dots n={dots} />
        </span>
      )}
    </>
  );
  const look = "nd-press relative flex w-full items-center overflow-hidden rounded-[4px] bg-[#1b2233] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
  // (A room's page is /play's own file: a whole load.)
  return t.go ? (
    <a data-lobby={t.kind} href={href} className={look} style={{ height: h }}>
      {inside}
    </a>
  ) : (
    <NavLink data-lobby={t.kind} data-soon={soon || undefined} href={href} className={look} style={{ height: h }}>
      {inside}
    </NavLink>
  );
}
