"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Peek } from "@/new/face/peek";
import { countPairs, pairStands } from "@/lib/game/outlast";
import type { QuestionPerson, QuestionView } from "../data";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Face } from "./parts";

// Who outlasts whom (docs/PLAN-story-games.md, "The last two that picked somebody out"): everybody still in is in a pair, so there can be a dozen of them. They come to you one at a time,
// two faces to a tap (three, for an odd one out), the next sliding in as you pick; then all of yours at once, each a tap from being changed. One or two are simply there.
// Chosen is the lighter lift, never a tick: a tick means right, and it's only here once it is (PairsWent).

type Pair = NonNullable<QuestionView["pairs"]>[number];
type Named = (name: string) => string;
const mineIn = (v: unknown): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});
const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : (xs[0] ?? ""));
const others = (p: Pair, id: string, called: Named) => p.faces.filter((f) => f.id !== id).map((f) => called(f.name));

/** How long a pick is seen on its face before the next pair comes, and how long after that a tap is still the last one's (a double tap picks once). */
const SEEN_MS = 340;
const FRESH_MS = 260;

export function Pairs({ q, value, onValue, called }: { q: QuestionView; value: unknown; onValue: (v: unknown) => void; called: Named }) {
  const pairs = q.pairs ?? [];
  const mine = mineIn(value);
  const firstLeft = pairs.findIndex((p) => !mine[p.key]);
  /** The pair in front of you; past the last, all of yours. */
  const [at, setAt] = useState(firstLeft < 0 ? pairs.length : firstLeft);
  const [back, setBack] = useState(false);
  const going = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The next has only just come: a tap now was the last one's. */
  const fresh = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => [going, fresh].forEach((t) => t.current && clearTimeout(t.current)), []);
  const few = pairs.length <= 2;

  const write = (key: string, id: string | null) => {
    const next = { ...mine };
    if (id === null) delete next[key];
    else next[key] = id;
    onValue(Object.keys(next).length ? next : null);
    return next;
  };
  const go = (to: number) => {
    if (going.current) clearTimeout(going.current);
    going.current = null;
    if (fresh.current) clearTimeout(fresh.current);
    fresh.current = setTimeout(() => (fresh.current = null), FRESH_MS);
    setBack(to < at);
    setAt(to);
  };
  const tap = (p: Pair, id: string) => {
    if (few) return void write(p.key, mine[p.key] === id ? null : id);
    if (fresh.current) return;
    // The same face again as the next is on its way is the same tap; the other one is a change of mind.
    if (going.current && mine[p.key] === id) return;
    if (!going.current && mine[p.key] === id) return void write(p.key, null);
    const next = write(p.key, id);
    if (going.current) clearTimeout(going.current);
    const free = [...pairs.keys()].map((i) => (at + 1 + i) % pairs.length).find((i) => !next[pairs[i].key]);
    going.current = setTimeout(() => go(free ?? pairs.length), SEEN_MS);
  };

  if (few)
    return (
      <div data-answer-pairs={pairs.length} className="grid gap-5">
        {pairs.map((p) => (
          <Two key={p.key} p={p} mine={mine[p.key]} seasonId={q.seasonId} called={called} onTap={(id) => tap(p, id)} />
        ))}
      </div>
    );
  const p = pairs[Math.min(at, pairs.length - 1)];
  const done = at >= pairs.length;
  const picked = pairs.filter((x) => mine[x.key]).length;
  return (
    // Both are here all along, the one you're not on unseen, so nothing under them moves when the last pick turns the one into the other.
    <div data-answer-pairs={pairs.length} data-pairs-at={done ? "all" : at + 1} className="grid [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:min-w-0">
      <div className={`flex flex-col ${done ? "invisible" : ""}`} inert={done}>
        <div className="flex items-center justify-between">
          <button type="button" aria-label="The one before" data-pairs-back disabled={at === 0} onClick={() => go(at - 1)} className="nd-press -ml-2.5 grid size-11 place-items-center disabled:opacity-25">
            <ChevronLeft className="size-6" aria-hidden />
          </button>
          <span className="text-center" aria-live="polite">
            <b className="text-row font-semibold tabular-nums">{`${Math.min(at + 1, pairs.length)} of ${pairs.length}`}</b>
          </span>
          <button type="button" aria-label={at === pairs.length - 1 ? "All your picks" : "The next one"} data-pairs-next onClick={() => go(at + 1)} className="nd-press -mr-2.5 grid size-11 place-items-center">
            <ChevronRight className="size-6" aria-hidden />
          </button>
        </div>
        <div aria-hidden className="mb-3 mt-1.5 flex gap-1">
          {pairs.map((x, i) => (
            <i key={x.key} className={`h-1 flex-1 rounded-full ${mine[x.key] ? "bg-foreground" : i === at ? "bg-foreground/45" : "bg-secondary"}`} />
          ))}
        </div>
        <div key={p.key} className={`grid flex-1 ${back ? "[--pair-from:-32px]" : "[--pair-from:32px]"} motion-safe:animate-[pair-in_.22s_cubic-bezier(.16,1,.3,1)_both]`}>
          <Two p={p} mine={mine[p.key]} seasonId={done ? undefined : q.seasonId} called={called} onTap={(id) => tap(p, id)} />
        </div>
      </div>
      <div className={done ? "" : "invisible"} inert={!done} data-pairs-all>
        <div className="flex min-h-11 items-center justify-between">
          <b className="text-row font-semibold">{picked === pairs.length ? "Your picks" : `${picked} of ${pairs.length} picked`}</b>
          <small className="text-detail text-muted-foreground">Tap one to change it</small>
        </div>
        <Cells>
          {pairs.map((x, i) => (
            <button key={x.key} type="button" data-pair-mine={x.key} onClick={() => go(i)} className="nd-press min-w-0 text-left">
              <Cell p={x} mine={mine[x.key]} called={called} />
            </button>
          ))}
        </Cells>
      </div>
    </div>
  );
}

