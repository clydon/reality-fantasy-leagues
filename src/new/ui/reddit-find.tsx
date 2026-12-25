"use client";

import { NO_SIGNAL, noSignal } from "../outbox";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { isNear, whoGets } from "@/lib/reddit-added";
import type { OfferedThread } from "@/lib/server/reddit";
import { useNow } from "./bars";
import { Btn } from "./parts";

// Finding a Reddit thread to add by hand (docs/PLAN-watch-along-talk.md, slice 3), in Reddit's panel: one box for words or a link; before
// anything's typed, what people are commenting in now in the subreddits the app reads here. What's being added is shown first, with who'll
// have it.

export type Finder = {
  /** The subreddits the app reads here, and the airtime or start (ms). */
  subs: string[];
  at: number | null;
  /** On a couch, whose friends get what you add. */
  couch: boolean;
  /** Behind live: nothing posted after your moment is given (the route holds to it; a title can spoil). */
  behind: boolean;
  look: (ask: { q?: string; link?: string }) => Promise<{ threads: OfferedThread[]; why: string | null }>;
  add: (t: OfferedThread) => Promise<unknown>;
};
/** A thread that's there: `real`, the finder's or everyone's; `title` where it can be said. */
export type InPlace = { id: string; sub: string; title: string | null; real: boolean };

const short = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("en-US"));
export const commentsWords = (n: number) => `${short(n)} ${n === 1 ? "comment" : "comments"}`;
const ago = (at: number, now: number) => {
  const m = Math.max(1, Math.round((now - at) / 60_000));
  const h = Math.round(m / 60);
  const d = Math.round(m / 1440);
  return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${h} ${h === 1 ? "hour" : "hours"} ago` : `${d} days ago`;
};
const either = (subs: string[], word: string) => subs.map((x) => `r/${x}`).join(` ${word} `);
const isLink = (t: string) => /^(https?:\/\/|www\.|(\w+\.)?reddit\.com|redd\.it)/i.test(t) || /\w\.\w{2,}\//.test(t);

export function FindThread({ finder, have, dotOf, onBack, onAdded }: { finder: Finder; have: InPlace[]; dotOf: (sub: string) => string; onBack: () => void; onAdded: () => void }) {
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<OfferedThread | null>(null);
  const [found, setFound] = useState<{ q: string; threads: OfferedThread[]; why: string | null } | null>(null);
  const now = useNow(true);
  const q = text.trim();
  const look = useRef(finder.look);
  useEffect(() => {
    look.current = finder.look;
  });
  useEffect(() => {
    let live = true;
    const link = isLink(q);
    const t = window.setTimeout(
      () =>
        void look.current(link ? { link: q } : q ? { q } : {}).then(
          (r) => {
            if (!live) return;
            if (link && r.threads[0]) setPicked(r.threads[0]);
            setFound({ q, ...r });
          },
          (e) => live && setFound({ q, threads: [], why: noSignal(e) ? NO_SIGNAL : "Reddit didn't answer. Try again in a moment." })
        ),
      q ? 450 : 0
    );
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [q]);
  const fresh = found?.q === q ? found : null;
  const offered = (fresh?.threads ?? []).filter((t) => !have.some((h) => h.id === t.id));
  const instead = picked && have.find((h) => h.sub.toLowerCase() === picked.sub.toLowerCase());
  const whose = picked && whoGets({ reads: finder.subs.some((s) => s.toLowerCase() === picked.sub.toLowerCase()), has: !!instead?.real, near: finder.at != null && isNear(picked.at, finder.at), couch: finder.couch });
  const place = instead ? ` in place of ${instead.title ? `“${instead.title}”` : "the one there now"}` : "";
  return (
    <>
      <div className="flex h-12 flex-none items-center gap-1 pr-3">
        <button type="button" aria-label="Back" onClick={() => (picked ? setPicked(null) : onBack())} className="grid size-11 flex-none place-items-center text-muted-foreground">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <b className="text-row font-semibold">{picked ? (instead ? "Use this one instead?" : "Add this thread?") : "Find a Reddit thread"}</b>
      </div>
      {picked ? (
        <div data-reddit-picked={whose ?? ""} className="flex min-h-0 flex-col gap-3 overflow-y-auto px-3 pb-3">
          <span className="flex gap-3">
            <i aria-hidden className="mt-2 size-2 flex-none rounded-full" style={{ background: dotOf(picked.sub) }} />
            <span className="min-w-0">
              <b className="block text-row font-semibold leading-snug [overflow-wrap:anywhere]">{picked.title}</b>
              <small className="mt-0.5 block text-detail text-muted-foreground">
                r/{picked.sub} · {commentsWords(picked.count)} · posted {ago(picked.at, now)}
              </small>
            </span>
          </span>
          <p className="text-body-small leading-snug">{whose === "everyone" ? "Everyone watching will have it." : whose === "couch" ? `You and your friends here will have it${place}.` : `Only you will have it${place}.`}</p>
          <Btn tone="ink" wide data-reddit-add-this action={async () => (await finder.add(picked), onAdded())} className="h-11 flex-none">
            {instead ? "Use this one" : "Add it"}
          </Btn>
        </div>
      ) : (
        <>
          <div className="flex-none px-3 pb-2">
            <input
              data-reddit-words
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Words in its title, or a link"
              aria-label="Words in its title, or a link"
              autoComplete="off"
              enterKeyHint="search"
              className="h-11 w-full rounded-[4px] bg-background px-3 text-body outline-1 -outline-offset-1 outline-border placeholder:text-muted-foreground focus:outline-foreground"
            />
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-1">
            {!fresh ? (
              <div aria-busy className="flex flex-col gap-2 py-2">
                <i className="h-10 animate-pulse rounded-[4px] bg-secondary motion-reduce:animate-none" />
                <i className="h-10 animate-pulse rounded-[4px] bg-secondary motion-reduce:animate-none" />
              </div>
            ) : fresh.why ? (
              <p role="alert" data-reddit-why className="py-2 text-body-small leading-snug">
                {fresh.why} {isLink(q) && <span className="text-muted-foreground">In Reddit, open the thread, tap Share, then Copy link. Or type a few words of its title here.</span>}
              </p>
            ) : !offered.length ? (
              <p data-reddit-nothing className="py-2 text-body-small leading-snug text-muted-foreground">
                {q ? `Nothing in ${either(finder.subs, "or")} with those words${finder.behind ? ", from before where you are" : ""}.` : `Nothing ${finder.behind ? "from before where you are" : "busy right now"}. Type a few words of its title, or paste its link.`}
              </p>
            ) : (
              <>
                {!q && <p className="pb-1 text-detail text-muted-foreground">Busiest in {either(finder.subs, "and")}</p>}
                {offered.map((t) => (
                  <button key={t.id} type="button" data-reddit-offer={t.id} onClick={() => setPicked(t)} className="flex min-h-14 w-full items-start gap-3 border-t border-border py-2 text-left">
                    <i aria-hidden className="mt-[7px] size-2 flex-none rounded-full" style={{ background: dotOf(t.sub) }} />
                    <span className="min-w-0 flex-1">
                      <b className="line-clamp-2 text-body-small font-semibold leading-snug">{t.title}</b>
                      <small className="mt-0.5 block truncate text-detail text-muted-foreground">
                        {commentsWords(t.count)} · {ago(t.at, now)}
                        {finder.subs.length > 1 ? ` · r/${t.sub}` : ""}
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
