"use client";

import type { ViewProps } from "./views";

/** A sport's waivers and settings: written once the show's are right. */
export function NflWaivers({ q }: ViewProps) {
  return <p className="p-4 text-muted-foreground">The NFL league, still to draw {q.open ?? ""}</p>;
}
