"use client";

// The app's own face maker (src/new/face-maker/maker.tsx) over this page: the browser's dialog, so the focus, Escape and what's behind it are the browser's to keep. No camera:
// nobody here has an account to keep a photo in.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FaceMaker } from "../new/face-maker/maker";
import type { Me } from "./keep";

export function FacePage({ me, onClose, onMe, onDone, head, busy, problem }: { me: Me; onClose: () => void; onMe?: (me: Me) => void; /** In place of `onMe`, where it isn't done till somebody else has said so: whoever has it shuts it. */ onDone?: (me: Me) => void; head?: ReactNode; busy?: boolean; problem?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const shut = useRef(onClose);
  // (What's in it is drawn once it's up: a dialog that isn't has no size, and your color couldn't be brought into sight.)
  const [up, setUp] = useState(false);
  useEffect(() => {
    shut.current = onClose;
  });
  // A step of its own on the history, at the same address: the phone's Back comes back from here to where they were.
  useEffect(() => {
    ref.current?.showModal();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's own dialog, opened by hand
    setUp(true);
    history.pushState({ ...history.state, face: true }, "");
    const back = () => shut.current();
    addEventListener("popstate", back);
    return () => {
      removeEventListener("popstate", back);
      if ((history.state as { face?: boolean } | null)?.face) history.back();
    };
  }, []);
  return (
    <dialog ref={ref} aria-label="Your face" data-face-page onCancel={(e) => (e.preventDefault(), onClose())} className="dark fixed inset-0 m-0 mx-auto h-dvh max-h-none w-full max-w-[430px] overflow-y-auto overflow-x-hidden bg-background p-0 text-foreground outline-none">
      <div className="h-full min-h-[520px]">
        {up && <FaceMaker start={{ code: me.face, colour: me.colour }} onClose={onClose} head={head} busy={busy} problem={problem} onDone={(w) => ((x: Me) => (onDone ? onDone(x) : (onMe?.(x), onClose())))({ ...me, face: w.code, colour: w.colour })} />}
      </div>
    </dialog>
  );
}
