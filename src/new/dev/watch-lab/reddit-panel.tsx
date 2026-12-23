"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, Plus, X } from "lucide-react";
import { Switch } from "../../settings/controls";
import { useSheetHistory } from "../../ui/sheet-history";

// What's behind "Reddit a few" on the seam (the user, 2026-12-22: "we need a way to manually add a reddit thread, and optionally silence one
// thread (for sports teamA vs teamB), or turn it off all together"): how much, the threads in it each with its own switch, and adding one by
// its words. In the lab an added thread is only drawn (its comments aren't read), and what there is to add comes from Reddit itself.

export type RedditAmount = "off" | "few" | "all";
export type LabThread = { id: string; sub: string; title: string; url: string; count?: number | null; at?: number; added?: boolean };

export const AMOUNTS: { k: RedditAmount; word: string }[] = [
  { k: "off", word: "Off" },
  { k: "few", word: "A few" },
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
/** How much of Reddit, everywhere you watch. */
export function useAmount(): [RedditAmount, (a: RedditAmount) => void] {
  const v = useKept("gys-reddit-amount");
  return [AMOUNTS.find((x) => x.k === v)?.k ?? "few", (a) => write("gys-reddit-amount", a)];
}
/** The subreddits you've switched off, wherever they come up again. */
export function useSilenced(): [string[], (list: string[]) => void] {
  const v = useKept("gys-reddit-silenced");
  return [(v ?? "").split(",").filter(Boolean), (list) => write("gys-reddit-silenced", [...new Set(list.map((x) => x.toLowerCase()))].join(","))];
}

const short = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("en-US"));
const ago = (at: number, now: number) => {
  const m = Math.max(1, Math.round((now - at) / 60_000));
  return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};

