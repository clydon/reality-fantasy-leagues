"use client";

// The foot of a party, past the box you type in (docs/PLAN-guests.md, "The foot"): the emoji that open over it, one tap each, and Reddit's own button with whose fans you hear and how
// often. The user, 2026-12-26, of the three reactions there were: "I feel like we should have a emoji picker then a reddit toggle (which has an minimal expanded menu of toggling a team's
// subreddit, and the frequency)."
import { createContext, type RefObject, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import { ground } from "../../lib/team-look/colours";
import { readLately, writeLately } from "../keep";
import { AskingContext } from "../parts";
import { latelyAnd, onlyEmoji, withLately } from "./emoji";
import { hearsSub, OFTEN, turn, type Fans } from "./fans";
import { gifOf, inWords } from "./gif";

/** Something opened out of the foot: a tap anywhere else, Escape, or a question coming up puts it away. As a question does it, whatever was about to be tapped is held off for a moment, or
 *  the thumb lands on what was under it. */
export function usePop(box: RefObject<HTMLElement | null>): { open: boolean; set: (on: boolean) => void; shield: boolean } {
  const [open, setOpen] = useState(false);
  const [shield, setShield] = useState(false);
  const asking = useContext(AskingContext);
  const [asked, setAsked] = useState(asking);
  if (asking !== asked) {
    setAsked(asking);
    if (asking && open) {
      setOpen(false);
      setShield(true);
    }
  }
  useEffect(() => {
    if (!shield) return;
    const id = window.setTimeout(() => setShield(false), 600);
    return () => window.clearTimeout(id);
  }, [shield]);
  const set = useCallback((on: boolean) => setOpen(on), []);
  useEffect(() => {
    if (!open) return;
    // A click, not a finger down: the talk can be scrolled with it open.
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
    };
    document.addEventListener("click", away, true);
    document.addEventListener("keydown", key);
    return () => (document.removeEventListener("click", away, true), document.removeEventListener("keydown", key));
  }, [open, box]);
  return { open, set, shield };
}

/** The emoji. In its own order for as long as it's open: one that jumped to the front as it was tapped would have another under the thumb. */
export function Emojis({ onTap, onGif, of }: { /** Only these, where not all of them will do. */ of?: readonly (readonly [string, string])[]; onTap: (e: string) => void; /** GIFs, by the same button: a row under them, where there are any to be had. */ onGif?: () => void }) {
  const [all] = useState(() => withLately(readLately()).filter(([e]) => !of || of.some(([x]) => x === e)));
  const [hop, setHop] = useState<{ e: string; n: number }>({ e: "", n: 0 });
  return (
    <>
    <div data-emojis={all.length} role="group" aria-label="Emoji. One tap says it" className="grid grid-cols-7">
      {all.map(([e, name]) => (
        <button
          key={e}
          type="button"
          data-emoji={e}
          aria-label={name}
          onClick={() => {
            setHop({ e, n: hop.n + 1 });
            writeLately(latelyAnd(readLately(), e));
            onTap(e);
          }}
          className="nd-press grid h-[46px] place-items-center rounded-[4px] active:bg-foreground/[.12] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
        >
          <span key={hop.e === e ? hop.n : 0} aria-hidden className={`gl-emoji gl-30 block leading-none ${hop.e === e ? "gl-tapped" : ""}`}>
            {e}
          </span>
        </button>
      ))}
    </div>
    {onGif && (
      <button type="button" data-gif-button onClick={onGif} className="nd-press mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-[4px] bg-foreground/[.09] text-row font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
        <Search className="size-[18px] text-muted-foreground" aria-hidden />
        Find a GIF
      </button>
    )}
    </>
  );
}
/** Whether a GIF's drawn here: in a private room. Anywhere else it's the words. */
export const GifsContext = createContext(false);
/** What somebody said: words as words; nothing but an emoji or a few is as large as people know it from their messages. */
export function Words({ children: text }: { children: string }) {
  const drawn = useContext(GifsContext);
  const gif = drawn ? gifOf(text) : null;
  // eslint-disable-next-line @next/next/no-img-element -- KLIPY's own picture; its place is held by its size
  if (gif) return <img data-said-gif src={gif.url} alt="GIF" width={gif.w} height={gif.h} loading="lazy" className="mt-1 block max-h-[130px] w-[160px] max-w-full rounded-[4px] bg-secondary object-cover" style={{ aspectRatio: `${gif.w} / ${gif.h}`, height: "auto" }} />;
  const n = onlyEmoji(text);
  return n ? <span data-only-emoji={n} className={`gl-emoji block leading-[1.15] ${n > 3 ? "gl-26" : "gl-34"}`}>{text}</span> : <>{inWords(text)}</>;
}

