"use client";

import { useAway } from "../kept-app/away";
import { useOutbox } from "../outbox";

// A pick, a lineup or a captain tapped with no signal (late-pick.ts): on any page, one quiet line that it's still to go, till it has (with no signal at all, that's the no-signal line's to say:
// kept-app/line.tsx). Nothing to do,
// so nothing to press; a watch along says its own (ui/signal.tsx). Whether it came too late is a toast's to say (outbox.ts OutboxHost).

export function PicksSending() {
  const { waiting } = useOutbox();
  const { lost } = useAway();
  const n = new Set(waiting.filter((e) => e.kind === "pick").map((e) => e.slot ?? e.key)).size;
  if (!n || lost) return null;
  return (
    <p role="status" data-picks-sending={n} className="nd-fixed-x pointer-events-none fixed top-[calc(env(safe-area-inset-top,0px)+8px)] z-[60] flex justify-center px-4">
      <span className="rounded-[3px] bg-secondary px-3 py-1.5 text-body-small font-semibold text-foreground shadow-lg">{n === 1 ? "Sending your pick" : `Sending ${n} picks`}</span>
    </p>
  );
}
