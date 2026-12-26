import type { ComponentProps, ReactNode } from "react";
import { BusyBits, type useAction } from "./busy";

/** The one thing to do on a screen, in the house's yellow with its end cut on the slant (as Home's is: hub/channels): what it does, and a few words under it.
 *  `ready` false: not yet, in grey and in the same place. `held`: the waited write it starts (busy.tsx useAction), and what it says meanwhile. */
export function MustPlate({
  title,
  line,
  ready = true,
  held,
  busyTitle = title,
  className = "",
  end,
  ...button
}: { title: string; line?: ReactNode; /** At its right: who it's with. */ end?: ReactNode; ready?: boolean; held?: Pick<ReturnType<typeof useAction>, "state" | "id">; busyTitle?: string } & Omit<ComponentProps<"button">, "title">) {
  const busy = held?.state === "busy";
  return (
    <button
      type="button"
      data-must={ready ? "ready" : "not-yet"}
      disabled={!ready}
      aria-busy={busy || undefined}
      data-toast-floor
      {...button}
      className={`nd-press relative isolate flex min-h-[62px] w-full items-center px-4 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${ready ? "text-chyron-foreground" : "text-muted-foreground"} ${className}`}
    >
      <span aria-hidden className={`absolute inset-0 -z-10 overflow-hidden transition-colors duration-200 [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] motion-reduce:transition-none ${ready ? "bg-chyron" : "bg-foreground/[.12]"}`}>
        {held && <BusyBits state={held.state} id={held.id} />}
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-caption block whitespace-nowrap text-num-lead leading-none">{busy ? busyTitle : title}</b>
        {line && <span className="mt-1 block text-body-small font-semibold leading-tight opacity-80">{line}</span>}
      </span>
      {end && <span className="mr-3 flex-none">{end}</span>}
    </button>
  );
}
