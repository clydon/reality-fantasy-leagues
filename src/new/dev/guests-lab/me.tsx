"use client";

// You, in one row (docs/design-round/guests-shape.md, "The door"): your animal, and your name beside it. A tap on the animal opens all of them,
// and the colours; the name is a field. The door and the page a code opens have the same row. Local development only.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { ANIMALS } from "@/lib/faces";
import { PALETTE } from "@/lib/people";
import { faceUri } from "../../ui/face-art";
import { Sheet } from "../../ui/sheet";
import { wear } from "./night";

export interface Look {
  animal: string;
  colour: string;
}
/** As they were last time. */
export const LAST: Look = { animal: "owl", colour: PALETTE[4].hex };
/** Who you are with no name typed. */
export const quick = (l: Look) => `Quick ${l.animal.replace(/(^|-)./g, (x) => x.replace("-", " ").toUpperCase())}`;

export function Me({ look, name, onLook, onName, bad = false, open: first = false }: { look: Look; name: string; /** Without one, the animal's your account's own. */ onLook?: (l: Look) => void; onName: (n: string) => void; bad?: boolean; open?: boolean }) {
  const [open, setOpen] = useState(first);
  wear(look);
  const face = (l: Look, cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships
    <img src={faceUri(l.animal)} alt="" draggable={false} className={`rounded-[3px] ${cls}`} style={{ background: l.colour }} />
  );
  return (
    <div className="flex items-stretch gap-2">
      <button type="button" data-me={look.animal} onClick={() => setOpen(true)} disabled={!onLook} aria-label={`You're the ${look.animal}. Pick another`} className="nd-press relative flex-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
        {face(look, "size-[60px]")}
        {onLook && (
          <span className="absolute -bottom-1 -right-1 grid size-[22px] place-items-center rounded-full bg-[#06080c] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.7)]">
            <ChevronDown className="size-4" strokeWidth={2.75} aria-hidden />
          </span>
        )}
      </button>
      <label className={`flex h-[60px] min-w-0 flex-1 flex-col justify-center rounded-[3px] bg-[rgba(6,8,12,.62)] px-3.5 outline-1 -outline-offset-1 focus-within:outline-2 focus-within:outline-white ${bad ? "outline-live" : "outline-white/50"}`}>
        <span role={bad ? "alert" : undefined} className={`text-detail ${bad ? "font-bold" : "text-white/80"}`}>
          {bad ? "Try another name" : "Your name"}
        </span>
        <input value={name} placeholder={quick(look)} aria-invalid={bad || undefined} onChange={(e) => onName(e.target.value)} maxLength={15} autoComplete="given-name" enterKeyHint="go" spellCheck={false} className="w-full bg-transparent font-bold text-white outline-none placeholder:text-white/65" style={{ fontSize: 21 }} />
      </label>
      <Sheet open={open} onOpenChange={setOpen} title="Pick an animal">
        <div data-animals>
          <div role="radiogroup" aria-label="Colour" className="mb-3 flex gap-2">
            {PALETTE.map((c) => (
              <button key={c.hex} type="button" role="radio" aria-checked={look.colour === c.hex} aria-label={c.name} onClick={() => onLook?.({ ...look, colour: c.hex })} className={`nd-press h-11 min-w-0 flex-1 rounded-[3px] ${look.colour === c.hex ? "outline-[2.5px] outline-offset-2 outline-white" : ""}`} style={{ background: c.hex }} />
            ))}
          </div>
          <div className="grid grid-cols-5 gap-2.5 pb-1 pt-1">
            {ANIMALS.map((a) => (
              <button
                key={a}
                type="button"
                data-animal={a}
                aria-label={a.replace("-", " ")}
                aria-pressed={look.animal === a}
                onClick={() => {
                  onLook?.({ ...look, animal: a });
                  setOpen(false);
                }}
                className={`nd-press block rounded-[3px] ${look.animal === a ? "outline-[2.5px] outline-offset-2 outline-white" : ""}`}
              >
                {face({ ...look, animal: a }, "block aspect-square w-full")}
              </button>
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  );
}
