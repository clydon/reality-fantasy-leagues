"use client";

import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ReplacedRow } from "@/lib/game/pick-view";
import { unbroken } from "@/lib/game/show-words";
import { airedAt } from "../../clock";
import { Avatar } from "../../ui/bars";
import { Btn } from "../../ui/parts";
import { Head, InFor } from "./faces";
import { andList, num } from "./types";

// Replacements (docs/design-round/replacements-spec.md): every one a game has had, newest first, a row each. To a player it's the news, to whoever runs
// the game it's where a friend on the phone is helped and a mistake is put back, and to somebody who loves the numbers it's the record: who picked and
// when, who has them too, what they've scored since. One list for all three; the row opens for the last two.

type Who = ReplacedRow["whose"];
const nameOf = (f: Who) => (f.you ? "You" : f.name);

function howWords(x: ReplacedRow): string {
  const who = nameOf(x.whose);
  if (x.how === "app") return `${x.whose.you ? "You didn’t" : `${who} didn’t`} pick, so the app did`;
  if (x.how === "friend") return x.by ? `${nameOf(x.by)} picked for ${x.whose.you ? "you" : who}` : `Picked for ${x.whose.you ? "you" : who}`;
  return `${who} picked`;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 border-t border-border py-1.5 first:border-t-0">
      <span className="flex-none text-detail text-muted-foreground">{label}</span>
      <span className="min-w-0 text-pretty text-right text-body-small font-semibold">{children}</span>
    </div>
  );
}

interface Acts {
  /** An Outlast: putting somebody back moves what a team's worth, so it's never said that nobody's points change. */
  lasts?: boolean;
  /** For whoever runs the game a friend's place, for anybody their own: opens the pick. */
  onPick: (x: ReplacedRow) => void;
  onUndo: (x: ReplacedRow) => Promise<unknown>;
}

function Row({ x, lost, open, onOpen, episode, lasts, onPick, onUndo }: { x: ReplacedRow; /** Two of theirs out that night, and nobody in for either: one row. */ lost: ReplacedRow["out"][]; open: boolean; onOpen: () => void; episode: string } & Acts) {
  const [asks, setAsks] = useState(false);
  const face = (
    <span className={`flex-none rounded-[3px] ${x.whose.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
      <Avatar id={x.whose.userId ?? x.whose.playerId} name={x.whose.name} size={28} bot={x.whose.bot} />
    </span>
  );
  if (!x.now)
    return (
      <li data-came-in={x.whose.name} data-open-place={x.unseen ? "unseen" : "open"} className="flex min-h-[68px] flex-wrap items-center gap-3 border-t border-border px-3.5 py-2.5 first:border-t-0">
        {face}
        {/* (Whoever's out, and nobody beside them: an empty square read as a picture that hadn't loaded.) */}
        <span className="flex flex-none gap-1.5" aria-hidden>
          {lost.map((o) => (
            <Head key={o.id} who={o} size={lost.length > 1 ? 36 : 40} out />
          ))}
        </span>
        <span className="min-w-[5rem] flex-1">
          <b className="type-row block">{nameOf(x.whose)}</b>
          <small className="type-small block text-pretty text-muted-foreground">
            {x.unseen ? unbroken(`Hasn’t watched ${episode} yet`) : x.asked ? `Has picked${x.asked.first ? `. ${nameOf(x.asked.first)} ${x.asked.first.you ? "go" : "goes"} first` : ""}` : "Hasn’t picked yet"}
          </small>
        </span>
        {!x.unseen && !x.asked && (
          <Btn small data-pick-for={x.whose.name} className="flex-none" onClick={() => onPick(x)}>
            Pick for {x.whose.name}
          </Btn>
        )}
      </li>
    );
  const their = x.whose.you ? "your" : `${x.whose.name}’s`;
  return (
    <li data-came-in={x.whose.name} className="border-t border-border first:border-t-0">
      <button type="button" data-came-in-open aria-expanded={open} onClick={onOpen} className="nd-press flex min-h-[68px] w-full items-center gap-3 px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
        {face}
        <InFor out={x.out} now={x.now} swap={x.swap} />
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
              {howWords(x)}
              {x.at ? <span className="block font-normal text-muted-foreground">{airedAt(Date.parse(x.at))}</span> : null}
            </Fact>
            {x.beat && <Fact label={x.beat.by ? `${x.beat.by} picked first` : "Had gone"}>{x.beat.who}</Fact>}
            {x.wanted.length > 0 && <Fact label={`Wanted ${x.now.name} too`}>{andList(x.wanted.map(nameOf))}</Fact>}
            {x.also.length > 0 && <Fact label={`Has ${x.now.name} too`}>{andList(x.also.map(nameOf))}</Fact>}
            {x.since && (
              <Fact label="Since then">
                {num(x.since.points)} {x.since.points === 1 ? "point" : "points"} in {x.since.episodes} {x.since.episodes === 1 ? "episode" : "episodes"}
              </Fact>
            )}
          </div>
          {asks ? (
            <div data-undo-asks className="mt-3">
              <p className="text-pretty text-body-small">
                {x.now.name} comes off {their} team, and {x.whose.you ? "you pick" : `${x.whose.name} picks`} again.{lasts ? "" : " Nobody’s points change."}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Btn small onClick={() => setAsks(false)}>
                  Keep {x.now.name}
                </Btn>
                <Btn small data-undo-yes action={() => onUndo(x)}>
                  Undo it
                </Btn>
              </div>
            </div>
          ) : (
            (x.change || x.undo) && (
              <div className="mt-3 flex gap-2">
                {x.change && (
                  <Btn small data-change onClick={() => onPick(x)}>
                    Change
                  </Btn>
                )}
                {x.undo && (
                  <Btn small data-undo onClick={() => setAsks(true)}>
                    Undo
                  </Btn>
                )}
              </div>
            )
          )}
        </div>
      )}
    </li>
  );
}

/** The list, by episode. */
export function WhoCameIn({ list, episode, ...acts }: { list: ReplacedRow[]; /** An episode's own name. */ episode: (n: number) => string } & Acts) {
  const [open, setOpen] = useState<string | null>(null);
  const eps = [...new Set(list.map((x) => x.episode))].sort((a, b) => b - a);
  // Everybody of one friend's that night with nobody in for them yet, told by the first.
  const empty = (x: ReplacedRow) => (x.now ? [] : list.filter((y) => !y.now && y.episode === x.episode && y.whose.playerId === x.whose.playerId && !!y.asked === !!x.asked));
  const night = (n: number) => list.filter((x) => x.episode === n && (x.now || empty(x)[0] === x));
  return (
    <div data-who-came-in={list.length} className="flex flex-col gap-4">
      {eps.map((n) => (
        <section key={n}>
          <h2 className="type-label mb-2 px-3.5 text-muted-foreground">{episode(n)}</h2>
          <ul className="overflow-hidden rounded-[6px] bg-card">
            {night(n).map((x) => (
                <Row key={x.id} x={x} lost={empty(x).map((y) => y.out)} open={open === x.id} onOpen={() => setOpen(open === x.id ? null : x.id)} episode={episode(n)} {...acts} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
