"use client";

// Asking everybody in a room one of your own (docs/design-round/football-questions-spec.md, section 4): the button beside what you say, and what it opens. What's in it is the whole game's
// (new/sports/midgame/ask.tsx); who's who here, and what the room's said of it, is this page's.
import { useEffect, useState, type ReactNode } from "react";
import { byOf, howMany, whoAsks, type By } from "../../lib/sports/ask-words";
import type { AskItem } from "../../lib/sports/ask-pace";
import { AskedFaces, AskList, AskWaiting, facesOf } from "../../new/sports/midgame/ask";
import { OftenPick } from "../../new/sports/midgame/night-parts";
import { setOften, useOften } from "../../new/sports/midgame/switches";
import type { Askers, Who } from "../../../rooms/src/protocol";
import type { Asked } from "../alone";
import { Sheet } from "../parts";
import { Pet } from "../pet";
import { LEAGUE } from "../sports";
import type { Clock } from "../you-row";
import { Btn } from "./kit";
import type { Asking, Together } from "./together";

type Names = ReadonlyMap<string, Who>;
const byFor = (x: Askers, o: { me: string | null; you: boolean; counted: boolean; names: Names }): By => byOf(x, { ...o, nameOf: (id) => o.names.get(id)?.name });

/** What came of a tap is said over the foot this long. */
const SAID_MS = 4_500;
/** And the room has this long to take it. */
const WAIT_MS = 4_000;
const WHY = { hush: "You can’t ask tonight", over: "No more tonight. The game’s nearly over", lots: "That’s all you can ask tonight", dark: "No signal. Try again when it’s back" } as const;

/** Beside "Say something", the same width all night: whether there's one of yours waiting is its word. */
export function AskButton({ a, onOpen }: { a: Asking; onOpen: () => void }) {
  const waits = !!a.mine && a.shut !== "over";
  return (
    <button type="button" data-ask-open={a.shut ?? (waits ? "asked" : "on")} aria-haspopup="dialog" onClick={onOpen} className={`nd-press h-12 w-[76px] flex-none rounded-full bg-card text-body font-bold focus-visible:outline-2 focus-visible:outline-foreground max-[379px]:w-[70px] ${waits || a.shut ? "text-muted-foreground" : ""}`}>
      {waits ? "Asked" : "Ask"}
    </button>
  );
}

/** What it opens: what there is to ask; or yours while it waits, and the same list again for a different one. */
export function AskSheet({ g, a, now, open, names, me, onClose }: { g: Together; a: Asking; now: number; open: boolean; names: Names; me: string | null; onClose: () => void }) {
  const often = useOften();
  const [other, setOther] = useState(false);
  /** Just tapped: what was asked for, and when. */
  const [sent, setSent] = useState<{ x: AskItem | null; at: number } | null>(null);
  useEffect(() => {
    if (!sent) return;
    const id = window.setTimeout(() => setSent(null), SAID_MS);
    return () => window.clearTimeout(id);
  }, [sent]);
  const close = () => (setOther(false), onClose());
  const by = (x: Askers, you: boolean) => byFor(x, { me, you, counted: a.counted, names });
  const waiting = a.mine && !other && a.shut !== "over" ? a.mine : null;
  const ask = (x: AskItem) => {
    if (!(a.mine?.item?.kind === x.kind && a.mine.item.man === x.man)) g.want(x);
    setSent({ x, at: now });
    close();
  };
  const took = sent?.x ? a.mine?.item?.kind === sent.x.kind && a.mine.item.man === sent.x.man : !a.mine;
  const no = sent && g.link.no?.k === "want" && g.link.no.at >= sent.at - 50 ? g.link.no.why : null;
  const said = !sent || g.up ? null : no ? (no === "lots" ? WHY.lots : no === "shut" ? WHY.hush : "That didn’t go") : took ? (sent.x ? `Asked. ${a.mine!.ahead.length ? `${howMany(a.mine!.ahead.length)}` : "It’s next"}` : "Taken back") : now - sent.at > WAIT_MS ? "That didn’t go. Try again" : null;
  return (
    <>
      <p role="status" data-ask-said={said ?? undefined} className={said ? "gl-in pointer-events-none absolute bottom-[calc(100%+8px)] right-4 z-40 rounded-[3px] bg-plate px-3.5 py-2.5 text-row font-bold leading-tight text-plate-foreground shadow-[var(--plate-shadow)]" : "sr-only"}>
        {said}
      </p>
      <Sheet open={open} onClose={close} title={waiting ? "Your question" : "Ask everyone"} line={a.shut ? WHY[a.shut] : "Whoever’s gone longest without one goes next"}>
        {waiting ? (
          <AskWaiting words={waiting.item?.words ?? "It’s on its way"} by={by(waiting.by, true)} ahead={waiting.ahead.map((x) => by(x, false))} at={a.at}>
            <Btn data="ask-other" disabled={!!a.shut} onClick={() => setOther(true)}>Ask a different one</Btn>
            <Btn data="ask-back" disabled={a.shut === "dark"} onClick={() => (g.unwant(), setSent({ x: null, at: now }), close())}>Take it back</Btn>
          </AskWaiting>
        ) : a.shut ? (
          a.mine && <p className="rounded-[3px] bg-foreground/[.06] px-3.5 py-3 text-row">We ran out of game before yours</p>
        ) : (
          <AskList league={LEAGUE} onAsk={ask} items={a.items.map(({ mine, by: w, ...item }) => ({ item, mine, by: w && !mine ? by(w, false) : null }))} />
        )}
        <OftenPick at={often} league={LEAGUE} own onPick={setOften} />
      </Sheet>
    </>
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
/** Over an open question, in place of what we'd say there and its picture. Null for one of ours. */
export function askedBy(g: Together, q: Asked, names: Names): Asker | null {
  const x = g.askedBy(q);
  if (!x) return null;
  const by = byFor(x.by, { me: g.link.s.me, you: x.you, counted: g.counted, names });
  // Somebody you know, or you, in their own color; of a crowd, nobody's.
  const colour = x.you ? (names.get(g.link.s.me ?? "")?.colour ?? null) : by.names.length ? (names.get(by.faces[0])?.colour ?? null) : null;
  return {
    lead: (
      <span data-asked-by={by.n}>
        <b className="font-bold" style={colour ? { color: `color-mix(in oklab, ${colour} 72%, white)` } : undefined}>{whoAsks(by)}</b>
        {x.you && x.swapped && <span>. Yours didn’t fit, so here’s the nearest</span>}
      </span>
    ),
    faces: facesOf(by) ? (size) => <AskedFaces by={by} size={size} /> : null,
    colour,
    sig: `${whoAsks(by)}${x.swapped}${colour}`,
  };
}

/** A name longer than this doesn't go beside "asks" at the row's end: their face does, and the name's never cut off. */
const SHORT = 7;
/** Under the score, in place of when the next one comes: yours, and how many are before it; or whose is next, among people you know. */
export function askClock(a: Asking | null, names: Names): { yours: Clock | null; next: Pick<Clock, "big" | "face"> | null } {
  if (!a) return { yours: null, next: null };
  if (a.mine) return { yours: { words: "Your question", big: a.shut === "over" ? "No time left" : howMany(a.mine.ahead.length), runs: false }, next: null };
  const id = a.next?.who?.[0];
  const name = id && names.get(id)?.name;
  if (!id || !name || a.counted || a.shut === "over") return { yours: null, next: null };
  return { yours: null, next: name.length > SHORT ? { big: "asks", face: <Pet id={id} size={18} /> } : { big: `${name} asks` } };
}
