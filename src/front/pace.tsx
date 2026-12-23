"use client";

// Watch it when you like (docs/design-round/front-door-spec.md, 3): two friends an episode apart, each on their own side of the slant, and the
// same episode in front of both. Riley's is turned over; Sam's isn't, and says nothing. Send Sam on: Sam's face steps along the line, and it turns.
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { colourField } from "../new/sports/team-field";
import { Pic } from "./pic";
import { NEXT } from "./tribal";

const FRIENDS = [
  { id: "sam", name: "Sam", animal: "penguin", colour: "#a76bb0", guess: "Jason" },
  { id: "riley", name: "Riley", animal: "fox", colour: "#5089c9", guess: "Nate" },
] as const;
type Friend = (typeof FRIENDS)[number];
const LINE = [3, 4, 5, 6];

const Face = ({ f, size }: { f: Friend; size: number }) => <Pic src={`${f.animal}.svg`} className="block flex-none rounded-[3px]" style={{ background: f.colour, width: size, height: size }} />;

/** Episode 5 as this one has it: face down till they've watched it. What's on the other side isn't in the page until then. */
function Episode({ f, seen }: { f: Friend; seen: boolean }) {
  return (
    <span className="fd-card relative block" data-turned={seen || undefined}>
      <span className="fd-card-in absolute inset-0 block">
        <span className="fd-side absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[4px] p-3 outline-1 -outline-offset-1 outline-white/25" style={{ background: `linear-gradient(105deg, ${colourField(f.colour, "lit", true)} 0 49.8%, ${colourField(f.colour, "lit")} 50%)` }}>
          <span className="type-row font-bold">Episode</span>
          <b className="type-num fd-ep leading-[.75]">{NEXT.episode}</b>
          <span className="type-row font-bold">{seen ? "" : "Not watched yet"}</span>
        </span>
        {seen && (
          <span className="fd-side fd-side-back absolute inset-0 block overflow-hidden rounded-[4px]">
            <Pic src={`s49/${NEXT.out}.jpg`} className="absolute inset-0 size-full object-cover object-[50%_18%] brightness-[.62] grayscale" />
            <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_50%,rgba(6,8,12,.86))]" />
            <span className="type-caption absolute right-0 top-4 bg-live py-2 pl-3.5 pr-3 text-body text-live-foreground [clip-path:polygon(8px_0,100%_0,100%_100%,0_100%)]">Voted out</span>
            <b className="type-caption gl-34 absolute bottom-3 left-3 leading-none text-white">{NEXT.name}</b>
          </span>
        )}
      </span>
    </span>
  );
}

export function Pace() {
  const [there, setThere] = useState(false);
  const at = (id: string) => (id === "riley" || there ? NEXT.episode : NEXT.episode - 1);
  return (
    <section data-pace={there ? "level" : "apart"} className="fd-part fd-pace relative overflow-hidden bg-[#0b0e15] pt-12">
      <div className="fd-half fd-half-right">
        <div className="fd-say px-4">
          <h2 className="type-title fd-h2">Watch it when you like</h2>
          <p className="mt-3 min-h-[70px] max-w-[34ch] type-body text-white/85">{there ? "Now they both have. Sam had it right all along, and got to find out." : "Riley’s seen Episode 5. Sam hasn’t, and nobody has to keep quiet: Sam isn’t told a thing."}</p>
        </div>
        <div className="fd-thing mt-5">
          {/* Where each of them is. */}
          <div className="relative h-[104px]" role="img" aria-label={there ? "Sam and Riley have both seen Episode 5" : "Riley has seen Episode 5, Sam Episode 4"}>
            <i aria-hidden className="absolute inset-x-0 bottom-[27px] h-[3px] bg-white/25" />
            {LINE.map((n, i) => (
              <span key={n} className="absolute bottom-0 flex w-16 -translate-x-1/2 flex-col items-center gap-1.5" style={{ left: `${8 + (i * 84) / (LINE.length - 1)}%` }}>
                <i aria-hidden className="size-[10px] rounded-full bg-white" />
                <span className="type-row font-bold text-white">Ep {n}</span>
              </span>
            ))}
            {FRIENDS.map((f, i) => (
              <span key={f.id} className="absolute inset-x-0 bottom-[42px] transition-transform duration-700 ease-[cubic-bezier(.3,0,.2,1)] motion-reduce:transition-none" style={{ transform: `translateX(${8 + (LINE.indexOf(at(f.id)) * 84) / (LINE.length - 1)}%)` }}>
                <span className="block w-14 transition-transform duration-700 motion-reduce:transition-none" style={{ transform: `translateX(calc(-50% + ${there ? (i ? 31 : -31) : 0}px))` }}>
                  <Face f={f} size={56} />
                </span>
              </span>
            ))}
          </div>
          <div className="fd-sides relative isolate mt-6 grid grid-cols-2">
            {FRIENDS.map((f, i) => {
              const seen = at(f.id) >= NEXT.episode;
              const right = f.guess === NEXT.name;
              return (
                <div key={f.id} data-phone={f.id} data-seen={seen || undefined} className={`relative py-5 ${i ? "pl-5 pr-4" : "pl-4 pr-5"}`}>
                  <span aria-hidden className={`absolute inset-y-0 -z-10 block ${i ? "-left-[22px] right-0 [clip-path:polygon(44px_0,100%_0,100%_100%,0_100%)]" : "-right-[22px] left-0"}`} style={{ background: `linear-gradient(180deg, ${colourField(f.colour, "rest", !i)}, color-mix(in oklab, ${colourField(f.colour, "rest", !i)} 55%, #0b0e15))` }} />
                  <div className="fd-side-in">
                    <p>
                      <b className="type-caption gl-34 block leading-none">{f.name}</b>
                      <span className="mt-1 block type-row text-white/85">
                        Guessed <b className="text-white">{f.guess}</b>
                      </span>
                    </p>
                    <div className="mt-3">
                      <Episode f={f} seen={seen} />
                    </div>
                    <p className="mt-3 min-h-[34px]">
                      {seen ? <b className={`type-title fd-door gl-in block ${right ? "text-good" : "text-white/85"}`}>{right ? "Got it" : "Missed it"}</b> : <span className="block type-row font-semibold text-white">Nothing here tells Sam</span>}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="fd-on px-4 pb-10 pt-4">
            {there ? (
              <button type="button" data-again onClick={() => setThere(false)} className="nd-press flex h-[58px] items-center gap-2 text-row font-bold text-white/85 focus-visible:outline-2 focus-visible:outline-white">
                <RotateCcw className="size-4" aria-hidden />
                Put Sam back a week
              </button>
            ) : (
              <button type="button" data-catch-up onClick={() => setThere(true)} className="nd-press h-[58px] w-full rounded-[3px] bg-white type-button text-[#121018] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                Let Sam watch Episode 5
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
