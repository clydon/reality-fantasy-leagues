"use client";

// The lobby talks (docs/design-round/guests-shape.md, "The lobby talks"): the night's own chat from the first of them in, over the pile as it's said
// and in one list. What the made-up people type while they wait, and whoever doesn't belong. Local development only.
import { Sheet } from "../../ui/sheet";
import { inkOf } from "../../games";
import { usePersonColour } from "../../ui/bars";
import { Pet } from "./pet";
import type { Guest } from "./night";

export interface Spoken {
  /** When, into the film. */
  ms: number;
  who: string;
  text: string;
  /** When, as the list says it. */
  at: string;
}
/** `who`: how far down the room, you first; a name for the one nobody knows. */
const GAME: [ms: number, who: number | string, text: string, at: string][] = [
  [900, 1, "Welcome in", "6 min ago"],
  [2300, 3, "Who invited all of you", "6 min ago"],
  [3900, 5, "Is anyone getting food", "5 min ago"],
  [5600, 2, "Pizza’s 40 minutes", "4 min ago"],
  [7300, "BigTuna", "yo whose room is this", "2 min ago"],
  [9700, 4, "Do we know a BigTuna", "1 min ago"],
  [11300, "BigTuna", "got the code off some guy", "1 min ago"],
];
const SHOW: typeof GAME = [
  [900, 1, "Ten minutes", "6 min ago"],
  [2300, 3, "Nobody say anything about last week", "6 min ago"],
  [3900, 5, "I’m still not over last week", "5 min ago"],
  [5600, 2, "Who’s got snacks", "4 min ago"],
];
export function talkOf(all: Guest[], show: boolean): Spoken[] {
  const tuna = all.find((g) => g.name === "BigTuna");
  const rest = [all[0], ...all.slice(1).filter((g) => g !== tuna)];
  return (show ? SHOW : GAME).flatMap(([ms, w, text, at]) => {
    const g = typeof w === "string" ? tuna : (rest[w] ?? rest[1 + (w % Math.max(1, rest.length - 1))]);
    return g && (tuna || !/BigTuna/.test(text)) ? [{ ms, who: g.id, text, at }] : [];
  });
}

function Line({ x, g, onOne }: { x: Spoken; g: Guest; onOne: (g: Guest) => void }) {
  const ink = inkOf(usePersonColour(g.id));
  return (
    <li>
      <button type="button" data-line={g.id} disabled={g.you} onClick={() => onOne(g)} className={`flex w-full items-start gap-2.5 rounded-[4px] px-2.5 py-2 text-left ${g.you ? "chosen" : "bg-background"}`}>
        <Pet id={g.id} size={30} />
        <span className="min-w-0">
          <span className="flex items-baseline gap-2 leading-none">
            <b className="text-body-small font-bold" style={{ color: ink }}>{g.you ? "You" : g.name}</b>
            <small className="text-detail text-muted-foreground">{x.at}</small>
          </span>
          <span className="mt-1 block text-body leading-[1.3] [overflow-wrap:anywhere]">{x.text}</span>
        </span>
      </button>
    </li>
  );
}

/** Everything that's been said, and who by: a tap on a line is who they are. It's still here once it starts. */
export function LobbyTalk({ open, onClose, lines, room, onOne }: { open: boolean; onClose: () => void; lines: Spoken[]; room: Guest[]; onOne: (g: Guest) => void }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="The talk" subtitle={lines.length ? "It carries on into the night" : undefined}>
      {lines.length ? (
        <ol data-lobby-lines={lines.length} className="flex flex-col gap-1.5">
          {lines.map((x) => {
            const g = room.find((r) => r.id === x.who);
            return g ? <Line key={`${x.who}${x.ms}`} x={x} g={g} onOne={onOne} /> : null;
          })}
        </ol>
      ) : (
        <p className="text-body text-muted-foreground">Nobody&rsquo;s said anything yet.</p>
      )}
    </Sheet>
  );
}
