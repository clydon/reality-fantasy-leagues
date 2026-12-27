"use client";

// Two phones, side by side (the user, 2026-12-27: "Show two phones side by side, one prominent with sports, another with competition and reality shows"; "We need to use real
// screenshots"): the big one in front is a game, the small one behind it a show, and what's in them is the app (real.tsx). One plays while the other rests, by one clock
// (`usePlaying`), so there's only ever one thing moving; as the show's turn comes its phone steps forward, large enough to read, and the other back, so neither's ever across the
// other's words. Decoration to a screen reader: the page's own words say what this is.
//
// The page is there to be used before any of this is asked for: what's in the phones comes once everything else has, and they rise into the place that's kept for them.
import { useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import { side } from "../../front2/kit/marks.js";
import { BASE } from "../base";
import { Fields } from "../parts";
import { Face, MeContext } from "../pet";
import { FRIENDS, SCENES, SHOW_MOMENTS, SHOWS, type League, type Moment, type ShowAct, type Who } from "./acts";
import { RealScreen, screenOf } from "./real";

export interface Beat {
  turn: number;
  step: number;
}
/** What's up now: whose turn it is, and each phone's own moment. */
export interface Now {
  league: League;
  turn: number;
  big: Moment;
  /** Which of the big phone's moments. */
  at: number;
  showing: boolean;
  small: Moment;
  show: ShowAct;
  /** What's in them is here. */
  up: boolean;
}
const REST: Moment = { state: 0, ms: 0 };
const LESS = "(prefers-reduced-motion: reduce)";
const hearLess = (fn: () => void) => ((m) => (m.addEventListener("change", fn), () => m.removeEventListener("change", fn)))(matchMedia(LESS));
const useLess = () => useSyncExternalStore(hearLess, () => matchMedia(LESS).matches, () => false);
/** Once the page has all it needs and nothing's being done: what the phones have in them is never in its way. */
let quiet: Promise<void> | null = null;
const whenQuiet = () =>
  (quiet ??= new Promise((ok) => {
    const idle = () => ("requestIdleCallback" in window ? window.requestIdleCallback(() => ok(), { timeout: 1500 }) : setTimeout(ok, 300));
    if (document.readyState === "complete") idle();
    else addEventListener("load", idle, { once: true });
  }));

/** The one clock over the leagues it's given, from a turn of its own. It stops out of sight, and for somebody who's asked for less motion it's one still picture, of its best moment. */
export function usePlaying(leagues: League[], box: RefObject<HTMLElement | null>, off = false, from = 0): [Now] {
  const [at, setAt] = useState<Beat>({ turn: from, step: 0 });
  const [seen, setSeen] = useState(true);
  const less = useLess();
  const league = leagues[at.turn % leagues.length];
  const big = SCENES[league].moments;
  const showing = at.step >= big.length;
  const ms = (showing ? SHOW_MOMENTS[at.step - big.length] : big[at.step]).ms;
  const last = at.step === big.length + SHOW_MOMENTS.length - 1;
  useEffect(() => {
    if (!box.current) return;
    let [here, awake] = [true, true];
    const say = () => setSeen(here && awake);
    const io = new IntersectionObserver(([e]) => ((here = e.isIntersecting), say()), { threshold: 0.2 });
    io.observe(box.current);
    const look = () => ((awake = document.visibilityState === "visible"), say());
    document.addEventListener("visibilitychange", look);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", look);
    };
  }, [box]);
  // Nothing moves till there's something to see, and the next two are asked for ahead of their turn. (No signal: asked for again once there is.)
  const [up, setUp] = useState(false);
  const show = SHOWS[at.turn % SHOWS.length];
  useEffect(() => {
    let on = true;
    let later = 0;
    const get = () =>
      void whenQuiet()
        .then(() => (on ? Promise.all([screenOf(SCENES[league].screen), screenOf(show.screen)]) : null))
        .then((x) => {
          if (!on || !x) return;
          setUp(true);
          later = window.setTimeout(() => {
            void screenOf(SCENES[leagues[(at.turn + 1) % leagues.length]].screen).catch(() => {});
            void screenOf(SHOWS[(at.turn + 1) % SHOWS.length].screen).catch(() => {});
          }, 2500);
        }, () => {});
    get();
    addEventListener("online", get);
    return () => {
      on = false;
      window.clearTimeout(later);
      removeEventListener("online", get);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a turn
  }, [at.turn, league]);
  useEffect(() => {
    if (!seen || off || !up || less) return;
    const id = window.setTimeout(() => setAt(last ? { turn: at.turn + 1, step: 0 } : { ...at, step: at.step + 1 }), ms);
    return () => window.clearTimeout(id);
  }, [at, seen, off, up, less, ms, last]);
  const n = less ? SCENES[league].best : Math.min(at.step, big.length - 1);
  return [{ league, turn: at.turn, big: big[n], at: n, showing: showing && !less, small: showing && !less ? SHOW_MOMENTS[at.step - big.length] : REST, show, up }];
}
/** The two of them with their own clock, so that what moves in them draws nothing else of the page again. */
export function Playing({ leagues, from, off, className, style }: { leagues: League[]; from: number; off: boolean; className?: string; style?: CSSProperties }) {
  const box = useBox();
  const [now] = usePlaying(leagues, box, off, from);
  return (
    <div ref={box} className={className} style={style}>
      <TwoPhones now={now} />
    </div>
  );
}

export function Friend({ who, size }: { who: Who; size: number }) {
  const me = useContext(MeContext);
  if (who !== "you") return <Face face={FRIENDS[who].face} colour={FRIENDS[who].colour} size={size} />;
  return <span className="block rounded-[3px] outline-2 outline-white">{me ? <Face face={me.face} colour={me.colour} size={size} /> : <span className="block bg-white/20" style={{ width: size, height: size }} />}</span>;
}

/** A side by its city's letters, as the front page draws it. */
export const City = ({ league, city, width }: { league: string; city: string; width: number }) => (
  <span aria-hidden className="block flex-none [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" style={{ width }} dangerouslySetInnerHTML={{ __html: (side as (l: string, k: string) => string)(league, city) }} />
);

const art = (key: string, what: "near" | "far") => `${BASE}a/tv/${key}-${what}.webp`;
/** A show's picture: who fronts it, cut out over what's behind them, its name across the foot. */
export function ShowPicture({ show, height, name = 30 }: { show: ShowAct; height: number; name?: number }) {
  return (
    <span className="relative block overflow-hidden bg-[#1a2030]" style={{ height }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- one of the page's own files */}
      <img src={art(show.key, "far")} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      {/* eslint-disable-next-line @next/next/no-img-element -- one of the page's own files */}
      <img src={art(show.key, "near")} alt="" loading="lazy" className="absolute left-1/2 top-[6px] max-w-none" style={{ height: height * show.tall, transform: `translateX(calc(-50% + ${show.over}px))` }} />
      <span className="absolute inset-x-0 bottom-0 block h-[62%] bg-[linear-gradient(180deg,transparent,rgba(6,8,12,.86))]" />
      <b className="type-caption absolute inset-x-2.5 bottom-2 leading-[.92] max-[374px]:text-[25px]! [text-shadow:0_2px_10px_rgba(0,0,0,.6)]" style={{ fontSize: name }}>
        {show.name}
      </b>
    </span>
  );
}
/** Both, in whatever width there is (landing.css): whoever's turn it is stands in front, the size it's read at, and the other beside it in what's left, whole. On a narrow phone the one in front
 *  gives up less than the one behind. They run off the foot of what holds them. */
export function TwoPhones({ now }: { now: Now }) {
  const { showing } = now;
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ all: 396, big: 248, small: 208 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const [b, s] = [...el.children] as HTMLElement[];
      setAt((had) => (had.all === el.clientWidth && had.big === b.offsetWidth && had.small === s.offsetWidth ? had : { all: el.clientWidth, big: b.offsetWidth, small: s.offsetWidth }));
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const back = (own: number, other: number) => ((at.all - other - 5) / own).toFixed(3);
  return (
    <div ref={box} aria-hidden data-up={now.up} className="pl-two relative mx-auto h-full max-w-[424px]" style={{ ["--pl-b" as string]: back(at.big, at.small), ["--pl-s" as string]: back(at.small, at.big) }}>
      <div className={`pl-phone pl-big absolute left-0 top-0 ${showing ? "pl-back" : "z-10"}`}>
        <div className="pl-glass">
          <RealScreen of={SCENES[now.league].screen} state={now.big.state} tap={!showing && !!now.big.tap} width={at.big - 12} />
        </div>
      </div>
      <div className={`pl-phone pl-small absolute right-0 top-0 ${showing ? "z-10" : "pl-back"}`}>
        <div className="pl-glass">
          <RealScreen of={now.show.screen} state={now.small.state} tap={!!now.small.tap} width={at.small - 10} />
        </div>
      </div>
    </div>
  );
}
/** The two teams' colours, behind everything, meeting on the slant. */
export const Ground = ({ league }: { league: League }) => (
  <span key={league} aria-hidden className="gl-fade absolute inset-0 block">
    <Fields sides={SCENES[league].colours.map((color) => ({ color }))} lit="both" />
  </span>
);
export const useBox = () => useRef<HTMLDivElement>(null);
