"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Avatar } from "../../ui/bars";
import { Btn } from "../../ui/parts";
import { InFor } from "./faces";
import { andList, num, type Friend, type Someone } from "./types";

// Replacements (docs/design-round/replacements-spec.md): every one a game has had, newest first, a row each. To a player it's the news, to whoever runs
// the game it's where a friend on the phone is helped and a mistake is put back, and to somebody who loves the numbers it's the record: who picked, who else
// wanted them, who went first, what they've scored since. One list for all three; the row opens for the last two.

export interface CameIn {
  id: string;
  episode: number;
  whose: Friend;
  out: Someone;
  /** Nobody yet: they haven't picked. */
  now?: Someone | null;
  /** Who picked: them, the app because they didn't, or a friend for them. */
  by?: "them" | "app" | Friend;
  /** "Thursday, 9:14 PM". */
  when?: string;
  /** Who else asked for the same person, once it's settled. */
  wanted?: Friend[];
  /** Who went before whom that week, where more than one had a place to fill. */
  order?: Friend[];
  /** What they've scored since they came in, and over how many episodes. */
  since?: { points: number; episodes: number };
  /** Who else has them too. */
  also?: Friend[];
  /** Nobody yet because they haven't watched it: they aren't told, and nobody's hurried. */
  unseen?: boolean;
  /** They've picked, and a friend who goes first hasn't: whom they picked is theirs to know till it's settled. */
  waitsFor?: Friend;
  /** It can still be put back: nobody's played an episode with them. */
  undo?: boolean;
}

const nameOf = (f: Friend) => (f.you ? "You" : f.name);

function byWords(x: CameIn): string {
  const who = nameOf(x.whose);
  if (x.by === "app") return `${x.whose.you ? "You didn’t" : `${who} didn’t`} pick, so the app did`;
  if (x.by && typeof x.by === "object") return `${nameOf(x.by)} picked for ${x.whose.you ? "you" : who}${x.wanted?.length ? `, not seeing ${andList(x.wanted.map((f) => f.name))}’s` : ""}`;
  return `${who} picked`;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 border-t border-border py-1.5 first:border-t-0">
      <span className="flex-none text-detail text-muted-foreground">{label}</span>
      <span className="min-w-0 text-pretty text-right text-body-small font-semibold">{children}</span>
    </div>
  );
}

function Row({ x, runs, open, onOpen, onPickFor, onUndo, words }: { x: CameIn; runs: boolean; open: boolean; onOpen: () => void; onPickFor: (x: CameIn) => void; onUndo: (x: CameIn) => void; words: string }) {
  const [asks, setAsks] = useState(false);
  const face = (
    <span className={`flex-none rounded-[3px] ${x.whose.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
      <Avatar id={x.whose.id} name={x.whose.name} size={28} />
    </span>
  );
  if (!x.now)
    return (
      <li data-came-in={x.whose.name} data-open-place className="flex min-h-[68px] flex-wrap items-center gap-3 border-t border-border px-3.5 py-2.5 first:border-t-0">
        {face}
        <InFor out={x.out} />
        <span className="min-w-[72px] flex-1">
          <b className="type-row block">{nameOf(x.whose)}</b>
          <small className="type-small block text-pretty text-muted-foreground">{x.unseen ? `Hasn’t watched ${words} yet` : x.waitsFor ? `${x.whose.you ? "You’ve" : "Has"} picked. ${nameOf(x.waitsFor)} goes first` : x.whose.you ? "Still to pick" : "Hasn’t picked yet"}</small>
        </span>
        {runs && !x.whose.you && !x.unseen && !x.waitsFor && (
          <Btn small data-pick-for={x.whose.name} className="flex-none" onClick={() => onPickFor(x)}>
            Pick for {x.whose.name}
          </Btn>
        )}
      </li>
    );
  return (
    <li data-came-in={x.whose.name} className="border-t border-border first:border-t-0">
      <button type="button" data-came-in-open aria-expanded={open} onClick={onOpen} className="nd-press flex min-h-[68px] w-full items-center gap-3 px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
        {face}
        <InFor out={x.out} now={x.now} />
        <span className="min-w-0 flex-1">
          <b className="type-row block text-pretty">
            {x.now.name} <span className="font-normal text-muted-foreground">for {x.out.name}</span>
          </b>
          <small className="type-small block text-muted-foreground">{nameOf(x.whose)}</small>
        </span>
        <ChevronDown className={`size-[18px] flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="nd-unfold px-3.5 pb-3.5">
          <div className="rounded-[4px] bg-secondary px-3 py-1">
            <Fact label="How">
              {byWords(x)}
              {x.when ? <span className="block font-normal text-muted-foreground">{x.when}</span> : null}
            </Fact>
            {x.order && x.order.length > 1 && <Fact label="Who went first">{x.order.map(nameOf).join(", then ")}</Fact>}
            {!!x.wanted?.length && <Fact label={`Wanted ${x.now.name} too`}>{andList(x.wanted.map(nameOf))}</Fact>}
            {!!x.also?.length && <Fact label={`Has ${x.now.name} too`}>{andList(x.also.map(nameOf))}</Fact>}
            {x.since && (
              <Fact label="Since then">
                {num(x.since.points)} {x.since.points === 1 ? "point" : "points"} in {x.since.episodes} {x.since.episodes === 1 ? "episode" : "episodes"}
              </Fact>
            )}
          </div>
          {runs &&
            x.undo &&
            (asks ? (
              <div data-undo-asks className="mt-3">
                <p className="text-pretty text-body-small">
                  {x.now.name} comes off {x.whose.you ? "your" : `${x.whose.name}’s`} team, and {x.whose.you ? "you pick" : `${x.whose.name} picks`} again. Nobody’s points change.
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Btn small onClick={() => setAsks(false)}>
                    Keep {x.now.name}
                  </Btn>
                  <Btn small data-undo-yes onClick={() => (setAsks(false), onUndo(x))}>
                    Undo it
                  </Btn>
                </div>
              </div>
            ) : (
              <Btn small data-undo className="mt-3" onClick={() => setAsks(true)}>
                Undo
              </Btn>
            ))}
        </div>
      )}
    </li>
  );
}

/** The list, by episode. `runs`: whoever's looking runs the game. */
export function WhoCameIn({ list, runs = false, start = null, word = "Episode", onPickFor = () => {}, onUndo = () => {} }: { list: CameIn[]; runs?: boolean; /** A row open as it's drawn. */ start?: string | null; word?: string; onPickFor?: (x: CameIn) => void; onUndo?: (x: CameIn) => void }) {
  const [open, setOpen] = useState<string | null>(start);
  const eps = [...new Set(list.map((x) => x.episode))].sort((a, b) => b - a);
  return (
    <div data-who-came-in={list.length} className="flex flex-col gap-4">
      {eps.map((n) => (
        <section key={n}>
          <h2 className="type-label mb-2 px-3.5 text-muted-foreground">
            {word} {n}
          </h2>
          <ul className="overflow-hidden rounded-[6px] bg-card">
            {list
              .filter((x) => x.episode === n)
              .map((x) => (
                <Row key={x.id} x={x} runs={runs} open={open === x.id} onOpen={() => setOpen(open === x.id ? null : x.id)} onPickFor={onPickFor} onUndo={onUndo} words={`${word} ${n}`} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
