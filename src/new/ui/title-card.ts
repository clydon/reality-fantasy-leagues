import { seasonWord, type SeasonNamed } from "@/lib/game/season-name.js";
"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

// One title card, two places (B1; the check's fix: docs/design-round/b1-title-card-pfd-eval.md, -critique.md): the setup screen's
// card in Start a game (gallery-bold/parts.tsx TitleCard) and the started game's own page (show/game-title.tsx) are the same object:
// the same kicker, the same size for the same name at the same width, the same art: the show's art in colour on both (the user,
// 2026-11-18: "color"), under the same dark wash, cropped from the same place (center 25%).

/** The name's sizes, stepped by the lines it takes at its width: one line at 48 px, else two at 40, else 34. Never an ellipsis. */
export const TITLE_STEPS = [48, 40, 34];
/** The league page's header (show-games-build.md, the mock's .title.tight): the same object a step down, so the tabs stay in the first view. */
export const LEAGUE_STEPS = [36, 32, 28];
const LEADING = 0.86;

/** The name's size for its width, measured (never by its letter count), again once the face has loaded and when the width changes. */
export function useTitleStep(ref: RefObject<HTMLElement | null>, name: string, steps: number[] = TITLE_STEPS): number {
  const [step, setStep] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      let s = 0;
      for (; s < steps.length - 1; s++) {
        el.style.fontSize = `${steps[s]}px`;
        if (Math.round(el.offsetHeight / (steps[s] * LEADING)) <= s + 1) break;
      }
      // Left at the size it fits: React's own style matches it once the step is set, and keeps it when the step doesn't change.
      el.style.fontSize = `${steps[s]}px`;
      setStep(s);
    };
    fit();
    let live = true;
    document.fonts?.ready.then(() => live && fit());
    const ro = new ResizeObserver(() => fit());
    if (el.parentElement) ro.observe(el.parentElement);
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [ref, name, steps]);
  return steps[step];
}

/** The kicker over the name: "Survivor · Season 51" (a sport's league season says its own). */
export const kickerOf = (show: string, season: SeasonNamed | null | undefined) => [show, seasonWord(season)].filter(Boolean).join(" · ");
