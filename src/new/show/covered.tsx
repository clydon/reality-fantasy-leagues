"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { headsUp, stagesOf } from "@/lib/game/score-stages";
import { runtimeText } from "@/lib/game/watch-along";
import type { CoveredRead, LiveSeen, ScoreIt } from "../data";
import { HoldToSee } from "../ui/hold";

// Covered until you say (docs/PLAN-watch-along-split.md W5; the mock's Covered until you say, ph13 to ph16). A result someone else
// timed reaches you at its moment covered: in Tonight a line that says only "Tap to reveal" (no face, no name, no part, no count);
// a tap opens it in place, naming the part first ("Immunity's result") so you can stop yourself, then who marked it, a red Heads
// up when it's far earlier than that part usually comes, the hold, and Not yet (covers it again). The chat holds everything after
// the earliest covered result behind one line until you've seen it, couch and Reddit, whoever timed it.

/** The question a part's result asks before the hold, in the outcome's words; a moment of any time names nothing. */
function askOf(sc: ScoreIt, read: CoveredRead | null): { title: string; ask: string } {
  if (!read) return { title: "A result", ask: "" };
  const stage = read.segment ? stagesOf(sc).find((s) => s.id === read.segment) : null;
  if (!stage) return { title: "A result", ask: "Seen it yet?" };
  const vote = stage.outcome?.type === "votes";
  return { title: `${stage.name}'s result`, ask: vote ? "Seen who went home yet?" : "Seen who won it yet?" };
}

/**
 * Who marked it, as the second level says it: "by Joanna and 2 more"; someone outside your couch is "someone", never who or how
 * many (W6: only the time crosses couches); research's results nobody timed are research's.
 */
function markedBy(read: CoveredRead): string {
  if (read.marked) return `Marked at ${runtimeText(read.at)} by someone.`;
  if (read.research) return `From the results, at ${runtimeText(read.at)}.`;
  const n = read.names.filter(Boolean);
  return `Marked at ${runtimeText(read.at)} by ${n.length > 1 ? `${n[0]} and ${n.length - 1} more` : n[0] || "someone"}.`;
}

/**
 * Tonight's covered line: "Tap to reveal" naming nothing; tapped, its second level in place. `open` and `onOpen` let the chat's
 * covered line open it from below.
 */
