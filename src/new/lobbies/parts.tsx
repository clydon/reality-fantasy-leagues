"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { splitFrame, frameStyle } from "@/lib/art-frame";
import { pictureUrl } from "@/lib/people";
import { Face } from "@/play/pet";
import { goTo, markNav } from "../nav";
import { paths } from "../routes";
import { FitLine } from "../ui/fit-line";

// What a show's lobbies, a game's and a lobby are made of (docs/PLAN-lobbies.md).

/** Who's here with an account, as they see themself. */
export interface LobbyMe {
  id: string;
  name: string;
  face: string | null;
  colour: string;
  picture: number | null;
  /** They only walked in, by the name they were dealt: friends are still asked to be told who they are. */
  guest: boolean;
}

/** Back goes where they came from, the front page or a page of the app's, as they left it; opened by itself (a link somebody was sent), up to where these are found. */
export function useBack(up: string): () => void {
  const router = useRouter();
  return () => {
    const nav = (window as unknown as { navigation?: { currentEntry: { index: number } | null; entries(): { url: string | null }[] } }).navigation;
    const before = nav ? (nav.entries()[(nav.currentEntry?.index ?? 0) - 1]?.url ?? null) : document.referrer;
    if (before && new URL(before, location.href).origin === location.origin && history.length > 1) {
      markNav("pop");
      return history.back();
    }
    goTo(router, up, true);
  };
}
export function LobbyTop({ up, me, right, onBack }: { /** Back to a page of this one's own. */ onBack?: () => void; up: string; me: LobbyMe | null; right?: ReactNode }) {
  const back = useBack(up);
  return (
    <header className="relative z-20 flex h-[52px] flex-none items-center justify-between px-4 text-row font-bold">
      <button type="button" data-back onClick={onBack ?? back} className="nd-press -ml-2 flex h-11 items-center gap-1 pr-4">
        <ChevronLeft className="size-6" strokeWidth={2.75} aria-hidden />
        Back
      </button>
      {right ??
        (me ? (
          <a href={paths.home} aria-label="Home" className="nd-press -mr-1 grid size-11 place-items-center">
            <MyFace me={me} size={34} />
          </a>
        ) : (
          <a href={paths.signin()} className="nd-press -mr-2 grid h-11 place-items-center px-2">
            Sign in
          </a>
        ))}
    </header>
  );
}
export const MyFace = ({ me, size }: { me: LobbyMe; size: number }) =>
  me.picture != null ? (
    // eslint-disable-next-line @next/next/no-img-element -- a tiny private picture the browser keeps for good (?v=)
    <img src={pictureUrl(me.id, me.picture)} alt="" width={size} height={size} className="block flex-none rounded-[3px] object-cover" style={{ width: size, height: size }} />
  ) : (
    <Face face={me.face} colour={me.colour} size={size} name={me.name} />
  );

/** The top of a page: a picture, gone into the page at its foot. */
export function Banner({ art, h, children }: { art: string | null; h: number; children: ReactNode }) {
  const { src, frame } = splitFrame(art);
  return (
    <div className="relative" style={{ height: h }}>
      <span aria-hidden className="absolute inset-0 block overflow-hidden bg-[radial-gradient(120%_100%_at_20%_0%,#23365f,transparent_75%)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a show's art can be on any address */}
        {src && <img src={src} alt="" fetchPriority="high" className="size-full object-cover" style={frame ? frameStyle(frame) : { objectPosition: "50% 25%" }} />}
        <i className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.62),rgba(6,8,12,.05)_38%,rgba(6,8,12,.3)_58%,var(--background))]" />
      </span>
      {children}
    </div>
  );
}
export const Head = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="mb-[9px] mt-[18px] flex items-baseline justify-between px-4">
    <h2 className="type-title !leading-none" style={{ fontSize: 25 }}>
      {children}
    </h2>
    {right && <span className="flex-none text-body-small font-bold">{right}</span>}
  </div>
);
/** The one yellow thing to do, and what it does it as. */
export function Yellow({ children, line, icon: I, href, onClick, off = false, busy = false, submit = false, ...data }: { /** Its form's own. */ submit?: boolean; /** Asked, and on its way: it takes no second tap. */ busy?: boolean; children: string; line?: ReactNode; icon?: LucideIcon; href?: string; onClick?: () => void; off?: boolean; [data: `data-${string}`]: string | undefined }) {
  const look = `nd-press flex h-[66px] w-full items-center rounded-[4px] px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${off ? "bg-[#2b3650] text-foreground" : "bg-chyron text-chyron-foreground"} ${I ? "justify-center gap-3" : "justify-between"}`;
  const inside = (
    <>
      {I && <I className="size-6" strokeWidth={2.5} aria-hidden />}
      <span className={I ? "min-w-0" : "min-w-0 flex-1"}>
        <span className="block">
          <FitLine sizes={[27, 25, 23, 21, 19]} className="type-title !leading-none">
            {children}
          </FitLine>
        </span>
        {line !== undefined && <span className="mt-1 block h-[14px] text-body-small font-bold leading-none">{line}</span>}
      </span>
      {!I && !off && <ChevronRight className="size-7 flex-none" strokeWidth={2.75} aria-hidden />}
    </>
  );
  return href ? (
    <a {...data} href={href} className={look}>
      {inside}
    </a>
  ) : (
    <button {...data} type={submit ? "submit" : "button"} disabled={off} aria-busy={busy || undefined} onClick={onClick} className={`${look} ${busy ? "opacity-70" : ""}`}>
      {inside}
    </button>
  );
}
/** What there is to do next, never under the fold: where a page's longer than the phone it waits at the foot of the screen till its own place is reached. (What's after it comes right under it.) */
export const Held = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-0 z-10 order-2 bg-[linear-gradient(180deg,transparent,var(--background)_14px)] px-4 pb-2 pt-3.5">{children}</div>
);
export function Quiet({ icon: I, children, line, onClick, ...data }: { icon: LucideIcon; children: ReactNode; line?: string; onClick: () => void; [data: `data-${string}`]: string | undefined }) {
  return (
    <button {...data} type="button" onClick={onClick} className="nd-press mt-2 flex h-14 w-full items-center gap-3.5 rounded-[4px] bg-[#1e2738] px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
      <I className="size-[22px] flex-none" strokeWidth={2.4} aria-hidden />
      <span>
        <b className="block text-body font-extrabold leading-tight">{children}</b>
        {line && <span className="block text-body-small font-semibold leading-tight text-foreground/85">{line}</span>}
      </span>
    </button>
  );
}
