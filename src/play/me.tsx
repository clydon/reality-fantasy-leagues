"use client";

// You, in one row (docs/design-round/guests-shape.md, "The door"): your animal, and your name beside it, both remembered on this phone. A tap on
// the animal opens all of them, and the colours; the name is a field, and it's fine left empty.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { ANIMALS } from "../lib/faces";
import { PALETTE } from "../lib/people";
import { animalSrc } from "./base";
import type { Me } from "./keep";
import { Sheet } from "./parts";

const plain = (animal: string) => animal.replace("-", " ");
/** Who you are with no name typed: "Quick Owl". */
export const quick = (animal: string) => `Quick ${plain(animal).replace(/(^| )./g, (x) => x.toUpperCase())}`;
export const calledOf = (me: Me | null) => me?.name.trim() || quick(me?.animal ?? "owl");
/** Someone new: any of them. */
export const anyone = (): Me => ({ animal: ANIMALS[Math.floor(Math.random() * ANIMALS.length)], colour: PALETTE[Math.floor(Math.random() * PALETTE.length)].hex, name: "" });

const RING = "outline-[2.5px] outline-offset-2 outline-white";

export function MeRow({ me, onMe, bad = false }: { /** The name won't do. */ bad?: boolean; /** Null until the phone's said. */ me: Me | null; onMe: (me: Me) => void }) {
  const [open, setOpen] = useState(false);
  const face = (animal: string, cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- a drawing the page ships
    <img src={animalSrc(animal)} alt="" draggable={false} className={`rounded-[3px] ${cls}`} style={{ background: me?.colour }} />
  );
  return (
    <div className="flex items-stretch gap-2">
      <button type="button" data-me={me?.animal ?? ""} onClick={() => setOpen(true)} disabled={!me} aria-label={me ? `You're the ${plain(me.animal)}. Pick another` : "Your animal"} className="nd-press relative size-[60px] flex-none rounded-[3px] bg-[rgba(30,37,54,.86)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
        {me && face(me.animal, "size-[60px] gl-fade")}
        <span className="absolute -bottom-1 -right-1 grid size-[22px] place-items-center rounded-full bg-[#06080c] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.7)]">
          <ChevronDown className="size-4" strokeWidth={2.75} aria-hidden />
        </span>
      </button>
      <label className={`flex h-[60px] min-w-0 flex-1 flex-col justify-center rounded-[3px] bg-[rgba(6,8,12,.62)] px-3.5 outline-1 -outline-offset-1 focus-within:outline-2 focus-within:outline-white ${bad ? "outline-live" : "outline-white/50"}`}>
        <span className={`text-detail ${bad ? "font-bold" : "text-white/80"}`}>{bad ? "Try another name" : "Your name"}</span>
        <input data-name aria-invalid={bad || undefined} value={me?.name ?? ""} placeholder={me ? quick(me.animal) : ""} onChange={(e) => me && onMe({ ...me, name: e.target.value })} maxLength={15} autoComplete="given-name" enterKeyHint="go" spellCheck={false} className="w-full bg-transparent font-bold text-white outline-none placeholder:text-white/65" style={{ fontSize: 21 }} />
      </label>
      <Sheet open={open} onClose={() => setOpen(false)} title="Pick an animal">
        {me && (
          <div data-animals>
            <div role="radiogroup" aria-label="Colour" className="mb-3 flex gap-2 pt-1">
              {PALETTE.map((c) => (
                <button key={c.hex} type="button" role="radio" aria-checked={me.colour === c.hex} aria-label={c.name} onClick={() => onMe({ ...me, colour: c.hex })} className={`nd-press h-11 min-w-0 flex-1 rounded-[3px] focus-visible:outline-2 focus-visible:outline-white ${me.colour === c.hex ? RING : ""}`} style={{ background: c.hex }} />
              ))}
            </div>
            <div className="grid grid-cols-5 gap-2.5 pb-1 pt-1">
              {ANIMALS.map((a) => (
                <button
                  key={a}
                  type="button"
                  data-animal={a}
                  aria-label={plain(a)}
                  aria-pressed={me.animal === a}
                  onClick={() => {
                    onMe({ ...me, animal: a });
                    setOpen(false);
                  }}
                  className={`nd-press block rounded-[3px] focus-visible:outline-2 focus-visible:outline-white ${me.animal === a ? RING : ""}`}
                >
                  {face(a, "block aspect-square w-full")}
                </button>
              ))}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
