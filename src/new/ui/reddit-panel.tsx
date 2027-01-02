"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Plus, X } from "lucide-react";
import { flipThread } from "@/lib/reddit-added";
import type { RedditAmount } from "@/lib/talk";
import type { AddedThread, ThreadInUse } from "../data";
import { Switch } from "../settings/controls";
import { useAction } from "./busy";
import { commentsWords, FindThread, type Finder } from "./reddit-find";
import { useSheetHistory } from "./sheet-history";

// What's behind Reddit's button at the talk's foot (docs/PLAN-watch-along-talk.md; the user, 2026-12-22: "we need a way to manually add a
// reddit thread, and optionally silence one thread (for sports teamA vs teamB), or turn it off all together"): how much of it, and each
// of its threads with a switch of its own.

export const AMOUNTS: { k: RedditAmount; word: string }[] = [
  { k: "off", word: "Off" },
  { k: "few", word: "Best ones" },
  { k: "all", word: "All" },
];

// ---- yours, on this phone ----

const listeners = new Set<() => void>();
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* a private window: nothing kept */
  }
  listeners.forEach((l) => l());
};
const useKept = (key: string) =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => read(key),
    () => null
  );
/** How much of Reddit, everywhere you watch: a few unless you've said. */
export function useAmount(): [RedditAmount, (a: RedditAmount) => void] {
  const v = useKept("gys-reddit-amount");
  return [AMOUNTS.find((x) => x.k === v)?.k ?? "few", (a) => write("gys-reddit-amount", a)];
}
/** The subreddits you've switched off (lower case), wherever they come up again. */
export function useSilenced(): [string[], (list: string[]) => void] {
  const v = useKept("gys-reddit-silenced");
  return [(v ?? "").split(",").filter(Boolean), (list) => write("gys-reddit-silenced", [...new Set(list.map((x) => x.toLowerCase()))].join(","))];
}

/** A thread as the panel has it. `line`: what's under its name (its title, unless that's past where you are). */
export type PanelThread = ThreadInUse & { line: string; /** Its title may be said. */ told: boolean; /** The finder's, or everyone's. */ real: boolean; /** Added by hand: who by, and taking it out again where it's yours to. */ by: string | null; onTakeOut?: () => Promise<unknown> };

/**
 * The threads in use as the panel says them. `behind`: you're not at the live moment, so a thread a friend added isn't named (they may be
 * ahead of you, and a title can tell what happens), and nobody's told how many comments there are by now.
 */
export function panelThreads(threads: ThreadInUse[], added: AddedThread[], { behind, takeOut }: { behind: boolean; takeOut: (t: AddedThread) => Promise<unknown> }): PanelThread[] {
  return threads.map((t) => {
    const a = t.added ? added.find((x) => x.id === t.id) : undefined;
    const told = !behind || !t.added || !!a?.yours;
    const line = !told ? "Its title waits until you're live" : t.count && !behind ? `${commentsWords(t.count)} · ${t.title}` : t.title;
    const by = !t.added ? null : a?.yours ? (a.whose === "everyone" ? "You added this for everyone" : a.whose === "couch" ? "You added this for your couch" : "You added this") : a?.whose === "couch" ? `${a.by ?? "A friend"} added this for your couch` : "Added by someone watching";
    return { ...t, line, told, real: !t.added || !a || a.whose === "everyone", by, onTakeOut: a && (a.yours || a.whose === "couch") ? () => takeOut(a) : undefined };
  });
}

function TakeOut({ sub, onTakeOut }: { sub: string; onTakeOut: () => Promise<unknown> }) {
  const { state, run } = useAction();
  return (
    <button type="button" data-reddit-take-out={sub} disabled={state !== "idle"} onClick={() => void run(onTakeOut)} className="relative h-9 px-2 font-bold text-foreground underline underline-offset-[3px] before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] disabled:opacity-50">
      Take it out
    </button>
  );
}

