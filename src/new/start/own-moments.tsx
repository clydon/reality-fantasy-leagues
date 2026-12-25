"use client";

// What nobody records, for points in this game: "Someone cries", three points. A few words and what it's worth; our AI looks for each after every episode (server/own-looks.ts), and a person
// puts it right on the episode's page. Start sends them with the game (server/own-moments.ts).
import { useState } from "react";
import { Plus } from "lucide-react";
import { suggestionsFor } from "@/lib/game/suggested-moments.js";
import { Frame, Label, Levers, Picks, Stepped } from "../manage/board/controls";
import { TakeOut } from "../manage/board/sheets";
import { Sheet } from "../ui/sheet";

export interface OwnMoment {
  label: string;
  counted: "yesNo" | "eachTime";
  points: number;
}
/** How often one scores, said the same where a show's rules add one (backstage/rules.tsx). */
export const COUNTED: ["yesNo" | "eachTime", string][] = [
  ["yesNo", "Once an episode"],
  ["eachTime", "Every time"],
];
/** The most a start adds (server/own-moments.ts MAX_OWN). */
export const MAX_OWN = 5;

export function OwnMoments({ flavor, of, onChange, onClose }: { /** What kind of show, for what tends to happen on one (suggested-moments.js). */ flavor: string; of: OwnMoment[]; onChange: (of: OwnMoment[]) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [at, setAt] = useState<number | null>(null);
  const full = of.length >= MAX_OWN;
  const words = text.trim().replace(/\s+/g, " ");
  const add = (label: string) => {
    if (label.length < 3 || full || of.some((m) => m.label.toLowerCase() === label.toLowerCase())) return;
    onChange([...of, { label, counted: "yesNo", points: 1 }]);
    setText("");
  };
  const set = (i: number, m: Partial<OwnMoment>) => onChange(of.map((x, j) => (j === i ? { ...x, ...m } : x)));
  const one = at === null ? null : of[at];
  const could = suggestionsFor(flavor).filter((s) => !of.some((m) => m.label === s)).slice(0, 4);
  return (
    <Sheet open done onOpenChange={(o) => !o && onClose()} title={one ? one.label : "Your own points"} back={one ? { label: "Back", onClick: () => setAt(null) } : undefined}>
      {one ? (
        <div data-own-moment={at} className="flex flex-col">
          <Levers>
            <Frame data="own.points">
              <Label>Points</Label>
              <Stepped n={one.points} min={1} max={10} what="Points" onSet={(points) => set(at!, { points })} />
            </Frame>
            <Frame tall data="own.counted">
              <Label>How often</Label>
              <div className="mt-2.5"><Picks name="How often" on={one.counted} onPick={(counted) => set(at!, { counted })} options={COUNTED.map(([v, says]) => ({ v, says }))} /></div>
            </Frame>
          </Levers>
          <TakeOut onClick={() => (onChange(of.filter((_, j) => j !== at)), setAt(null))} />
        </div>
      ) : (
        <div data-own-moments={of.length} className="flex flex-col gap-2">
          {of.length > 0 && (
            <Levers>
              {of.map((m, i) => (
                <button key={m.label} type="button" onClick={() => setAt(i)} className="nd-press flex min-h-[58px] w-full items-center gap-3 border-t border-border px-3.5 py-2 text-left first:border-t-0">
                  <b className="min-w-0 flex-1 text-row font-bold leading-tight [overflow-wrap:anywhere]">{m.label}</b>
                  <span className="type-num flex-none" style={{ fontSize: 26 }}>+{m.points}</span>
                </button>
              ))}
            </Levers>
          )}
          {!full && (
            <form
              className="flex h-[52px] items-center gap-2.5 rounded-[4px] bg-background/45 pl-3.5 pr-1.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground"
              onSubmit={(e) => {
                e.preventDefault();
                add(words);
              }}
            >
              <Plus className="size-5 flex-none text-muted-foreground" strokeWidth={2.5} aria-hidden />
              <input data-own-input value={text} onChange={(e) => setText(e.target.value)} placeholder="What happens?" aria-label="What happens" maxLength={60} enterKeyHint="done" className="h-full min-w-0 flex-1 bg-transparent text-body font-semibold outline-none placeholder:text-muted-foreground" />
              {words.length >= 3 && <button type="submit" data-own-add className="nd-press h-11 flex-none rounded-[3px] bg-foreground/[.12] px-4 text-row font-bold">Add</button>}
            </form>
          )}
          {!full && could.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {could.map((s) => (
                <button key={s} type="button" data-own-could onClick={() => add(s)} className="nd-press min-h-11 rounded-[3px] bg-foreground/[.06] px-3 text-left text-body-small font-bold">{s}</button>
              ))}
            </div>
          )}
          <p className="pt-1 text-body-small leading-snug text-muted-foreground">Our AI looks for it after each episode.</p>
        </div>
      )}
    </Sheet>
  );
}
