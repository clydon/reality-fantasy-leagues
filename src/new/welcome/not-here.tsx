"use client";

import { useSyncExternalStore } from "react";
import { friendCode } from "@/lib/friend-code";
import { Wordmark } from "../ui/bars";

// An address that isn't there (app/global-not-found.tsx: any at all, signed in or not, and never inside the old design's frame; and
// app/(new)/not-found.tsx: a show, a game or a couch that isn't). A channel with nothing on: what happened in a few words, and the one way on,
// "/", which is Home for whoever's signed in and the front page for whoever isn't. If the address could be a friend's code, that's offered first.

/** The bars a channel shows with nothing on it, on the house's slant. */
const BARS = ["#f3f6fb", "#ffc531", "#3fc7d8", "#3fd69b", "#c25fd0", "#ff4d5e", "#3a63e0"];
const here = () => friendCode(decodeURIComponent(window.location.pathname.split("/").filter(Boolean).at(-1) ?? ""));

export function NotHere() {
  // The address is the phone's to read: the page is one file for every address.
  const code = useSyncExternalStore(() => () => {}, here, () => null);
  return (
    <main data-not-here className="relative isolate mx-auto flex min-h-[100svh] w-full max-w-[672px] flex-col px-4 pb-[calc(32px+env(safe-area-inset-bottom,0px))] pt-[calc(14px+env(safe-area-inset-top,0px))]">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- "/" is another page altogether for a stranger (next.config.ts): a whole load */}
      <a href="/" aria-label="Game Your Show" className="nd-press inline-flex min-h-[52px] origin-left scale-[.86] items-center self-start">
        <Wordmark />
      </a>
      <div aria-hidden className="-mx-4 my-7 flex h-[34svh] max-h-[340px] min-h-[150px] overflow-hidden">
        {BARS.map((c, i) => (
          <i key={c} className="-ml-[26px] flex-1 [clip-path:polygon(26px_0,100%_0,calc(100%_-_26px)_100%,0_100%)] first:-ml-6 last:-mr-7" style={{ background: `linear-gradient(180deg, ${c} 74%, ${BARS[(i + 3) % BARS.length]} 74%)` }} />
        ))}
      </div>
      <h1 className="type-title text-balance">Nothing’s on here.</h1>
      <p className="mt-3 type-body text-foreground/85">That page doesn’t exist, or it’s moved.</p>
      <div className="mt-7 flex flex-col gap-2.5">
        {code && (
          <a data-not-here-code href={`/join/${code}`} className="nd-press flex min-h-14 items-center justify-center rounded-[3px] bg-chyron px-4 text-center type-button text-chyron-foreground">
            Join your friend with {code}
          </a>
        )}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- as above */}
        <a data-not-here-home href="/" className={`nd-press flex min-h-14 items-center justify-center rounded-[3px] px-4 type-button ${code ? "bg-secondary text-foreground" : "bg-chyron text-chyron-foreground"}`}>
          Go home
        </a>
      </div>
    </main>
  );
}
