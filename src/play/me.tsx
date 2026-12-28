"use client";

// You, in one row (docs/design-round/guests-shape.md, "The door"): your face, and your name beside it, both remembered on this phone. A tap on
// the face opens the page that makes it; the name is a field, and it's fine left empty.
import { useState } from "react";
import { Pencil } from "lucide-react";
import { dealtFace } from "../lib/faces";
import { colourName, PALETTE } from "../lib/people";
import { FacePage } from "./face-page";
import type { Me } from "./keep";
import { Face } from "./pet";

/** Who you are with no name typed: "Quick Rose", by your color. */
export const quick = (colour: string | undefined) => `Quick ${colourName(colour)}`;
export const calledOf = (me: Me | null) => me?.name.trim() || quick(me?.colour);
/** Someone new: a face that's nobody's guess at them, on any color. */
export const anyone = (): Me => ({ face: dealtFace(String(Math.random())), colour: PALETTE[Math.floor(Math.random() * PALETTE.length)].hex, name: "" });

export function MeRow({ me, onMe, bad = false, early }: { /** What's been typed while who they are is still on its way, and keeping it: nobody's first letters are lost. */ early?: [name: string, keep: (name: string) => void]; /** The name won't do. */ bad?: boolean; /** Null until the phone's said. */ me: Me | null; onMe: (me: Me) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-stretch gap-2">
      <button type="button" data-me={me?.face ?? ""} onClick={() => setOpen(true)} disabled={!me} aria-label="Change your face" className="nd-press relative size-[60px] flex-none rounded-[3px] bg-[rgba(30,37,54,.86)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
        {me && <span className="gl-fade block"><Face face={me.face} colour={me.colour} size={60} /></span>}
        <span className="absolute -bottom-1 -right-1 grid size-[22px] place-items-center rounded-full bg-[#06080c] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.7)]">
          <Pencil className="size-3" strokeWidth={2.75} aria-hidden />
        </span>
      </button>
      <label className={`flex h-[60px] min-w-0 flex-1 flex-col justify-center rounded-[3px] bg-[rgba(6,8,12,.62)] px-3.5 outline-1 -outline-offset-1 focus-within:outline-2 focus-within:outline-white ${bad ? "outline-live" : "outline-white/50"}`}>
        <span className={`text-detail ${bad ? "font-bold" : "text-white/80"}`}>{bad ? "Try another name" : "Your name"}</span>
        <input data-name aria-invalid={bad || undefined} value={me?.name ?? early?.[0] ?? ""} placeholder={me ? quick(me.colour) : ""} onChange={(e) => (me ? onMe({ ...me, name: e.target.value }) : early?.[1](e.target.value))} maxLength={15} autoComplete="given-name" enterKeyHint="go" spellCheck={false} className="w-full bg-transparent font-bold text-white outline-none placeholder:text-white/65" style={{ fontSize: 21 }} />
      </label>
      {open && me && <FacePage me={me} onMe={onMe} onClose={() => setOpen(false)} />}
    </div>
  );
}
