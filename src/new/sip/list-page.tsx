"use client";

// Take a sip (docs/design-round/take-a-sip-list-spec.md): one page, put down on the table. Six things that happen a lot, a sip each; one that hardly ever does, the whole glass. Two headings of one
// kind, the glass beside each saying the same as its words. Nobody has to touch it: it's read from the far end of a couch, and the screen's kept lit while it's up.
import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft, Send, Shuffle, Undo2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { LINE_MOST, others, swapped, typedAs, type Line } from "@/lib/game/sip/list";
import { StartFrame } from "../start/frame";
import { OnPageProvider } from "../start/on-page";
import { failWords, secondTap, useAction } from "../ui/busy";
import { FitFirst } from "../ui/fit-line";
import { useWakeLock } from "../ui/keep-awake";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Glass } from "./glass";
import { Ground } from "./ground";
import type { SipTarget } from "./host";
import { usePicture } from "./picture";
import { placeKey, sipApi, useSip, type SipBank } from "./table";

/** How often it's asked for while it's up: somebody else's change is here in the time it takes to say it. */
const AGAIN_MS = 8_000;

/** The phone on its side, and not one stood up with its keyboard out (which is as wide as it's tall, but no wider than a phone). */
const SIDEWAYS = "(min-aspect-ratio: 5/4) and (min-width: 560px) and (max-height: 540px)";
const useSideways = () =>
  useSyncExternalStore(
    (f) => {
      const m = window.matchMedia(SIDEWAYS);
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    () => window.matchMedia(SIDEWAYS).matches,
    () => false
  );

/** All of a list's letters are one size, the largest its longest line fits across at and a row has the height for, measured: nothing on it matters more than the rest. */
function useOneSize(most: number, words: string) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const lines = [...el.querySelectorAll<HTMLElement>("[data-fit]")];
      el.style.setProperty("--letter", "100px");
      const at = Math.min(most, ...lines.map((l) => (l.parentElement!.clientWidth / l.offsetWidth) * 99));
      const put = (px: number) => el.style.setProperty("--letter", `${Math.floor(px * 2) / 2}px`);
      put(at);
      const row = lines[0]?.closest("li")?.clientHeight;
      if (row && row * 0.9 < at) put(row * 0.9);
    };
    fit();
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    const sized = new ResizeObserver(fit);
    sized.observe(el);
    return () => {
      on = false;
      sized.disconnect();
    };
  }, [most, words]);
  return box;
}

const Head = ({ empty = false, size, children }: { empty?: boolean; size: number; children: ReactNode }) => (
  <h2 className="type-title flex items-center gap-3 !leading-none" style={{ fontSize: size }}>
    <Glass empty={empty} size={size * 0.72} />
    {children}
  </h2>
);

type Tapped = (l: Line) => void;
/** A line, which is also what's tapped to change it. Null: it's on its way. */
function Words({ l, onTap, least }: { l: Line | null; onTap: Tapped; least: string }) {
  if (!l) return <span aria-hidden className={`flex w-full flex-1 items-center ${least}`}><i className="h-6 w-3/5 animate-pulse rounded-[3px] bg-foreground/[0.09] motion-reduce:animate-none" /></span>;
  return (
    <button type="button" data-sip-line={l.words} onClick={() => onTap(l)} className={`type-caption flex w-full min-w-0 flex-1 items-center text-left focus-visible:outline-2 focus-visible:outline-foreground ${least}`} style={{ fontSize: "var(--letter)" }}>
      <span data-fit className="whitespace-nowrap">{l.words}</span>
    </button>
  );
}
const COMING: null[] = [null, null, null, null, null, null];
const BackTo = ({ onClose, className = "" }: { onClose: () => void; className?: string }) => (
  <button type="button" data-start-back onClick={onClose} className={`nd-press flex h-11 flex-none items-center gap-0.5 rounded-[4px] text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground ${className}`}>
    <ChevronLeft className="size-5" aria-hidden />
    Back
  </button>
);

