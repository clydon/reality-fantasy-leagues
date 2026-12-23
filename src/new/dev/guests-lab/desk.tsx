"use client";

// The desk's one page for public rooms (docs/PLAN-guests.md, "Public rooms"): on or off, all at once; what's been reported, with the two lines
// before it; who's silenced and why; the rooms open now. Read from Cloudflare only when somebody opens it. Local development only.
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Pet } from "./pet";

const ROOMS = [
  { name: "Cowboys at Rams", line: "50 in it", full: true },
  { name: "Cowboys at Rams, second room", line: "12 in it", full: false },
  { name: "Broncos at Raiders", line: "21 in it", full: false },
];
const REPORTS = [
  {
    who: "g:hank",
    name: "Hank",
    account: "hank_r",
    n: 3,
    of: 5,
    lines: [
      ["Noor", "Watch the left side"],
      ["Kit", "They have to stop this one"],
      ["Hank", "Shut up Kit nobody asked you"],
    ],
  },
];
const SILENCED = [
  { who: "g:dex", name: "Dex", account: "dexxx", why: "5 people reported them", till: "For this game", said: "Everyone here is an idiot" },
  { who: "g:zoe", name: "Zoe", account: "zoe.k", why: "You did", till: "Until you undo it", said: "add me on, then a number the filter took out" },
];

const Line = ({ who, text, last }: { who: string; text: string; last: boolean }) => (
  <p className={`text-body leading-snug ${last ? "font-semibold" : "text-muted-foreground"}`}>
    <b className="mr-1.5 font-bold">{who}</b>
    {text}
  </p>
);

export function DeskPublic() {
  const [on, setOn] = useState(true);
  return (
    <main data-desk-public className="dark min-h-[100svh] bg-background px-4 pb-10 text-foreground">
      <button type="button" className="nd-press -ml-1 flex h-12 items-center gap-1 text-row font-bold">
        <ChevronLeft className="size-5" aria-hidden />
        Desk
      </button>
      <h1 className="type-title gl-44 leading-none">Public rooms</h1>
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} className="nd-press mt-4 flex min-h-[64px] w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2 text-left">
        <span className="min-w-0 flex-1">
          <b className="type-head block">{on ? "They’re on" : "They’re off"}</b>
          <span className="mt-0.5 block text-body-small text-muted-foreground">{on ? "83 people in 3 rooms. Turning them off closes them all" : "The door still plays the game with computer players"}</span>
        </span>
        <span aria-hidden className={`relative h-8 w-[52px] flex-none rounded-full transition-colors duration-200 ${on ? "bg-good" : "bg-edge"}`}>
          <i className={`absolute left-1 top-1 block size-6 rounded-full bg-[#06080c] transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
        </span>
      </button>

      <h2 className="type-section mb-2.5 mt-8">Reported</h2>
      {REPORTS.map((r) => (
        <article key={r.who} className="rounded-[4px] bg-card p-3.5" data-report={r.name}>
          <div className="flex items-center gap-3">
            <Pet id={r.who} size={36} />
            <span className="min-w-0 flex-1">
              <b className="type-head block">
                {r.name} <span className="font-semibold text-muted-foreground">{r.account}</span>
              </b>
              <span className="block text-body-small text-muted-foreground">
                By {r.n} people. At {r.of} it silences them by itself
              </span>
            </span>
          </div>
          <div className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
            {r.lines.map(([who, text], i) => (
              <Line key={i} who={who} text={text} last={i === r.lines.length - 1} />
            ))}
          </div>
          <div className="mt-3.5 flex gap-2.5">
            <Btn wide>It’s fine</Btn>
            <Btn wide>Silence them</Btn>
          </div>
        </article>
      ))}

      <h2 className="type-section mb-1 mt-8">Silenced</h2>
      <p className="mb-2.5 text-body-small text-muted-foreground">They can still play. They aren’t told, and nobody sees what they type.</p>
      <ul className="divide-y divide-border rounded-[4px] bg-card px-3.5">
        {SILENCED.map((s) => (
          <li key={s.who} className="flex items-center gap-3 py-3" data-silenced={s.name}>
            <Pet id={s.who} size={36} />
            <span className="min-w-0 flex-1">
              <b className="type-head block">
                {s.name} <span className="font-semibold text-muted-foreground">{s.account}</span>
              </b>
              <span className="mt-0.5 block text-body-small text-muted-foreground">
                {s.why}. {s.till}
              </span>
              <span className="mt-1 block text-body leading-snug">{s.said}</span>
            </span>
            <button type="button" className="nd-press h-11 flex-none rounded-[3px] px-3.5 text-row font-bold outline-1 -outline-offset-1 outline-edge">
              Undo
            </button>
          </li>
        ))}
      </ul>

      <h2 className="type-section mb-2.5 mt-8">Open now</h2>
      <ul className="divide-y divide-border rounded-[4px] bg-card px-3.5">
        {ROOMS.map((r) => (
          <li key={r.name} className="flex min-h-[60px] items-center gap-3">
            <span className="min-w-0 flex-1">
              <b className="type-head block">{r.name}</b>
              <span className="block text-body-small text-muted-foreground">{r.line}</span>
            </span>
            <button type="button" className="nd-press h-11 flex-none px-2 text-row font-bold text-live">
              Close it
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
