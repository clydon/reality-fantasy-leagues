"use client";

import { useState, type ReactNode } from "react";
import { epName } from "@/lib/game/show-words";
import { useAfterWatching, watching } from "../data";
import type { ShowData } from "../screens/show-space";
import { usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { closeGif, showLabel } from "./react";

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
  no = "Not yet",
  onNo,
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
  /** Not yet's words and what it does besides closing (the started gate's: it locks you in, BACKLOG 537); by default it writes nothing. */
  no?: string;
  onNo?: () => void;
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
      <Btn wide className="mt-2" data-watched-no data-reveal-no disabled={busy} onClick={() => {
          onOpenChange(false);
          onNo?.();
        }}>
        {no}
      </Btn>
    </Sheet>
  );
}

/**
 * A catch-up's Reveal line, how far it reaches: its games (one, or Tonight's own-pace Reveal's several) and the games of yours their
 * reveal carries (the games read's `catchUp.along`: its linked games in step, late-join.ts carriedTo, one at live pace among them).
 * With a game's `along` absent the read couldn't say (a game's read alone, an older server), so the line never names its games alone
 * (the review of the final fixes, 2026-12-19: an ask naming one game while the write reveals two spoils the second; the review of the
 * three asks: Tonight's counted its own-pace games alone, never a live game their write carries). `ep`: the episode's long name
 * ("Episode 4", a sport's "Week 4"); `sport`: its results are shown, not played.
 */
type Reaching = { leagueId: string; name: string; catchUp: { along?: string[] } | null };
export function playsNextLine(games: Reaching | Reaching[], ep: string, sport = false): string {
  const lead = sport ? "They show" : "Its results play";
  const list = Array.isArray(games) ? games : [games];
  const all = new Set(list.flatMap((g) => [g.leagueId, ...(g.catchUp?.along ?? [])]));
  const where = all.size === 1 ? list[0].name : `your ${all.size} games`;
  if (list.some((g) => !g.catchUp?.along)) return `${lead} next in ${where}, and maybe in your other games on ${ep}.`;
  return `${lead} next in ${where}.`;
}

// ---------- Watched all of it? ----------

export function WatchedSheet({
  open,
  onOpenChange,
  show,
  seasonId,
  n,
  play,
  onReveal,
  notYet,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  show: ShowData;
  seasonId: string;
  n: number;
  play: boolean;
  onReveal: () => void;
  /** A Not yet that does something (its words say what): the started gate's locks you in (BACKLOG 537). */
  notYet?: { label: string; run: () => void };
}) {
  const after = useAfterWatching();
  const revealPage = usePushedPage("reveal", ["ep", "watched"]);
  const [busy, setBusy] = useState(false);
  const w = show.words;
  const yes = async () => {
    if (play) {
      onReveal();
      onOpenChange(false);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      await watching.follow(seasonId, { seenThrough: n });
      await after();
      // The reveal first, then the ask closes (the reveal's own ask for a link tells a Yes from a Not yet by it).
      onReveal();
      onOpenChange(false);
      toast(`You're up to ${epName(w, n, "long")}`, {
        undo: async () => {
          // Not watched after all: nothing about it stays open (its reveal, the GIF sheet over it).
          closeGif();
          if (new URLSearchParams(window.location.search).get("page") === "reveal") revealPage.close();
          await watching.follow(seasonId, { seenThrough: n - 1 });
          await after();
        },
      });
      // (The reveal plays for a show you watch too, the user, 2026-11-02: its write-up, who went home if anyone did, and the couch's
      // GIFs with yours to add; with nothing it can read, the reveal opens the GIF sheet instead.)
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <RevealAsk
      open={open}
      onOpenChange={onOpenChange}
      title={`Watched all of ${epName(w, n, "long")}?`}
      subtitle={showLabel(show)}
      data={{ "data-watched-sheet": n }}
      line={
        play
          ? "Its results play next: who went home, the couch's GIFs, then your games. Nothing shows until you say yes."
          : "What happened in it, the couch's chat and their GIFs for it will show. Picked the wrong one? Move back any time in Where you are."
      }
      yes={play ? "Yes, show me" : "Yes, I watched it"}
      busy={busy}
      busyLabel="Saving…"
      onYes={yes}
      no={notYet?.label}
      onNo={notYet?.run}
    />
  );
}
