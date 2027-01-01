import { DoorClosed } from "lucide-react";
import { ALONE } from "./couch-door";

// Just me (../just-me.ts), as every door has it: the shut door the line over the talk wears inside (here.tsx), and what it says once it's chosen.

export const NOBODY = `${ALONE}. Nobody can see you`;

/** At a door, as quiet as the other ways in beside it. */
export const JustMe = ({ data, onClick }: { data: string; onClick: () => void }) => (
  <button type="button" {...{ [`data-${data}`]: "" }} onClick={onClick} className="nd-press inline-flex h-11 items-center gap-1.5 text-body-small font-semibold">
    <DoorClosed className="size-4" aria-hidden />
    <span className="underline underline-offset-[3px]">Just me</span>
  </button>
);

/** Once it's just you, how you'd be going in. `onBack`: chosen on this screen, and the same tap again undoes it. */
export function JustYou({ onBack }: { onBack?: () => void }) {
  const inside = (
    <>
      <span className="grid size-6 flex-none place-items-center rounded-[3px] bg-foreground/[.14]">
        <DoorClosed className="size-4" aria-hidden />
      </span>
      {NOBODY}
    </>
  );
  return onBack ? (
    <button type="button" data-just-you aria-pressed onClick={onBack} className="nd-press flex h-11 items-center gap-2 text-left text-body-small font-semibold">
      {inside}
    </button>
  ) : (
    <p data-just-you className="mb-3 flex min-h-7 items-center gap-2 text-body-small font-semibold">
      {inside}
    </p>
  );
}