export function CoveredLine({ r, sc, pos, open, onOpen, ask, reveal }: {
  r: LiveSeen;
  sc: ScoreIt;
  /** Your clock now, for the Heads up's "You're at". */
  pos: number;
  open: boolean;
  onOpen: (open: boolean) => void;
  ask: (id: string) => Promise<CoveredRead | null>;
  reveal: (r: LiveSeen) => Promise<boolean>;
}) {
  const [read, setRead] = useState<CoveredRead | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLLIElement>(null);
  // Opened, its second level comes into view in the top (opened from the chat's line, or near the seam).
  useEffect(() => {
    if (!open) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const id = requestAnimationFrame(() => {
      box.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
      // The tapped cover is gone: focus goes to the card (neutral: a hold, not a press, shows it).
      if (box.current && !box.current.contains(document.activeElement)) box.current.querySelector<HTMLElement>("[data-covered-card]")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [open]);
  // What it is waits for the tap: the poll's covered result names nothing, so its part is read when you open it. Once a tap: `ask` is a new
  // function at every render, and while a friend's clock runs those come four a second, each putting off the answer before it.
  const asks = useRef(ask);
  useEffect(() => {
    asks.current = ask;
  });
  useEffect(() => {
    if (!open || read) return;
    let live = true;
    void asks.current(r.id).then((got) => {
      if (!live) return;
      if (got) setRead(got);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [open, read, r.id]);
  const time = <span className="pt-0.5 text-detail tabular-nums text-muted-foreground">{runtimeText(r.at)}</span>;
  if (!open) {
    return (
      <li data-result={r.id} data-covered className="grid min-h-14 grid-cols-[46px_1fr] items-center gap-x-2.5 border-t border-border first:border-t-0">
        {time}
        <button type="button" data-result-cover onClick={() => onOpen(true)} aria-label="A result, covered. Tap to reveal." aria-expanded={false} className="relative flex h-10 w-full items-center overflow-hidden rounded-[4px] bg-[#1a2030] px-3">
          <span className="absolute inset-0 flex items-center gap-2.5 px-3 opacity-90 blur-[4px]" aria-hidden>
            <i className="h-[22px] w-[30px] rounded-[3px] bg-[#5d5870]" />
            <i className="h-[11px] w-[92px] rounded-[3px] bg-[#4b4659]" />
          </span>
          <span className="relative mx-auto inline-flex items-center gap-2 text-[13.5px] font-bold [text-shadow:0_1px_6px_rgba(8,6,12,.8)]">
            <Eye className="size-4" aria-hidden />
            Tap to reveal
          </span>
        </button>
      </li>
    );
  }
  const { title, ask: question } = askOf(sc, read);
  const early = read ? headsUp(read.at, read.usual) : false;
  return (
    <li ref={box} data-result={r.id} data-covered data-covered-open className="grid scroll-mb-14 grid-cols-[46px_1fr] items-start gap-x-2.5 border-t border-border py-2 first:border-t-0">
      {time}
      <div data-covered-card tabIndex={-1} className="chat-in rounded-[6px] bg-card p-3 outline-[1.5px] -outline-offset-[1.5px] outline-chyron-line [--rise:4px] focus-visible:outline-foreground" role="group" aria-label="A covered result">
        <div className="grid grid-cols-[1fr_auto] items-center gap-3">
          <div className="min-w-0" aria-live="polite">
            <b data-covered-part className="block text-row font-bold">{failed ? "A result" : title}</b>
            <p className="mt-0.5 text-detail leading-snug text-muted-foreground">
              {failed ? "Couldn't say which part. Hold to see it anyway, or Not yet." : read ? `${question} ${markedBy(read)}` : "…"}
            </p>
            {early && read && (
              <p data-heads-up className="mt-1.5 text-detail font-semibold leading-snug text-live">
                Heads up: {title.replace(/'s result$/, "")} usually ends around {runtimeText(read.usual!)} in this show. You&apos;re at {runtimeText(pos)}.
              </p>
            )}
          </div>
          <HoldToSee label={read ? `Hold to see ${title.toLowerCase()}` : "Hold to see the result"} size={72} onDone={() => reveal(r)} disabled={!read && !failed} />
        </div>
        <button type="button" data-covered-not-yet onClick={() => onOpen(false)} className="mt-2 inline-flex h-9 items-center rounded-full bg-secondary px-3.5 text-[13.5px] font-bold">
          Not yet
        </button>
      </div>
    </li>
  );
}

/** The chat's line for a covered result, at its moment: "31:05 · a result · covered"; a tap opens it in Tonight. */
export function CoveredDivider({ at, onOpen }: { at: number; onOpen: () => void }) {
  return (
    <li data-chat-covered className="my-1 flex items-center gap-2.5">
      <i className="h-px flex-1 bg-border" aria-hidden />
      <button type="button" onClick={onOpen} className="h-7 flex-none text-[12.5px] font-bold text-muted-foreground">
        <span className="tabular-nums">{runtimeText(at)}</span> · a result · covered
      </button>
      <i className="h-px flex-1 bg-border" aria-hidden />
    </li>
  );
}

/** Everything after a covered result, held behind one line until you've seen it: couch and Reddit, whoever timed it. */
export function ChatHeld({ count }: { count: number }) {
  return (
    <li data-chat-held={count} className="flex items-center gap-2.5 rounded-[6px] border border-border px-3 py-2.5 text-detail text-muted-foreground">
      <EyeOff className="size-4 flex-none" aria-hidden />
      <span>
        <b className="text-foreground">{count ? `${count} ${count === 1 ? "message" : "messages"} after it ${count === 1 ? "is" : "are"} held` : "Anything after it is held"}</b> until you&apos;ve seen it.
      </span>
    </li>
  );
}
