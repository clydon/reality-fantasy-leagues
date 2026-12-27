"use client";

// The door's four letters (docs/design-round/guests-shape.md, "The door"; the user, 2026-12-22: "think of it like a jackbox.tv invite"): what they've found. Capitals by themselves, a pasted
// address down to its last four, an O is a Q. The fourth letter finds the room, a friend's or a public one, before anything's tapped. They're drawn by landing/do.tsx.
import { useEffect, useState } from "react";
import { isOurs } from "../lib/letters";
import { look, tidy, type Look } from "./room/link";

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
