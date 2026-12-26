"use client";

import type { ReactNode } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Sheet } from "../ui/sheet";
import { Btn } from "../ui/parts";
import { useWakeLock } from "../ui/keep-awake";

// Get the results (docs/design-round/diy-results-journey.md, "The sheet"; docs/PLAN-diy.md round 1): the one sheet for anything
// the app asks ChatGPT, in three beats: Open, It answers, Come back. First-view R3: three short lines and one button before the
// tap, and one instruction, said alone, on the screen a person comes back to. Nothing here ever shows a cast member's name: the
// answer is a link (who went home) or one line of codes (full scores).
//
// Either layer comes back the same way (the phone test, 2026-12-13: ChatGPT showed a link it built itself, with the whole
// answer in codes inside it, and the tap opened the app): ChatGPT replies "Found Episode 6's results with high confidence."
// and one big link, "Tap here to send the results back to Game Your Show"; the tap opens /r/<code> and the answer is in.
// No copy, no paste. `paste` is the way round for a phone where the link won't open: press and hold it, copy, paste here.

export type GetBeat = "before" | "waiting" | "paste" | "landed" | "trouble";
/** Why a paste was refused, or why ChatGPT's answer couldn't be used: each has its own words (the walk: three wrong pastes, one line). */
export type GetProblem = "not-answer" | "old" | "part" | "nothing-yet" | "refused" | "offline" | "send";

export interface GetResultsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The episode in the show's own word, long: "Episode 6". */
  episode: string;
  /** Who went home (the link back), or the full scores (the line of codes). */
  layer: "who" | "full";
  /** A second answer for a flag, or one more for two that disagree: the same trip, said as that. */
  again?: boolean;
  beat: GetBeat;
  problem?: GetProblem | null;
  /** The question is being made (a second): the button waits. */
  making?: boolean;
  /** This person watched it, so tapping who went home is offered. */
  watched: boolean;
  onOpenChatGpt: () => void;
  onPaste: () => void;
  /** The link wouldn't open: on to pasting it. */
  onPasteWay: () => void;
  onTrouble: () => void;
  onHand: () => void;
  onKeepWaiting: () => void;
  onUndo: () => void;
  onDone: () => void;
}

const possessive = (s: string) => (/s$/i.test(s) ? `${s}'` : `${s}'s`);

export const PROBLEM: Record<GetProblem, (episode: string) => string> = {
  "not-answer": () => "That isn't ChatGPT's link. Press and hold the big link in its answer, then tap Copy.",
  old: () => "That's the answer to an older question. Open ChatGPT again for a fresh one.",
  part: () => "Part of the answer is missing. Press and hold the link again and copy all of it.",
  "nothing-yet": (ep) => `ChatGPT couldn't find ${ep} yet. Recaps usually show up within the hour.`,
  refused: () => "ChatGPT won't answer right now. If you watched it, tap who went home yourself.",
  offline: () => "No connection. Try again.",
  send: () => "Couldn't send it. Try again.",
};

/** The three beats as three dots: where you are, drawn. Not tappable, no numbers to read. */
export function Beats({ at }: { at: 0 | 1 | 2 }) {
  const names = ["Open ChatGPT", "It answers", "Come back"];
  return (
    <ol className="mb-5 flex items-center gap-1.5" aria-label={`Step ${at + 1} of 3: ${names[at]}`}>
      {names.map((n, i) => (
        <li key={n} aria-hidden className={`h-1 rounded-[2px] ${i === at ? "w-8 bg-foreground" : i < at ? "w-4 bg-foreground/60" : "w-4 bg-secondary"}`} />
      ))}
    </ol>
  );
}

export const Quiet = ({ children, ...props }: { children: ReactNode; onClick: () => void; "data-get"?: string }) => (
  <button type="button" {...props} className="nd-press mx-auto mt-1 block min-h-11 px-2 text-body-small font-bold text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground">
    {children}
  </button>
);

