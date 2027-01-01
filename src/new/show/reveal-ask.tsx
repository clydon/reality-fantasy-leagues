"use client";

import { useState, type ReactNode } from "react";
import { epName } from "@/lib/game/show-words";
import { useAfterWatching, watching } from "../data";
import type { ShowData } from "../screens/show-space";
import { useWakeLock } from "../ui/keep-awake";
import { usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { BusyBits, secondTap, useHeld } from "../ui/busy";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { lacksResults } from "./episode-ask";
import { closeGif, showLabel } from "./react";
import { prefetchReveal } from "./reveal-prefetch";

/**
 * Every Reveal asks first (the user's choice, 2026-12-18, from the Tonight critique: the own-pace Reveal spoiled ten games on one tap):
 * one ask for an airing show's reveal (up-next.tsx WatchedSheet) and a season at your own pace (pace-plate.tsx usePaceReveal). The
 * question is about you ("Watched all of Episode 4?"), the line under it what happens next and how far it reaches ("Its results play
 * next in your 6 games."), and Not yet is always there, writing nothing.
 * Its wait (the user, 2026-12-19: "there should be animation and probably blocking other buttons from being tapped"; l1-release-shape.md):
 * Yes keeps its colour and a band sweeps across it; Not yet and the X are blocked and look it; a scrim tap, a swipe and Back do nothing;
 * the screen stays on. A failure says what went wrong under the line, Yes turns Try again, and everything is free again.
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
  error,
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
  /** What went wrong with the last Yes, said in place. */
  error?: string | null;
}) {
  useWakeLock(open && busy);
  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)} title={title} subtitle={subtitle} busy={busy}>
      <p {...data} className="text-row leading-normal text-muted-foreground">
        {line}
      </p>
      {error && !busy && (
        <p data-reveal-error role="alert" className="mt-3 text-body-small font-semibold leading-snug text-live">
          {error}
        </p>
      )}
      <BusyYes busy={busy} label={busy ? busyLabel : error ? "Try again" : yes} onClick={onYes} />
      <Btn wide className="mt-2" data-watched-no data-reveal-no disabled={busy} onClick={() => {
          onOpenChange(false);
          onNo?.();
        }}>
        {no}
      </Btn>
    </Sheet>
  );
}

/** A reveal's Yes: while its write is under way it keeps its colour, the app's busy band crosses it (ui/busy.tsx) and a tap does
 *  nothing; the page is held (every other tap, Back and Escape do nothing and ping it) until the write settles. The second tap of a double
 *  one on the button that asked isn't an answer. */
export function BusyYes({ busy, off = false, label, onClick, tone = "lift", className = "mt-4", data = { "data-watched-yes": true, "data-reveal-yes": true } }: { busy: boolean; /** Blocked while another button's reveal waits. */ off?: boolean; label: string; onClick: () => void; tone?: "lift" | "optional" | "must"; className?: string; data?: Record<`data-${string}`, string | boolean> }) {
  const held = useHeld(busy);
  return (
    <Btn tone={tone} wide={!className.includes("flex-1")} className={`relative ${busy ? "nd-held" : ""} ${className}`} {...data} disabled={off} aria-busy={busy || undefined} aria-disabled={busy || undefined} data-busy={busy || undefined} onClick={() => !busy && !secondTap() && onClick()}>
      <BusyBits {...held} />
      <span className="relative">{label}</span>
    </Btn>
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
  const [error, setError] = useState<string | null>(null);
  const w = show.words;
  // A sport's week isn't watched whole (a dozen games) and has nobody going home: its results are shown, as the shield's Show says it
  // (lane 6 part 39: an NBA season's held week asked "Watched all of Week 4? … who went home, the couch's GIFs").
  const sport = !!show.header?.sportsLeague;
  // Nobody goes home from an award show, and it's the one night.
  const night = show.header?.show.kind === "awards";
  const yes = async () => {
    if (play) {
      // The reveal is written while the ask waits, moving (l1-release-shape.md, part 2), and the screen draws its first card from it
      // under the ask; then the ask goes, uncovering it: no loading frame between.
      if (busy) return;
      setBusy(true);
      setError(null);
      try {
        await prefetchReveal(seasonId, show.couch?.id ?? null, n);
      } catch (e) {
        // Its results never came: the reveal's own way (it asks for them). Anything else is said here, everything free again.
        if (!lacksResults(e)) {
          setBusy(false);
          setError(`Didn't reveal: ${(e as Error).message}`);
          return;
        }
      }
      onReveal();
      setTimeout(() => {
        setBusy(false);
        onOpenChange(false);
      }, 340);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      await watching.follow(seasonId, { seenThrough: n });
      // Read while the ask waits, so it opens on its first card (one that didn't come is asked for again by its screen, which says so).
      await prefetchReveal(seasonId, show.couch?.id ?? null, n).catch(() => {});
      // The reveal first, then the ask closes (the reveal's own ask for a link tells a Yes from a Not yet by it), and the page's reads
      // under it: what moved there plays once it can be seen.
      onReveal();
      onOpenChange(false);
      void after();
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
      title={sport && play ? `Show ${epName(w, n, "long")}'s results?` : `Watched all of ${night ? "it" : epName(w, n, "long")}?`}
      subtitle={showLabel(show)}
      data={{ "data-watched-sheet": n }}
      line={
        sport && play
          ? `Your games' results for ${epName(w, n, "long")}, just for you.`
          : play
          ? `Its results play next: ${night ? "" : "who went home, "}the couch's GIFs, then your games. Nothing shows until you say yes.`
          : "What happened in it, the couch's chat and their GIFs for it will show. Picked the wrong one? Move back any time in Where you are."
      }
      yes={sport && play ? "Show results" : play ? "Yes, show me" : "Yes, I watched it"}
      busy={busy}
      busyLabel={play ? "Revealing…" : "Saving…"}
      error={error}
      onYes={yes}
      no={notYet?.label}
      onNo={notYet?.run}
    />
  );
}
