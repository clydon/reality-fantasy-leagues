"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useNav } from "../nav";
import { paths, upFrom } from "../routes";
import { Btn } from "../ui/parts";
import { useAway } from "./away";

// What isn't on this phone, with no signal: said where it would have been, in a few words, with the way back.

/** A page they've never opened here, or one that's nothing without a signal. It opens by itself once there is one (app.tsx). */
export function NotKept({ name }: { name: string | null }) {
  const nav = useNav();
  const path = usePathname();
  return (
    <main data-not-kept className="flex min-h-[100svh] flex-col">
      <div className="px-2.5 pt-[calc(6px+env(safe-area-inset-top,0px))]">
        <button type="button" data-not-kept-back onClick={() => nav.back(upFrom(path) ?? paths.home, () => true)} className="nd-press flex h-11 items-center gap-0.5 rounded-[3px] pl-1 pr-3 text-row font-semibold">
          <ChevronLeft className="size-5" aria-hidden />
          Back
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-8 pb-[22svh] text-center">
        <h1 className="type-title text-balance">{name ? `${name} needs a signal` : "This needs a signal"}</h1>
        <p className="mt-3 max-w-[300px] type-body text-muted-foreground">It opens by itself when you’re back.</p>
        <div className="mt-6 w-full max-w-[300px]">
          <Btn wide data-not-kept-home onClick={() => nav.push(paths.home)}>
            Go home
          </Btn>
        </div>
      </div>
    </main>
  );
}

/** Nothing's on this phone at all, or it's too old to show: public/offline.html's own words and look, which is the page they'd have had. */
export function NothingKept() {
  const { lost } = useAway();
  useEffect(() => {
    if (!lost) window.location.reload();
  }, [lost]);
  return (
    <main data-nothing-kept className="flex min-h-[100svh] flex-col items-center justify-center px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- the icon the service worker keeps, as offline.html has it */}
      <img src="/icons/icon-192.png" alt="" width={72} height={72} className="rounded-[16px]" />
      <h1 className="mb-2 mt-4 type-sub">You’re offline</h1>
      <p className="mb-5 max-w-[320px] type-body text-muted-foreground">Scores, drafts and chat need a connection. This page opens by itself once you’re back.</p>
      <Btn tone="must" onClick={() => window.location.reload()}>Try again</Btn>
    </main>
  );
}
