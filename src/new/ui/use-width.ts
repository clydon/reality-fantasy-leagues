"use client";

import { useEffect, useState } from "react";

/** How wide this is on screen (390 until it's known: a phone's): what a graph is drawn to, so its words and its lines keep their size on any phone. */
export function useWidth(): [(el: HTMLElement | null) => void, number] {
  const [w, setW] = useState(390);
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const seen = new ResizeObserver(() => setW(el.clientWidth || 390));
    seen.observe(el);
    return () => seen.disconnect();
  }, [el]);
  return [setEl, w];
}
