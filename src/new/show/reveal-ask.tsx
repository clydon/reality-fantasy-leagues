"use client";

import type { ReactNode } from "react";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";

/**
 * Every Reveal asks first (the user's choice, 2026-12-18, from the Tonight critique: the own-pace Reveal spoiled ten games on one tap):
 * one ask for an airing show's reveal (up-next.tsx WatchedSheet) and a season at your own pace (pace-plate.tsx usePaceReveal). The
 * question is about you ("Watched all of Episode 4?"), the line under it what happens next and how far it reaches ("Its results play
 * next in your 6 games."), and Not yet is always there, writing nothing.
 */
export function RevealAsk({
  open,
  onOpenChange,
  title,
  subtitle,
  line,
  yes = "Yes, show me",
  busy = false,
  busyLabel = "Revealing…",
  onYes,
  data,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  subtitle?: string;
  line: ReactNode;
  yes?: string;
  busy?: boolean;
  busyLabel?: string;
  onYes: () => void;
  /** The ask's own mark for checks (data-watched-sheet's episode, or data-reveal-ask's). */
  data?: Record<`data-${string}`, string | number>;
}) {
  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)} title={title} subtitle={subtitle}>
      <p {...data} className="text-[15px] leading-normal text-muted-foreground">
        {line}
      </p>
      <Btn tone="ink" wide className="mt-4" data-watched-yes data-reveal-yes disabled={busy} onClick={onYes}>
        {busy ? busyLabel : yes}
      </Btn>
      <Btn wide className="mt-2" data-watched-no data-reveal-no disabled={busy} onClick={() => onOpenChange(false)}>
        Not yet
      </Btn>
    </Sheet>
  );
}
