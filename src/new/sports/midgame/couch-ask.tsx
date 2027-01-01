"use client";

// Asking your friends one while you watch a game (docs/design-round/football-questions-spec.md, section 4): what's drawn is every room's (asking.tsx); here it's put on a couch's page, with the app's own
// sheet, and everybody's in their own colour as they are in the talk.
import { useEffect, useState } from "react";
import { usePersonColour } from "../../ui/bars";
import { Sheet } from "../../ui/sheet";
import { AskButton, askerOf, AskSheet, type Asker, type AskFrame } from "./asking";
import { byHere } from "./asks";
import { LineAt } from "./field-line";
import type { MidItem, Midgame } from "./use-midgame";

const Frame: AskFrame = ({ open, onClose, title, line, children }) => (
  <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={title} subtitle={<span className="block text-balance">{line}</span>}>
    {children}
  </Sheet>
);

/** The button beside what you say, and what it opens. Nothing where nobody can ask. */
export function CouchAsk({ mid, league }: { mid: Midgame; league: string }) {
  const [open, setOpen] = useState(false);
  const { asking, setAside } = mid;
  const on = open && !!asking;
  useEffect(() => {
    setAside(on);
    return () => setAside(false);
  }, [on, setAside]);
  if (!asking) return null;
  return (
    <>
      <AskButton a={asking} low onOpen={() => setOpen(true)} />
      <AskSheet a={asking} league={league} open={open} onClose={() => setOpen(false)} onAsk={(x) => void mid.askOne(x)} onBack={() => void mid.askOne(null)} Frame={Frame} />
    </>
  );
}

/** Whose one is, where somebody asked for it. */
export function useAsker(item: Pick<MidItem, "asked"> | null, meId: string): Asker | null {
  const by = item?.asked ? byHere(item.asked, meId) : null;
  const known = by?.you ? meId : by?.names.length ? by.faces[0] : null;
  const colour = usePersonColour(known ?? meId);
  return by ? askerOf(by, !!item!.asked!.swapped, known ? colour : null) : null;
}

/** A line on the grass you've something on, in the colour of whoever asked about it. */
export function AskedLine({ item, yard, meId }: { item: MidItem; yard: number; meId: string }) {
  return <LineAt yard={yard} color={useAsker(item, meId)?.colour} />;
}
