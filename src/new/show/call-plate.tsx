"use client";

import { useEffect, useRef, useState } from "react";
import { called } from "@/lib/game/cast-name.js";
import type { CallView, ScoreIt } from "../data";
import { Away, Plate, TimeLeft, toChange } from "../sports/midgame/parts";
import { Table } from "../sports/midgame/table";
import { useWriting } from "../sports/midgame/writing";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { CastFace } from "./live-view";
import { useUp } from "./use-up";

// A friend's call on an episode, as it's made (the user, 2026-12-27): on a game it slides out from under the field; on an episode it was one line in the talk, and easy to miss. The same
// graphic, out from under what's at the top over the talk's oldest lines, with the same x, the same line running out and the same three seconds to change your mind. Its line stays in the talk
// and its card in the calls, so one let go by is where it always was.
//
// One at a time, and never over somebody typing or with anything else open: it waits for that, and comes if there's still time to answer. Only what the talk may show gets here: one made after
// something that's covered from you waits behind it, as its line does. Where the talk's too short for it, it's one line with a way to its card.

/** It asks for this long, or as long as there is. */
const UP_MS = 25_000;
/** Yours, still to change. */
const MINE_MS = 3_000;
/** One made longer ago than this isn't news (a game's calls: use-midgame.ts). */
const NEWS_MS = 3 * 60_000;
/** With less than this left there's no time to read it. */
const LEAST_MS = 5_000;
/** A talk shorter than this is all plate: the one line. */
const SHORT_PX = 300;
/** More answers than this are a row of faces to go along. */
const FEW = 4;

/** A cast to go along, or more answers than the table has places. */
const wide = (v: CallView) => v.options.length > FEW;

const KEY = "gys-call-up";
/** The ones that have been up on this phone: a page opened again doesn't ask twice. */
function had(): string[] {
  try {
    const x = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : [];
  } catch {
    return [];
  }
}
function have(ids: ReadonlySet<string>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...ids].slice(-60)));
  } catch {
    // Not kept: this visit's own memory has it.
  }
}

export function CallPlate({ meId, calls, sc, at, quiet, unsent, onAnswer, onCard }: { meId: string; calls: CallView[]; sc: ScoreIt | null; /** Your clock (ms). */ at: number; /** Something's open, or on the page's own card: it waits. */ quiet: boolean; /** Your answer to it is waiting for a signal. */ unsent: (id: string) => boolean; onAnswer: (v: CallView, a: string) => void; onCard: (id: string) => void }) {
  const place = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(Infinity);
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set(had()));
  const writing = useWriting();
  useEffect(() => {
    const pane = place.current?.parentElement;
    if (!pane) return;
    const read = () => setTall(pane.clientHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(pane);
    return () => ro.disconnect();
  }, []);
  const wait = quiet || writing;
  const left = (v: CallView) => v.closesAtMs - at;
  const open = (v: CallView) => v.openness === "open" && left(v) > 0;
  const next = calls.filter((v) => !v.maker.you && !v.yours && v.openness === "open" && at - v.madeAtMs < NEWS_MS && left(v) > LEAST_MS && !done.has(v.id)).at(-1) ?? null;
  const { up, held, hold: setHeld, leave } = useUp({
    next: next && { id: next.id, ms: Math.min(UP_MS, left(next)) },
    wait,
    of: (id) => ((x) => ({ open: !!x && open(x), mine: !!x?.yours }))(calls.find((x) => x.id === id)),
    mineMs: MINE_MS,
    onTurn: (id) => {
      const all = new Set([...done, id]);
      setDone(all);
      have(all);
    },
  });
  const v = up ? (calls.find((x) => x.id === up.id) ?? null) : null;
  const mine = v?.yours ?? null;

  const short = tall < SHORT_PX;
  return (
    <div ref={place} data-call-place className="pointer-events-none absolute inset-x-0 top-px z-10 overflow-hidden pb-10 pl-4">
      {/* A few answers: on the table, with a face to put down and no chips, as everywhere else a question's asked. */}
      {up && v && !short && !wide(v) && (
        <section key={up.id} aria-label={`${v.maker.name}'s call`} className="contents">
          <div
            data-show-ask={v.id} data-show-ask-phase={mine ? "mine" : "ask"} className={`pointer-events-auto relative -ml-4 max-w-[560px] ${up.leaving ? "tb-gone" : "motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]"}`}
            onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)} onBlur={() => setHeld(false)}
          >
            <Table
              id={v.id}
              lead={`${v.maker.name}\u2019s call`}
              ask={v.question}
              mark={<Avatar id={v.maker.userId} name={v.maker.name} size={42} />}
              league=""
              answers={v.options.map((a) => ({ value: a, label: v.answers === "people" || v.answers === "two" ? called(a) : a, pc: null, tint: v.answers === "groups" ? (sc?.groups.find((g) => g.name === a)?.color ?? null) : null, photo: v.answers === "people" || v.answers === "two" ? (sc?.cast.find((c) => c.name === a)?.photo ?? null) : null }))}
              phase={mine ? "mine" : "ask"}
              bet={null}
              on={mine ? [{ who: meId, name: "You", you: true, answer: mine, bet: null }] : []}
              me={{ who: meId, name: "You" }}
              words={unsent(v.id) ? "No signal. It\u2019ll count" : mine ? toChange(v.options.length) : v.count > 1 ? `${v.count} in` : `${v.maker.name} is in`}
              ms={mine ? undefined : up.ms!}
              onAnswer={up.leaving || !open(v) ? undefined : (a) => a !== mine && onAnswer(v, a)}
              onSkip={() => leave(true)}
              tight={tall < 380}
            />
          </div>
        </section>
      )}
      {up && v && (short || wide(v)) && (
        <Plate key={up.id} up={!up.leaving} label={`${v.maker.name}'s call`} wide={560}>
          {short ? (
            <div data-show-ask={v.id} data-short className="flex min-h-14 items-center gap-2.5 py-1.5 pl-3 pr-4">
              <Avatar id={v.maker.userId} name={v.maker.name} size={32} />
              <span aria-live="polite" className="min-w-0 flex-1">
                <span className="type-small block truncate text-muted-foreground">{v.maker.name}&rsquo;s call</span>
                <b className="type-row line-clamp-2 leading-tight">{v.question}</b>
              </span>
              <button type="button" data-show-ask-card onClick={() => (leave(true), onCard(v.id))} className="nd-press h-11 flex-none rounded-[3px] px-3 text-row font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
                Answer
              </button>
            </div>
          ) : (
            <div data-show-ask={v.id} data-show-ask-phase={mine ? "mine" : "ask"} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)} onBlur={() => setHeld(false)} className="pb-3.5 pl-3.5 pr-5 pt-3">
              <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-chyron" />
              <div className="mb-3 flex items-start gap-3">
                <span className="flex-none">
                  <Avatar id={v.maker.userId} name={v.maker.name} size={48} />
                </span>
                <span aria-live="polite" className="min-w-0 flex-1">
                  <b className="type-row block truncate font-bold">{v.maker.name}&rsquo;s call</b>
                  <b className="type-head mt-0.5 block text-balance">{v.question}</b>
                </span>
                <span className={mine ? "invisible" : ""}>
                  <Away onClick={() => leave(true)} />
                </span>
              </div>
              <Choices v={v} sc={sc} disabled={up.leaving || !open(v)} onPick={(a) => a !== mine && onAnswer(v, a)} />
              <small className="type-small mt-2 block text-muted-foreground">{unsent(v.id) ? "No signal. It\u2019ll count" : mine ? toChange(v.options.length) : v.count > 1 ? `${v.count} in` : `${v.maker.name} is in`}</small>
              {!mine && !up.leaving && <TimeLeft ms={up.ms!} held={held} />}
            </div>
          )}
        </Plate>
      )}
    </div>
  );
}

