"use client";

// The same thing on a show (docs/design-round/front-door-spec.md, 2): who goes home? Three faces, a tap, the votes read, and one of them goes
// grey. Real votes of a season that's over a year old; it says which.
import { useCallback, useEffect, useRef, useState } from "react";
import { YOU } from "../play/alone";
import { BASE } from "../play/base";
import type { Me } from "../play/keep";
import { Pet } from "../play/pet";
import { taken } from "./taps";
import { countsAt, GOT, NIGHT, VOTES } from "./tribal";

const FIRST_MS = 700;
const VOTE_MS = 420;

export function Show({ me }: { me: Me | null }) {
  const [mine, setMine] = useState<string | null>(null);
  const [read, setRead] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const done = read === VOTES;
  const pick = useCallback((id: string) => {
    setMine((was) => was ?? id);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setRead(VOTES);
    const next = (n: number) => {
      setRead(n);
      if (n < VOTES) timer.current = window.setTimeout(() => next(n + 1), n === VOTES - 1 ? VOTE_MS * 2 : VOTE_MS);
    };
    timer.current = window.setTimeout(() => next(1), FIRST_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const early = me && taken("vote");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a tap from before the page's code came
    if (early) pick(early);
  }, [me, pick]);
  const counts = countsAt(read);
  const out = GOT.find((g) => g.id === NIGHT.out)!;
  const right = mine === NIGHT.out;
  return (
    <section data-show={done ? (right ? "won" : "lost") : mine ? "reading" : "ask"} className="fd-part px-4 pb-10 pt-12">
      <div className="fd-two fd-turn fd-wide">
      <div className="fd-say">
        <h2 className="type-title fd-h2">Or guess who goes home</h2>
        <p className="mt-3 type-body text-white/80">
          {NIGHT.show}, from {NIGHT.year}, Episode {NIGHT.episode}. Three people got votes at Tribal Council.
        </p>
      </div>
      <div className="fd-thing mt-5">
        <p className="type-head mb-2.5">{mine ? "Who goes home?" : "Who goes home? Tap a face."}</p>
        <ul className="flex gap-[3px]">
          {GOT.map((g) => {
            const gone = done && g.id === NIGHT.out;
            const on = mine === g.id;
            return (
              <li key={g.id} className="min-w-0 flex-1">
                <button
                  type="button"
                  data-vote={g.id}
                  aria-pressed={on}
                  disabled={!!mine}
                  onClick={() => pick(g.id)}
                  aria-label={mine ? `${g.name}, ${counts[g.id]} votes${gone ? ", voted out" : ""}` : `${g.name} goes home`}
                  className="nd-press group relative block aspect-[3/4] w-full overflow-hidden rounded-[3px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a file of the page's own */}
                  <img loading="lazy" src={`${BASE}a/s49/${g.id}.jpg`} alt="" width={300} height={400} className={`absolute inset-0 size-full object-cover transition-[filter,transform] duration-700 ease-[cubic-bezier(.16,1,.3,1)] ${gone ? "brightness-[.55] grayscale" : done ? "brightness-[.8]" : ""}`} />
                  <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_46%,rgba(6,8,12,.86))]" />
                  {on && <i aria-hidden className={`absolute inset-x-0 top-0 h-[3px] ${done && right ? "bg-good" : "bg-white"}`} />}
                  {on && (
                    <span className="gl-land absolute left-2 top-2.5 flex items-center gap-1.5">
                      <span className="block rounded-[3px] outline-2 outline-white">
                        <Pet id={YOU} size={30} />
                      </span>
                      <b className="type-row font-extrabold [text-shadow:0_1px_6px_rgba(0,0,0,.8)]">You</b>
                    </span>
                  )}
                  <span className="absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-1">
                    <b className="type-caption gl-22 leading-none text-white">{g.name}</b>
                    {mine && read > 0 && (
                      <b key={counts[g.id]} className="type-num gl-44 gl-roll leading-[.8] text-white">
                        {counts[g.id]}
                      </b>
                    )}
                  </span>
                  {gone && <span className="gl-in type-caption absolute right-0 top-[52px] bg-live py-1.5 pl-3 pr-2 text-body-small text-live-foreground [clip-path:polygon(7px_0,100%_0,100%_100%,0_100%)]">Voted out</span>}
                </button>
                {/* Their tribe's colour, along the foot. */}
                <i aria-hidden className="block h-[3px]" style={{ background: NIGHT.colour }} />
              </li>
            );
          })}
        </ul>
        <p role="status" className="mt-3 min-h-[24px] type-body font-semibold">
          {done ? (right ? `You called it. ${out.name} went, 4 votes to 2 to 1.` : `It was ${out.name}: 4 votes to 2 to 1.`) : mine ? "Reading the votes." : ""}
        </p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- this page is a file of its own: every way off it is a whole load */}
        <a href="/start/1" data-season className="nd-press mt-1 inline-flex min-h-11 items-center type-row underline decoration-white/50 underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">
          Do this every week, with your friends
        </a>
      </div>
      </div>
    </section>
  );
}
