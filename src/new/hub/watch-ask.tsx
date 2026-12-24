"use client";

// "What do you watch?", asked by somebody on your couch (docs/design-round/home-below.md; lib/server/watch-ask.ts): once, on your own Home, whichever
// Home that is. Yes opens the first evening's own page of posters (welcome/first-run.tsx, ?asked), which asks how far you are in each; Not now, or
// putting it away, is an answer too, and so is putting the app away with it there.
import { useEffect, useState } from "react";
import { answeredHere, useHome, useWatchAsk, type Home } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";

export function WatchAsk({ home }: { home: Home }) {
  const nav = useNav();
  const { answered } = useWatchAsk();
  const me = home.user.id;
  // Who asked stays on it as it goes: an answer takes the question off Home at once.
  const [by, setBy] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // Only while the server's word on it is new: a Home kept from before may have been answered since, on another phone.
  const stale = useHome().isStale;
  const asked = by == null && !stale ? (home.user.watchAsk ?? null) : null;
  const told = asked != null && answeredHere(me);
  // Not over the tour, or anything else that's open: the next time.
  if (asked != null && !told && !document.querySelector("[role=dialog][data-open], [role=dialog][data-tour]")) {
    setBy(asked);
    setOpen(true);
  }
  // Answered here with no signal, so the server never heard: said again, not asked again.
  useEffect(() => {
    if (told) answered(me);
  }, [told, me, answered]);
  // Once ever: a moment in front of somebody and it's been asked, whether or not they answer it before the app's put away.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => answered(me), 1500);
    return () => clearTimeout(t);
  }, [open, me, answered]);
  if (by == null) return null;
  const close = () => {
    setOpen(false);
    answered(me);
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
