"use client";

// Two phones, side by side (the user, 2026-12-27: "Show two phones side by side, one prominent with sports, another with competition and reality shows"): the big one in front
// is a game, the small one behind it a show. One plays while the other rests, by one clock (`usePlaying`), so there's only ever one thing moving. What's on them is drawn for
// the size it's seen at, a few things and all of them large, not a real screen made small. Decoration to a screen reader: the page's own words say what this is.
import { useContext, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { side, SIDES } from "../../front2/kit/marks.js";
import { BASE } from "../base";
import { Fields, Fit } from "../parts";
import { Face, MeContext } from "../pet";
import { RedditMark } from "../room/foot";
import { FRIENDS, SHOWS, type Act, type ShowAct, type Who } from "./acts";
import { SurfaceLines } from "./surface";

// When each thing happens (ms from a turn's start). The big phone: the question, five answers one by one, the play, what came of it, three said. Then the small one's: its
// question, three answers, what came of it, one said. Then the next turn.
const AT = [0, 650, 900, 1150, 1400, 1650, 2350, 3150, 3900, 4650, 5400, 6300, 6700, 6950, 7200, 7850, 8450, 10200];
const [PLAY, CAME, TALK, SHOW, SHOW_CAME, SHOW_TALK] = [6, 7, 8, 11, 15, 16];
const LAST = SHOW_TALK;
export interface Beat {
  turn: number;
  step: number;
}
/** The one clock, and a way to start its turn over. It stops out of sight, and for somebody who's asked for less motion it's one still picture with everything said. */
export function usePlaying(box: RefObject<HTMLElement | null>, off = false): [Beat, () => void] {
  const [at, setAt] = useState<Beat>({ turn: 0, step: 0 });
  const [seen, setSeen] = useState(true);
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
  useEffect(() => {
    if (!seen || off) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still && at.step === LAST) return;
    const next = (b: Beat): Beat => (still ? { ...b, step: LAST } : b.step === LAST ? { turn: b.turn + 1, step: 0 } : { ...b, step: b.step + 1 });
    const id = window.setTimeout(() => setAt(next), still ? 0 : AT[at.step + 1] - AT[at.step]);
    return () => window.clearTimeout(id);
  }, [at, seen, off]);
  return [at, () => setAt((b) => ({ turn: b.turn, step: 0 }))];
}
export const bigAt = (b: Beat) => {
  const n = Math.min(b.step, TALK + 2);
  return { said: Math.min(5, n), playing: n >= PLAY, came: n >= CAME, talk: n - TALK };
};
const smallAt = (b: Beat) => {
  const on = b.step >= SHOW;
  // Till it's this one's turn, it's as the last one was left.
  return { i: b.turn + (on ? 1 : 0), said: on ? Math.min(3, b.step - SHOW) : 3, came: !on || b.step >= SHOW_CAME, talk: !on || b.step >= SHOW_TALK };
};
/** The order they answer in. */
const TURNS: Who[] = ["dev", "maya", "you", "sam", "riley"];

export function Friend({ who, size }: { who: Who; size: number }) {
  const me = useContext(MeContext);
  if (who !== "you") return <Face face={FRIENDS[who].face} colour={FRIENDS[who].colour} size={size} />;
  return <span className="block rounded-[3px] outline-2 outline-white">{me ? <Face face={me.face} colour={me.colour} size={size} /> : <span className="block bg-white/20" style={{ width: size, height: size }} />}</span>;
}

type Drawn = Record<string, Record<string, string[]>>;
/** A side by its city's letters, as the front page draws it. */
export const City = ({ league, city, width }: { league: string; city: string; width: number }) => (
  <span aria-hidden className="block flex-none [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" style={{ width }} dangerouslySetInnerHTML={{ __html: (side as (l: string, k: string) => string)(league, city) }} />
);
const colourOf = (league: string, city: string) => (SIDES as unknown as Drawn)[league][city][1];
const GROUND = { nfl: "#24632f", nba: "#8a4a18", mlb: "#205c42", nhl: "#24617f" } as const;
const SPORT = { nfl: "football", nba: "basketball", mlb: "baseball", nhl: "hockey" } as const;
const BALL = { nfl: ["#7a3d17", 20], nba: ["#e07a2c", 14], mlb: ["#ffffff", 12], nhl: ["#0b0e15", 14] } as const;

