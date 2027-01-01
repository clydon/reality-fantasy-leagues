"use client";

// Asking everybody in a room one of your own (docs/design-round/football-questions-spec.md, section 4). The button, what it opens and the words are the whole game's (new/sports/midgame/asking.tsx, and
// a couch's the same); who's who here, and what the room's said of it, is this page's.
import { useEffect, useState } from "react";
import { byOf, howMany, type By } from "../../lib/sports/ask-words";
import type { AskItem } from "../../lib/sports/ask-pace";
import { ASK_FAILED, AskButton, askerOf, AskSheet as Sheet1, askSaid, WHY, type Asker, type AskView } from "../../new/sports/midgame/asking";
import type { Askers, Who } from "../../../rooms/src/protocol";
import type { Asked } from "../alone";
import { Sheet } from "../parts";
import { Pet } from "../pet";
import { LEAGUE } from "../sports";
import type { Clock } from "../you-row";
import type { Asking, Together } from "./together";

export { AskButton, type Asker };

type Names = ReadonlyMap<string, Who>;
const byFor = (x: Askers, o: { me: string | null; you: boolean; counted: boolean; names: Names }): By => byOf(x, { ...o, nameOf: (id) => o.names.get(id)?.name });

/** What came of a tap is said over the foot this long. */
const SAID_MS = 4_500;
/** And the room has this long to take it. */
const WAIT_MS = 4_000;

/** What it opens, and what came of a tap in it. */
export function AskSheet({ g, a, now, open, names, me, onClose }: { g: Together; a: Asking; now: number; open: boolean; names: Names; me: string | null; onClose: () => void }) {
  /** Just tapped: what was asked for, and when. */
  const [sent, setSent] = useState<{ x: AskItem | null; at: number } | null>(null);
  useEffect(() => {
    if (!sent) return;
    const id = window.setTimeout(() => setSent(null), SAID_MS);
    return () => window.clearTimeout(id);
  }, [sent]);
  const by = (x: Askers, you: boolean) => byFor(x, { me, you, counted: a.counted, names });
  const view: AskView = {
    shut: a.shut,
    at: a.at,
    items: a.items.map(({ mine, by: w, ...item }) => ({ item, mine, by: w && !mine ? by(w, false) : null })),
    mine: a.mine && { item: a.mine.item, by: by(a.mine.by, true), ahead: a.mine.ahead.map((x) => by(x, false)) },
  };
  const ask = (x: AskItem) => {
    if (!(a.mine?.item?.kind === x.kind && a.mine.item.man === x.man)) g.want(x);
    setSent({ x, at: now });
  };
  const took = sent?.x ? a.mine?.item?.kind === sent.x.kind && a.mine.item.man === sent.x.man : !a.mine;
  const no = sent && g.link.no?.k === "want" && g.link.no.at >= sent.at - 50 ? g.link.no.why : null;
  const said = !sent || g.up ? null : no ? (no === "lots" ? WHY.lots : no === "shut" ? WHY.hush : "That didn’t go") : took ? askSaid(sent.x ? view.mine : null) : now - sent.at > WAIT_MS ? ASK_FAILED : null;
  return (
    <>
      <p role="status" data-ask-said={said ?? undefined} className={said ? "gl-in pointer-events-none absolute bottom-[calc(100%+8px)] right-4 z-40 rounded-[3px] bg-plate px-3.5 py-2.5 text-row font-bold leading-tight text-plate-foreground shadow-[var(--plate-shadow)]" : "sr-only"}>
        {said}
      </p>
      <Sheet1 a={view} league={LEAGUE} open={open} onClose={onClose} onAsk={ask} onBack={() => (g.unwant(), setSent({ x: null, at: now }))} Frame={Sheet} />
    </>
  );
}

/** Whose an open question is; null for one of ours. */
export function askedBy(g: Together, q: Asked, names: Names): Asker | null {
  const x = g.askedBy(q);
  if (!x) return null;
  const by = byFor(x.by, { me: g.link.s.me, you: x.you, counted: g.counted, names });
  return askerOf(by, x.swapped, x.you ? (names.get(g.link.s.me ?? "")?.colour ?? null) : by.names.length ? (names.get(by.faces[0])?.colour ?? null) : null);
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
