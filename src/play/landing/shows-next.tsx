"use client";

// What's coming up on TV, under today's games (the user, 2026-12-27: "the games below can also show upcoming shows. Let's prioritize competition shows and reality"): this week's, and the seasons
// about to start, the best known first (src/lib/game/on-next.ts). They come from our own server, one small answer that's the same for everybody (src/app/api/party/shows). They aren't rooms anybody
// can walk into, and the group says what they are, once: yours to watch along with your couch, in the app. With none, or no signal, the group isn't there.
import { useEffect, useState } from "react";
import { whenOn, type NextShow } from "../../lib/game/on-next";
import { BASE } from "../base";
import { inApp } from "./in-app";

/** They're asked for once, as the door opens. Later than somebody's begun to scroll, they're left out: nothing's pushed from under a thumb. */
export function useShows(): NextShow[] {
  const [is, setIs] = useState<NextShow[]>([]);
  useEffect(() => {
    let live = true;
    fetch("/api/party/shows")
      .then((r) => (r.ok ? (r.json() as Promise<{ shows?: NextShow[] }>) : null))
      .then((x) => live && scrollY < 80 && Array.isArray(x?.shows) && setIs(x.shows), () => {});
    return () => {
      live = false;
    };
  }, []);
  return is;
}
export function ShowsNext({ shows, now, here }: { shows: NextShow[]; now: number; here: boolean }) {
  // Two across: never one alone at the end.
  const some = shows.length > 1 ? shows.slice(0, shows.length - (shows.length % 2)) : shows;
  if (!some.length) return null;
  return (
    <section data-shows-next={some.length} className="gl-fade mt-6">
      <h2 className="text-row font-bold leading-tight">Coming up</h2>
      <p className="mb-2 text-body-small text-white/85">Watch along with your couch, in the app</p>
      <ul className="grid grid-cols-2 gap-1.5">
        {some.map((s) => (
          <li key={s.name}>
            <a href={inApp(here, s.season ? `/show/${s.season}` : "/home")} data-next-show={s.kind} className="nd-press flex h-full min-h-[88px] overflow-hidden rounded-[4px] bg-[#1d2331] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- the page's own, or in the answer itself */}
              {(s.key || s.art) && <img src={s.key ? `${BASE}a/tv/${s.key}-poster.webp` : s.art!} alt="" loading="lazy" width={62} height={88} className="block w-[62px] flex-none self-stretch object-cover max-[374px]:w-[52px]" />}
              <span className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 px-2.5 py-2 max-[374px]:px-2">
                <b className="type-caption block text-[18px] leading-none max-[374px]:text-[15px]">{s.name}</b>
                <span className="text-detail font-semibold">{whenOn(s, now)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
