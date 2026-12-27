"use client";

import { NO_SIGNAL, noSignal } from "../outbox";
import { watchApi, type GifHit } from "../data";
import { GifGrid } from "./gif-grid";
import { Sheet } from "./sheet";

// The GIF picker (docs/PLAN-new-design.md step 13 part 1; shared by Watch along and the couch chat since 2026-10-31, and React
// with a GIF since 2026-11-01): what's featured until you type, then a search, KLIPY's through /api/gifs (server/gifs.ts),
// "Powered by KLIPY" under it (their attribution). Only shown where GIFs are set up: the caller hides its GIF button otherwise.
// GifPicker is the picker alone (React with a GIF's sheet holds it); GifSheet is it in a sheet of its own; how it's drawn is gif-grid.tsx.

const ask = (q: string) =>
  watchApi.gifs(q).then(
    (r) => r.gifs,
    (e) => {
      throw noSignal(e) ? new Error(NO_SIGNAL) : e;
    }
  );

/** The picker: search, then a grid to tap. It asks for GIFs only while `active` (its sheet is open). */
export function GifPicker(p: { active: boolean; onPick: (g: GifHit) => void; placeholder?: string; initial?: string }) {
  return <GifGrid {...p} ask={ask} />;
}

export function GifSheet({ open, subtitle, onOpenChange, onPick }: { open: boolean; subtitle: string; onOpenChange: (o: boolean) => void; onPick: (g: GifHit) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Send a GIF" subtitle={subtitle}>
      <GifPicker active={open} onPick={onPick} />
    </Sheet>
  );
}