/** A pair as you pick it: its faces side by side, each its own button; yours lit, whoever's left dimmed. */
function Two({ p, mine, seasonId, called, onTap }: { p: Pair; mine: string | undefined; seasonId?: string; called: Named; onTap: (id: string) => void }) {
  return (
    <div role="group" aria-label={`${p.faces.map((f) => called(f.name)).join(" or ")}: who lasts longer?`} className={`grid gap-2 ${p.faces.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
      {p.faces.map((f) => {
        const on = mine === f.id;
        return (
          <div key={f.id} className="relative min-w-0">
            <button type="button" aria-pressed={on} data-answer-pair={`${p.key}:${f.id}`} onClick={() => onTap(f.id)} className={`nd-press flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[3px] transition-opacity ${on ? "chosen" : "bg-secondary"} ${mine && !on ? "opacity-55" : ""}`}>
              <Face src={f.photo} name={f.name} className="min-h-[168px] w-full flex-1 basis-0 text-headline" />
              <b className="type-caption grid min-h-11 w-full flex-none place-items-center px-1.5 py-1 text-center text-num leading-none">
                <FitName px={p.faces.length > 2 ? 17 : 20}>{called(f.name)}</FitName>
              </b>
            </button>
            <Peek seasonId={seasonId} who={f} called={called(f.name)} choose={{ label: on ? "Take it back" : `Answer ${called(f.name)}`, quiet: on, onChoose: () => onTap(f.id) }} />
          </div>
        );
      })}
    </div>
  );
}

const Cells = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-2 gap-x-4">{children}</div>;

/** One pair in few words: who you picked, over whom; once it's settled, how that came out. */
function Cell({ p, mine, called, stands = null, won = null }: { p: Pair; mine: string | undefined; called: Named; stands?: ReturnType<typeof pairStands>; won?: string | null }) {
  const f = p.faces.find((x) => x.id === (mine ?? won));
  const sub = !f ? "Not picked" : stands === "wrong" && won ? `${called(p.faces.find((x) => x.id === won)?.name ?? "")} lasted longer` : stands === "off" ? "Out the same night" : `${mine ? "over" : "outlasted"} ${and(others(p, f.id, called))}`;
  return (
    <span data-pair-stands={stands ?? "open"} className="flex min-h-[54px] items-center gap-2.5 border-t border-border py-1.5">
      <span className="relative flex-none">
        {f ? (
          <Face src={f.photo} name={f.name} out={stands === "wrong"} className="size-10 rounded-[2px] text-row" />
        ) : (
          <span className="flex size-10 gap-px overflow-hidden rounded-[2px]">
            {p.faces.map((x) => (
              <Face key={x.id} src={x.photo} name={x.name} className="h-10 min-w-0 flex-1 text-detail" />
            ))}
          </span>
        )}
        {(stands === "right" || stands === "wrong") && (
          <i aria-hidden className={`absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full ${stands === "right" ? "bg-good text-good-foreground" : "bg-secondary text-muted-foreground"}`}>
            {stands === "right" ? <Check className="size-2.5" strokeWidth={4} /> : <X className="size-2.5" strokeWidth={4} />}
          </i>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-caption block text-body">
          <FitName px={16}>{f ? called(f.name) : p.faces.map((x) => called(x.name)).join(" or ")}</FitName>
        </b>
        <small className="block text-detail leading-tight text-muted-foreground">{sub}</small>
      </span>
    </span>
  );
}

/** Your picks as faces alone, a line of them: a game's page once they're all in. */
export function PickedPairs({ q }: { q: QuestionView }) {
  const mine = mineIn(q.mine);
  return (
    <span aria-hidden data-pairs-picked className="mb-1.5 flex gap-1">
      {(q.pairs ?? []).map((p) => {
        const f = p.faces.find((x) => x.id === mine[p.key]);
        return f ? <Face key={p.key} src={f.photo} name={f.name} className="h-9 min-w-0 max-w-9 flex-1 rounded-[2px] text-detail" /> : null;
      })}
    </span>
  );
}

/** Locked: each pair as it's come out so far, yours marked, and how many everybody else has. */
export function PairsWent({ q, mine, people, called }: { q: QuestionView; mine: unknown; people: QuestionPerson[]; called: Named }) {
  const c = countPairs(q.pairs, mine, q.verdict);
  const picks = mineIn(mine);
  const earned = q.people.find((p) => p.you)?.earned ?? 0;
  const said = [c.right || c.wrong ? `${c.right} right` : null, c.wrong ? `${c.wrong} wrong` : null, c.left ? `${c.left} still to go` : null].filter(Boolean).join(" · ");
  return (
    <div data-question-result={q.verdict?.state ?? "waiting"} data-pairs-went>
      <p data-question-mine={c.picked ? "pairs" : "none"} className="mb-1.5 mt-2 flex items-baseline justify-between gap-3 text-row font-semibold">
        <span>{c.picked ? said || "None of them counted" : "No picks from you"}</span>
        {earned ? <b className="type-num text-num text-good">+{earned}</b> : null}
      </p>
      <Cells>
        {(q.pairs ?? []).map((p) => {
          const v = q.verdict?.state === "known" ? q.verdict.each?.[p.key] : undefined;
          return <Cell key={p.key} p={p} mine={picks[p.key]} called={called} stands={pairStands(q.verdict, p.key, mine)} won={v?.state === "known" ? v.right[0] : null} />;
        })}
      </Cells>
      {people.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2" data-question-people>
          {people.map((p) => {
            const t = countPairs(q.pairs, p.answer, q.verdict);
            return (
              <span key={p.playerId} className="flex items-center gap-1.5 text-sm" data-question-person={p.name}>
                {p.userId ? <Avatar id={p.userId} name={p.name} size={24} /> : null}
                <span className="text-muted-foreground">{p.name}</span>
                <b className="font-semibold">{t.right + t.wrong ? `${t.right} right` : `${t.picked} picked`}</b>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