/** Its answers: a few as buttons, a cast as a row of faces to go along, the next one always showing there's more. */
function Choices({ v, sc, disabled, onPick }: { v: CallView; sc: ScoreIt | null; disabled: boolean; onPick: (a: string) => void }) {
  const faces = (v.answers === "people" || v.answers === "two") && !!sc;
  const tone = (a: string) => (v.yours === a ? "chosen" : v.yours ? "opacity-55" : "");
  const ring = "outline-1 -outline-offset-1 outline-edge focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-foreground";
  if (faces && v.options.length > FEW)
    return (
      <div role="group" aria-label={v.question} className="-mr-5 flex snap-x gap-1 overflow-x-auto overscroll-x-contain pr-5 [scrollbar-width:none]">
        {v.options.map((a) => (
          <button key={a} type="button" data-show-answer={a} aria-pressed={v.yours === a} aria-label={a} disabled={disabled} onClick={() => onPick(a)} className={`nd-press flex w-[70px] flex-none snap-start flex-col items-center gap-1 rounded-[4px] p-1 ${ring} ${tone(a)}`}>
            <CastFace name={a} sc={sc!} size={60} />
            <span className="w-full text-center text-detail font-bold">
              <FitName px={13}>{called(a)}</FitName>
            </span>
          </button>
        ))}
      </div>
    );
  return (
    <div role="group" aria-label={v.question} className={`grid gap-[3px] ${v.options.length === 3 && !faces && v.options.every((a) => a.length <= 7) ? "grid-cols-3" : "grid-cols-2"}`}>
      {v.options.map((a) => (
        <button key={a} type="button" data-show-answer={a} aria-pressed={v.yours === a} disabled={disabled} onClick={() => onPick(a)} className={`nd-press type-row flex min-h-12 items-center gap-2 px-3 py-1 text-left font-bold ${ring} ${tone(a)}`}>
          {faces && <CastFace name={a} sc={sc!} size={36} />}
          {v.answers === "groups" && <i aria-hidden className="block h-[22px] w-3 flex-none rounded-[3px]" style={{ background: sc?.groups.find((g) => g.name === a)?.color ?? "var(--color-edge)" }} />}
          <span className="line-clamp-2 min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">{faces ? called(a) : a}</span>
        </button>
      ))}
    </div>
  );
}
