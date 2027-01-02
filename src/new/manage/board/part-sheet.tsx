"use client";

// What comes with the catalogue, named where the page has it and fetched as somebody gets to a game's settings, never with the rest of the app (later.tsx `asked`): a part opened (sheet.tsx),
// in its own shape till it's here, and Advanced (advanced.tsx), its line there from the start.
import { partTitle } from "@/lib/game/game-levers";
import { later, type Wait } from "../../later";
import { LaterWait } from "../../ui/later-failed";
import { Sheet } from "../../ui/sheet";
import type { AdvancedProps } from "./advanced";
import { AdvancedLine } from "./advanced-line";
import { useBoard } from "./kit";
import type { PartProps } from "./sheet";

export const PartSheet = later<PartProps>("game-part", () => import("./sheet").then((m) => m.PartSheet), Waiting, { asked: true });
function Waiting({ id, facts, b, sub, onClose, wait }: PartProps & { wait: Wait }) {
  const { words } = useBoard();
  return (
    <Sheet open done onOpenChange={(o) => !o && onClose()} title={partTitle(id, !!facts.sport, words, b.spec)} subtitle={sub}>
      <LaterWait wait={wait} block="h-[220px] rounded-[4px] bg-secondary" />
    </Sheet>
  );
}

export const Advanced = later<AdvancedProps>("game-advanced", () => import("./advanced").then((m) => m.Advanced), Line, { asked: true });
// (Every game has something in it but one in stages, whose stages each have their own.)
function Line({ b }: AdvancedProps & { wait: Wait }) {
  return Array.isArray(b.spec.stages) ? null : <AdvancedLine n={null} />;
}
