"use client";

// The house convention for Motion (chosen in October 2026 from a study of the animation libraries, in git until 2026-12-23:
// reports/): import `m` instead of `motion`, and load its feature set lazily instead of bundling the full ~34kb engine
// into every page. `MotionProvider` wraps the app once so every call site can just use `m.div`
// etc. without importing its own `LazyMotion`. `domMax` (not `domAnimation`) for drag and layout
// animation: swapping the loaded feature set later would mean re-auditing every call site.
import { LazyMotion, m, AnimatePresence, MotionConfig, useInView, useReducedMotion } from "motion/react";

let loaded = false;
const loadFeatures = () =>
  import("./motion-features").then((mod) => {
    loaded = true;
    return mod.default;
  });
/** Whether the animations can run yet: something shown at a first frame before then would sit there (for good, where they never load). */
export const motionLoaded = () => loaded;

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {children}
    </LazyMotion>
  );
}

export { m, AnimatePresence, MotionConfig, useInView, useReducedMotion };
