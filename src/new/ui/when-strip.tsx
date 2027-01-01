import type { ReactNode } from "react";

/** When something's on, in a strip of its own under its picture and never over it: a show's name runs right across its poster. `live`: it's on now. `corner`: on the picture's own corner all the same, where nothing is ever drawn
 *  (two teams' letters keep to theirs). */
export function WhenStrip({ live, corner, children }: { live?: boolean; corner?: boolean; children: ReactNode }) {
  return (
    <span data-when={live ? "live" : "soon"} className={`flex items-center gap-1.5 text-detail font-extrabold leading-none ${corner ? "absolute right-0 top-1.5 py-1 pl-3.5 pr-2 [clip-path:polygon(7px_0,100%_0,100%_100%,0_100%)]" : "h-5 px-2"} ${live ? "bg-live text-live-foreground" : "bg-[rgba(8,10,16,.86)] text-white"}`}>
      {live && <i aria-hidden className="size-[7px] rounded-full bg-current" />}
      {children}
    </span>
  );
}
