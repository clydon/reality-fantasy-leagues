// The app's sheet (src/new/ui/sheet.tsx) on this page, which has its own (../parts.tsx): scripts/play/build.js puts this in its place, so the watch along's "Your TV says" (new/watch/sheets.tsx) is drawn as it is.
import type { ReactNode } from "react";
import { Sheet as Here } from "../parts";

export const Sheet = ({ open, onOpenChange, title, done, children }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; done?: boolean; children: ReactNode }) => (
  <Here open={open} onClose={() => onOpenChange(false)} title={title} done={done}>{children}</Here>
);
