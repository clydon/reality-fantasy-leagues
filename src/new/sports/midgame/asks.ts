"use client";

import { useMemo } from "react";
import type { AskedFor, CouchAsks } from "@/lib/sports/ask-couch";
import { askId } from "@/lib/sports/ask-couch";
import { inOrder } from "@/lib/sports/ask-line";
import { asksOnCouch, type AskItem } from "@/lib/sports/ask-pace";
import { byOf, type By } from "@/lib/sports/ask-words";
import type { PromptIn } from "@/lib/sports/call-prompt";
import type { AskView } from "./asking";

// What people can ask each other on a game with a couch, as it stands on this screen (docs/design-round/football-questions-spec.md, section 4): from the line the server says there is at your moment
// (lib/sports/ask-couch.ts) and the plays up to it. What's drawn is asking.tsx's, as in a room.

/** Whose one is, with your own face by your own name. */
export const byHere = (x: AskedFor, meId: string | null): By => ({ ...byOf({ n: x.n, who: x.who?.map((w) => w.id), some: x.some }, { me: meId, you: x.you, counted: false, nameOf: (id) => x.who?.find((w) => w.id === id)?.name }), ...(meId && { me: meId }) });

/** Null where nobody can ask: not this sport, by yourself, before it's begun and once it's over, or where nobody could be asked in time. `at0`: the plays as they stand (they grow in place). */
export function useAskView(o: { asks: CouchAsks | undefined; input: PromptIn; at0: string; on: boolean; dark: boolean; meId: string | null }): { view: AskView; /** Whose is next, where it isn't yours. */ next: By | null } | null {
  const { asks, input, at0, dark, meId } = o;
  const of = asksOnCouch(input.league);
  const on = o.on && !!of && !!asks && input.plays.length > 0 && input.sides.length === 2 && (asks.can || !!asks.yours);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the plays grow in place, and move with `at0`
  const menu = useMemo(() => (on ? { items: of!.menu(input), over: of!.over(input.plays) } : null), [on, of, at0, input]);
  return useMemo(() => {
    if (!menu || !asks) return null;
    const line = inOrder(asks.line);
    const { yours } = asks;
    const k = line.findIndex((w) => w.id === yours?.id);
    const item = (kind: string, man?: string): AskItem | null => menu.items.find((x) => askId(x) === askId({ kind, man })) ?? of!.say(input, kind, man);
    const view: AskView = {
      shut: dark ? "dark" : menu.over ? "over" : asks.lots && !yours ? "lots" : null,
      items: menu.items.map((x) => {
        const w = line.find((y) => y.id === askId(x));
        const mine = askId(x) === yours?.id;
        return { item: x, mine, by: w && !mine ? byHere(w, meId) : null };
      }),
      // (Not in the line as far as you've got: there's only you to say.)
      mine: yours && { item: item(yours.kind, yours.man), by: byHere(line[k] ?? { n: 1, you: true, who: [] }, meId), ahead: asks.later ? [] : line.slice(0, Math.max(0, k)).map((w) => byHere(w, meId)), later: asks.later },
      at: of!.at,
    };
    const first = line[0];
    return { view, next: first && !first.you && !asks.later ? byHere(first, meId) : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [menu, asks, dark, meId]);
}
