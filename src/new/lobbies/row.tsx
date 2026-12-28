"use client";

// How a lobby's drawn wherever there are several to choose from (docs/PLAN-lobbies.md; the user, 2026-12-28, turned down faces, "5/10" and "5 players", and wants nothing over a game's picture): a row, its cover going
// into it, its name, what you do in it in a few words, and what a tap does with how many it's with. ALL OF THAT IS THIS ONE FILE, so another way of drawing one (tiles, offered beside it) is a change here and to the
// front page's own `rowOf` (lib/server/front-wall.ts), and nowhere else.
import { howMany, inFew, others, type LobbyTile } from "@/lib/lobbies";
import { NavLink } from "../nav";
import { Cover } from "../covers/cover";
import { FitLine } from "../ui/fit-line";

/** `quiet`: how many isn't known yet for the episode that's just been picked. */
export function LobbyRow({ t, href, onSoon, lead = false, quiet = false }: { t: LobbyTile; href: string; /** One that isn't open and has no page of its own to say so on. */ onSoon?: () => void; /** The first of all, and larger. */ lead?: boolean; quiet?: boolean }) {
  const soon = t.open !== true;
  const n = howMany(t);
  const [h, art] = lead ? [104, 150] : [84, 120];
  const inside = (
    <>
      <span className={`absolute inset-y-0 left-0 block overflow-hidden [mask-image:linear-gradient(90deg,#000_84%,transparent)] ${soon ? "opacity-35" : ""}`} style={{ width: art }}>
        <span className="absolute left-0 top-0 block" style={{ width: art / 0.8, height: h / 0.8, zoom: 0.8 }}>
          <Cover kind={t.kind} n={t.kind === "bank" ? 500 : undefined} />
        </span>
      </span>
      <span className="relative min-w-0 flex-1" style={{ marginLeft: art + 6 }}>
        <span className="block min-w-0 overflow-visible">
          <FitLine sizes={lead ? [28, 26, 24, 22] : [20, 19, 18, 17, 16]} two className={`type-title !leading-none ${soon ? "text-foreground/80" : ""}`} style={{ wordSpacing: ".08em", letterSpacing: 0 }}>
            {t.name}
          </FitLine>
        </span>
        <span className="mt-1.5 block text-detail font-medium leading-tight text-foreground/80">{inFew(t)}</span>
      </span>
      {soon ? (
        <span className="relative mr-3 flex-none text-right text-detail font-bold leading-tight">
          Opens
          <br />
          next week
        </span>
      ) : (
        <span data-join={n || undefined} className="relative mr-[9px] grid h-[60px] w-[78px] flex-none content-center justify-items-center gap-[3px] rounded-[3px] bg-[#33405f] leading-none">
          {/* One you're in already opens it, and says so where Join was. */}
          <span className={`font-bold leading-none ${t.yours ? "text-body-small" : "text-detail"}`}>{t.yours ? "You’re in" : "Join"}</span>
          {n > 0 && !t.yours && (
            <span className={`flex items-baseline gap-1 text-detail font-bold leading-none ${quiet ? "invisible" : ""}`}>
              <b className="type-num leading-none" style={{ fontSize: n > 99 ? 23 : 27 }}>
                {n.toLocaleString("en-US")}
              </b>
              {others(n)}
            </span>
          )}
        </span>
      )}
    </>
  );
  const look = "nd-press relative flex w-full items-center overflow-hidden rounded-[4px] bg-[#1b2233] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
  if (onSoon && soon)
    return (
      <button type="button" data-lobby={t.kind} data-soon onClick={onSoon} className={look} style={{ height: h }}>
        {inside}
      </button>
    );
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