interface Drawn {
  list: Line[] | null;
  onTap: Tapped;
  onClose: () => void;
}
function Upright({ list, onTap, onClose, on, said, undo, foot }: Drawn & Pick<SipTarget, "on"> & { said: string; /** A new one just came: the last one's a tap away, where the night's name was. */ undo: ReactNode; foot: ReactNode }) {
  const usual = list?.filter((l) => !l.rare) ?? COMING;
  const rare = list ? list.filter((l) => l.rare) : [null];
  const box = useOneSize(46, list?.map((l) => l.words).join() ?? "");
  return (
    <div data-sip-list="up" className="relative isolate flex h-full min-h-[calc(560px+env(safe-area-inset-top,0px)+env(safe-area-inset-bottom,0px))] flex-col overflow-hidden pt-[env(safe-area-inset-top,0px)]">
      <Ground on={on} height={210} dim={0.16} />
      <div className="flex h-[52px] flex-none items-center justify-between gap-2 pl-2 pr-4">
        <BackTo onClose={onClose} className="pl-1 pr-3" />
        {undo || <span className="min-w-0 flex-1 text-right text-row font-semibold text-white/80"><FitFirst>{[said]}</FitFirst></span>}
      </div>
      <div ref={box} className="flex min-h-0 flex-1 flex-col px-4">
        <Dialog.Title render={<div />}><Head size={50}>Take a sip</Head></Dialog.Title>
        <ul className="mt-2.5 flex min-h-0 flex-1 flex-col" aria-busy={!list || undefined}>
          {usual.map((l, i) => (
            <li key={i} className="flex min-h-0 flex-1 items-stretch border-t border-white/[0.13]">
              <Words l={l} onTap={onTap} least="min-h-11" />
            </li>
          ))}
        </ul>
        {rare.length > 0 && (
          <div className="-mx-4 flex-none bg-secondary px-4 pb-1.5 pt-3.5" data-sip-rare>
            <Head size={38} empty>Finish it</Head>
            {rare.map((l, i) => <Words key={i} l={l} onTap={onTap} least="min-h-[50px]" />)}
          </div>
        )}
      </div>
      <div data-toast-floor className="grid flex-none grid-cols-2 gap-2 px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-3">{foot}</div>
    </div>
  );
}

