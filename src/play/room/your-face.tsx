"use client";

// Your face from inside a lobby, and your name with it (the user, 2026-12-27: "I should be able to change my avatar in the lobby"): the page that makes it on the way in, with the name
// along its top. It's the room's to say yes to, as it was at the door, and it shuts once everybody has it. Kept as the way in keeps it (keep.ts writeMe): this phone's, or signed in,
// for tonight: their face in the app is changed in the app.
import { useEffect, useState } from "react";
import { NAME_MAX, type No, type Who } from "../../../rooms/src/protocol";
import { FacePage } from "../face-page";
import type { Me } from "../keep";
import { quick } from "../me";
import type { RoomLink } from "./link";

const WAIT_MS = 6_000;
const WHY: Partial<Record<No, string>> = { "name-taken": "Somebody has that name", "name-host": "That’s too close to the host’s name", "name-word": "Try another name", lots: "That’s as often as it changes in a night", "not-now": "It’s starting. You’re as you were" };

export function YourFace({ link, mine, me, onMe, onClose }: { link: RoomLink; /** You, as everybody has you. */ mine: Who; /** As this phone has you: a name only if you've typed one. */ me: Me; onMe: (m: Me) => void; onClose: () => void }) {
  const [name, setName] = useState(me.name);
  const [sent, setSent] = useState<{ was: Who; me: Me; at: number } | null>(null);
  const [late, setLate] = useState(false);
  const [dark, setDark] = useState(false);
  const no = sent && link.no?.k === "me" ? link.no.why : null;
  const yes = !!sent && !no && mine !== sent.was && mine.face === sent.me.face;
  useEffect(() => {
    if (!yes) return;
    onMe(sent!.me);
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the room says yes
  }, [yes]);
  useEffect(() => {
    if (!sent) return;
    const id = window.setTimeout(() => setLate(true), WAIT_MS);
    return () => window.clearTimeout(id);
  }, [sent]);
  const typed = name.trim();
  const bad = !!no && /^name-/.test(no);
  return (
    <FacePage
      me={{ ...mine, face: mine.face, colour: mine.colour, name }}
      onClose={onClose}
      busy={!!sent && !no && !late}
      problem={dark ? "No signal. Try again in a moment" : no && !bad ? (WHY[no] ?? "That didn’t go") : late && !yes ? "That didn’t go. Try again" : null}
      onDone={(w) => {
        const next: Me = { face: w.face, colour: w.colour, name: typed };
        setLate(false);
        // The room may have made it "Sam 2": left alone, it's still what you're called.
        const gone = link.wear({ face: w.face, colour: w.colour, name: typed && typed === me.name.trim() ? mine.name : typed, auto: !typed });
        setDark(!gone);
        setSent(gone ? { was: mine, me: next, at: Date.now() } : null);
      }}
      head={
        <label className={`flex h-[54px] min-w-0 flex-1 flex-col justify-center rounded-[4px] bg-card px-3.5 outline-1 -outline-offset-1 focus-within:outline-2 focus-within:outline-foreground ${bad ? "outline-live" : "outline-edge"}`}>
          <span role={bad ? "alert" : undefined} className={`text-detail leading-tight ${bad ? "font-bold" : "text-muted-foreground"}`}>
            {bad ? WHY[no!] : "Your name"}
          </span>
          <input
            data-name
            aria-invalid={bad || undefined}
            value={name}
            placeholder={quick(mine.colour)}
            onChange={(e) => (setName(e.target.value), setSent(null), setDark(false))}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            maxLength={NAME_MAX}
            autoComplete="given-name"
            enterKeyHint="done"
            spellCheck={false}
            className="w-full bg-transparent font-bold leading-tight outline-none placeholder:text-muted-foreground"
            style={{ fontSize: 19 }}
          />
        </label>
      }
    />
  );
}
