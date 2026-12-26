"use client";

import type { ReactNode } from "react";
import { NavLink } from "../nav";
import { BusyBits, useAction } from "./busy";

// The one thing to do on a sheet, as the front page and Home have it: the yellow, cut on the slant at its right end, with what comes of it said at the
// right (Add to my shows: "Add it", "Next: Episode 5"). A waited write (`action`) holds the page and takes one tap (busy.tsx).

const SHAPE = "nd-press relative isolate flex min-h-[58px] w-full items-center gap-3 px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const CUT = "[clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]";

type Data = { [data: `data-${string}`]: string | number | boolean | undefined };

const Face = ({ children, line, off, quiet }: { children: ReactNode; line?: ReactNode; off?: boolean; quiet?: boolean }) => (
  <>
    <span aria-hidden className={`absolute inset-0 -z-10 ${CUT} ${off ? "bg-secondary" : quiet ? "bg-foreground/[.24]" : "bg-chyron"}`} />
    <b className="type-caption flex-none whitespace-nowrap text-num-lead leading-none">{children}</b>
    {line && (
      <>
        <span className="sr-only">, </span>
        <span data-go-line className="ml-auto mr-3 min-w-0 text-right text-body-small font-bold leading-tight">
          {line}
        </span>
      </>
    )}
  </>
);

export function Go({ children, line, action, disabled, ...data }: { children: ReactNode; line?: ReactNode; action: () => unknown; disabled?: boolean } & Data) {
  const { state, run, id } = useAction();
  const held = state !== "idle";
  const off = disabled && !held;
  return (
    <button type="button" {...data} disabled={off} data-busy={state === "busy" || undefined} data-toast-floor aria-busy={state === "busy" || undefined} aria-disabled={held || undefined} onClick={() => !held && void run(action)} className={`${SHAPE} ${off ? "text-muted-foreground" : "text-chyron-foreground"} ${held ? "nd-held" : ""}`}>
      <Face line={line} off={off}>{children}</Face>
      <BusyBits state={state} id={id} />
    </button>
  );
}

/** The same in grey, where what it does is somewhere else's to finish (the results it opens). It goes there in the tap itself: nothing's waited for, and a
 *  sheet closing in the same tap gives it its place in the history (ui/sheet-history.ts). */
export const GoOn = ({ children, line, onClick, ...data }: { children: ReactNode; line?: ReactNode; onClick: () => void } & Data) => (
  <button type="button" {...data} onClick={onClick} className={`${SHAPE} text-foreground`}>
    <Face line={line} quiet>
      {children}
    </Face>
  </button>
);

/** The same, to somewhere. */
export const GoLink = ({ children, line, href, onClick, ...data }: { children: ReactNode; line?: ReactNode; href: string; onClick?: () => void } & Data) => (
  <NavLink {...data} href={href} onClick={onClick} className={`${SHAPE} text-chyron-foreground`}>
    <Face line={line}>{children}</Face>
  </NavLink>
);
