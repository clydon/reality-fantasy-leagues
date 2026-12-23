"use client";

import { useState, type ReactNode } from "react";
import { Shuffle, SlidersHorizontal } from "lucide-react";
import { BusyBits, useHeld } from "../../ui/busy";
import { Btn } from "../../ui/parts";
import { Face } from "../../show/parts";
import { FitName } from "../../ui/fit-line";
import { Pictogram } from "../gallery-bold/icons";
import { FOCUS, PICKED } from "../gallery-bold/parts";
import type { FirstMove } from "@/lib/server/first-move";
import type { FirstAsk } from "./ready";

// One game, already made, with its first move on it (docs/design-round/first-card-shape.md): the question, the faces that answer it, and
// making the move is what starts the game. It draws no sheet and reads nothing: the front of Start a game, Games, and (the front door's
// session) a new person's first game and the signed-out page each hand it a game and what to do with the move.

export interface Person {
  /** As the season names them (what the move is sent as), and what they go by. */
  name: string;
  first: string;
  photo: string | null;
  colour?: string | null;
  points?: number | null;
}

/** What was chosen, for the moment after it: the faces, or the answer's own word, and where the face was on the screen. */
export interface Moved {
  first: FirstMove;
  people: Person[];
  word: string | null;
  from: DOMRect | null;
}

export interface ReadyCardProps {
  id: string;
  /** The game's name and its one line ("Pick who stays, once a week. The longest run wins."). */
  name: string;
  line: string;
  /** Why this one, in a few words ("One tap an episode"). */
  why?: string | null;
  ask: FirstAsk | null;
  /** The question, whole ("Who's still in after Episode 7?"). */
  question: string;
  people: Person[];
  /** The move being made now: the card holds still and says so. */
  busy: boolean;
  onMove: (m: Moved | null) => void;
  /** Who hears once it's made ("Riley and Jordan"), said before the tap. */
  tells?: string | null;
  /** Why it can't start, said in place of the tap's line. */
  off?: string | null;
  /** With no move to make yet, what it waits for ("The cast isn't out yet"). */
  wait?: string | null;
  /** It played back on this season (play/replay.tsx): in the picture's place where there's no move to make, else under the card. */
  replay?: ReactNode;
  onAnother?: (() => void) | null;
  onChange?: (() => void) | null;
  /** Beside everything else there is (start-range/): the question smaller, the faces five across (`row`: one row that runs off the edge), and
   *  nothing under them but a start where one's needed. */
  compact?: boolean | "row";
}

