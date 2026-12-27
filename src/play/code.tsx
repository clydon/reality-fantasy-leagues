"use client";

// The door's first question: four letters (docs/design-round/guests-shape.md, "The door"; the user, 2026-12-22: "think of it like a jackbox.tv
// invite"). Capitals by themselves, a pasted address down to its last four, an O is a Q. The fourth letter finds the room, and says whose it is
// under the boxes before anything's tapped; nothing under it ever moves. The boxes are one field, drawn as four.
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { isOurs } from "../lib/letters";
import { Fit } from "./parts";
import { Face } from "./pet";
import { faceOf, look, tidy, type Look } from "./room/link";

export type Finding = { code: string; look: Look | null };
/** What the letters so far have found. Asked once they're four, never while they're being typed. */
export function useCode(base: string): { code: string; setCode: (x: string) => void; /** The room they were in, put there if it's still going and nobody's typing; not a word if it isn't. */ back: (was: string) => void; look: Look | null; again: () => void } {
  const [code, setCode] = useState("");
  const [found, setFound] = useState<Finding | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (code.length !== 4) return;
    // A friend's own watch along has four letters too (lib/letters.ts), and no party ever has those: they're the app's page, at the same address.
    if (isOurs(code)) return void window.location.assign(`/${code}`);
    let on = true;
    void look(base, code).then((l) => on && setFound({ code, look: l }));
    return () => {
      on = false;
    };
  }, [base, code, tries]);
  // No signal: looked for again once there is one, as it says.
  const lost = found?.code === code && !!found.look && "why" in found.look && found.look.why === "signal";
  useEffect(() => {
    if (!lost) return;
    const again = () => setTries((n) => n + 1);
    addEventListener("online", again);
    return () => removeEventListener("online", again);
  }, [lost]);
  const back = (was: string) => void look(base, was).then((l) => "found" in l && setCode((c) => c || was));
  return { code, setCode: (x) => setCode(tidy(x)), back, look: found?.code === code ? found.look : null, again: () => (setFound(null), setTries((n) => n + 1)) };
}

const WHY = {
  none: ["Nobody has those letters", "Check them with whoever sent them"],
  wait: ["That’s a few wrong ones", "Try again in a minute"],
  "full-day": ["We’re full for today", "You can still play on your own, below"],
  signal: ["No signal", "It looks again when it’s back"],
} as const;
const ordinal = (n: number) => `${n} here`;

export function CodeBox({ code, onCode, look: l, focus = true }: { code: string; onCode: (x: string) => void; look: Look | null; focus?: boolean }) {
  const [on, setOn] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const found = l && "found" in l ? l.found : null;
  const why = l && "why" in l ? WHY[l.why] : null;
  const g = found?.game;
  const game = g?.teams.map((t) => t[0]).join(" at ");
  return (
    <>
      <label className="block">
        <h2 className="type-title">
          <Fit max={64}>Enter the code</Fit>
        </h2>
        <span className="relative mt-3 grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((i) => {
            const next = on && i === Math.min(3, code.length);
            return (
              <span key={i} aria-hidden className={`gl-cell grid place-items-center rounded-[3px] bg-[rgba(30,37,54,.86)] ${why && l && "why" in l && l.why === "none" ? "shadow-[inset_0_0_0_2.5px_var(--live)]" : next || found ? "shadow-[inset_0_0_0_2.5px_#fff]" : "shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.45)]"}`}>
                {code[i] && (
                  <b key={code[i]} className="type-score gl-54 gl-roll leading-none">
                    {code[i]}
                  </b>
                )}
              </span>
            );
          })}
          <input ref={box} data-code-box value={code} onChange={(e) => onCode(e.target.value)} onFocus={() => setOn(true)} onBlur={() => setOn(false)} autoFocus={focus && !code} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-label="The code, four letters" className="absolute inset-0 size-full cursor-text opacity-0" style={{ fontSize: 24 }} />
        </span>
      </label>
      {/* What it found, said here at once; its place is kept, so nothing under it moves. */}
      <div role="status" className="flex h-[66px] items-center gap-3" data-found={found?.code ?? (l && "why" in l ? l.why : "")}>
        {found ? (
          <span className="gl-in flex min-w-0 items-center gap-3">
            <Face face={faceOf(found.host)} colour={found.host.colour} size={40} />
            <span className="min-w-0 leading-tight">
              <b className="block truncate text-body font-bold">With {found.host.name}</b>
              <span className="block truncate text-body text-white/90">
                {found.door === "no" ? `${found.host.name} isn’t letting new people in` : `${game}, ${found.full ? `full with ${found.here}` : ordinal(found.here)}`}
              </span>
            </span>
          </span>
        ) : why ? (
          <>
            <span className="gl-in min-w-0 flex-1 leading-tight">
              <b className="block text-body font-bold">{why[0]}</b>
              <span className="text-body text-white/85">{why[1]}</span>
            </span>
            <button
              type="button"
              aria-label="Clear the code"
              onClick={() => {
                onCode("");
                box.current?.focus();
              }}
              className="nd-press grid size-11 flex-none place-items-center rounded-full bg-white/[.14] focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="size-5" aria-hidden />
            </button>
          </>
        ) : (
          <span className="text-body text-white/85">{code.length === 4 ? "Looking" : "Four letters, from the friend who started it"}</span>
        )}
      </div>
    </>
  );
}
