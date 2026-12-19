"use client";

import { createContext, useContext, type ReactNode } from "react";
import { LOOK_COOKIE, LOOK_IDS, LOOK_NAMES, LOOK_ROUND_ON, type LookId } from "@/lib/look-round";

// The look round's switch (src/lib/look-round.ts; docs/design-round/look-round-shape.md): the look the server drew the page in, for the
// few parts whose markup differs by look (a team's field, a drawn ring, a lit tile); everything else is the look's tokens in
// looks.css under html[data-look]. Development only.

const Ctx = createContext<LookId>("today");

export function LookRoundProvider({ look, children }: { look: LookId; children: ReactNode }) {
  return <Ctx.Provider value={look}>{children}</Ctx.Provider>;
}

/** The look this page is drawn in ("today" in production). */
export const useLookRound = (): LookId => useContext(Ctx);

/** A small dev-only switch at the column's foot: each tap draws the page in the next look. Hidden in a check's shots (gys_look_shot). */
export function LookSwitch() {
  const look = useLookRound();
  if (!LOOK_ROUND_ON) return null;
  const next = LOOK_IDS[(LOOK_IDS.indexOf(look) + 1) % LOOK_IDS.length];
  return (
    <button
      type="button"
      data-look-switch
      aria-label={`Look: ${LOOK_NAMES[look]}. Switch to ${LOOK_NAMES[next]}`}
      onClick={() => {
        document.cookie = `${LOOK_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        location.reload();
      }}
      className="fixed bottom-[88px] left-[calc(var(--nd-inset)+8px)] z-[60] grid size-8 place-items-center rounded-full bg-foreground/15 text-[11px] font-bold uppercase text-foreground/80 backdrop-blur-sm"
    >
      {look === "today" ? "LT" : look}
    </button>
  );
}
