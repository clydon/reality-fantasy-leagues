"use client";

// Who's going in, asked once, of somebody who's never said (2026-12-27: the door has its name's field only under a friend's letters, so a tap on Join or Start a private room took a stranger in as
// "Quick Rose", with a face they'd never seen). It's one step: the face they'd have, a name to type or not, and in. What they'd be called with none is on the button, so nobody's anybody by surprise.
import { useEffect } from "react";
import { ChevronRight, X } from "lucide-react";
import { readHere } from "../lib/party";
import { readMe, readNamed, writeNamed, type Me } from "./keep";
import { calledOf, MeRow } from "./me";
import { Bar, Fields } from "./parts";

/** Somebody with no name, who hasn't been asked for one. Signed in, they've the app's. */
export const nobodyYet = () => !readHere() && !readMe()?.name.trim() && !readNamed();

export function WhoGoes({ me, onMe, teams, title, onGo, onBack }: { me: Me | null; onMe: (m: Me) => void; /** The game they tapped, if it's one: its colours behind them. */ teams?: [string, string][]; title: string; onGo: () => void; onBack: () => void }) {
  // (In braces: a browser may hand back a promise for it, and an effect hands back only what undoes it.)
  useEffect(() => {
    scrollTo(0, 0);
  }, []);
  const go = () => {
    writeNamed();
    if (me) onMe(me);
    onGo();
  };
  return (
    <main data-page="who" className="relative isolate min-h-[100svh] overflow-hidden px-4 text-white">
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[460px]">
        {teams && <Fields sides={teams.map((t) => ({ color: t[1] || null }))} lit="both" />}
        <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.2),#06080c)]" />
      </span>
      <div className="flex justify-end pt-[calc(12px+env(safe-area-inset-top,0px))]">
        <button type="button" data-back aria-label="Back" onClick={onBack} className="nd-press -mr-1.5 grid size-11 place-items-center rounded-full bg-black/40 focus-visible:outline-2 focus-visible:outline-white">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {/* (High on the page: the keyboard comes up under it.) */}
      <form
        className="mt-[7svh]"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <h1 className="type-title gl-54 mb-5 leading-none">Who’s playing?</h1>
        <MeRow me={me} onMe={onMe} />
        <div className="mt-2">
          <Bar type="submit" data="who-go" disabled={!me} title={title} line={me ? `As ${calledOf(me)}` : "\u00a0"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
        </div>
      </form>
    </main>
  );
}
