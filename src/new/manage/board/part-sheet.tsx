"use client";

// A part of a game's settings, opened: itself once what changes it is here (sheet.tsx, with the catalogue), its own shape till then. Named here, where the page has it, and fetched as
// somebody gets to a game's settings: never with the rest of the app (later.tsx `asked`).
import { OPENS } from "@/lib/game/game-levers";
import { later, type Wait } from "../../later";
import { LaterWait } from "../../ui/later-failed";
import { Sheet } from "../../ui/sheet";
import type { PartProps } from "./sheet";

export const PartSheet = later<PartProps>("game-part", () => import("./sheet").then((m) => m.PartSheet), Waiting, { asked: true });
function Waiting({ id, sub, onClose, wait }: PartProps & { wait: Wait }) {
  return (
    <Sheet open done onOpenChange={(o) => !o && onClose()} title={OPENS[id].title} subtitle={sub}>
      <LaterWait wait={wait} block="h-[220px] rounded-[4px] bg-secondary" />
    </Sheet>
  );
}
