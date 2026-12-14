"use client";

import { useState } from "react";
import { resultsCardView, type ResultsInput } from "@/lib/game/results-card";
import { ResultsCard } from "./results-card";
import { GetResultsSheet, ResultsReturn, type GetBeat, type GetProblem } from "./get-results";
import { toast } from "../ui/toast";

// TEMP, development only: the results round's states on made-up data (src/app/(new)/welcome/diy-results). Each card is the real
// ResultsCard on a ResultsInput the server will one day send; the names are the friend-group archetypes'. `only` shows one
// state by its id (a story frame); the first card is live: its taps walk nothing in → who went home → all in → undo.

const base: ResultsInput = {
  episode: "Episode 6",
  aired: "Wed 8:00 PM",
  who: null,
  full: null,
  getting: null,
  offered: false,
  bot: null,
  flag: null,
  split: false,
  watched: true,
  finalNear: null,
  changed: null,
  canUndo: false,
};
const joanna = { kind: "member", name: "Joanna", how: "chatgpt" } as const;

export const STATES: { id: string; note: string; input: ResultsInput }[] = [
  { id: "nothing", note: "Nothing in. She watched it.", input: base },
  { id: "nothing-unwatched", note: "Nothing in. He hasn't watched: no “I watched it”.", input: { ...base, watched: false } },
  { id: "getting", note: "Someone on the couch has ChatGPT open.", input: { ...base, getting: { id: "zt-joanna", name: "Joanna", you: false, since: "a minute ago" } } },
  { id: "getting-you", note: "You left the sheet half-way: the ask is kept.", input: { ...base, getting: { id: "zt-you", name: "You", you: true, since: "a minute ago" } } },
  { id: "offered", note: "Another couch has them.", input: { ...base, watched: false, offered: true } },
  { id: "bot", note: "Our bot is up and this season is on its schedule.", input: { ...base, bot: { late: false } } },
  { id: "who", note: "Who went home is in, by Joanna. You can get the full scores.", input: { ...base, who: joanna } },
  { id: "who-you", note: "You brought who went home in: Undo is yours.", input: { ...base, who: { kind: "you", how: "chatgpt" }, canUndo: true } },
  { id: "who-getting", note: "Riley is getting the full scores.", input: { ...base, who: joanna, getting: { id: "zt-riley", name: "Riley", you: false, since: "just now" } } },
  { id: "all", note: "All in, and you've watched.", input: { ...base, who: joanna, full: joanna } },
  { id: "all-hand", note: "Who went home by hand, full scores with ChatGPT, both yours.", input: { ...base, who: { kind: "you", how: "hand" }, full: { kind: "you", how: "chatgpt" }, canUndo: true } },
  { id: "all-agree", note: "Two couches agree: it's everyone's.", input: { ...base, who: { kind: "agree" }, full: { kind: "agree" } } },
  { id: "unwatched", note: "All in, and you haven't watched.", input: { ...base, watched: false, who: joanna, full: { kind: "other" } } },
  { id: "flagged", note: "Riley flagged something.", input: { ...base, who: joanna, full: joanna, flag: { name: "Riley", you: false } } },
  { id: "split", note: "Two answers disagree.", input: { ...base, who: joanna, split: true } },
  { id: "final-near", note: "The morning after, nothing in: the couch's own scoring stands at noon.", input: { ...base, finalNear: "12:00 PM" } },
  { id: "couch", note: "Noon passed: scored by the couch's own taps.", input: { ...base, who: { kind: "couch", moments: 7, names: "Joanna and Riley" }, full: { kind: "couch", moments: 7, names: "Joanna and Riley" } } },
  { id: "changed", note: "Research came in after and something moved.", input: { ...base, who: { kind: "agree" }, full: { kind: "agree" }, changed: "Maggie's reward win was added. You +0.5." } },
  { id: "long", note: "The longest words: a 15-letter name, a long episode word.", input: { ...base, episode: "Episode 27", who: { kind: "member", name: "Bartholomew-Jay", how: "hand" }, full: { kind: "member", name: "Bartholomew-Jay", how: "chatgpt" }, flag: { name: "Bartholomew-Jay", you: false } } },
];

/** The first card, live: nothing in → who went home → all in, with Undo, to feel the card hold its height. */
function Live() {
  const [step, setStep] = useState(0);
  const input: ResultsInput =
    step === 0 ? base : step === 1 ? { ...base, getting: { id: "zt-you", name: "You", you: true, since: "just now" } } : step === 2 ? { ...base, who: { kind: "you", how: "chatgpt" }, canUndo: true } : { ...base, who: { kind: "you", how: "chatgpt" }, full: { kind: "you", how: "chatgpt" }, canUndo: true };
  return (
    <ResultsCard
      view={resultsCardView(input)}
      onAction={(id) => {
        if (id === "undo") {
          // Undo takes the newest layer back: all in → who went home → nothing.
          setStep((s) => (s === 3 ? 2 : 0));
          toast("Taken back. Episode 6 has no results.");
        } else if (id === "get") setStep((s) => Math.min(3, s + 1));
      }}
    />
  );
}

export function DiyResultsStory({ sheet, back, only, problem }: { sheet: string | null; back: string | null; only: string | null; problem: string | null }) {
  const [open, setOpen] = useState(true);
  if (back === "in" || back === "already" || back === "expired") return <ResultsReturn state={back} episode="Episode 6" href="/" />;
  const [beat, layer] = (sheet ?? "").split("-") as [GetBeat | undefined, "who" | "full" | undefined];
  const shown = only ? STATES.filter((s) => s.id === only) : STATES;
  return (
    <main className="mx-auto max-w-[430px] bg-background px-4 pb-24 pt-4 text-foreground">
      {only ? null : (
        <>
          <h1 className="type-caption text-[28px]">Results, by anyone</h1>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">Every state of the results card, on made-up data. The first one is live.</p>
          <p className="mb-2 text-xs text-muted-foreground">Live: tap through it</p>
          <Live />
        </>
      )}
      {shown.map((s) => (
        <div key={s.id} data-story-state={s.id} className={only ? "" : "mt-7"}>
          {only ? null : <p className="mb-2 text-xs text-muted-foreground">{s.note}</p>}
          <ResultsCard view={resultsCardView(s.input)} onAction={(id) => toast(`Tapped: ${id}`)} />
        </div>
      ))}
      {beat && layer ? (
        <GetResultsSheet
          open={open}
          onOpenChange={setOpen}
          episode="Episode 6"
          layer={layer}
          beat={beat}
          problem={(problem as GetProblem | null) ?? null}
          watched
          onOpenChatGpt={() => toast("Opens ChatGPT")}
          onPaste={() => toast("Reads the clipboard")}
          onPasteWay={() => toast("On to pasting the link")}
          onTrouble={() => toast("It didn't work")}
          onHand={() => toast("Opens the faces")}
          onKeepWaiting={() => toast("Back to waiting")}
          onUndo={() => toast("Taken back. Episode 6 has no results.")}
          onDone={() => setOpen(false)}
        />
      ) : null}
    </main>
  );
}