const Bubble = ({ who, children, style }: { who: Who | "r"; children: string; style?: CSSProperties }) => (
  <span className="pl-pop flex items-center gap-1.5 rounded-[5px] bg-[#2b3447] py-1.5 pl-1.5 pr-2.5 text-white shadow-[0_8px_20px_rgba(0,0,0,.45)]" style={style}>
    {who === "r" ? <RedditMark size={22} on="#ff4500" /> : <Friend who={who} size={22} />}
    <b className="text-[14px] font-bold leading-[1.15]">{children}</b>
  </span>
);

/** The big one: a game, its question, everybody going to their side of it, and what came of it. `bare`: nobody in it, for a page where they stand outside it. */
function GamePhone({ act, beat, width, bare }: { act: Act; beat: Beat; width: number; bare: boolean }) {
  const { said, playing, came, talk } = bigAt(beat);
  const inner = width - 12;
  const face = Math.floor((inner / 2 - 14) / 3) - 3;
  const answered = TURNS.slice(0, said);
  const wait = face * 0.82 + 5;
  const seat = (w: Who, i: number) => {
    if (!answered.includes(w)) return { x: (inner - 5 * wait) / 2 + i * wait, y: 84, k: 0.82 };
    const mine = answered.filter((x) => act.says[x] === act.says[w]);
    return { x: (act.says[w] ? inner / 2 + 7 : 7) + mine.indexOf(w) * (face + 3), y: 40, k: 1 };
  };
  const line = act.talk[Math.max(0, Math.min(talk, 2))];
  const [ink, wide] = BALL[act.league];
  return (
    <div className="pl-phone relative" style={{ width }}>
      <div className="pl-glass">
        <div className="gl-fade" key={`${act.league}${act.pair}`}>
          <div className="flex h-[46px] items-center gap-1 px-2.5">
            <City league={act.league} city={act.pair[0]} width={50} />
            <City league={act.league} city={act.pair[1]} width={50} />
            <b className="ml-auto max-w-[86px] text-right text-[12px] font-bold leading-[1.15]">{act.when}</b>
          </div>
          {/* The field, and the play that settles it. */}
          <div className="relative h-[66px] overflow-hidden" style={{ background: GROUND[act.league] }}>
            <SurfaceLines of={SPORT[act.league]} strength={0.34} />
            <span className="pl-ball absolute left-[14px] top-[27px] block" style={{ transform: playing ? `translateX(${inner - 52}px)` : "none" }}>
              <span className={`block h-[13px] rounded-[50%] border-[1.5px] border-white shadow-[0_3px_6px_rgba(0,0,0,.5)] ${playing ? "pl-throw" : ""}`} style={{ background: ink, width: wide }} />
            </span>
            {came && <span className="pl-flash absolute inset-0 block bg-white" />}
          </div>
          <div className="relative grid h-[64px] grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden px-2.5 text-center">
            {came ? (
              <b key="came" className="type-title pl-slam block w-full leading-none">
                <Fit max={44}>{act.came}</Fit>
              </b>
            ) : (
              <b key="ask" className="type-caption text-balance text-[25px] leading-[.98]">{act.ask}</b>
            )}
          </div>
          <div className="relative" style={{ height: bare ? 44 : 126 }}>
            {act.answers.map((a, i) => {
              const won = came && act.right === i;
              return (
                <span key={a} className="absolute inset-y-0 block transition-opacity duration-300" style={{ left: i ? inner / 2 + 2 : 4, width: inner / 2 - 6, opacity: came && !won ? 0.38 : 1 }}>
                  <span className="absolute inset-0 block rounded-[4px]" style={{ background: won ? "#f3f6fb" : "rgba(255,255,255,.13)" }} />
                  <b className={`type-caption relative block pt-2.5 text-center leading-none ${a.length > 6 ? "text-[20px]" : "text-[24px]"} ${won ? "text-[#0b0e15]" : ""}`}>{a}</b>
                </span>
              );
            })}
            {!bare &&
              TURNS.map((w, i) => {
                const p = seat(w, i);
                const gone = answered.includes(w);
                const right = came && act.says[w] === act.right;
                return (
                  <span key={w} className="pl-go absolute left-0 top-0 block origin-top-left" style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${p.k})`, opacity: came && !right ? 0.5 : 1 }}>
                    <span key={gone ? (right ? "won" : "in") : "wait"} className={`block ${right ? "gl-cheer" : gone && !came ? "gl-hop" : ""}`} style={right ? { animationDelay: `${i * 60}ms` } : undefined}>
                      <span className="gl-think block" data-grey={!gone || undefined}>
                        <Friend who={w} size={face} />
                      </span>
                    </span>
                  </span>
                );
              })}
            {!bare && talk >= 0 && (
              <span key={talk} className="absolute inset-x-1.5 bottom-[3px] flex">
                <Bubble who={line[0]}>{line[1]}</Bubble>
              </span>
            )}
          </div>
          <div className="h-2" />
        </div>
      </div>
    </div>
  );
}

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
/** The small one: a show, and one call on it. */
function ShowPhone({ beat, width, high, bare }: { beat: Beat; width: number; /** Its picture. */ high: number; bare: boolean }) {
  const { i, said, came, talk } = smallAt(beat);
  const show = SHOWS[i % SHOWS.length];
  const answered = (Object.keys(show.says) as Who[]).slice(0, said);
  return (
    <div className="pl-phone pl-small relative" style={{ width }}>
      <div className="pl-glass">
        <div key={show.key} className="gl-fade">
          <ShowPicture show={show} height={high} name={26} />
          <div className="grid h-[52px] grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden px-2 text-center">
            {came ? (
              <b key="came" className="type-title pl-slam block w-full leading-none">
                <Fit max={34}>{show.came}</Fit>
              </b>
            ) : (
              <b key="ask" className="type-caption text-balance text-[20px] leading-[.98]">{show.ask}</b>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1 px-1">
            {show.answers.map((a, k) => {
              const won = came && show.right === k;
              return (
                <span key={a} className="relative block h-[66px] rounded-[4px] transition-opacity duration-300" style={{ background: won ? "#f3f6fb" : "rgba(255,255,255,.13)", opacity: came && !won ? 0.4 : 1 }}>
                  <b className={`type-caption block pt-1.5 text-center text-[19px] leading-none ${won ? "text-[#0b0e15]" : ""}`}>{a}</b>
                  <span className="mt-1.5 flex justify-center gap-1">
                    {answered
                      .filter((w) => show.says[w] === k)
                      .map((w) => (
                        <span key={w} className={won ? "gl-cheer block" : "pl-pop block"}>
                          <Friend who={w} size={28} />
                        </span>
                      ))}
                  </span>
                </span>
              );
            })}
          </div>
          {!bare && <div className="flex h-[48px] items-center px-1">{talk && <Bubble who={show.talk[0]}>{show.talk[1]}</Bubble>}</div>}
          <div className="h-1.5" />
        </div>
      </div>
    </div>
  );
}

/** Both, in the width of a phone: the game's in front. Whichever's resting is a shade down. */
export function TwoPhones({ act, beat, big, small, drop = 40, high = 136, bare = false }: { act: Act; beat: Beat; big: number; small: number; /** How far down the small one hangs. */ drop?: number; high?: number; bare?: boolean }) {
  const showing = beat.step >= SHOW;
  return (
    <div aria-hidden className="relative mx-auto flex w-max items-start">
      <div className="pl-rest relative z-10" style={{ filter: showing ? "brightness(.8)" : "none" }}>
        <GamePhone act={act} beat={beat} width={big} bare={bare} />
      </div>
      <div className="pl-rest -ml-3" style={{ marginTop: drop, filter: showing ? "none" : "brightness(.78)" }}>
        <ShowPhone beat={beat} width={small} high={high} bare={bare} />
      </div>
    </div>
  );
}
/** The two cities' colours, behind everything, meeting on the slant. */
export const ActGround = ({ act }: { act: Act }) => (
  <span key={`${act.league}${act.pair}`} aria-hidden className="gl-fade absolute inset-0 block">
    <Fields sides={act.pair.map((c) => ({ color: colourOf(act.league, c) }))} lit="both" />
  </span>
);
export const useBox = () => useRef<HTMLDivElement>(null);
