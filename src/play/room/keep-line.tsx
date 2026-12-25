"use client";

// Under who won (docs/PLAN-guests.md, "A night kept"): that the night's kept, for somebody signed in; for anybody else one line to keep it with, and only
// here, never while they play. It says it's kept once our server has it and not before.
import { useEffect, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { change, isSaved, sendNight, type OnPhone } from "../../lib/party";
import { useHere, useNight } from "../here";
import type { Me } from "../keep";
import { calledOf } from "../me";

const ROW = "flex min-h-[58px] items-center gap-3 px-4";
/** Yours, on the app's own page of them. */
const yours = (x: OnPhone) => `/parties${x.saved ? `?page=night&night=${x.saved.id}` : ""}`;

export function KeepLine({ code, me }: { code: string; /** Who they're playing as: the name an account's made of. */ me: Me | null }) {
  const here = useHere();
  const x = useNight(code);
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  /** An account made here, just now. */
  const [made, setMade] = useState(false);
  if (!x) return null;
  const mine = !!here && x.for === here.id;

  const keep = async () => {
    if (busy) return;
    setBusy(true);
    setWhy(null);
    const r = await sendNight(code, here || !me ? {} : { make: { name: calledOf(me), animal: me.animal, colour: me.colour } });
    setBusy(false);
    if (r.ok) return setMade(r.made);
    setWhy(r.why === "signal" ? "No signal. Try again once it’s back" : (r.say ?? "That didn’t go. Try again"));
  };

  if (x.saved && mine)
    return (
      <section data-kept={isSaved(x) ? "yes" : "moving"} className="border-b border-white/15">
        <a href={yours(x)} className={`nd-press ${ROW} ${made ? "gl-in" : ""} focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white`}>
          <Check className="size-5 flex-none" strokeWidth={2.75} aria-hidden />
          <span role="status" className="min-w-0 flex-1 text-body font-semibold">
            Kept in <b className="font-bold underline underline-offset-4">Your parties</b>
          </span>
          <ChevronRight className="size-5 flex-none text-white/75" aria-hidden />
        </a>
        {made && (
          <p data-other-phone className="gl-in -mt-1.5 px-4 pb-3.5 pl-12 text-body-small text-white/75">
            To see it on another phone, <a href="/settings?page=account" className="-my-3 inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4">choose a password</a>
          </p>
        )}
      </section>
    );
  // Theirs, and on its way or waiting for a signal.
  if (mine && !x.no)
    return (
      <p role="status" data-kept="going" className={`${ROW} border-b border-white/15 text-body font-semibold text-white/85`}>
        {x.held ?? <Going />}
      </p>
    );
  if (x.no || (x.for && here)) return null;
  // Theirs, and signed out since.
  const signIn = `/signin?next=${encodeURIComponent(`/parties/back?room=${code}`)}`;
  if (x.for)
    return (
      <a data-keep="in" href={signIn} className={`nd-press ${ROW} border-b border-white/15 text-body font-bold`}>
        <span className="flex-1">Sign in to keep this night</span>
        <ChevronRight className="size-5 flex-none text-white/75" aria-hidden />
      </a>
    );
  return (
    <section data-keep="ask" className="border-b border-white/15 px-4 py-3">
      <div className="flex items-stretch gap-1.5">
        <button type="button" data-keep-it aria-busy={busy || undefined} onClick={() => void keep()} className="nd-press h-12 min-w-0 flex-1 rounded-[3px] bg-white/[.2] px-3 text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
          {busy ? "Keeping it" : "Keep this night"}
        </button>
        {!here && (
          <a data-have-one href={signIn} onClick={() => change(code, { asked: Date.now() })} className="nd-press flex h-12 flex-none items-center px-3 text-row font-semibold text-white/85 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">
            I have an account
          </a>
        )}
      </div>
      {why && (
        <p role="alert" className="gl-in mt-2 text-body-small font-semibold text-white/90">
          {why}
        </p>
      )}
    </section>
  );
}

/** A moment, as a rule; and where it's longer, that nothing's lost. */
function Going() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLate(true), 4_000);
    return () => window.clearTimeout(id);
  }, []);
  return late ? "Your night’s on this phone. It’s kept once there’s a signal" : "Keeping your night";
}
