"use client";

// gameyourshow.com for somebody who isn't signed in (docs/PLAN-front-door.md). A file like gameyourshow.com/play's, made by the same script
// from the same parts (scripts/play/build.js): it asks nothing of our server but itself.
import { useEffect, useState } from "react";
import { Wordmark } from "../new/ui/bars";
import { gameDay } from "../play/board";
import { readMe, type Me } from "../play/keep";
import { anyone } from "../play/me";
import { Fields } from "../play/parts";
import { MeContext } from "../play/pet";
import { Doors } from "./doors";
import type { Kept } from "./drive";
import { Football } from "./football";
import { Pace } from "./pace";
import { Show } from "./show";

const LONG_AGO = 90 * 86_400_000;

export function Page({ kept }: { kept: Kept }) {
  const [me, setMe] = useState<Me | null>(null);
  const starts = kept.facts.starts ?? 0;
  // By its date till the phone's clock is known: "Sunday’s game" is only so for a week.
  const [when, setWhen] = useState(() => gameDay(starts, starts + LONG_AGO));
  /* eslint-disable react-hooks/set-state-in-effect -- the phone's own: who you were on /play, and what day it is */
  useEffect(() => {
    (window as { __here?: boolean }).__here = true;
    setMe(readMe() ?? anyone());
    setWhen(gameDay(starts, Date.now()));
  }, [starts]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return (
    <MeContext value={me}>
      <div data-front className="dark min-h-[100svh] overflow-x-clip bg-[#06080c] text-white">
        <main>
          <section className="fd-first relative isolate overflow-hidden pb-6">
            <div className="absolute inset-0 -z-10">
              <Fields sides={kept.facts.sides} lit="both" />
            </div>
            <header className="fd-top flex items-center justify-between px-4 pt-[calc(10px+env(safe-area-inset-top,0px))]">
              <span className="block origin-left scale-[.86]">
                <Wordmark />
              </span>
              <a href="/signin" data-signin className="nd-press flex h-11 items-center rounded-[3px] bg-[rgba(6,8,12,.5)] px-4 text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
                Sign in
              </a>
            </header>
            <div className="fd-two fd-hero">
              <div className="fd-say px-4 pb-5 pt-5">
                <h1 className="type-title fd-h1">
                  <span className="block whitespace-nowrap">Make a game of</span> <span className="block whitespace-nowrap">anything on TV</span>
                </h1>
                <p className="fd-lede mt-3 type-body font-semibold text-white/90">Any show or sport. With friends, or just you.</p>
              </div>
              <div className="fd-thing">
                <Football kept={kept} me={me} when={when} />
              </div>
            </div>
          </section>
          <Show me={me} />
          <Pace />
          <Doors />
        </main>
        <footer className="px-4 pb-[calc(32px+env(safe-area-inset-bottom,0px))]">
          <p className="fd-foot border-t border-white/15 pt-5 type-small text-white/70">
            Game Your Show is made by fans. It isn’t affiliated with, endorsed or sponsored by any network, studio, show, league or team. Names and likenesses belong to their owners. The football is
            real, play by play; so are the votes.
          </p>
        </footer>
      </div>
    </MeContext>
  );
}
