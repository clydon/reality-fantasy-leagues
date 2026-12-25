"use client";

// A fix under way, on the Episodes tab (docs/PLAN-episodes-tab.md part 2; the design: docs/design-round/episodes-round2.md §4): the Fix button
// beside the episode's date, the lower third over the tab bar (what to tap; then being checked, fixed with what it moved, or no change and
// why), and the tag a fix leaves on what it's about. The colours say one thing each: quiet while it's checked or nothing changed, green once
// it's fixed, never yellow.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { create } from "zustand";
import { ExternalLink, Plus, X } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "@/new/ui/motion";
import { chatLink } from "@/lib/ai-brief";
import { resultFixes, useAfterResults, type FixView, type OpinionView } from "../../data";
import { Btn } from "../../ui/parts";
import { BusyBits, useAction } from "../../ui/busy";
import { FitLine } from "../../ui/fit-line";
import { first } from "../moves";
import { EASE, T } from "../tonight/motion";
import { Tag } from "../tonight/parts";
import { keptOf, labelOf, movedWords, saysOf } from "./fixes";
import { listed, sitesOf } from "./moments";
import type { Ctx } from "./pieces";

/** Fix something is on (the page asks for the thing that's wrong), and Add's sheet with what it starts from (`addType`: the kind of moment, where
 *  that's known already). */
export const useFixing = create<{ on: boolean; add: string | null; addType?: string; setOn: (on: boolean) => void; openAdd: (seed?: string, type?: string) => void; closeAdd: () => void }>((set) => ({
  on: false,
  add: null,
  setOn: (on) => set({ on }),
  openAdd: (seed = "", type) => set({ add: seed, addType: type, on: false }),
  closeAdd: () => set({ add: null }),
}));

