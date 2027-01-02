"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useAfterWatching, useAiredEpisodes, watching } from "../data";
import { dayDiff } from "../clock";
import { numbersOf } from "@/lib/game/adding";
import { SeasonGrid, TALL_ROWS } from "../watching/season-grid";
import { dayOf } from "../watching/where";
import { openWhere, type ShowData } from "./use-show";
import { useWakeLock } from "../ui/keep-awake";
import { usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { lacksResults } from "./episode-ask";
import { closeGif, showLabel } from "./react";
import { useMe } from "../session";
import { BusyYes } from "./reveal-ask";
import { prefetchReveal } from "./reveal-prefetch";
import { epName, type ShowWords, epTitle } from "@/lib/game/show-words";

/** A run of episodes in a sentence: "Ep 9 to 12", a team's games by name ("Chiefs at Bills to Jets at Bills"). */
const runOf = (w: ShowWords, a: number, b: number) => (w.names ? `${epName(w, a, "short")} to ${epName(w, b, "short")}` : `${w.ep} ${a} to ${b}`);

// One episode at a time (the user, 2026-11-17: through Ep 8 with 9 and 10 out, "Seen Ep 9 and 10?" had no answer for "just 9", its
// Yes played Ep 10's recap and skipped 9's, and Not yet left no way to say 9 was seen). Behind on an airing show, Tonight's
// progress control asks about the next episode only, "Seen Ep 9?" with when it aired ("Aired Nov 7 · 2 out"), Yes and Not yet
// beside it (look A of three mocked, the user's pick). Yes opens the guard: Yes, Ep 9, or **I've seen more than that** (the user's addition) for the
// picker: the episodes out with their air dates, then Recap Ep 9 to 12 (each in turn, one story a tap at a time: reveal.tsx) or Skip to
// Ep 12 (its own only). Yes plays the recap of the episode you said, which ends there: the next is asked about on the page, never on its
// last slide (the user, 2026-12-22: "an easy misclick waiting to happen"). After Not yet the line keeps its shape, Seen Ep 9 (or Reveal
// Ep 9) and Watch along in the answers' places. The round: docs/design-round/step-through-*.md;
// the frames: scripts/dev-test/story-step-through.js; the check: scripts/dev-test/check-step-through.js.

/** When an episode aired, to tell it by (the user, 2026-11-17: "a real watcher isn't always counting episodes"): inside the last
 *  week the weekday ("Thu"), before that the date ("Nov 6"), as clock.ts's airedAt says it (a weekday alone reads as this week's);
 *  `long`, both ("Thu, Nov 6"). Null when the schedule doesn't know. */
export function airedOn(airAt: string | null | undefined, long = false, now = Date.now()): string | null {
  const t = airAt ? Date.parse(airAt) : NaN;
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  const year = d.getFullYear() !== new Date(now).getFullYear() ? { year: "numeric" as const } : {};
  if (long) return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", ...year });
  return Math.abs(dayDiff(t, now)) < 7 ? d.toLocaleDateString("en-US", { weekday: "short" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...year });
}

/** Each aired episode's air time by number, and the episodes themselves (the aired read: a date for every one, a title only up
 *  to your mark). */
export function useAirDates(seasonId: string | null) {
  const aired = useAiredEpisodes(seasonId);
  const episodes = aired.data?.episodes;
  return { episodes, of: (n: number) => episodes?.find((e) => e.number === n)?.airAt ?? null };
}

/** Your mark's door to Where you are (every episode, any boundary), under the question, with its chevron: the question itself is
 *  never the door (the round's critique: a door on the biggest words, with no sign it was one). */
function MarkDoor({ show, seen, text }: { show: ShowData; seen: number; text: string }) {
  return (
    <button
      type="button"
      data-progress-mark
      onClick={() => openWhere(show)}
      aria-label={`${text}. Through ${epName(show.words, seen, "short")}: where you are`}
      className="nd-press -mx-1 mt-0.5 flex min-h-8 max-w-full items-center gap-0.5 px-1 text-left text-body-small leading-tight text-white/85"
    >
      <span className="truncate" data-fit>
        {text}
      </span>
      <ChevronRight className="size-3.5 flex-none" aria-hidden />
    </button>
  );
}

/** A button on the art: the one yellow (`primary`), a white plate (`plate`), or an outline in white. */
const onArt = (kind: "primary" | "plate" | "outline") =>
  kind === "primary"
    ? "bg-chyron text-chyron-foreground"
    : kind === "plate"
      ? "bg-plate text-plate-foreground"
      : "bg-[rgba(16,14,21,.55)] text-white outline-[1.5px] -outline-offset-[1.5px] outline-white/60 backdrop-blur-sm";

/** The answer that moves you on, off the art: solid ink, so it never reads as the quieter of the two. */
const SOLID = "bg-foreground text-background";

/** The control's line while behind: "Seen Ep 9?", when it aired and how many are out (the ruler's dashed run shows which), Yes
 *  (the one yellow only when the reveal holds it) and Not yet. */
export function StepLine({ show, seen, latest, primary, onYes, onLater, ground = false }: { show: ShowData; seen: number; latest: number; primary: boolean; onYes: () => void; onLater: () => void; /** On Tonight's own ground (A 2.0), not the art. */ ground?: boolean }) {
  const next = seen + 1;
  const air = useAirDates(show.header?.seasonId ?? null);
  const aired = airedOn(air.of(next));
  // (On Tonight's own ground the headline over it says how many.)
  const out = !ground && latest > next ? `${latest - seen} out` : null;
  const text = [aired ? `Aired ${aired}` : `Through ${epName(show.words, seen, "short")}`, out].filter(Boolean).join(" · ");
  return (
    <div className="flex items-center gap-3" data-ask-line>
      <div className="min-w-0 flex-1">
        <b className="type-caption block text-[26px] leading-[0.95]" data-step-question>
          Seen {epName(show.words, next, "short")}?
        </b>
        <MarkDoor show={show} seen={seen} text={text} />
      </div>
      <span className="flex flex-none gap-1.5">
        <button type="button" data-ask-yes onClick={onYes} className={`nd-press h-11 rounded-[4px] px-4 text-row font-bold ${ground && !primary ? SOLID : onArt(primary ? "primary" : "plate")}`}>
          Yes
        </button>
        <button type="button" data-ask-later onClick={onLater} className={`nd-press h-11 flex-none rounded-[4px] px-3 text-row font-bold ${onArt("outline")}`}>
          Not yet
        </button>
      </span>
    </div>
  );
}

/** After Not yet: the line keeps its form, its answers in the same places: the next one's act where Yes was (Seen Ep 9, or Reveal
 *  Ep 9 on a show you play; the same guard), Watch along where Not yet was. No question any more, so no data-ask-line. */
export function StepLaterLine({ show, seen, play, primary, onYes, onWatch, ground = false }: { show: ShowData; seen: number; play: boolean; primary: boolean; onYes: () => void; onWatch: () => void; ground?: boolean }) {
  const next = seen + 1;
  const air = useAirDates(show.header?.seasonId ?? null);
  const aired = airedOn(air.of(next));
  return (
    <div className="flex items-center gap-2" data-step-later-line>
      <div className="min-w-0 flex-1">
        <b className="block text-[17px] font-bold leading-tight">Catching up</b>
        <MarkDoor show={show} seen={seen} text={aired ? `${epTitle(show.words, next, "short")} aired ${aired}` : `Through ${epName(show.words, seen, "short")}`} />
      </div>
      <span className="flex flex-none gap-1.5">
        <button type="button" data-step-seen={next} onClick={onYes} className={`nd-press h-11 whitespace-nowrap rounded-[4px] px-2.5 text-row font-bold ${ground && !primary ? SOLID : onArt(primary ? "primary" : "plate")}`}>
          {play ? "Reveal" : "Seen"} {epTitle(show.words, next, "tag")}
        </button>
        <button type="button" data-ask-watch onClick={onWatch} className={`nd-press h-11 whitespace-nowrap rounded-[4px] px-2.5 text-row font-bold ${onArt("outline")}`}>
          Watch along
        </button>
      </span>
    </div>
  );
}

/** The writes behind the guard. `start`: whose recap (or results) plays first: the next one, to recap them in turn up to `through`, or
 *  `through` itself, to skip to it. On a show you play each reveal moves every game to the episode it plays (the server's reveal is
 *  forward to any episode out). On one you watch the mark moves to `through` (with Undo) first.
 *  Its wait is the other asks' (l1-release-shape.md, part 3: sam's "Seen Ep 4" opened the reveal on its loading frame): the reveal is
 *  written, or the recap read, while the guard waits, the pressed button moving and everything else blocked, the screen kept awake; then
 *  it opens on its first card (reveal-prefetch.ts) and the guard goes under it. The page's own reads come after, under it: what moved on
 *  Tonight plays once it can be seen. A failure is said in the guard, everything free. */
function useStepTo(show: ShowData, seasonId: string, seen: number, play: boolean, onReveal: (n: number, through: number) => void) {
  const after = useAfterWatching();
  const revealPage = usePushedPage("reveal", ["ep", "watched"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (through: number, start = seen + 1): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    const failed = (what: string, e: unknown) => {
      setBusy(false);
      setError(`${what}: ${(e as Error).message}`);
      return false;
    };
    if (!play) {
      try {
        await watching.follow(seasonId, { seenThrough: through });
      } catch (e) {
        return failed("Didn't save", e);
      }
    }
    try {
      await prefetchReveal(seasonId, show.couch?.id ?? null, start);
    } catch (e) {
      // Its results never came: the reveal's own way (it asks for them). A recap that didn't come is asked for again by its own screen,
      // which says so: the mark has moved. Anything else is said here.
      if (play && !lacksResults(e)) return failed("Didn't reveal", e);
    }
    onReveal(start, through);
    if (!play) {
      void after();
      toast(`You're through ${epName(show.words, through, "long")}`, {
        undo: async () => {
          // Not watched after all: nothing about it stays open (its recaps, the GIF sheet over them).
          closeGif();
          if (new URLSearchParams(window.location.search).get("page") === "reveal") revealPage.close();
          await watching.follow(seasonId, { seenThrough: seen });
          await after();
        },
      });
    }
    setTimeout(() => setBusy(false), 400);
    return true;
  };
  return { go, busy, error, clear: () => setError(null) };
}

/**
 * The guard: the next episode named, with when it aired ("Seen Ep 9?" · aired Thu, Nov 6), and Yes for it. With more than one out,
 * **I've seen more than that** under Yes (the user, 2026-11-17: several behind but not live, without tapping through each) opens the picker in the
 * sheet: the episodes out as the ledger's rows, each with its air date; picking one past the next asks Recap Ep 9 to 12 (each in
 * turn) or Skip to Ep 12 (just its own). Used by the line, by the line after Not yet, and by Live keep-up's card (seen-it.tsx).
 */
export function StepGuard({
  open,
  onOpenChange,
  show,
  seasonId,
  seen,
  latest,
  play,
  onReveal,
  picker = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  show: ShowData;
  seasonId: string;
  seen: number;
  latest: number;
  play: boolean;
  /** Plays `n`'s, then each one after it up to `through`. */
  onReveal: (n: number, through: number) => void;
  /** Open on the picker (Tonight's "I've seen up to…"), Cancel closing it. */
  picker?: boolean;
}) {
  const { go, busy, error, clear } = useStepTo(show, seasonId, seen, play, onReveal);
  const air = useAirDates(open ? seasonId : null);
  const me = useMe();
  const [asked, setPicking] = useState(false);
  const picking = asked || picker;
  const [draft, setDraft] = useState(seen);
  // Which of its buttons the reveal's wait is on (the one that moves).
  const [pressed, setPressed] = useState<"yes" | "recap" | "skip">("yes");
  const waiting = busy;
  useWakeLock(open && waiting);
  // Closed, it opens next time on the question, not the picker. Nothing closes it while the reveal is written.
  const change = (o: boolean) => {
    if (waiting) return;
    if (!o) {
      setPicking(false);
      setDraft(seen);
      clear();
    }
    onOpenChange(o);
  };
  const next = seen + 1;
  const missed = show.moves
    .filter((m) => m.late && m.episode != null && m.episode <= (picking ? draft : next) && (m.kind === "lineup" || m.kind === "pick"))
    .map((m) => `Your ${epName(show.words, m.episode!, "short")} ${m.kind === "pick" ? "pick" : "lineup"} in ${m.leagueName} isn't in, so it counts as none.`);
  const finish = async (to: number, start?: number) => {
    // The guard stays up, waiting, until the reveal is drawn over it; then it goes under it.
    if (await go(to, start))
      setTimeout(() => {
        setPicking(false);
        setDraft(seen);
        onOpenChange(false);
      }, 340);
  };
  /** The reveal's button: moving while its write is under way, "Try again" after a failure. */
  const revealBtn = (which: "yes" | "recap" | "skip", label: string, run: () => void, data: Record<`data-${string}`, boolean>, tone: "lift" | "optional", className = "") => (
    <BusyYes
      tone={tone}
      className={className}
      data={pressed === which ? { ...data, "data-reveal-yes": true } : data}
      busy={busy && pressed === which}
      off={busy && pressed !== which}
      label={busy && pressed === which ? (play ? "Revealing…" : "Opening…") : error && pressed === which ? "Try again" : label}
      onClick={() => {
        setPressed(which);
        run();
      }}
    />
  );
  const failed = error && !busy && (
    <p data-reveal-error role="alert" className="text-body-small font-semibold leading-snug text-live">
      {error}
    </p>
  );
  const on = airedOn(air.of(next), true);
  const more = latest > next;
  return (
    <Sheet
      open={open}
      onOpenChange={change}
      busy={waiting}
      title={picking ? "Seen up to which?" : `Seen ${epName(show.words, next, "short")}?`}
      subtitle={[showLabel(show), !picking && on ? `aired ${on}` : null].filter(Boolean).join(" · ")}
    >
      {picking ? (
        <div data-step-picker className="flex flex-col gap-2">
          {/* The season as Where everyone is has it (watching/season-grid.tsx), from where you are on: a tap puts you on it. */}
          <SeasonGrid
            {...numbersOf(latest, show.header?.episodeCount, { least: 1, rows: TALL_ROWS })!}
            tall
            aired={latest}
            seen={draft}
            word={show.words.episode}
            names={show.words.names ? Object.fromEntries(Object.keys(show.words.names).map((n) => [n, epTitle(show.words, Number(n), "long")])) : undefined}
            people={[]}
            you={{ id: me.id, name: me.name }}
            from={Math.max(1, seen)}
            to={latest}
            go={1}
            onSay={setDraft}
          />
          {draft > seen && (
            <p data-step-was aria-live="polite" className="text-body-small font-semibold text-muted-foreground">
              <b className="font-bold text-foreground">
                {show.words.episode} {draft}
              </b>
              {[show.words.names?.[draft] ? epTitle(show.words, draft, "long") : null, dayOf(air.of(draft))].filter(Boolean).map((x) => `, ${x}`)}
            </p>
          )}
          {missed.map((m) => (
            <p key={m} className="text-row leading-normal">
              {m}
            </p>
          ))}
          {draft <= seen ? (
            <p className="flex h-[52px] items-center justify-center text-row text-muted-foreground">Tap the last one you&rsquo;ve seen</p>
          ) : draft === next ? (
            <>
              {failed}
              {revealBtn("yes", `Yes, ${epName(show.words, next, "tag")}`, () => void finish(next), { "data-step-guard-yes": true }, "lift")}
            </>
          ) : (
            <>
              <p className="text-row leading-normal text-muted-foreground">
                {play
                  ? `${runOf(show.words, next, draft)}'s results: one at a time, or straight to ${epName(show.words, draft, "short")}'s. Your games move to ${epName(show.words, draft, "short")} either way.`
                  : `${runOf(show.words, next, draft)}: recap each in turn, or skip to ${epName(show.words, draft, "short")}'s.`}
              </p>
              {failed}
              {revealBtn("recap", play ? `Reveal ${runOf(show.words, next, draft)} in turn` : `Recap ${runOf(show.words, next, draft)}`, () => void finish(draft, next), { "data-step-recap": true }, "lift")}
              {revealBtn("skip", `Skip to ${epName(show.words, draft, "tag")}`, () => void finish(draft, draft), { "data-step-skip": true }, "optional")}
            </>
          )}
          <button type="button" data-step-picker-back disabled={waiting} onClick={() => (picker ? change(false) : setPicking(false))} className="h-11 text-row font-semibold text-muted-foreground disabled:opacity-40">
            {picker ? "Cancel" : "Back"}
          </button>
        </div>
      ) : (
        <div data-step-guard={next} className="flex flex-col gap-2">
          <p className="text-row leading-normal text-muted-foreground">
            {play
              ? `${epTitle(show.words, next, "short")}'s results play next, every game at once.${more ? ` ${epName(show.words, next + 1, "short")}'s are there after it, when you want them.` : ""}`
              : `${epTitle(show.words, next, "short")}'s recap plays next: what happened, who left, the couch's GIFs.`}
          </p>
          {missed.map((m) => (
            <p key={m} className="text-row leading-normal">
              {m}
            </p>
          ))}
          {failed}
          {revealBtn("yes", `Yes, ${epName(show.words, next, "tag")}`, () => void finish(next), { "data-step-guard-yes": true }, "lift", "mt-2")}
          {more && (
            <button
              type="button"
              data-step-guard-pick
              disabled={busy}
              onClick={() => {
                setDraft(seen);
                setPicking(true);
              }}
              className="nd-press flex h-[52px] w-full items-center justify-between rounded-[4px] px-3 text-left text-row font-bold focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
            >
              I&rsquo;ve seen more than that
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </button>
          )}
          <Btn wide data-step-guard-no data-reveal-no disabled={waiting} className={more ? "bg-transparent outline-0" : ""} onClick={() => change(false)}>
            Not yet
          </Btn>
        </div>
      )}
    </Sheet>
  );
}

/** A player's reveal's end: `later(aired)` is Back when you passed on the next one it offered: Not yet, so Tonight doesn't ask again under
 *  your thumb. (A watcher's recap asks nothing at its end, so Back from it answers nothing.) */
export function useStepEnd(seasonId: string) {
  const after = useAfterWatching();
  return {
    later: (aired: number) => {
      void watching
        .follow(seasonId, { notYet: aired })
        .then(() => after())
        .catch(() => {});
    },
  };
}
