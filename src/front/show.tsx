"use client";

// The same thing on a show (docs/design-round/front-door-spec.md, 2): who goes home? A torch on a beach at night, three faces the width of the
// page, a tap, the votes read, and one of them goes grey as the torch goes out. Real votes of a season that's over a year old; it says which.
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { YOU } from "../play/alone";
import type { Me } from "../play/keep";
import { Pet } from "../play/pet";
import { Pic } from "./pic";
import { taken } from "./taps";
import { countsAt, GOT, NIGHT, VOTES } from "./tribal";

const FIRST_MS = 700;
const VOTE_MS = 420;
/** The faces are cut on the house's slant, where they meet. */
const CUT = ["polygon(0 0,100% 0,calc(100% - 18px) 100%,0 100%)", "polygon(18px 0,100% 0,calc(100% - 18px) 100%,0 100%)", "polygon(18px 0,100% 0,100% 100%,0 100%)"];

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
    <section data-show={done ? (right ? "won" : "lost") : mine ? "reading" : "ask"} className="fd-part fd-show relative isolate overflow-hidden pb-9 pt-12">
      <div aria-hidden className="fd-beach absolute inset-x-0 top-0 -z-10">
        <Pic src="night-island.webp" className={`size-full object-cover transition-[filter] duration-1000 ${done ? "brightness-[.45] saturate-[.5]" : "brightness-[1.35]"}`} />
        <span className="absolute inset-0 bg-[linear-gradient(180deg,#06080c,transparent_22%,transparent_58%,#06080c)]" />
      </div>
      <div className="fd-half fd-half-left">
        <div className="fd-say px-4">
          <h2 className="type-title fd-h2">Or guess who goes home</h2>
          <p className="mt-3 max-w-[30ch] type-body font-semibold text-white/90 [text-shadow:0_1px_8px_rgba(6,8,12,.9)]">
            {NIGHT.show}, from {NIGHT.year}, Episode {NIGHT.episode}. Three people got votes at Tribal Council.
          </p>
        </div>
        <div className="fd-thing mt-6">
          <ul className="fd-faces flex">
            {GOT.map((g, i) => {
              const gone = done && g.id === NIGHT.out;
              const on = mine === g.id;
              return (
                <li key={g.id} className={`relative min-w-0 flex-1 ${i ? "-ml-[15px]" : ""}`}>
                  <button
                    type="button"
                    data-vote={g.id}
                    aria-pressed={on}
                    disabled={!!mine}
                    onClick={() => pick(g.id)}
                    aria-label={mine ? `${g.name}, ${counts[g.id]} votes${gone ? ", voted out" : ""}` : `${g.name} goes home`}
                    className="nd-press group relative block size-full overflow-hidden text-left focus-visible:outline-none"
                    style={{ clipPath: CUT[i] }}
                  >
                    <Pic src={`s49/${g.id}.jpg`} className={`absolute inset-0 size-full object-cover object-[50%_18%] transition-[filter] duration-700 ease-[cubic-bezier(.16,1,.3,1)] ${gone ? "brightness-[.5] grayscale" : done ? "brightness-[.85]" : ""}`} />
                    <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_48%,rgba(6,8,12,.9))] group-focus-visible:[box-shadow:inset_0_0_0_4px_#fff]" />
                    {/* Their tribe's colour, along the foot; yours, white along the top. */}
                    <i aria-hidden className="absolute inset-x-0 bottom-0 h-1" style={{ background: NIGHT.colour }} />
                    {on && <i aria-hidden className={`absolute inset-x-0 top-0 h-1 ${done && right ? "bg-good" : "bg-white"}`} />}
                    {on && (
                      <span className={`gl-land absolute top-3 flex items-center gap-1.5 ${i ? "left-6" : "left-3"}`}>
                        <span className="block rounded-[3px] outline-2 outline-white">
                          <Pet id={YOU} size={34} />
                        </span>
                        <b className="type-row font-extrabold [text-shadow:0_1px_6px_rgba(0,0,0,.8)]">You</b>
                      </span>
                    )}
                    {mine && read > 0 && (
                      <b key={counts[g.id]} className="type-num fd-count gl-roll absolute inset-x-0 bottom-11 text-center leading-[.8] text-white">
                        {counts[g.id]}
                      </b>
                    )}
                    <b className="type-caption fd-name absolute inset-x-2 bottom-3.5 text-center leading-none text-white">{g.name}</b>
                    {gone && <span className="gl-in type-caption absolute right-0 top-[58px] bg-live py-2 pl-3.5 pr-4 text-body text-live-foreground [clip-path:polygon(8px_0,100%_0,100%_100%,0_100%)]">Voted out</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div role="status" className="fd-told px-4 pt-5">
            {done ? (
              <div className="gl-in">
                <b className="type-title fd-came block">{right ? "You called it" : `It was ${out.name}`}</b>
                <span className="mt-2 block type-body text-white/85">{out.name} went, 4 votes to 2 to 1.</span>
              </div>
            ) : (
              <>
                <b className="type-title fd-ask block">{mine ? "Reading the votes" : "Who goes home?"}</b>
                <span className="mt-2 block type-body text-white/85">{mine ? "" : "Tap a face."}</span>
              </>
            )}
          </div>
          <p className="px-4">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- this page is a file of its own: every way off it is a whole load */}
            <a href="/start/1" data-season className="nd-press mt-3 flex h-[54px] items-center justify-between gap-3 rounded-[3px] bg-white/[.16] px-4 type-button outline-1 -outline-offset-1 outline-white/40 focus-visible:outline-2 focus-visible:outline-white">
              Do this every week, with your friends
              <ChevronRight className="size-5 flex-none" strokeWidth={2.5} aria-hidden />
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
