"use client";

// Two phones, side by side (the user, 2026-12-27: "Show two phones side by side, one prominent with sports, another with competition and reality shows"; "We need to use real
// screenshots"): the big one in front is a game, the small one behind it a show, and what's in them is the app (real.tsx). One plays while the other rests, by one clock
// (`usePlaying`), so there's only ever one thing moving; as the show's turn comes its phone steps forward, large enough to read, and goes back after. Decoration to a screen
// reader: the page's own words say what this is.
import { useContext, useEffect, useRef, useState, type RefObject } from "react";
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
}
const REST: Moment = { state: 0, ms: 0 };
/** The one clock over the leagues it's given, and a way to start over with others. It stops out of sight, and for somebody who's asked for less motion it's one still picture. */
export function usePlaying(leagues: League[], box: RefObject<HTMLElement | null>, off = false): [Now, () => void] {
  const [at, setAt] = useState<Beat>({ turn: 0, step: 0 });
  const [seen, setSeen] = useState(true);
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
  // Nothing moves till there's something to see, and the next two are asked for ahead of their turn.
  const [up, setUp] = useState(false);
  const show = SHOWS[at.turn % SHOWS.length];
  useEffect(() => {
    let on = true;
    void screenOf(SCENES[league].screen).then(() => on && setUp(true), () => {});
    void screenOf(show.screen).catch(() => {});
    const later = window.setTimeout(() => {
      void screenOf(SCENES[leagues[(at.turn + 1) % leagues.length]].screen).catch(() => {});
      void screenOf(SHOWS[(at.turn + 1) % SHOWS.length].screen).catch(() => {});
    }, 2500);
    return () => {
      on = false;
      window.clearTimeout(later);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a turn
  }, [at.turn, league]);
  useEffect(() => {
    if (!seen || off || !up || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setAt(last ? { turn: at.turn + 1, step: 0 } : { ...at, step: at.step + 1 }), ms);
    return () => window.clearTimeout(id);
  }, [at, seen, off, up, ms, last]);
  const n = Math.min(at.step, big.length - 1);
  return [{ league, turn: at.turn, big: big[n], at: n, showing, small: showing ? SHOW_MOMENTS[at.step - big.length] : REST, show }, () => setAt((b) => ({ turn: b.turn + 1, step: 0 }))];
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
      <b className="type-caption absolute inset-x-2.5 bottom-2 leading-[.92] [text-shadow:0_2px_10px_rgba(0,0,0,.6)]" style={{ fontSize: name }}>
        {show.name}
      </b>
    </span>
  );
}
/** Both, in the width of a phone. The show's is laid out at the size it's read at, and stands back, smaller, till its turn. */
export function TwoPhones({ now, high, big = 248, small = 208, drop = 26 }: { now: Now; /** How much of the big one there's room for. */ high: number; big?: number; small?: number; /** How far down the small one hangs. */ drop?: number }) {
  const { showing } = now;
  return (
    <div aria-hidden className="relative mx-auto h-full w-[396px]">
      <div className={`pl-rest pl-phone absolute left-0 top-0 z-10 ${showing ? "pl-back" : ""}`} style={{ width: big }}>
        <div className="pl-glass">
          <RealScreen of={SCENES[now.league].screen} state={now.big.state} tap={!showing && !!now.big.tap} width={big - 12} high={high - 6} />
        </div>
      </div>
      <div className={`pl-step pl-phone pl-small absolute right-0 top-0 ${showing ? "z-20" : "pl-away"}`} style={{ width: small, marginTop: drop }}>
        <div className="pl-glass">
          <RealScreen of={now.show.screen} state={now.small.state} tap={!!now.small.tap} width={small - 10} high={Math.min(high - drop - 5, 300)} />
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