/** The phone on its side: a line goes all the way across, in bigger letters, with the two headings down the side of them. */
function Sideways({ list, onTap, onClose }: Drawn) {
  const usual = list?.filter((l) => !l.rare) ?? COMING;
  const rare = list ? list.filter((l) => l.rare) : [null];
  const box = useOneSize(48, list?.map((l) => l.words).join() ?? "");
  const edges = "pl-[max(24px,env(safe-area-inset-left,0px))] pr-[max(24px,env(safe-area-inset-right,0px))]";
  return (
    <div data-sip-list="sideways" ref={box} className="flex h-full flex-col overflow-hidden bg-background">
      <div className={`grid min-h-0 flex-1 grid-cols-[172px_1fr] ${edges}`}>
        <div className="flex flex-col justify-between pb-1.5 pt-3">
          <Dialog.Title className="type-title !leading-[0.92]" style={{ fontSize: 62 }}><span className="mb-3 block"><Glass size={48} /></span>Take<br />a sip</Dialog.Title>
          <BackTo onClose={onClose} className="-ml-1.5 self-start pr-3" />
        </div>
        <ul className="flex min-h-0 flex-col" aria-busy={!list || undefined}>
          {usual.map((l, i) => <li key={i} className="flex min-h-0 flex-1 items-stretch border-t border-white/[0.13] first:border-t-0"><Words l={l} onTap={onTap} least="" /></li>)}
        </ul>
      </div>
      {rare.map((l, i) => (
        <div key={i} className={`flex-none bg-secondary pb-[env(safe-area-inset-bottom,0px)] ${edges}`} data-sip-rare>
          <div className="grid h-[62px] grid-cols-[172px_1fr] items-center">
            <Head size={32} empty>Finish it</Head>
            <Words l={l} onTap={onTap} least="min-h-11" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A line tapped: what could be there instead, or your own words. */
function SwapSheet({ line, list, bank, seed, wide, onClose, onSwap, onWrite }: { line: Line | null; list: Line[]; bank: SipBank | null; seed: string; wide: boolean; onClose: () => void; onSwap: (words: string) => void; onWrite: (words: string) => Promise<void> }) {
  // (It goes down as it was, and each time it's up is a new one.)
  const [up, setUp] = useState({ line, n: 0 });
  if (line && line !== up.line) setUp({ line, n: up.n + 1 });
  const last = up.line;
  return (
    // (A double tap on the line is one tap: its second lands on the dark over the page, which would put this away again.)
    <Sheet open={!!line} onOpenChange={(o) => !o && !secondTap() && onClose()} dim={wide ? "wide" : true} title={last?.words ?? ""} subtitle="Swap it for" foot={last && <Own key={up.n} line={last} list={list} onWrite={onWrite} />}>
      <div data-sip-swap className="min-h-[250px]">{last && bank && <Others key={up.n} words={() => others(bank.bank, list, last, seed)} onSwap={onSwap} />}</div>
    </Sheet>
  );
}
/** They stay as they came up: a friend changing something meanwhile never moves one from under a thumb. */
function Others({ words, onSwap }: { words: () => string[]; onSwap: (words: string) => void }) {
  const [all] = useState(words);
  return (
    <ul>
      {all.map((w) => (
        <li key={w} className="border-t border-border first:border-t-0">
          {/* (A double tap on the line is one tap: its second lands on whatever's come up there.) */}
          <button type="button" onClick={() => !secondTap() && onSwap(w)} className="nd-press min-h-[50px] w-full text-left text-body font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">{w}</button>
        </li>
      ))}
    </ul>
  );
}
function Own({ line, list, onWrite }: { line: Line; list: Line[]; onWrite: (words: string) => Promise<void> }) {
  const [typed, setTyped] = useState("");
  const words = typedAs(typed);
  const going = useAction();
  const use = (e: FormEvent) => {
    e.preventDefault();
    if (!words) return;
    const why = swapped(list, line.words, words);
    if (typeof why === "string") return toast.quiet(why);
    void going.run(() => onWrite(words));
  };
  return (
    <form onSubmit={use} className="flex gap-2">
      <label className="flex h-[52px] min-w-0 flex-1 items-center rounded-[4px] bg-secondary px-3.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground">
        <input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={LINE_MOST} enterKeyHint="done" autoComplete="off" placeholder="Or write your own" aria-label="Or write your own" className="h-full w-full min-w-0 bg-transparent text-body font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground" />
      </label>
      <Btn type="submit" className="h-[52px]" disabled={!words} aria-busy={going.state === "busy" || undefined}>Use it</Btn>
    </form>
  );
}

interface SipListProps extends SipTarget {
  open: boolean;
  onClose: () => void;
  /** What Start a game has over it. */
  over?: ReactNode;
}
export function SipList(p: SipListProps) {
  return <Night key={placeKey(p.place)} {...p} />;
}

function Night({ open, onClose, place, name, when, on, over }: SipListProps) {
  const sip = useSip(place);
  const sideways = useSideways();
  useWakeLock(open, { maxMs: Infinity });

  // ---------- the list: the night's, made by whoever's first to open it ----------
  const [lost, setLost] = useState(false);
  const [bank, setBank] = useState<SipBank | null>(null);
  const ask = async () => {
    try {
      if (!(await sipApi.read(place))) await sipApi.act(place, { list: "new", round: 0 });
      setLost(false);
    } catch (e) {
      setLost(true);
      throw e;
    }
  };
  const asking = useRef(ask);
  useEffect(() => void (asking.current = ask));
  useEffect(() => {
    if (!open) return;
    const again = () => document.visibilityState === "visible" && void asking.current().catch(() => {});
    again();
    const t = window.setInterval(again, AGAIN_MS);
    document.addEventListener("visibilitychange", again);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", again);
    };
  }, [open]);
  // (What a line's swapped for, here before one's tapped.)
  const wanted = open && !!sip && !bank;
  useEffect(() => {
    if (!wanted) return;
    let here = true;
    const get = () => void sipApi.bank(place).then((b) => here && setBank(b), () => here && (t = window.setTimeout(get, AGAIN_MS)));
    let t = 0;
    get();
    return () => {
      here = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the page is this place's (its key)
  }, [wanted]);

  // ---------- one line another ----------
  // (On the page as it's tapped; one the server won't have goes back to what it was. They go one after another: the second may be of the line the first has just put there.)
  const [swaps, setSwaps] = useState<{ line: string; words: string }[]>([]);
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const list = sip ? swaps.reduce<Line[]>((l, s) => { const to = swapped(l, s.line, s.words); return Array.isArray(to) ? to : l; }, sip.list) : null;
  const [tapped, setTapped] = useState<Line | null>(null);
  const put = (l: Line, words: string) => {
    const sent = line.current.then(() => sipApi.act(place, { line: l.words, words }));
    line.current = sent.catch(() => {});
    return sent;
  };
  const refused = (e: unknown) => void asking.current().catch(() => {}).then(() => toast.quiet(failWords(e)));
  const swap = (words: string) => {
    if (!tapped) return;
    const s = { line: tapped.words, words };
    setSwaps((x) => [...x, s]);
    put(tapped, words)
      .catch(refused)
      .finally(() => setSwaps((x) => x.filter((y) => y !== s)));
    setTapped(null);
  };
  /** Your own words wait for the yes, still in the box: they may be no good, or nobody may hear. */
  const write = async (words: string) => {
    if (!tapped) return;
    await put(tapped, words);
    setTapped(null);
  };

  // ---------- another list, and back ----------
  const [mine, setMine] = useState<number | null>(null);
  const undoing = useAction();
  const another = async () => {
    if (!sip || secondTap()) return;
    setMine((await sipApi.act(place, { list: "new", round: sip.round }))?.round ?? null);
  };
  const undo = sip?.undo && sip.round === mine && (
    <button type="button" data-sip-undo onClick={() => void undoing.run(() => sipApi.act(place, { undo: sip.round }))} className="nd-press flex h-11 items-center gap-1.5 pl-3 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
      <Undo2 className="size-[18px]" aria-hidden />
      Undo
    </button>
  );

  const said = `${name} · ${when}`;
  const send = usePicture({ said, on, list: open ? list : null });
  const foot =
    !list && lost ? (
      <Btn wide className="col-span-2 h-12" action={() => asking.current()}>No signal. Try again</Btn>
    ) : (
      <>
        <Btn wide className="h-12" action={another} aria-disabled={!list || undefined}><Shuffle className="size-[18px]" aria-hidden />New list</Btn>
        <Btn wide className="h-12" action={send} aria-disabled={!list || undefined}><Send className="size-[18px]" aria-hidden />Send it</Btn>
      </>
    );
  const drawn = { list, onTap: (l: Line) => setTapped({ ...l }), onClose };
  return (
    // (Over whatever it's opened from, a page or not: it's the whole phone.)
    <OnPageProvider value={null}>
      <StartFrame
        open={open}
        onClose={onClose}
        data="sip"
        wide={sideways}
        over={
          <>
            {over}
            <SwapSheet wide={sideways} line={tapped} list={list ?? []} bank={bank} seed={`${sip?.id}:${sip?.round}`} onClose={() => setTapped(null)} onSwap={swap} onWrite={write} />
          </>
        }
      >
        {sideways ? <Sideways {...drawn} /> : <Upright {...drawn} on={on} said={said} undo={undo} foot={foot} />}
      </StartFrame>
    </OnPageProvider>
  );
}