/** Reddit's own mark, as it's drawn in the front page's file (src/front2/kit/reddit.html; tests/party-foot.test.js holds the two together), on a ground of its own or a team's color. */
export const REDDIT = "M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z";
export const RedditMark = ({ size, on, ink = "#fff", edge = false }: { size: number; /** The ground under it. */ on: string; ink?: string; /** A hairline round it, so a black or a navy's seen on the page. */ edge?: boolean }) => (
  <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className={`block flex-none ${edge ? "rounded-full shadow-[0_0_0_1px_rgba(255,255,255,.3)]" : ""}`}>
    <circle cx="20" cy="20" r="20" fill={on} />
    <path fill={ink} transform="translate(6.8 6.8) scale(1.1)" d={REDDIT} />
  </svg>
);

/** A team's fans: the mark on the color their team has in this game, which is its end zone's, its flag's and the one behind its logo. */
export const FansMark = ({ size, color }: { size: number; color: string | null | undefined }) => <RedditMark size={size} on={ground({ color: color ?? null })} edge />;

/** A team's subreddit, by ESPN's number for the team. */
export interface Sub {
  team: string;
  sub: string;
  color: string | null;
}
/** Lit while you hear either team's fans. What it opens is this phone's alone, and what's on the page already changes with it. */
export function FromFans({ subs, fans, onFans }: { subs: Sub[]; fans: Fans; onFans: (f: Fans) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pop = usePop(box);
  const names = subs.map((s) => s.sub);
  const on = names.some((s) => hearsSub(fans, s));
  return (
    <div ref={box} className="flex-none">
      <button type="button" data-fans={on ? "on" : "off"} aria-expanded={pop.open} aria-label={`Reddit, ${on ? "on" : "off"}. Whose fans you hear, and how often`} onClick={() => pop.set(!pop.open)} className={`nd-press grid size-12 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-foreground ${pop.open ? "bg-foreground/[.12]" : ""}`}>
        {on ? <RedditMark size={32} on="#ff4500" /> : <RedditMark size={32} on="var(--card)" ink="var(--muted-foreground)" />}
      </button>
      {pop.shield && <span aria-hidden data-shield className="absolute bottom-full right-0 z-30 block h-60 w-full" />}
      {pop.open && (
        <div data-fans-menu role="group" aria-label="Fans on Reddit" className="gl-in absolute bottom-[calc(100%+12px)] right-0 z-30 w-[min(330px,100%)] rounded-[4px] bg-plate p-1.5 text-plate-foreground shadow-[var(--plate-shadow)]">
          <b className="type-head block px-2 pb-1 pt-1.5">Fans on Reddit</b>
          {subs.map((s) => {
            const is = hearsSub(fans, s.sub);
            return (
              <button key={s.sub} type="button" role="switch" aria-checked={is} data-fans-of={s.sub} onClick={() => onFans(turn(fans, names, s.sub, !is))} className="nd-press flex h-[52px] w-full items-center gap-2.5 rounded-[3px] px-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
                <span className={is ? "" : "opacity-45 grayscale"}>
                  <FansMark size={26} color={s.color} />
                </span>
                <span className={`min-w-0 flex-1 text-row font-bold [overflow-wrap:anywhere] ${is ? "" : "text-plate-muted"}`}>r/{s.sub}</span>
                {/* The switch every sheet here has (people.tsx Switch). */}
                <span aria-hidden className={`relative h-8 w-[52px] flex-none rounded-full transition-colors duration-200 ${is ? "bg-foreground" : "bg-edge/60"}`}>
                  <i className={`absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-[#06080c] transition-transform duration-200 ${is ? "translate-x-5" : ""}`}>{is && <Check className="size-4 text-foreground" strokeWidth={3} />}</i>
                </span>
              </button>
            );
          })}
          <div role="radiogroup" aria-label="How often" className={`mt-1.5 grid grid-cols-3 gap-[3px] transition-opacity ${on ? "" : "opacity-40"}`}>
            {OFTEN.map(([id, name]) => (
              <button key={id} type="button" role="radio" aria-checked={fans.often === id} disabled={!on} data-often={id} onClick={() => onFans({ ...fans, often: id })} className={`nd-press h-12 rounded-[3px] px-0.5 text-body-small font-bold leading-tight focus-visible:outline-2 focus-visible:outline-foreground ${fans.often === id ? "chosen" : "bg-foreground/[.06] text-plate-muted"}`}>
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
