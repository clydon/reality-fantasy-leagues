"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { epName } from "@/lib/game/show-words";
import { knownMark } from "../couch/where";
import type { ShowData } from "../screens/show-space";
import { paceReveal, usePaceReveal } from "./pace-plate";
import { useOpenReveal } from "./reveal";
import { WatchedSheet } from "./reveal-ask";
import { StepGuard } from "./step-through";
import { upNextEpisode } from "./up-next";

// Watch Episode 5 tapped by mistake, or by somebody who saw it on the TV (the user, 2026-12-23: "should make the choice to say you already
// watched episode 5 more clear, just in case they misclicked"): the start screen says it too, as big as Start. It's Tonight's own "I've seen
// it", run from here (next-watch.tsx SeenPair; progress.tsx has the same three): a watcher's mark moves with Undo, a player gets the one
// question and the reveal, games at your own pace theirs, with what's missing said first.

/** Said from the start screen, whose own page is under the reveal it opened: the way back passes it, to where they were before it. */
let said: { season: string; n: number; index: number | null } | null = null;
const listeners = new Set<() => void>();
const say = (x: typeof said) => {
  said = x;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const entryIndex = () => (window as unknown as { navigation?: { currentEntry: { index: number } | null } }).navigation?.currentEntry?.index ?? null;

/** Whether this start screen is only being passed on the way back (opened anew, it's further along the history); then it closes itself. */
export function usePassedStart(season: string | null, n: number | null, open: boolean, close: () => void): boolean {
  const back = useSyncExternalStore(
    subscribe,
    () => !!said && open && said.season === season && said.n === n && (said.index == null || (entryIndex() ?? 0) <= said.index),
    () => false
  );
  useEffect(() => {
    if (!back) return;
    // The ask it was said in left an entry of its own under the reveal, which passes itself on the way back (ui/sheet-history.ts): once
    // that's landed, whatever's left of this page goes.
    const t = setTimeout(() => {
      say(null);
      if (new URLSearchParams(window.location.search).get("page") === "watch") close();
    }, 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a return; `close` is a new function at every render
  }, [back]);
  // Back past it already, or gone on somewhere else: the next time it's opened, it's opened.
  useEffect(() => {
    if (!open && said && new URLSearchParams(window.location.search).get("page") !== "reveal") say(null);
  }, [open]);
  return back;
}

/** "I've already seen Episode 5" on episode `n`'s start screen: what it runs, and `upTo` with several out; null where Tonight can't say it
 *  either (still to air, on now, its results not in yet on a show you play, seen already). `node` holds the asks. */
export function useSeenAlready(show: ShowData, n: number, onClose: () => void) {
  const openReveal = useOpenReveal();
  const [guard, setGuard] = useState<"one" | "pick" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const season = show.header?.seasonId ?? "";
  const up = upNextEpisode(show);
  const paced = usePaceReveal(show, up ? null : paceReveal(show), onClose);
  const pace = up ? null : paceReveal(show);
  const seen = knownMark(show);
  const latest = show.latestAired;
  const behind = !!up && seen != null && seen < latest;
  const next = pace ? pace.n : up ? (behind ? seen + 1 : up.n) : null;
  const reveal = (from: number, through?: number) => {
    say({ season, n, index: entryIndex() });
    openReveal(from, through ? { through } : {});
  };
  const can = !show.readOnly && next === n;
  return {
    one: !can ? null : pace ? paced.start : behind ? () => setGuard("one") : () => setConfirm(true),
    upTo: can && behind && latest > n ? () => setGuard("pick") : null,
    busy: paced.busy,
    node: season ? (
      <>
        {behind && <StepGuard open={guard != null} onOpenChange={(o) => !o && setGuard(null)} show={show} seasonId={season} seen={seen!} latest={latest} play={up!.play} onReveal={reveal} picker={guard === "pick"} />}
        {paced.node}
        {up && !behind && <WatchedSheet open={confirm} onOpenChange={setConfirm} show={show} seasonId={season} n={up.n} play={up.play} onReveal={() => reveal(up.n)} />}
      </>
    ) : null,
  };
}

/** The button, right under the way in and as big: outlined, by the episode's name. Up to a later one beside it with several out. */
export function SeenAlready({ show, n, seen }: { show: ShowData; n: number; seen: ReturnType<typeof useSeenAlready> }) {
  if (!seen.one) return null;
  const btn = "nd-press min-h-[52px] px-3 py-1.5 text-center leading-tight type-button disabled:opacity-60";
  return (
    <div role="group" aria-label={`Seen ${epName(show.words, n)} already?`} className="mt-2.5 flex divide-x divide-edge overflow-hidden rounded-[3px] outline-[1.5px] -outline-offset-[1.5px] outline-edge">
      <button type="button" data-start="seen" disabled={seen.busy} onClick={seen.one} className={`${btn} min-w-0 flex-1`}>
        I&rsquo;ve already seen {epName(show.words, n)}
      </button>
      {seen.upTo && (
        <button type="button" data-start="seen-upto" aria-label="I've seen up to a later one" disabled={seen.busy} onClick={seen.upTo} className={`${btn} flex-none`}>
          Up to&hellip;
        </button>
      )}
    </div>
  );
}