export function RedditPanel({
  threads,
  subs,
  dotOf,
  asOf,
  amount,
  setAmount,
  start = "main",
  onAdd,
  onPutBack,
  onClose,
}: {
  threads: LabThread[];
  /** The subreddits the app reads for this show or game: where to look for a thread to add, and whose added thread everyone gets. */
  subs: string[];
  dotOf: (sub: string) => string;
  /** Behind live, your moment: nothing posted after it is offered. */
  asOf: number | null;
  amount: RedditAmount;
  setAmount: (a: RedditAmount) => void;
  start?: "main" | "add";
  onAdd: (t: LabThread) => void;
  /** An added one out again: the finder's own takes its subreddit back. */
  onPutBack: (t: LabThread) => void;
  onClose: () => void;
}) {
  useSheetHistory(true, onClose);
  const [step, setStep] = useState<"main" | "add">(start);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => from?.focus?.({ preventScroll: true });
  }, []);
  const [silenced, setSilenced] = useSilenced();
  const [picked, setPicked] = useState<LabThread | null>(null);
  const on = (sub: string) => amount !== "off" && !silenced.includes(sub.toLowerCase());
  const [counts, setCounts] = useState<Record<string, number>>({});
  const ids = threads.map((t) => t.id).join(",");
  useEffect(() => {
    if (!ids) return;
    let live = true;
    void fetch(`/watch-lab/threads?ids=${ids}`)
      .then((r) => r.json())
      .then((j: { counts?: Record<string, number> }) => live && setCounts(j.counts ?? {}))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [ids]);
  const flip = (sub: string) => {
    // Off, one of them switched on brings Reddit back with only that one.
    if (amount === "off") {
      setSilenced([...silenced.filter((x) => x !== sub.toLowerCase()), ...threads.map((t) => t.sub).filter((x) => x !== sub)]);
      return setAmount("few");
    }
    const off = on(sub);
    // The last one off is Off: what you'd silenced before stays as it was, so A few or All brings back what you had.
    if (off && threads.every((t) => t.sub === sub || !on(t.sub))) return setAmount("off");
    setSilenced(off ? [...silenced, sub] : silenced.filter((x) => x !== sub.toLowerCase()));
  };
  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-10 cursor-default" />
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-label="Reddit in your chat"
        data-lab-panel={picked ? "picked" : step}
        className="absolute inset-x-3 top-1 z-20 flex max-h-[calc(100%-0.5rem)] flex-col focus:outline-1 overflow-hidden rounded-[6px] bg-card shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        {step === "main" ? (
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
                  <button key={x.k} type="button" role="radio" aria-checked={amount === x.k} data-lab-amount={x.k} onClick={() => setAmount(x.k)} className={`text-body-small font-bold ${amount === x.k ? "chosen" : "text-muted-foreground"}`}>
                    {x.word}
                  </button>
                ))}
              </span>
            </div>
            <div className="min-h-0 overflow-y-auto px-3">
              {threads.map((t) => (
                <div key={t.id} className="border-t border-border">
                <button type="button" role="switch" aria-checked={on(t.sub)} data-lab-thread={t.sub} onClick={() => flip(t.sub)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                  <i aria-hidden className={`size-2 flex-none rounded-full ${on(t.sub) ? "" : "opacity-40"}`} style={{ background: dotOf(t.sub) }} />
                  <span className="min-w-0 flex-1">
                    <b className={`block truncate text-row font-semibold ${on(t.sub) ? "" : "text-muted-foreground"}`}>r/{t.sub}</b>
                    <small className="block truncate text-detail text-muted-foreground">
                      {amount !== "off" && !on(t.sub) ? "Off wherever it comes up" : `${(counts[t.id] ?? t.count) ? `${short(counts[t.id] ?? t.count!)} comments · ` : ""}${t.title}`}
                    </small>
                  </span>
                  <Switch on={on(t.sub)} />
                </button>
                {t.added && (
                  <p className="-my-2 flex items-center pl-5 text-detail text-muted-foreground">
                    You added this
                    <button type="button" data-lab-put-back={t.sub} onClick={() => onPutBack(t)} className="h-11 px-2 font-bold text-foreground underline underline-offset-[3px]">
                      Take it out
                    </button>
                  </p>
                )}
                </div>
              ))}
              {!threads.length && <p className="border-t border-border py-3 text-body-small text-muted-foreground">No Reddit thread found for this one yet.</p>}
              <button type="button" data-lab-add onClick={() => setStep("add")} className="flex min-h-12 w-full items-center gap-3 border-t border-border text-left text-row font-semibold">
                <Plus className="-ml-1 size-4 flex-none" aria-hidden />
                Find another thread
              </button>
            </div>
          </>
        ) : (
          <AddThread
            subs={subs}
            dotOf={dotOf}
            asOf={asOf}
            have={threads}
            picked={picked}
            onPick={setPicked}
            onBack={() => {
              if (picked) return setPicked(null);
              if (start === "add") return onClose();
              setStep("main");
            }}
            onAdd={(t) => {
              onAdd(t);
              if (amount === "off") setAmount("few");
              setPicked(null);
              setStep("main");
            }}
          />
        )}
      </div>
    </>
  );
}

