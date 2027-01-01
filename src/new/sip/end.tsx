"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Shuffle } from "lucide-react";
import { StartFrame } from "../start/frame";
import { useAction } from "../ui/busy";
import { MustPlate } from "../ui/must-plate";
import { Btn } from "../ui/parts";
import { Ground, type SipGround } from "./ground";
import { sipApi, useSip, type SipPlace } from "./table";

// The end of a night of Take a sip (docs/PLAN-show-calls.md, "Take a sip"): what the show did, each thing with how many times. Never whose it was, and nobody's in any order.

/** Past the end of any episode. */
const LONGEST_MS = 21_600_000;
const keyOf = (id: string) => `gys-sip-end:${id}`;
/** Shown once on this phone. */
const been = (id: string) => {
  try {
    return localStorage.getItem(keyOf(id)) === "1";
  } catch {
    return false;
  }
};
const seen = (id: string) => {
  try {
    localStorage.setItem(keyOf(id), "1");
  } catch {
    /* private browsing: it may say it twice */
  }
};

/** `over`: the night's over where you are. It comes by itself, once, where there's anything to say. */
export function SipEnd({ place, over, name, on, game = false, onDone }: { place: SipPlace; over: boolean; /** It's been read, or there was nothing to say. */ onDone?: () => void; name: string; on: SipGround; /** A real game's: it's not the night that's over. */ game?: boolean }) {
  const { sip } = useSip(place);
  const [gone, setGone] = useState<string | null>(null);
  const due = over && !!sip && sip.in && sip.did.length > 0 && gone !== sip.id && !been(sip.id);
  const shut = () => {
    if (!sip) return;
    seen(sip.id);
    setGone(sip.id);
  };
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (over && !due) done.current?.();
  }, [over, due]);
  return <Page open={due} onClose={shut} place={place} name={name} on={on} did={sip?.did ?? []} title={game ? "That’s the game" : "That’s the night"} />;
}

/** The most it has room to say. */
const MOST = 6;
function Page({ open, onClose, place, name, on, did, title }: { open: boolean; onClose: () => void; place: SipPlace; name: string; on: SipGround; did: { words: string; n: number }[]; title: string }) {
  const same = useAction();
  const most = Math.max(1, ...did.map((d) => d.n));
  const next = (again: boolean) => async () => {
    // (From the end of it, so what it did stands while the page goes.)
    await sipApi.act(place, { again }, "n" in place ? LONGEST_MS : Date.now());
    onClose();
  };
  return (
    <StartFrame open={open} onClose={onClose} data="sip-end">
      <div data-sip-end className="relative isolate flex min-h-full flex-col">
        <Ground on={on} height={440} />
        <div className="flex h-[60px] items-center px-2.5" style={{ marginTop: "env(safe-area-inset-top, 0px)" }}>
          <button type="button" data-sip-back onClick={onClose} className="nd-press flex h-11 items-center gap-0.5 rounded-[4px] bg-background/60 pl-1.5 pr-3.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
            <ChevronLeft className="size-5" aria-hidden />
            Done
          </button>
        </div>
        <div className="mt-auto px-4 pt-10" style={{ paddingBottom: "calc(18px + env(safe-area-inset-bottom, 0px))" }}>
          <p className="type-kicker text-detail">{name}</p>
          <h1 className="type-title mt-1.5" style={{ fontSize: "min(56px, 15vw)" }}>
            {title}
          </h1>
          <ul className="mt-5 flex flex-col gap-3.5">
            {did.slice(0, MOST).map((d) => (
              <li key={d.words} data-sip-did={d.n}>
                <span className="flex items-baseline justify-between gap-3">
                  <b className="type-head">{d.words}</b>
                  <b className="type-num text-num-lead">{d.n}</b>
                </span>
                <span className="mt-1.5 block h-2 rounded-[2px] bg-white/10">
                  <i className="block h-full origin-left rounded-[2px] bg-foreground duration-700 animate-in slide-in-from-left motion-reduce:animate-none" style={{ width: `${(d.n / most) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <span className="relative mt-6 block">
            <MustPlate data-sip-same title="Same cards next time" held={same} onClick={() => void same.run(next(true))} />
            <ChevronRight className="pointer-events-none absolute right-6 top-1/2 size-6 -translate-y-1/2 text-chyron-foreground max-[359px]:hidden" strokeWidth={2.75} aria-hidden />
          </span>
          <Btn wide data-sip-new className="mt-2 h-[50px]" action={next(false)}>
            <Shuffle className="size-[18px]" aria-hidden />
            Deal new ones
          </Btn>
        </div>
      </div>
    </StartFrame>
  );
}