export function FixButton() {
  const { on, setOn } = useFixing();
  useEffect(() => {
    if (!on) return;
    // Escape leaves it, unless it's closing a sheet over the page.
    const key = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("[role=dialog]:not([aria-hidden=true] *)") && setOn(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [on, setOn]);
  return (
    <button type="button" data-fix-something aria-pressed={on} onClick={() => setOn(!on)} className={`nd-press flex h-11 flex-none items-center justify-center ${on ? "type-row min-w-[78px] rounded-[3px] bg-white px-3 font-bold text-background" : "type-small min-w-11 justify-end font-semibold text-white/85 underline decoration-white/40 underline-offset-4"}`}>
      {/* As a phone's own lists have it. ("Fix" beside a title read as the episode being broken; "Something wrong?" as the phone being.) */}
      {on ? "Done" : "Edit"}
    </button>
  );
}

// ---------- the tag ----------

/** The app's band of light, for something under way. */
const Band = () => <span aria-hidden className="nd-busy-band motion-reduce:hidden" />;
/** A word that turns to another while you look: the new one rises over the old as the ground under it wipes to its colour (`ground`), a fix's
 *  third beat. Painted as it is, it's simply there. */
function Turn({ word, ground }: { word: string; ground?: string }) {
  const calm = useReducedMotion();
  const [painted] = useState(word);
  const turned = word !== painted;
  const go = { duration: calm ? T.quick : T.standard, ease: EASE };
  return (
    <>
      {ground && <m.i key={ground} aria-hidden className={`absolute inset-0 origin-left ${ground}`} initial={!turned ? false : calm ? { opacity: 0 } : { scaleX: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={go} />}
      <m.span key={word} className="relative block" initial={!turned ? false : calm ? { opacity: 0 } : { y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={go}>
        {word}
      </m.span>
    </>
  );
}
const wordOf = (f: Pick<FixView, "state" | "asking">) => (f.state === "fixed" ? "Fixed" : f.state === "kept" ? "No change" : f.state === "back" ? "Put back" : f.asking ? "Being checked" : "Not checked yet");
/** Where a fix stands, as one word that means one thing. */
export function StateTag({ f }: { f: Pick<FixView, "state" | "asking"> }) {
  return (
    <Tag tone={f.state === "fixed" ? "good" : "quiet"} className="relative overflow-hidden">
      <Turn word={wordOf(f)} />
      {f.state === "checking" && f.asking && <Band />}
    </Tag>
  );
}
/** Whoever sent it: "You", "Riley", "You and Riley", "Someone on another couch". */
export const sentBy = (f: Pick<FixView, "by">) => {
  const names = f.by.map((p) => (p.you ? "You" : (p.name ?? null))).filter((x): x is string => !!x);
  return names.length ? listed(names.sort((a, b) => Number(b === "You") - Number(a === "You"))) : "Another couch";
};
/** The same, as what they did: "You asked", so nobody reads it as who it's about. */
export const askedBy = (f: Pick<FixView, "by">) => `${sentBy(f)} asked`;
/** A moment's news under its words. */
export function News({ f, ctx, className = "" }: { f: FixView | undefined; ctx: Ctx; className?: string }) {
  if (!f) return null;
  const s = saysOf(f, ctx.sc, ctx.call);
  return (
    <span data-news={f.state} className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <StateTag f={f} />
      <span className="type-small">
        {f.state === "kept" ? (
          keptOf(f, ctx.sc, ctx.call)
        ) : (
          <>
            {askedBy(f)}: {s.who} {(s.struck || f.verb === "moment" || f.verb === "add") && <Struck on={s.struck}>{s.what}</Struck>}
          </>
        )}
      </span>
    </span>
  );
}
export const Struck = ({ on, children }: { on: boolean; children: ReactNode }) => (on ? <s className="text-muted-foreground decoration-1">{children}</s> : <span>{children}</span>);

// ---------- ChatGPT yourself ----------

/** The question carried to ChatGPT (PLAN-diy.md's link home): opened on the tap itself, then pointed at it. Its last line there brings the
 *  answer back here. */
export function AskChatGpt({ ctx, f, wide }: { ctx: Pick<Ctx, "seasonId" | "couchId">; f: FixView; wide?: boolean }) {
  return (
    <Btn
      wide={wide}
      data-fix-link
      action={async () => {
        const tab = window.open("", "_blank");
        try {
          const { code } = await resultFixes.link(ctx.seasonId, ctx.couchId, f.id);
          const to = chatLink("chatgpt", `${window.location.origin}/b/${code}`);
          if (tab) tab.location.href = to;
          else window.location.assign(to);
        } catch (e) {
          tab?.close();
          throw e;
        }
      }}
    >
      Ask ChatGPT
      <ExternalLink className="size-4" aria-hidden />
    </Btn>
  );
}

// ---------- the lower third ----------

// What of the fixes this device has been told: `closed`, the settled ones someone said OK to here; `looked`, the ones whose episode they've
// opened since, which Tonight's line needn't say (tonight/fixed-line.tsx).
const NONE: string[] = [];
const kept = (key: string) => {
  const listeners = new Set<() => void>();
  let ids: string[] | null = null;
  const read = () => {
    if (ids) return ids;
    try {
      ids = JSON.parse(localStorage.getItem(key) ?? "[]") as string[];
    } catch {
      ids = [];
    }
    return ids;
  };
  const add = (more: string[]) => {
    if (more.every((id) => read().includes(id))) return;
    ids = [...new Set([...read(), ...more])].slice(-200);
    try {
      localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      /* storage blocked: it's closed until the page is opened again */
    }
    listeners.forEach((l) => l());
  };
  return { read, add, on: (l: () => void) => (listeners.add(l), () => void listeners.delete(l)) };
};
const CLOSED = kept("gys-fixes-seen");
const LOOKED = kept("gys-fixes-looked");
const useKept = (k: ReturnType<typeof kept>): [string[], (ids: string[]) => void] => [useSyncExternalStore(k.on, k.read, () => NONE), k.add];
export const useSeenFixes = () => useKept(CLOSED);
export const useLookedFixes = () => useKept(LOOKED);

const BAR = "pointer-events-auto relative flex min-h-[68px] overflow-hidden bg-plate text-plate-foreground";
const TAG = "type-caption relative flex w-[88px] flex-none items-center overflow-hidden py-2 pl-4 pr-4 text-body leading-[1.02] [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)]";

/**
 * Over the tab bar: a broadcast correcting itself. What to tap, once Fix is on; a second opinion asked of you; a fix being checked, with the
 * pages it's reading and Take it back; one that's settled, with what it moved. One at a time, the newest; several being checked are one check.
 */
/** `over`: how tall what it stands on is (the episode's box: talk.tsx), over the tab bar. */
export function LowerThird({ ctx, asked, onAnswer, onOpen, over = 0 }: { ctx: Ctx; asked: OpinionView | null; onAnswer: (o: OpinionView) => void; onOpen: (f: FixView) => void; over?: number }) {
  const { on, setOn, openAdd } = useFixing();
  const calm = useReducedMotion();
  const [closed, close] = useSeenFixes();
  const here = ctx.fixes.filter((f) => f.ep === ctx.ep && !closed.includes(f.id));
  const checking = here.filter((f) => f.state === "checking");
  // Settled: a fix is everyone's news on the couch; "no change" only whoever asked's.
  const settled = here.filter((f) => f.fresh && (f.state === "fixed" || (f.state === "kept" && f.by.some((p) => p.you))));
  const f = checking.at(-1) ?? settled.at(-1);
  const enter = { initial: calm ? { opacity: 0 } : { y: "105%" }, animate: { y: 0, opacity: 1 }, exit: calm ? { opacity: 0 } : { y: "105%" }, transition: { duration: T.standard, ease: EASE } };
  return (
    <div aria-live="polite" data-toast-floor className="nd-fixed-x pointer-events-none fixed z-20 overflow-hidden" style={{ bottom: `calc(${66 + (on ? 0 : over)}px + env(safe-area-inset-bottom, 0px))` }}>
      {/* (Fix stays on from one episode to the next: this one's bar is there at once, in the last one's place.) */}
      <AnimatePresence initial={!on}>
        {on ? (
          <m.div key="ask" data-fixing {...enter} className={`${BAR} items-center gap-3 px-4`}>
            <b className="type-row min-w-0 flex-1">Tap what’s wrong</b>
            <button type="button" data-fixing-add onClick={() => openAdd()} className="nd-press type-row flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3 font-bold outline-1 -outline-offset-1 outline-edge">
              <Plus className="size-[18px]" aria-hidden />
              Something’s missing
            </button>
            <button type="button" aria-label="Stop fixing" onClick={() => setOn(false)} className="nd-press -mr-2 grid size-11 flex-none place-items-center">
              <X className="size-5" aria-hidden />
            </button>
          </m.div>
        ) : asked ? (
          <m.div key="asked" data-asked={asked.id} {...enter} className={BAR}>
            <span className={`${TAG} bg-quiet-tag text-quiet-tag-foreground`}>
              <span className="min-w-0 flex-1">
                <FitLine two="first" leading={1.02} className="name-gap" sizes={[16, 14, 12, 11, 10]}>{asked.from.name ? `${first(asked.from.name)} asks` : "A question"}</FitLine>
              </span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col justify-center py-2 pl-2">
              <b className="type-row block leading-tight">{ctx.call(asked.name)}</b>
              <span className="type-small block">{labelOf(ctx.sc, asked.type)}?</span>
            </span>
            <button type="button" data-asked-open onClick={() => onAnswer(asked)} className="nd-press type-row min-h-11 flex-none px-4 font-bold underline decoration-1 underline-offset-4">
              Answer
            </button>
          </m.div>
        ) : f ? (
          <m.div key="third" data-lower-third={f.state} {...enter} className={`${BAR} items-stretch`}>
            <Third ctx={ctx} f={f} checking={checking} onClose={() => close(settled.map((x) => x.id))} onOpen={() => onOpen(f)} />
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Third({ ctx, f, checking, onClose, onOpen }: { ctx: Ctx; f: FixView; checking: FixView[]; onClose: () => void; onOpen: () => void }) {
  const s = saysOf(f, ctx.sc, ctx.call);
  const many = f.state === "checking" && checking.length > 1;
  const reading = sitesOf(f.pages).map((p) => p.name);
  const small =
    f.state === "fixed"
      ? movedWords(f.moved, first)
      : f.state === "kept"
        ? keptOf(f, ctx.sc, ctx.call)
        : many
          ? checking.map((x) => saysOf(x, ctx.sc, ctx.call).who).join(" · ")
          : f.asking
            ? reading.length
              ? `Reading ${listed(reading, 2)}`
              : "Reading the pages that cover it"
            : ctx.fix?.bot
              ? "Our bot will try again"
              : "Our bot can’t look right now";
  const away = f.state === "checking" && !f.asking && !many;
  return (
    <>
      <span className={`${TAG} bg-quiet-tag ${f.state === "fixed" ? "text-good-foreground" : "text-quiet-tag-foreground"}`}>
        <Turn word={wordOf(f)} ground={f.state === "fixed" ? "bg-good" : undefined} />
        {f.state === "checking" && f.asking && <Band />}
      </span>
      <button type="button" data-third-open onClick={onOpen} className="nd-press flex min-w-0 flex-1 flex-col justify-center py-2 pl-2 text-left">
        <b className="type-row block leading-tight">{many ? `${checking.length} fixes, one check` : s.who}</b>
        {!many && <span className={`type-small block ${s.struck && f.state !== "kept" ? "text-plate-muted line-through decoration-1" : ""}`}>{s.what}</span>}
        <span className="type-small line-clamp-2 block text-plate-muted">{small}</span>
      </button>
      {f.state !== "checking" ? (
        <button type="button" data-third-close aria-label="Close" onClick={onClose} className="nd-press type-row min-h-11 flex-none px-4 font-bold">
          OK
        </button>
      ) : away || many ? (
        <button type="button" data-third-more onClick={onOpen} className="nd-press type-row min-h-11 flex-none px-4 font-bold underline decoration-1 underline-offset-4">
          Open
        </button>
      ) : (
        f.by.some((p) => p.you) && <TakeBack ctx={ctx} f={f} className="min-h-11 flex-none whitespace-nowrap pl-2 pr-4 text-detail" />
      )}
    </>
  );
}

/** Take it back, while it's being checked: one tap, no question, since nothing was changed. */
export function TakeBack({ ctx, f, className = "", onDone }: { ctx: Pick<Ctx, "seasonId" | "couchId">; f: FixView; className?: string; onDone?: () => void }) {
  const { state, run, id } = useAction();
  const refresh = useAfterResults();
  const back = async () => {
    await resultFixes.back(ctx.seasonId, ctx.couchId, f.id);
    await refresh();
    onDone?.();
  };
  return (
    <button
      type="button"
      data-take-back
      aria-busy={state === "busy" || undefined}
      onClick={() => void run(back)}
      className={`nd-press relative font-bold underline decoration-1 underline-offset-4 ${state === "idle" ? "" : "nd-held"} ${className}`}
    >
      <BusyBits state={state} id={id} />
      Take it back
    </button>
  );
}
