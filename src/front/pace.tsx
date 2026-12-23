"use client";

// Watch it when you like (docs/design-round/front-door-spec.md, 3): two friends a night apart, and the same moment on both their phones. One of
// them has seen who went; the other hasn't, and isn't told. Send the one behind on, and it opens there too.
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { BASE } from "../play/base";
import { NEXT, NIGHT } from "./tribal";

const FRIENDS = [
  { id: "sam", name: "Sam", animal: "penguin", colour: "#a76bb0", said: "Sam’s guess: Jason" },
  { id: "riley", name: "Riley", animal: "fox", colour: "#5089c9", said: "Riley’s guess: Nate" },
] as const;
const LINE = [3, 4, 5, 6];

// eslint-disable-next-line @next/next/no-img-element -- a drawing the page ships
const Face = ({ f, size }: { f: (typeof FRIENDS)[number]; size: number }) => <img loading="lazy" src={`${BASE}a/${f.animal}.svg`} alt="" width={size} height={size} className="block flex-none rounded-[3px]" style={{ background: f.colour, width: size, height: size }} />;

export function Pace() {
  const [there, setThere] = useState(false);
  const at = (id: string) => (id === "riley" || there ? NEXT.episode : NEXT.episode - 1);
  return (
    <section data-pace={there ? "level" : "apart"} className="fd-part bg-[#0b0e15] px-4 pb-12 pt-12">
      <div className="fd-two fd-wide">
        <div className="fd-say">
          <h2 className="type-title fd-h2">Watch it when you like</h2>
          <p className="mt-3 min-h-[47px] type-body text-white/80">{there ? "Now they both have, and Sam had it right all along." : "Riley’s seen Episode 5. Sam hasn’t yet, and nothing here tells Sam what happened."}</p>
        </div>
        <div className="fd-thing mt-6">
          {/* Where each of them is. */}
          <div className="relative mx-2 h-[84px]" role="img" aria-label={there ? "Sam and Riley have both seen Episode 5" : "Riley has seen Episode 5, Sam Episode 4"}>
            <i aria-hidden className="absolute inset-x-0 bottom-[26px] h-[2px] bg-white/25" />
            {LINE.map((n, i) => (
              <span key={n} className="absolute bottom-0 flex w-16 -translate-x-1/2 flex-col items-center gap-1.5" style={{ left: `${8 + (i * 84) / (LINE.length - 1)}%` }}>
                <i aria-hidden className="size-[8px] rounded-full bg-white/70" />
                <span className="type-small font-semibold text-white/75">Ep {n}</span>
              </span>
            ))}
            {FRIENDS.map((f, i) => (
              <span key={f.id} className="absolute inset-x-0 bottom-[36px] transition-transform duration-700 ease-[cubic-bezier(.3,0,.2,1)] motion-reduce:transition-none" style={{ transform: `translateX(${8 + (LINE.indexOf(at(f.id)) * 84) / (LINE.length - 1)}%)` }}>
                <span className="block w-9 transition-transform duration-700 motion-reduce:transition-none" style={{ transform: `translateX(calc(-50% + ${there ? (i ? 20 : -20) : 0}px))` }}>
                  <Face f={f} size={36} />
                </span>
              </span>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-1.5">
            {FRIENDS.map((f) => {
              const seen = at(f.id) >= NEXT.episode;
              const right = f.id === "sam";
              return (
                <div key={f.id} data-phone={f.id} data-seen={seen || undefined} className="overflow-hidden rounded-[4px] bg-[#131824]">
                  <p className="flex h-11 items-center gap-2 px-2.5 type-row">
                    <Face f={f} size={24} />
                    {f.name}’s phone
                  </p>
                  <span className="relative block aspect-[5/6]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a file of the page's own */}
                    <img loading="lazy" src={`${BASE}a/s49/${NEXT.out}.jpg`} alt="" className={`absolute inset-0 size-full object-cover transition-[filter] duration-700 ${seen ? "brightness-[.6] grayscale" : ""}`} />
                    <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_50%,rgba(6,8,12,.86))]" />
                    {seen && <span className="gl-in type-caption absolute right-0 top-3 bg-live py-1.5 pl-3 pr-2 text-body-small text-live-foreground [clip-path:polygon(7px_0,100%_0,100%_100%,0_100%)]">Voted out</span>}
                    <b className="type-caption gl-22 absolute bottom-3 left-2.5 text-white">{NEXT.name}</b>
                    <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: NIGHT.colour }} />
                  </span>
                  <p className="min-h-[62px] px-2.5 pb-3 pt-2.5 type-sub">
                    <b className="block font-bold">{f.said}</b>
                    <span className={seen && right ? "type-row text-good" : "text-white/70"}>{seen ? (right ? "Right" : "Wrong") : "Hidden till Sam’s watched"}</span>
                  </p>
                </div>
              );
            })}
          </div>
          <div className="mt-2.5">
            {there ? (
              <button type="button" data-again onClick={() => setThere(false)} className="nd-press flex h-[54px] items-center gap-2 text-row font-bold text-white/85 focus-visible:outline-2 focus-visible:outline-white">
                <RotateCcw className="size-4" aria-hidden />
                Put Sam back a week
              </button>
            ) : (
              <button type="button" data-catch-up onClick={() => setThere(true)} className="nd-press h-[54px] w-full rounded-[3px] bg-white/[.16] type-button outline-1 -outline-offset-1 outline-white/40 focus-visible:outline-2 focus-visible:outline-white">
                Let Sam catch up
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
