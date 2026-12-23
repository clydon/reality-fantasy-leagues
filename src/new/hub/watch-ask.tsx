"use client";

// "What do you watch?", asked by somebody on your couch (docs/design-round/home-below.md; lib/server/watch-ask.ts): once, on your own Home, whichever
// Home that is. Yes opens the first evening's own page of posters (welcome/first-run.tsx, ?asked), which asks how far you are in each; Not now, or
// putting it away, is an answer too.
import { useState } from "react";
import type { Home } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";

/** It's answered: nobody's asked twice. (One that doesn't get through is asked again next time.) */
const answered = () => void fetch("/api/me/watch-ask", { method: "POST" }).catch(() => {});

export function WatchAsk({ home }: { home: Home }) {
  const nav = useNav();
  // The tour first, for somebody who hasn't had it: one thing at a time.
  const [open, setOpen] = useState(home.user.watchAsk != null && home.user.tourSeen !== false);
  if (home.user.watchAsk == null) return null;
  const by = home.user.watchAsk;
  const close = () => {
    setOpen(false);
    answered();
  };
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title="What do you watch?" subtitle={by ? `${by} wants to know` : "Your couch wants to know"}>
      <div data-watch-ask>
        <p className="text-body leading-snug">Tap your shows, and say how far you are. Your couch sees what you&rsquo;re on, and nothing gets spoiled for you.</p>
        <Btn
          tone="must"
          wide
          className="mt-5 h-14 text-body"
          data-watch-ask-go
          onClick={() => {
            close();
            nav.push(`${paths.start(1)}?asked=1`);
          }}
        >
          Pick my shows
        </Btn>
        <Btn wide className="mt-2" data-watch-ask-no onClick={close}>
          Not now
        </Btn>
      </div>
    </Sheet>
  );
}