/** One box for words or a link; before you type, what people are commenting in now. What you're adding is shown before it's added. */
function AddThread({ subs, dotOf, asOf, have, picked, onPick, onBack, onAdd }: { subs: string[]; dotOf: (sub: string) => string; asOf: number | null; have: LabThread[]; picked: LabThread | null; onPick: (t: LabThread) => void; onBack: () => void; onAdd: (t: LabThread) => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ q: string; list: LabThread[]; why: string | null; now: number } | null>(null);
  const isLink = /^(https?:\/\/|www\.|(\w+\.)?reddit\.com|redd\.it)/i.test(text.trim()) || /\w\.\w{2,}\//.test(text.trim());
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  const want = subs.join(",");
  useEffect(() => {
    let live = true;
    const q = text.trim();
    const t = window.setTimeout(
      () => {
        const at = isLink ? `link=${encodeURIComponent(q)}` : `subs=${want}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
        void fetch(`/watch-lab/threads?${at}`)
          .then((r) => r.json())
          .then((j: { threads?: LabThread[]; thread?: LabThread | null; why?: string | null }) => {
            if (!live) return;
            if (j.thread) pick.current(j.thread);
            setFound({ q, list: j.threads ?? [], why: j.why ?? null, now: Date.now() });
          })
          .catch(() => live && setFound({ q, list: [], why: "Reddit didn't answer. Try again in a moment.", now: Date.now() }));
      },
      q ? 450 : 0
    );
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [text, isLink, want]);
  const fresh = found && found.q === text.trim();
  // One thread a subreddit: an added one takes the place of the one that's there. Everyone gets it only where the app reads that
  // subreddit here and found nothing in it; else it's for you and your couch.
  const offered = (found?.list ?? []).filter((t) => !have.some((h) => h.id === t.id) && (asOf == null || (t.at ?? Infinity) <= asOf));
  const instead = picked && have.find((h) => h.sub.toLowerCase() === picked.sub.toLowerCase());
  const everyone = picked && !instead && subs.some((s) => s.toLowerCase() === picked.sub.toLowerCase());
  return (
    <>
      <div className="flex h-12 flex-none items-center gap-1 pr-3">
        <button type="button" aria-label="Back" onClick={onBack} className="grid size-11 flex-none place-items-center text-muted-foreground">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <b className="text-row font-semibold">{picked ? (instead ? "Use this one instead?" : "Add this thread?") : "Find a Reddit thread"}</b>
      </div>
      {picked ? (
        <div className="flex flex-col gap-3 px-3 pb-3">
          <span className="flex gap-3">
            <i aria-hidden className="mt-2 size-2 flex-none rounded-full" style={{ background: dotOf(picked.sub) }} />
            <span className="min-w-0">
              <b className="block text-row font-semibold leading-snug [overflow-wrap:anywhere]">{picked.title}</b>
              <small className="mt-0.5 block text-detail text-muted-foreground">
                r/{picked.sub} · {short(picked.count ?? 0)} comments{picked.at && found ? ` · posted ${ago(picked.at, found.now)}` : ""}
              </small>
            </span>
          </span>
          <p className="text-body-small leading-snug">
            {everyone ? "Everyone watching will have it." : instead ? `You and your friends here will have it in place of “${instead.title}”.` : "You and your friends here will have it."}
          </p>
          <button type="button" data-lab-add-this onClick={() => onAdd(picked)} className="nd-press h-11 rounded-[4px] bg-plate text-body font-bold text-plate-foreground">
            {instead ? "Use this one" : "Add it"}
          </button>
        </div>
      ) : (
        <>
          <div className="flex-none px-3 pb-2">
            <input
              data-lab-words
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Words in its title, or a link"
              aria-label="Words in its title, or a link"
              autoComplete="off"
              enterKeyHint="search"
              className="h-11 w-full rounded-[4px] bg-background px-3 text-body outline-1 -outline-offset-1 outline-border placeholder:text-muted-foreground focus:outline-foreground"
            />
          </div>
          <div className="min-h-0 overflow-y-auto px-3 pb-1">
            {!fresh ? (
              <div aria-busy className="flex flex-col gap-2 py-2">
                <i className="h-10 animate-pulse rounded-[4px] bg-secondary" />
                <i className="h-10 animate-pulse rounded-[4px] bg-secondary" />
              </div>
            ) : found.why ? (
              <p role="alert" data-lab-why className="py-2 text-body-small leading-snug">
                {found.why} <span className="text-muted-foreground">In Reddit, open the thread, tap Share, then Copy link. Or type a few words of its title here.</span>
              </p>
            ) : !offered.length ? (
              <p className="py-2 text-body-small text-muted-foreground">
                {text.trim() ? `Nothing in ${subs.map((x) => `r/${x}`).join(" or ")} with those words.` : asOf != null ? "Nothing from before where you are. Type a few words of its title, or paste its link." : "Type a few words of its title, or paste its link."}
              </p>
            ) : (
              <>
                {!text.trim() && <p className="pb-1 text-detail text-muted-foreground">Busiest in {subs.map((x) => `r/${x}`).join(" and ")}</p>}
                {offered.map((t) => (
                    <button key={t.id} type="button" data-lab-offer={t.id} onClick={() => onPick(t)} className="flex min-h-14 w-full items-start gap-3 border-t border-border py-2 text-left">
                      <i aria-hidden className="mt-[7px] size-2 flex-none rounded-full" style={{ background: dotOf(t.sub) }} />
                      <span className="min-w-0 flex-1">
                        <b className="line-clamp-2 text-body-small font-semibold leading-snug">{t.title}</b>
                        <small className="mt-0.5 block truncate text-detail text-muted-foreground">
                          {short(t.count ?? 0)} comments · {ago(t.at ?? 0, found.now)}
                          {subs.length > 1 ? ` · r/${t.sub}` : ""}
                        </small>
                      </span>
                    </button>
                ))}
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
