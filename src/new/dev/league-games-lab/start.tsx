"use client";

// Start a game from the Games tab (docs/design-round/league-games-spec.md): how long first (tonight, this week, all season), then what, then it's on.
// The names are the app's own (src/lib/game/start-gallery/sports.json), and everything here is a game a sport can play today. The card that sets one up
// is the app's (src/new/couch/start-range/): what stands for it here only shows what's chosen and starts it.

import { useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { Pictogram } from "../../couch/gallery-bold/icons";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { begun, gameOf, gamesOf, whenWord, type Night, type Playing, type World } from "./model";
import { Mark, type Doing } from "./parts";

type Length = Playing["length"];
export interface Kind {
  id: string;
  icon: string;
  name: string;
  line: string;
  length: Length;
}
/** What a sport can play, by its own names. */
export const kindsOf = (w: World): Kind[] => (w.league.name === "NFL" ? KINDS : KINDS.map((k) => (k.id === "fantasy" ? { ...k, name: "Season league" } : k.id === "few" ? { ...k, line: "Three players: whose night is it?" } : k)));
const KINDS: Kind[] = [
  { id: "squares", icon: "s-squares", name: "Squares", line: "You win if the score lands on your square", length: "night" },
  { id: "draft", icon: "bestball", name: "Game-night draft", line: "Three players each, this one game", length: "night" },
  { id: "ou", icon: "overunder", name: "Over or under", line: "More points than expected, or fewer?", length: "night" },
  { id: "few", icon: "most", name: "Pick a few", line: "Three players: who gets the most yards?", length: "night" },
  { id: "bank", icon: "bank", name: "Betting pool", line: "Everybody gets 500 points to bet", length: "night" },
  { id: "pickem", icon: "picks", name: "Pick’em", line: "Always on. Tap who wins each game", length: "week" },
  { id: "sure", icon: "confidence", name: "Confidence pool", line: "Who wins, and how sure you are", length: "week" },
  { id: "three", icon: "bestball", name: "One-week draft", line: "Three players each, this week only", length: "week" },
  { id: "fantasy", icon: "fantasy", name: "Fantasy football", line: "Draft a team, face a friend each week", length: "season" },
  { id: "blade", icon: "guillotine", name: "Guillotine league", line: "Lowest score each week is out", length: "season" },
  { id: "best", icon: "bestball", name: "Best ball", line: "Draft once, no lineups to set", length: "season" },
  { id: "face", icon: "h2hpicks", name: "Head-to-head picks", line: "Your picks against a friend’s each week", length: "season" },
];
const LENGTHS: Length[] = ["night", "week", "season"];

export function StartSheet({ w, open, doing, onOpenChange, onStart, inside }: { w: World; open: boolean; doing: Doing; onOpenChange: (o: boolean) => void; onStart: (k: Kind, game: string | null, alone: boolean) => void; /** Open on this from the start (a length, or a game): a picture of it. */ inside?: string | null }) {
  const [length, setLength] = useState<Length>(LENGTHS.find((k) => k === inside) ?? "night");
  const kinds = kindsOf(w);
  const [kind, setKind] = useState<Kind | null>(kinds.find((k) => k.id === inside) ?? null);
  const [alone, setAlone] = useState(false);
  const [at, setAt] = useState(0);
  // The games still to come, the one everybody's watching first.
  const round = w.due?.round ?? w.rounds[w.rounds.length - 1]?.key;
  const first = w.nights.find((n) => n.state === "before")?.game;
  const coming = (round ? gamesOf(w, round).filter((g) => !begun(w, g)) : []).sort((a, b) => Number(b.id === first) - Number(a.id === first));
  const g = coming[at % Math.max(1, coming.length)] ?? (first ? gameOf(w, first) : null);
  const names = g ? `${w.teams[g.away].short} at ${w.teams[g.home].short}` : "";
  const week = w.rounds.find((r) => r.key === round)?.label ?? "This week";
  // What each length covers, said in its own words: the game, the week, from which week to which.
  const covers = (l: Length) => (l === "night" ? names : l === "week" ? week : w.league.end ? `${week} to ${w.league.end}` : "From now to the end");
  const words = (l: Length) => (l === "night" ? (g ? whenWord(g.at, w.now) : "Tonight") : l === "week" ? "This week" : "All season");
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={kind ? kind.name : "Start a game"} subtitle={kind ? kind.line : undefined} back={kind ? { label: "Start a game", onClick: () => setKind(null) } : undefined}>
      {!kind ? (
        <div data-start-sheet className="pb-3">
          <div role="tablist" aria-label="How long" className={w.last ? "hidden" : "flex rounded-[3px] bg-background p-[3px]"}>
            {LENGTHS.map((k) => (
              <button key={k} type="button" role="tab" data-length-tab={k} aria-selected={length === k} onClick={() => setLength(k)} className={`nd-press h-11 flex-1 rounded-[2px] text-row font-bold ${length === k ? "chosen" : "text-muted-foreground"}`}>
                {words(k)}
              </button>
            ))}
          </div>
          <div className="mt-3 flex min-h-12 items-center gap-2.5" data-covers={length}>
            {length === "night" && g && (
              <>
                <Mark t={w.teams[g.away]} />
                <Mark t={w.teams[g.home]} />
              </>
            )}
            <b className="type-row min-w-0 flex-1 truncate">{covers(length)}</b>
            {length === "night" && coming.length > 1 && (
              <button type="button" data-another onClick={() => setAt((n) => n + 1)} className="nd-press flex h-11 items-center text-body-small font-bold underline underline-offset-[3px]">
                Change
              </button>
            )}
          </div>
          <div className="mt-2 overflow-hidden rounded-[4px] bg-secondary [&>*:first-child]:border-t-0">
            {kinds.filter((k) => k.length === length).map((k) => (
              <button key={k.id} type="button" data-kind={k.id} onClick={() => (k.id === "pickem" ? (onOpenChange(false), doing.go({ to: "picks" })) : setKind(k))} className="nd-press flex min-h-[64px] w-full items-center gap-3 border-t border-border px-3 text-left">
                <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-foreground/[0.08]">
                  <Pictogram id={k.icon} className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="type-row block">{k.name}</b>
                  <span className="block text-detail text-muted-foreground">{k.line}</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div data-start-one={kind.id} className="pb-3">
          <span className="grid h-[132px] place-items-center rounded-[4px] bg-secondary">
            <Pictogram id={kind.icon} className="size-16" />
          </span>
          <p className="mt-4 flex items-center justify-between gap-3 border-b border-border pb-3">
            <span className="text-row text-muted-foreground">{words(kind.length)}</span>
            <b className="type-row text-right">{covers(kind.length)}</b>
          </p>
          <div role="radiogroup" aria-label="Who plays" className="mt-3 flex rounded-[3px] bg-background p-[3px]">
            {([[false, "All of us"], [true, "Just me"]] as const).map(([v, l]) => (
              <button key={l} type="button" role="radio" aria-checked={alone === v} data-alone={v} onClick={() => setAlone(v)} className={`nd-press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[2px] text-row font-bold ${alone === v ? "chosen" : "text-muted-foreground"}`}>
                {alone === v && <Check className="size-4" aria-hidden />}
                {l}
              </button>
            ))}
          </div>
          <Btn tone="must" wide data-start-it className="mt-4" onClick={() => onStart(kind, kind.length === "night" ? (g?.id ?? null) : null, alone)}>
            Start it
          </Btn>
        </div>
      )}
    </Sheet>
  );
}

/** Four letters a friend types: nothing to sign up for. */
export function AskSheet({ w, night, open, onOpenChange }: { w: World; night: Night | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const g = night ? gameOf(w, night.game) : null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Ask a friend" subtitle={g ? `${w.teams[g.away].short} at ${w.teams[g.home].short}, ${night!.when}` : undefined}>
      <div data-ask-sheet className="pb-3">
        <p className="grid place-items-center rounded-[4px] bg-background py-7">
          {/* eslint-disable-next-line design-system/no-hand-typed-size -- four letters read out across a room, as the room's own page has them */}
          <b className="type-score text-[62px] tracking-[.12em]">{night?.code ?? "KQRM"}</b>
        </p>
        <p className="mt-4 text-center text-body">
          They type it at <b>gameyourshow.com</b>. No account.
        </p>
        <Btn wide tone="must" className="mt-4" onClick={() => onOpenChange(false)}>
          Send it
        </Btn>
      </div>
    </Sheet>
  );
}