const pts = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 10) / 10}`;

export function ReadyCard(p: ReadyCardProps) {
  const { ask, people } = p;
  const [chosen, setChosen] = useState<string[]>([]);
  const [tapped, setTapped] = useState<string | null>(null);
  const held = useHeld(p.busy);
  const n = ask?.kind === "pick" || ask?.kind === "team" ? ask.n : 1;
  const several = n > 1;
  const faces = ask && (ask.kind !== "question" || ask.answer === "person") ? people : [];
  const move = (names: string[], from: DOMRect | null) => {
    if (!ask || p.busy) return;
    const who = names.map((x) => people.find((y) => y.name === x)!).filter(Boolean);
    p.onMove({ first: ask.kind === "question" ? { answers: { [ask.id]: names[0] } } : { people: names }, people: who, word: null, from });
  };
  const say = (value: string, word: string) => {
    if (ask?.kind !== "question" || p.busy) return;
    setTapped(value);
    p.onMove({ first: { answers: { [ask.id]: value } }, people: [], word, from: null });
  };
  const left = n - chosen.length;
  const small = !!p.compact;
  const row = p.compact === "row";
  return (
    <section data-ready={p.id} data-ready-ask={ask?.kind ?? "none"} aria-labelledby={`ready-${p.id}`} className="flex flex-col">
      {p.why && (
        <p data-ready-why className="mb-1.5 text-body-small font-semibold text-muted-foreground">
          {p.why}
        </p>
      )}
      <h3 id={`ready-${p.id}`} className={`text-balance font-extrabold tracking-[-0.01em] ${small ? "text-[19px] leading-[1.15]" : "text-num-lead leading-[1.08]"}`}>
        {p.question}
      </h3>
      {!ask && <p className="mt-1.5 text-body leading-snug text-muted-foreground">{p.line}</p>}
      {/* What the tap does, said before it and over the faces, so a cast of twenty-four doesn't push it off a small phone. */}
      {ask && !p.off && (
        <p data-ready-how role="status" className={`font-bold leading-snug ${small ? "mt-1 text-body-small" : "mt-1.5 text-body"}`}>
          {p.busy ? "Starting your game…" : !several ? "Tap one and it’s started." : left === n ? `Tap ${n}.` : left > 0 ? `${left} more.` : ask.kind === "team" ? "That’s your team." : "That’s your picks."}
          {!p.busy && ask.kind === "team" && ask.starts > 0 && left > 0 ? <span className="font-medium text-muted-foreground"> Your first {ask.starts} play, the rest wait on the bench.</span> : null}
          {!p.busy && !several && p.tells ? <span className="font-medium text-muted-foreground">{small ? " " : " Then "}{p.tells} hear{/ and /.test(p.tells) ? "" : "s"}{small ? " next." : " about it."}</span> : null}
        </p>
      )}
      {faces.length > 0 && (
        <div role="group" aria-label={p.question} className={row ? "-mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]" : `grid ${faces.length > (small ? 4 : 12) ? "grid-cols-5" : "grid-cols-4"} ${small ? "mt-2.5 gap-x-1.5 gap-y-2" : "mt-3.5 gap-x-2 gap-y-2.5"}`}>
          {faces.map((c) => {
            const at = chosen.indexOf(c.name);
            const on = several ? at >= 0 : tapped === c.name;
            const quiet = p.busy ? !on : several && left === 0 && !on;
            return (
              <button
                key={c.name}
                type="button"
                data-ready-face={c.name}
                aria-pressed={several ? on : undefined}
                aria-label={several ? c.first : `Start with ${c.first}`}
                disabled={!!p.off}
                onClick={(e) => {
                  if (p.busy) return;
                  if (!several) {
                    setTapped(c.name);
                    return move([c.name], (e.currentTarget.firstElementChild as HTMLElement).getBoundingClientRect());
                  }
                  setChosen(on ? chosen.filter((x) => x !== c.name) : left > 0 ? [...chosen, c.name] : chosen);
                }}
                className={`nd-press flex flex-col items-center gap-1 rounded-[4px] text-center transition-opacity duration-200 ${row ? "w-[62px] flex-none" : "min-w-0"} ${FOCUS} ${quiet ? "opacity-40" : ""}`}
              >
                <span className={`relative block w-full overflow-hidden ${small && !row ? "aspect-[8/7]" : "aspect-square"} rounded-[3px] bg-secondary`}>
                  <Face src={c.photo} name={c.first} className="size-full text-num-lead" />
                  {c.colour && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.colour }} />}
                  {on && <i aria-hidden className="absolute inset-0 rounded-[3px] outline outline-[3px] -outline-offset-[3px] outline-foreground" />}
                  {several && on && (
                    <b aria-hidden className="type-num absolute left-0 top-0 grid h-[24px] min-w-[24px] place-items-center rounded-br-[3px] bg-foreground px-1 text-row text-background">
                      {at + 1}
                    </b>
                  )}
                </span>
                <span className="w-full text-body-small font-semibold leading-tight">
                  <FitName px={14}>{c.first}</FitName>
                </span>
                {ask?.kind === "team" && ask.scored && typeof c.points === "number" && <span className="type-num -mt-0.5 text-detail text-muted-foreground">{pts(c.points)}</span>}
              </button>
            );
          })}
        </div>
      )}
      {ask?.kind === "question" && ask.answer !== "person" && (
        <div className="mt-4 grid grid-cols-2 gap-1.5">
          {(ask.answer === "yesNo"
            ? [
                ["yes", "Yes"],
                ["no", "No"],
              ]
            : [
                ["over", `Over ${ask.line}`],
                ["under", `Under ${ask.line}`],
              ]
          ).map(([v, word]) => (
            <button key={v} type="button" data-ready-answer={v} disabled={!!p.off} onClick={() => say(v, word)} className={`nd-press grid h-[84px] place-items-center rounded-[4px] text-num font-extrabold ${FOCUS} ${tapped === v ? PICKED : "bg-secondary outline-1 -outline-offset-1 outline-edge/70"} ${p.busy && tapped !== v ? "opacity-40" : ""}`}>
              {word}
            </button>
          ))}
        </div>
      )}
      {!ask && p.replay}
      {!ask && !small && (
        <div className="mt-4 flex [[data-replay-of]+&]:hidden items-center gap-4 rounded-[4px] bg-secondary p-4">
          <Pictogram id={p.id} className="size-14 flex-none" />
        </div>
      )}

      {(small ? p.off || (!ask && p.wait) : p.off || ask || p.wait) && (
        <p data-ready-line className="mt-3.5 text-body-small leading-snug text-muted-foreground">
          {p.off ?? (ask ? `${ask.kind === "team" && ask.scored && people.some((c) => typeof c.points === "number") ? "Under each name, their points so far by the show’s scoring. " : ""}${p.name}: ${p.line}` : p.wait)}
        </p>
      )}
      {(several || !ask) && (
        <button
          type="button"
          data-ready-start
          data-busy={p.busy || undefined}
          aria-busy={p.busy || undefined}
          disabled={!p.busy && (!!p.off || (several && left > 0))}
          onClick={() => !p.busy && (ask ? move(chosen, null) : p.onMove(null))}
          className={`nd-press type-caption relative mt-3 flex h-[52px] w-full items-center justify-center overflow-hidden rounded-[3px] bg-chyron px-4 text-num text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground ${p.busy ? "nd-held" : ""}`}
        >
          <BusyBits {...held} />
          <span className="relative">{p.busy ? "Starting…" : several ? (left > 0 ? `${chosen.length} of ${n}` : `Start with these ${n}`) : "Start it"}</span>
        </button>
      )}

      {(p.onAnother || p.onChange) && (
        <div className="mt-4 flex gap-2">
          {p.onAnother && (
            <Btn data-ready-another disabled={p.busy} onClick={p.onAnother} className="min-w-0 flex-1 max-[359px]:px-2 max-[359px]:text-body-small">
              <Shuffle className="size-[18px]" aria-hidden />
              Another game
            </Btn>
          )}
          {p.onChange && (
            <Btn data-ready-change disabled={p.busy} onClick={p.onChange} className="min-w-0 flex-1 max-[359px]:px-2 max-[359px]:text-body-small">
              <SlidersHorizontal className="size-[18px]" aria-hidden />
              Change it
            </Btn>
          )}
        </div>
      )}
    </section>
  );
}
