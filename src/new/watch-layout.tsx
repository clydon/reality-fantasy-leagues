"use client";

import { useSyncExternalStore } from "react";

// The watch along's layout round (docs/design-round/wa-layout-intent.md, -pfd.md, -shape.md; the user, 2026-12-19: "the Reddit chat
// ... takes up a lot of the space from the scoring feed ... We need to figure out good design ux UI for this"): three layouts built on
// the real show and sports watch alongs behind a dev-only switch, so the user picks one from real renders. Today's split is "today".
// The pick becomes the only code and the others are taken out (no interim builds): nothing here ships (`WA_LAYOUT_ON` is false in
// production).

export type WaLayout = "today" | "dock" | "stream" | "tabs";
const IDS: WaLayout[] = ["today", "dock", "stream", "tabs"];
const NAMES: Record<WaLayout, string> = { today: "Today", dock: "A · The dock", stream: "B · The stream", tabs: "C · Tabs" };
const SHORT: Record<WaLayout, string> = { today: "T", dock: "A", stream: "B", tabs: "C" };
export const WA_COOKIE = "gys_wa";
/** Development only: production always draws today's split. */
export const WA_LAYOUT_ON = process.env.NODE_ENV !== "production";

const cookie = (name: string): string | null => {
  if (typeof document === "undefined") return null;
  const m = new RegExp(`(?:^|; )${name}=([^;]*)`).exec(document.cookie);
  return m ? decodeURIComponent(m[1]) : null;
};
const noSub = () => () => {};
// The switch redraws in place (the watch along is a layer over the page: a reload would close it).
const EVT = "gys-wa-layout";
const onSwitch = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  return () => window.removeEventListener(EVT, cb);
};

/** The layout the watch along is drawn in ("today" in production and on the server's first paint). */
export function useWaLayout(): WaLayout {
  return useSyncExternalStore(
    onSwitch,
    () => {
      const v = cookie(WA_COOKIE);
      return WA_LAYOUT_ON && IDS.includes(v as WaLayout) ? (v as WaLayout) : "today";
    },
    () => "today"
  );
}

/** A shot's stand-in for a couch with fewer games (`gys_wa_games=N`: the first N only). Development only. */
export function useGamesCap(): number | null {
  return useSyncExternalStore(
    noSub,
    () => {
      const v = Number(cookie("gys_wa_games"));
      return WA_LAYOUT_ON && Number.isInteger(v) && v > 0 ? v : null;
    },
    () => null
  );
}

/** A small dev-only switch over the watch along's header: each tap draws it in the next layout. Hidden in a check's shots. */
export function WaLayoutSwitch() {
  const layout = useWaLayout();
  const shot = useSyncExternalStore(noSub, () => cookie("gys_wa_shot") === "1", () => true);
  if (!WA_LAYOUT_ON || shot) return null;
  const next = IDS[(IDS.indexOf(layout) + 1) % IDS.length];
  return (
    <button
      type="button"
      data-wa-switch
      aria-label={`Layout: ${NAMES[layout]}. Switch to ${NAMES[next]}`}
      onClick={() => {
        document.cookie = `${WA_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        window.dispatchEvent(new Event(EVT));
      }}
      className="fixed right-[calc(var(--nd-inset)+8px)] top-[64px] z-[60] grid size-7 place-items-center rounded-full bg-foreground/15 text-[11px] font-bold text-foreground/80 backdrop-blur-sm"
    >
      {SHORT[layout]}
    </button>
  );
}
