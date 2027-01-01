"use client";

// Asking everybody one of your own, in a party's room and on a game with your couch alike (docs/design-round/football-questions-spec.md, section 4): the button beside what you say, what it opens, and
// whose it is over the question itself. What there is to ask is the sport's, and who's asking is handed in by whichever page it is (play/room/asking.tsx, new/sports/midgame/couch-ask.tsx), with its own sheet.
import { useState, type ComponentType, type ReactNode } from "react";
import type { AskItem } from "@/lib/sports/ask-pace";
import { howMany, whoAsks, type By } from "@/lib/sports/ask-words";
import { AskedFaces, AskList, AskWaiting, facesOf } from "./ask";
import { OftenPick } from "./night-parts";
import { setOften, useOften } from "./switches";

/** Nobody can just now, and why: your typing's been turned off, there's no time left in the game, you've asked all you can tonight, or there's no signal. */
export type Shut = "hush" | "over" | "lots" | "dark";
export const WHY: Record<Shut, string> = { hush: "You can’t ask tonight", over: "No more tonight. The game’s nearly over", lots: "That’s all you can ask tonight", dark: "No signal. Try again when it’s back" };

/** As it stands on this screen. */
export interface AskView {
  shut: Shut | null;
  /** What there is to ask, and who's waiting on each: you, or anybody else. */
  items: { item: AskItem; mine: boolean; by: By | null }[];
  /** Yours, while it waits: whoever's asking it with you, those that come before it with the next first, or that it's further on than you are (ask-couch.ts `later`). */
  mine: { item: AskItem | null; by: By; ahead: By[]; later?: boolean } | null;
  /** Where they come: "ad breaks". */
  at: string;
}

/** What came of a tap, as it's said over the foot. */
export const askSaid = (mine: Pick<NonNullable<AskView["mine"]>, "ahead" | "later"> | null): string => (!mine ? "Taken back" : mine.later ? "Asked. It comes up further on" : `Asked. ${mine.ahead.length ? howMany(mine.ahead.length) : "It’s next"}`);
export const ASK_FAILED = "That didn’t go. Try again";

/** Beside what you say, the same width all night: whether there's one of yours waiting is its word. */
export function AskButton({ a, low = false, onOpen }: { a: Pick<AskView, "shut"> & { mine: unknown }; /** Beside a box that's 44 high. */ low?: boolean; onOpen: () => void }) {
  const waits = !!a.mine && a.shut !== "over";
  return (
    <button type="button" data-ask-open={a.shut ?? (waits ? "asked" : "on")} aria-haspopup="dialog" onClick={onOpen} className={`nd-press ${low ? "h-11" : "h-12"} w-[76px] flex-none rounded-full bg-card text-body font-bold focus-visible:outline-2 focus-visible:outline-foreground max-[379px]:w-[70px] ${waits || a.shut ? "text-muted-foreground" : ""}`}>
      {waits ? "Asked" : "Ask"}
    </button>
  );
}

export type AskFrame = ComponentType<{ open: boolean; onClose: () => void; title: string; line: string; children: ReactNode }>;
const Btn = ({ children, data, disabled, onClick }: { children: ReactNode; data: string; disabled: boolean; onClick: () => void }) => (
  <button type="button" data-btn={data} disabled={disabled} onClick={onClick} className="nd-press min-h-12 min-w-0 flex-1 rounded-[3px] px-3 py-1 text-row font-bold leading-tight outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-45">
    {children}
  </button>
);
/** What it opens: what there is to ask; or yours while it waits, and the same list again for a different one. */
export function AskSheet({ a, league, open, onClose, onAsk, onBack, Frame }: { a: AskView; league: string; open: boolean; onClose: () => void; onAsk: (x: AskItem) => void; onBack: () => void; /** The page's own. */ Frame: AskFrame }) {
  const often = useOften();
  const [other, setOther] = useState(false);
  const close = () => (setOther(false), onClose());
  const waiting = a.mine && !other && a.shut !== "over" ? a.mine : null;
  return (
    <Frame open={open} onClose={close} title={waiting ? "Your question" : "Ask everyone"} line={a.shut ? WHY[a.shut] : "Whoever’s gone longest without one goes next"}>
      {waiting ? (
        <AskWaiting words={waiting.item?.words ?? "It’s on its way"} by={waiting.by} ahead={waiting.ahead} at={a.at} later={waiting.later}>
          <Btn data="ask-other" disabled={!!a.shut} onClick={() => setOther(true)}>Ask a different one</Btn>
          <Btn data="ask-back" disabled={a.shut === "dark"} onClick={() => (onBack(), close())}>Take it back</Btn>
        </AskWaiting>
      ) : a.shut ? (
        a.mine && <p className="rounded-[3px] bg-foreground/[.06] px-3.5 py-3 text-row">We ran out of game before yours</p>
      ) : (
        <AskList league={league} onAsk={(x) => (onAsk(x), close())} items={a.items} />
      )}
      <OftenPick at={often} league={league} own onPick={setOften} />
    </Frame>
  );
}

// ---- whose it is, over the question and after it ----

export interface Asker {
  lead: ReactNode;
  faces: ((size: number) => ReactNode) | null;
  colour: string | null;
  /** Another word in any of it, and it's drawn again. */
  sig: string;
}
/** Over a question, in place of what we'd say there and its picture. `colour`: whoever's it is, where that's you or somebody you know; of a crowd, nobody's. */
export function askerOf(by: By, swapped: boolean, colour: string | null): Asker {
  return {
    lead: (
      <span data-asked-by={by.n}>
        <b className="font-bold" style={colour ? { color: `color-mix(in oklab, ${colour} 72%, white)` } : undefined}>{whoAsks(by)}</b>
        {by.you && swapped && <span>. Yours didn’t fit, so here’s the nearest</span>}
      </span>
    ),
    faces: facesOf(by) ? (size) => <AskedFaces by={by} size={size} /> : null,
    colour,
    sig: `${whoAsks(by)}${swapped}${colour}`,
  };
}