/** Over the talk, from its foot. A tap outside closes it, and so does Back. `start`: where it opens (finding a thread, with none here). */
export function RedditPanel({ amount, setAmount, threads, dotOf, finder, start = "main", onClose }: { amount: RedditAmount; setAmount: (a: RedditAmount) => void; threads: PanelThread[]; dotOf: (sub: string) => string; finder: Finder | null; start?: "main" | "find"; onClose: () => void }) {
  const [step, setStep] = useState(start);
  useSheetHistory(true, onClose);
  const [silenced, setSilenced] = useSilenced();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => from?.focus?.({ preventScroll: true });
  }, []);
  const on = (sub: string) => amount !== "off" && !silenced.includes(sub.toLowerCase());
  const flip = (sub: string) => {
    const next = flipThread(sub, { subs: threads.map((t) => t.sub), amount, silenced });
    setSilenced(next.silenced);
    if (next.amount !== amount) setAmount(next.amount);
  };
  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-10 cursor-default" />
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-label="Reddit in your chat"
        data-reddit-panel={step}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="absolute inset-x-3 bottom-1 z-20 flex max-h-[calc(100%-0.5rem)] flex-col overflow-hidden rounded-[6px] bg-card shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        {step === "find" && finder ? (
          <FindThread
            finder={finder}
            have={threads.map((t) => ({ id: t.id, sub: t.sub, title: t.told ? t.title : null, real: t.real }))}
            dotOf={dotOf}
            onBack={() => (start === "find" && !threads.length ? onClose() : setStep("main"))}
            onAdded={() => {
              if (amount === "off") setAmount("few");
              setStep("main");
            }}
          />
        ) : (
        <>
        <div className="flex h-11 flex-none items-center pl-3">
          <b className="min-w-0 flex-1 text-row font-semibold">
            Reddit in your chat <span className="text-detail font-normal text-muted-foreground">just for you</span>
          </b>
          <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 flex-none place-items-center text-muted-foreground">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex flex-none px-3 pb-2">
          <span role="radiogroup" aria-label="How many comments" className="grid h-11 min-w-0 flex-1 grid-cols-3 overflow-hidden rounded-[4px] bg-background">
            {AMOUNTS.map((x) => (
              <button key={x.k} type="button" role="radio" aria-checked={amount === x.k} data-reddit-amount={x.k} onClick={() => setAmount(x.k)} className={`text-body-small font-bold ${amount === x.k ? "chosen" : "text-muted-foreground"}`}>
                {x.word}
              </button>
            ))}
          </span>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-3">
          {threads.map((t) => (
            <div key={t.id} data-reddit-thread={t.id} className="border-t border-border">
              <button type="button" role="switch" aria-checked={on(t.sub)} data-reddit-switch={t.sub} onClick={() => flip(t.sub)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                <i aria-hidden className={`size-2 flex-none rounded-full ${on(t.sub) ? "" : "opacity-40"}`} style={{ background: dotOf(t.sub) }} />
                <span className="min-w-0 flex-1">
                  <b className={`block truncate text-row font-semibold ${on(t.sub) ? "" : "text-muted-foreground"}`}>r/{t.sub}</b>
                  <small className="block truncate text-detail text-muted-foreground">{amount !== "off" && !on(t.sub) ? "Off wherever it comes up" : t.line}</small>
                </span>
                <Switch on={on(t.sub)} />
              </button>
              {t.by && (
                <p className="-mt-2.5 flex min-h-9 items-center pl-5 text-detail text-muted-foreground">
                  {t.by}
                  {t.onTakeOut && <TakeOut sub={t.sub} onTakeOut={t.onTakeOut} />}
                </p>
              )}
            </div>
          ))}
          {finder && !threads.length && <p className="border-t border-border py-3 text-body-small text-muted-foreground">No Reddit thread found for this one yet.</p>}
          {finder && (
            <button type="button" data-reddit-find onClick={() => setStep("find")} className="flex min-h-12 w-full items-center gap-3 border-t border-border text-left text-row font-semibold">
              <Plus className="-ml-1 size-4 flex-none" aria-hidden />
              Find another thread
            </button>
          )}
        </div>
        </>
        )}
      </div>
    </>
  );
}
