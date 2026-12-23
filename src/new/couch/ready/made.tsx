"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Face } from "../../show/parts";
import { Avatar } from "../../ui/bars";
import { Btn } from "../../ui/parts";
import { ShowArt } from "../../ui/show-bar";
import type { Moved } from "./ready-card";
import { SendIt, type SendWhat } from "./send-it";

// The moment a game's made (docs/design-round/first-card-shape.md): you and what you picked, side by side over the show; who else can play,
// arriving one after another; Send it to someone; the game. Two movements and each says something: the face you tapped comes to rest beside
// yours (that's your pick, and it's in), and the others' places fill (these people can play). Reduced motion shows the end of both.

export interface MadeGame {
  leagueId: string;
  name: string;
  /** "Below Deck 13", its season and art. */
  show: string;
  seasonId: string;
  artUrl: string | null;
  /** The move that made it; null for a game with none to make alone. */
  moved: Moved | null;
  /** What your move says ("Fraser stays in Episode 7"), and the one thing that's next ("Watch Episode 7, then see if you were right"). */
  said: string;
  next: string;
  /** Who's told, and how long they aren't yet (Undo until then). */
  told: { userId: string; name: string }[];
  until: number;
  /** Null: nobody new can join it (just you). */
  send: SendWhat | null;
}

const EASE = "cubic-bezier(.16,1,.3,1)";
const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Made({ g, me, go, goLabel, undo }: { g: MadeGame; me: { id: string; name: string } | null; go: () => void; goLabel: string; undo: () => Promise<unknown> }) {
  const pick = useRef<HTMLSpanElement>(null);
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((g.until - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((g.until - Date.now()) / 1000))), 250);
    return () => clearInterval(t);
  }, [g.until]);
  // The face you tapped, from where it was to beside yours.
  const from = g.moved?.from ?? null;
  useLayoutEffect(() => {
    const el = pick.current;
    if (!el || !from || still()) return;
    const to = el.getBoundingClientRect();
    if (!to.width) return;
    el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: 420, easing: EASE });
    // Once, as it's made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const people = g.moved?.people ?? [];
  const word = g.moved?.word ?? null;
  const names = g.told.map((t) => t.name);
  const who = names.length < 3 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return (
    <div data-made={g.leagueId} className="flex flex-col pb-1">
      <div className="dark relative isolate -mx-4 -mt-1 overflow-hidden px-4 pb-4 pt-6 text-foreground">
        <ShowArt seasonId={`made-${g.seasonId}`} artUrl={g.artUrl} name={g.show} bare className="absolute inset-0 -z-[2] size-full" />
        <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(11,14,21,.3),rgba(11,14,21,.55)_50%,var(--color-card))]" />
        <div className="flex items-end gap-2.5">
          {me && (
            <span className="flex w-[96px] flex-none flex-col gap-1.5">
              <span className="block overflow-hidden rounded-[3px] outline outline-2 outline-offset-2 outline-foreground">
                <Avatar id={me.id} name={me.name} size={96} />
              </span>
              <b className="truncate pt-0.5 text-body-small font-bold">You</b>
            </span>
          )}
          {people.length === 1 && (
            <span className="flex w-[128px] flex-none flex-col gap-1.5">
              <span ref={pick} data-made-pick className="block aspect-square w-[128px] origin-top-left overflow-hidden rounded-[3px] bg-secondary">
                <Face src={people[0].photo} name={people[0].first} className="size-full text-headline" />
              </span>
              <b className="truncate text-body-small font-bold">{people[0].first}</b>
            </span>
          )}
          {people.length > 1 && (
            <span className="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
              {people.map((c, i) => (
                <span key={c.name} className="nd-made-in flex min-w-0 flex-col gap-1" style={{ animationDelay: `${i * 60}ms` }}>
                  <Face src={c.photo} name={c.first} className="aspect-square w-full rounded-[3px] text-num" />
                  <b className="truncate text-detail font-bold">{c.first}</b>
                </span>
              ))}
            </span>
          )}
          {word && <b className="grid h-[96px] min-w-[128px] place-items-center rounded-[3px] bg-plate px-4 text-num-lead font-extrabold text-plate-foreground">{word}</b>}
        </div>
      </div>

      <p data-made-said className="text-balance text-num font-extrabold leading-[1.12] tracking-[-0.01em]">
        {g.said}
      </p>
      <p className="mt-1 text-body leading-snug text-muted-foreground">{g.next}</p>

      {g.told.length > 0 && (
        <div data-made-told className="mt-4 flex min-h-12 items-center gap-2.5 border-y border-border py-2">
          <span className="flex flex-none gap-1.5">
            {g.told.slice(0, 4).map((t, i) => (
              <span key={t.userId} className="nd-made-in block" style={{ animationDelay: `${260 + i * 60}ms` }}>
                <Avatar id={t.userId} name={t.name} size={32} />
              </span>
            ))}
          </span>
          <span role="status" className="min-w-0 flex-1 text-body-small leading-snug">
            {left > 0 ? (
              <>
                <b className="font-bold">{who}</b> {names.length > 1 ? "hear" : "hears"} in <span className="type-num text-body">{left}</span>
              </>
            ) : (
              <>
                <b className="font-bold">{who}</b> {names.length > 1 ? "have" : "has"} been told
              </>
            )}
          </span>
          {left > 0 && (
            <Btn data-made-undo action={undo} className="h-11 flex-none px-3.5">
              Undo
            </Btn>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2.5">
        {g.send && <SendIt what={g.send} />}
        <Btn wide tone={g.send ? "optional" : "must"} data-made-go onClick={go}>
          {goLabel}
        </Btn>
        {!g.told.length && left > 0 && (
          <Btn data-made-undo action={undo} className="h-11 self-center px-3.5">
            Undo · {left}
          </Btn>
        )}
      </div>
    </div>
  );
}