/** What to look for in ChatGPT, drawn small: its two lines as the question sets them (the phone test, 2026-12-13: the same
 *  words every time), the link ringed. `hold`: the way round, the phone's own menu on a held link. */
export function ChatGptPicture({ layer = "who", episode, hold = false, recap = false, found, what }: { layer?: "who" | "full"; episode: string; hold?: boolean; recap?: boolean; /** Its first line, and what it sends back, where this isn't an episode's results. */ found?: string; what?: string }) {
  return (
    <div aria-hidden className="mt-4 rounded-[4px] bg-secondary p-3.5">
      <span className="block text-badge font-bold tracking-[0.06em] text-muted-foreground uppercase">In ChatGPT</span>
      <div className="mt-2 text-row leading-6">
        <span className="block text-muted-foreground">
          {found ? found : recap ? <>Found {episode}&rsquo;s recap.</> : <>Found {episode}&rsquo;s {layer === "who" ? "results" : "full results"} with high confidence.</>}
        </span>
        <span className="mt-3 mb-1 ml-1 inline-block rounded-[2px] text-[19px] leading-7 font-bold underline decoration-2 underline-offset-4 outline-2 outline-offset-[6px] outline-foreground">
          Tap here to send the {what ?? (recap ? "recap" : "results")} back to Game Your Show
        </span>
        {hold ? (
          <span className="mt-3 ml-1 flex w-fit items-center gap-2 rounded-[3px] bg-background px-3 py-2 text-body-small font-semibold">
            <Copy className="size-4" />
            Copy link address
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function GetResultsSheet(p: GetResultsProps) {
  // A wait keeps the screen on (the user's rule: any visual loading does).
  useWakeLock(p.open && p.beat === "waiting");
  const what = p.layer === "who" ? "results" : "full scores";
  const title =
    p.beat === "landed"
      ? p.layer === "who"
        ? "Who went home is in for the couch"
        : `${p.episode} is scored for the couch`
      : p.beat === "trouble"
        ? "What happened?"
        : p.beat === "waiting"
          ? "When ChatGPT finds them, tap its link"
          : p.beat === "paste"
            ? "Press and hold its link, tap Copy, then come back"
          : p.again
            ? `Get a second answer for ${p.episode}`
            : `Get ${possessive(p.episode)} ${what}`;
  const problem = p.problem ? PROBLEM[p.problem](p.episode) : null;
  return (
    <Sheet open={p.open} onOpenChange={p.onOpenChange} title={title}>
      <div data-get-results={p.beat} data-layer={p.layer} className="pb-2">
        {p.beat === "before" ? (
          <>
            <Beats at={0} />
            <ul className="space-y-1.5 text-body leading-6">
              <li>ChatGPT looks it up.</li>
              <li>It&rsquo;s free, and you don&rsquo;t need an account.</li>
              <li>You won&rsquo;t see what happened: its answer comes back as a code.</li>
            </ul>
            <Btn tone="must" wide disabled={p.making} data-get="open" onClick={p.onOpenChatGpt} className="mt-5">
              {p.making ? "Getting it ready…" : "Open ChatGPT"}
              {p.making ? null : <ExternalLink className="size-4" aria-hidden />}
            </Btn>
            {problem ? (
              <p role="alert" className="mt-2 text-sm text-live">
                {problem}
              </p>
            ) : (
              <p className="mt-2 text-center text-sm text-muted-foreground">If it shows the question and waits, tap its arrow to send.</p>
            )}
            {p.watched && p.layer === "who" ? (
              <Quiet data-get="hand" onClick={p.onHand}>
                I watched it: tap who went home
              </Quiet>
            ) : null}
          </>
        ) : p.beat === "waiting" ? (
          <>
            <Beats at={1} />
            <ChatGptPicture layer={p.layer} episode={p.episode} />
            <p className="mt-5 flex min-h-[52px] items-center justify-center gap-2.5 text-row text-muted-foreground" aria-live="polite">
              <i className="size-2.5 animate-pulse rounded-full bg-foreground/70" aria-hidden />
              Waiting for ChatGPT&rsquo;s answer
            </p>
            {problem ? (
              <p role="alert" className="mt-2 text-sm text-live">
                {problem}
              </p>
            ) : null}
            <Quiet data-get="trouble" onClick={p.onTrouble}>
              It didn&rsquo;t work
            </Quiet>
          </>
        ) : p.beat === "paste" ? (
          <>
            <Beats at={1} />
            <ChatGptPicture layer={p.layer} episode={p.episode} hold />
            <Btn tone="must" wide data-get="paste" onClick={p.onPaste} className="mt-5">
              Paste it
            </Btn>
            {problem ? (
              <p role="alert" className="mt-2 text-sm text-live">
                {problem}
              </p>
            ) : null}
            <Quiet data-get="trouble" onClick={p.onTrouble}>
              It didn&rsquo;t work
            </Quiet>
          </>
        ) : p.beat === "landed" ? (
          <>
            <Beats at={2} />
            <p className="flex items-center gap-3 text-body">
              <span className="grid size-9 flex-none place-items-center rounded-full bg-good text-good-foreground">
                <Check className="size-5" strokeWidth={3} aria-hidden />
              </span>
              Brought in by you
            </p>
            <Btn tone="ink" wide data-get="done" onClick={p.onDone} className="mt-5">
              Done
            </Btn>
            <Quiet data-get="undo" onClick={p.onUndo}>
              Undo
            </Quiet>
          </>
        ) : (
          <>
            {/* One connected group: each choice ends on opening ChatGPT again or on tapping it in. Never a dead end. */}
            <div className="divide-y divide-border overflow-hidden rounded-[4px] bg-secondary">
              {(
                [
                  ["thinking", "It's still thinking", "Give it a minute", p.onKeepWaiting],
                  ["no-link", "Its link didn't open", "Copy the link and paste it here instead", p.onPasteWay],
                  ["refused", "It said it can't help", "Open ChatGPT again: a fresh question usually works", p.onOpenChatGpt],
                  ["sign-in", "It asked me to sign in", "You can skip that. Close it and open ChatGPT again", p.onOpenChatGpt],
                  ["else", "Something else", p.watched ? "Tap who went home yourself" : "Ask someone who watched to tap who went home", p.watched ? p.onHand : p.onKeepWaiting],
                ] as const
              ).map(([id, name, line, go]) => (
                <button key={id} type="button" data-get={`trouble-${id}`} onClick={go} className="nd-press block w-full px-3.5 py-3 text-left hover:bg-foreground/5">
                  <b className="block text-body">{name}</b>
                  <small className="block text-detail text-muted-foreground">{line}</small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** Where ChatGPT's Continue link lands (/r/<code>), often in a browser where the person isn't signed in: one line, one way
 *  back. It names nobody. */
export function ResultsReturn({ state, episode, href }: { state: "in" | "already" | "expired"; episode: string; href: string }) {
  const [title, line] =
    state === "in"
      ? ["Got it", `${possessive(episode)} results are with your couch.`]
      : state === "already"
        ? ["That one's already in", `${possessive(episode)} results are with your couch.`]
        : ["That question has expired", "Get a fresh one from the app."];
  return (
    <main data-results-return={state} className="mx-auto flex min-h-dvh max-w-[430px] flex-col justify-center bg-background px-6 text-foreground">
      <h1 className="type-caption text-[40px] leading-none">{title}</h1>
      <p className="mt-3 text-[17px] leading-6 text-muted-foreground">{line}</p>
      <a href={href} className="nd-press mt-8 flex h-[52px] items-center justify-center rounded-[3px] bg-chyron px-4 text-row font-bold text-chyron-foreground">
        Back to Game Your Show
      </a>
    </main>
  );
}
