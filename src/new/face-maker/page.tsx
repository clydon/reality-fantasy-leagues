"use client";

import { useRef } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useLeft } from "../ui/sheet";
import { useSheetHistory } from "../ui/sheet-history";
import { FaceMaker, type Worn } from "./maker";
import { squarePicture } from "./photo";

/** The face maker over whatever opened it, the whole phone. Close, Escape and the phone's Back all leave you as you were. `photo`: a picture can be used here. */
export function FacePage({ open, start, onClose, onDone, photo = false, busy, problem }: { open: boolean; start: Worn; onClose: () => void; onDone: (w: Worn) => void; photo?: boolean; busy?: boolean; problem?: string | null }) {
  useSheetHistory(open, onClose);
  const popup = useRef<HTMLDivElement>(null);
  const made = useLeft(open, popup);
  return (
    <Dialog.Root key={made} open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup ref={popup} data-face-page aria-label="Your face" className="nd-fixed-x fixed inset-y-0 z-[84] overflow-y-auto overflow-x-hidden bg-background outline-none transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none">
          <div className="h-full min-h-[520px]">
            <FaceMaker start={start} onClose={onClose} onDone={onDone} photoOf={photo ? squarePicture : undefined} busy={busy} problem={problem} />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
