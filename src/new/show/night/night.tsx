"use client";

// The reveal's night as it moves (docs/design-round/reveal-and-bets-spec.md): a row opens into its card where it stood, the next card comes in from the side, and Back puts a card away into its row.
// A cut for a phone set to less motion. Which page is up is whoever shows it's (reveal.tsx's Beats, which has the phone's Back and where a page loaded again opens); this only draws the way there.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Night } from "@/lib/game/reveal-cards";
import { CardPage, GuessesPage, ListPage, OwnPage } from "./pages";
import { CSS } from "./styles";

const EASE = "cubic-bezier(.16,1,.3,1)";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `at`: "list", "guesses", or a game's; `beat`: which of its turns that is (the list comes round again at the end where there's nothing else to end on). `next`: what comes after a page, by name (null: it goes
 *  back to the list). `end`: what you can do from here, under the last page. `own`: the games with a picture of their own. `before`: there's a page before the list. */
export function NightPages({ night, at, next, end = null, own = {}, before = false, onOpen, onNext, onBack, onSkip }: { night: Night; at: string; next: (page: string) => string | null; end?: ReactNode; own?: Record<string, ReactNode>; before?: boolean; onOpen: (id: string) => void; onNext: () => void; onBack: () => void; onSkip: () => void }) {
  const news = night.cards.filter((c) => c.news || night.cards.length === 1);
  const list = night.cards.length > 1;
  const [now, setNow] = useState(at);
  const [was, setWas] = useState<{ at: string; how: "open" | "on" | "back" } | null>(null);
  const front = useRef<HTMLDivElement>(null), behind = useRef<HTMLDivElement>(null);
  if (at !== now) {
    // (Read from where it was: to the list is back, off it is a row opening or the next page, and between two of them the next.)
    const order = ["list", ...news.map((c) => c.id), "guesses"], [a, b] = [order.indexOf(now), order.indexOf(at)];
    setNow(at);
    setWas(typeof window !== "undefined" && still() ? null : { at: now, how: at === "list" ? "back" : now === "list" && (b < 0 || b !== 1) && at !== "guesses" ? "open" : b >= 0 && b < a ? "back" : "on" });
  }
  useLayoutEffect(() => {
    if (!was || !front.current) return;
    const done = () => setWas(null);
    const box = front.current.getBoundingClientRect();
    if (was.how === "open" || (was.how === "back" && at === "list")) {
      const moving = was.how === "open" ? front.current : behind.current;
      const from = (was.how === "open" ? behind.current : front.current)?.querySelector(`[data-row-of="${was.how === "open" ? at : was.at}"]`)?.getBoundingClientRect();
      if (!moving || !from) return done();
      const shut = { clipPath: `inset(${from.top - box.top}px ${box.right - from.right}px ${box.bottom - from.bottom}px ${from.left - box.left}px round 4px)`, opacity: 1 }, wide = { clipPath: "inset(0 0 0 0 round 0)", opacity: 1 };
      const a = moving.animate(was.how === "open" ? [shut, wide] : [wide, { ...shut, opacity: 1, offset: 0.86 }, { ...shut, opacity: 0 }], { duration: was.how === "open" ? 420 : 300, easing: EASE, fill: "both" });
      a.finished.then(done, () => {});
      return () => a.cancel();
    }
    const way = was.how === "back" ? -1 : 1;
    const a = front.current.animate([{ transform: `translateX(${100 * way}%)` }, { transform: "none" }], { duration: 360, easing: EASE, fill: "both" });
    behind.current?.animate([{ transform: "none" }, { transform: `translateX(${-28 * way}%)` }], { duration: 360, easing: EASE, fill: "both" });
    a.finished.then(done, () => {});
    return () => a.cancel();
  }, [was, at]);
  const guesses = night.guesses.length > 0 && (list || !!night.called), of = news.length + (guesses ? 1 : 0), home = list ? "All games" : "Back";
  const page = (id: string, up: boolean) => {
    const on = { end: up ? end : null, onBack, onNext, onSkip };
    if (id === "list") return <ListPage night={night} {...on} next={next(id)} onOpen={onOpen} onBack={before ? onBack : undefined} />;
    if (id === "guesses") return <GuessesPage night={night} {...on} next={next(id)} at={of} of={of > 1 ? of : 0} back={home} />;
    const card = night.cards.find((c) => c.id === id);
    if (!card) return null;
    // (One of the quiet ones, opened from the list: it goes back there, where it isn't in the way of the rest.)
    const i = news.indexOf(card), turn = { ...on, next: i < 0 ? null : next(id), at: i + 1, of: i < 0 || of < 2 ? 0 : of, back: home };
    return own[id] ? <OwnPage key={id} id={id} {...turn}>{own[id]}</OwnPage> : <CardPage key={id} card={card} episode={night.episode} {...turn} />;
  };
  const top = was?.how === "back" && at === "list" ? behind : front;
  return (
    <div className="relative h-full overflow-hidden" data-night={at} data-moving={was?.how}>
      <style href="gys-night" precedence="medium">{CSS}</style>
      {was && <div key={was.at} ref={behind} className={`absolute inset-0 ${top === behind ? "z-10" : ""}`} inert>{page(was.at, false)}</div>}
      <div key={at} ref={front} className={`absolute inset-0 ${top === front ? "z-10" : ""} ${was && was.how !== "back" ? "rv-fresh" : ""}`}>{page(at, true)}</div>
    </div>
  );
}
