import type { RevealSlide } from "@/lib/game/episode-view";

// "What happens next?" in the episode's own reveal (docs/PLAN-story-games.md; reveal.tsx). With some of the answers in, its slide is any game of questions' ("3 of 5 right"). With none in yet
// there's nothing to tell but what you said, so it comes last, and the end of it is where the answers are got.

/** What you said on it, with how each went. */
export const saidOn = (s: RevealSlide) => s.game?.answers ?? s.answers ?? [];
/** Nobody's said yet what happened: none of yours is in, and nobody's scored in it. */
export const stillToCome = (s: RevealSlide) => saidOn(s).every((a) => a.mark === "open") && !(s.table?.rows ?? []).some((x) => x.after.total !== x.before.total);
