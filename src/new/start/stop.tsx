"use client";

import type { ReactNode } from "react";
import { seasonWord } from "@/lib/game/season-name.js";
import { useHome } from "../data";
import { ShowArt } from "../ui/show-bar";
import { StartFrame, StartHead } from "./frame";
import { useOnPage } from "./on-page";

/** The wall's own head and nothing on it yet: while what plays here is read, and where nothing can be started, why, with what to do about it. */
export function WallStop({ open, seasonId, label, onBack, children }: { open: boolean; seasonId: string; label: string | null; onBack: () => void; children: ReactNode }) {
  const show = useHome().data?.shows.find((s) => s.seasonId === seasonId) ?? null;
  const page = !!useOnPage();
  const name = show?.show.name.replace(/\s*\([^)]*\)\s*$/, "") ?? null;
  return (
    <StartFrame open={open} onClose={onBack} data="stop">
      <StartHead
        ground={<ShowArt seasonId={`start-${seasonId}`} artUrl={show ? show.show.backdropUrl || show.show.artUrl : null} name={name ?? ""} bare className="absolute inset-0 size-full opacity-80" position="50% 24%" />}
        kicker={show && !show.sportsLeague ? [name, seasonWord(show)].filter(Boolean).join(" · ") : (label ?? name ?? " ")}
        title="Start a game"
        onBack={onBack}
      />
      <div className={page ? "" : "px-4 pb-6 pt-0.5"}>{children}</div>
    </StartFrame>
  );
}

/** The page of one of them, while the season it's played on is found. */
export const OneWaiting = () => (
  <div aria-busy className="animate-pulse motion-reduce:animate-none">
    <span className="block h-[62px] rounded-[4px] bg-card" />
    <div className="mt-2 grid grid-cols-2 gap-1.5">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="h-[132px] rounded-[4px] bg-card" />
      ))}
    </div>
  </div>
);

/** The wall's own shape while what's on it is read: nothing moves as it comes. */
export function WallWaiting() {
  const page = !!useOnPage();
  if (page)
    return (
      <div aria-busy data-wall-waiting className="animate-pulse motion-reduce:animate-none">
        <span className="block h-12 rounded-[4px] bg-card" />
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <span className="col-span-2 h-[232px] rounded-[4px] bg-card" />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-[176px] rounded-[4px] bg-card" />
          ))}
        </div>
      </div>
    );
  return (
    <div aria-busy className="animate-pulse pt-0.5 motion-reduce:animate-none">
      <div className="grid grid-cols-2 gap-1.5">
        <span className="h-[60px] rounded-[4px] bg-card" />
        <span className="h-[60px] rounded-[4px] bg-card" />
      </div>
      <span className="mt-3 block h-11 rounded-[4px] bg-card" />
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <span className="col-span-2 h-[220px] rounded-[4px] bg-card" />
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-[176px] rounded-[4px] bg-card" />
        ))}
      </div>
    </div>
  );
}
