"use client";

import { useEffect, useState } from "react";

/**
 * The place an action will be, held while your games and the episodes come in (the user's choice, 2026-12-18, from the Tonight
 * critique: on production's slow server the first view showed "Catch up" for 13 to 20 s, then other buttons took its place). Wordless
 * at first, a light sweeping along it as on the roll call's rail (globals.css roll-sweep); "Loading what's next…" after about 5 s;
 * "Still loading what's next · Try again" after about 20 s or once a read has failed. The words name what's coming, never your games: nobody
 * knows yet whether you play (the user, 2026-12-18: a watcher follows a show with no games), nor "the show", whose name is on screen
 * already (the cold read). Nothing in it is a guess, so nothing it shows can
 * change meaning later: it goes when the buttons come, in its place. `data-wait`: check-flashes.js lets a wait's own words go.
 */
export function WaitBar({ stuck, onRetry, compact = false }: { stuck: boolean; onRetry: () => void; compact?: boolean }) {
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [round, setRound] = useState(0);
  // Try again after a failed read: trying, not the failure, until the 20 s line comes round again (the read's error stays until it's in).
  const [retried, setRetried] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setStage(1), 5000);
    const b = window.setTimeout(() => setStage(2), 20000);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [round]);
  const shown = stuck && !retried ? 2 : stage;
  const sweep = shown < 2 && <i aria-hidden className="roll-sweep absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/20 to-transparent" />;
  const retry = () => {
    setStage(0);
    setRetried(true);
    setRound((r) => r + 1);
    onRetry();
  };
  // The other tabs' line has no room for words: wordless while it waits, then the same Try again in the same grey place.
  if (compact)
    return shown === 2 ? (
      <button
        type="button"
        data-wait={shown}
        data-wait-retry
        aria-label="Still loading what’s next. Try again"
        onClick={retry}
        className="nd-press h-10 w-[104px] flex-none rounded-[3px] bg-foreground/10 text-[13px] font-bold text-foreground underline underline-offset-4"
      >
        Try again
      </button>
    ) : (
      <span data-wait={shown} role="status" aria-label="Loading what’s next" className="relative h-10 w-[104px] flex-none overflow-hidden rounded-[3px] bg-foreground/10">
        {sweep}
      </span>
    );
  return (
    <div data-wait={shown} role="status" className="relative mt-3 flex h-12 items-center justify-center overflow-hidden rounded-[4px] bg-[rgba(255,255,255,.08)] px-3 text-[15px] font-semibold text-white/85">
      {sweep}
      {shown === 0 && <span className="sr-only">Loading what’s next</span>}
      {shown === 1 && <span className="relative">Loading what’s next…</span>}
      {shown === 2 && (
        <span className="relative flex items-center gap-1.5">
          Still loading what’s next ·
          <button
            type="button"
            data-wait-retry
            onClick={retry}
            className="nd-press -my-2 min-h-11 px-1 font-bold text-white underline underline-offset-4"
          >
            Try again
          </button>
        </span>
      )}
    </div>
  );
}
