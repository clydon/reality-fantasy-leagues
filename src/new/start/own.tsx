"use client";

// Your own question, first on its page: the words, how it's answered, and which of the show's moments it's about, since our AI settles it from what happened (a question nothing can settle
// is never asked). The rest of the game, what it's worth and how often it's asked included, is the block's under it.
import { useState } from "react";
import type { Spec } from "@/lib/game/start-gallery/index.js";
import type { Input } from "../couch/gallery-bold/model";
import { Frame, Label, Levers, Picks } from "../manage/board/controls";
import type { On, Setting } from "./setting";

export interface OwnAsk {
  words: string;
  answer: "yesNo" | "person";
  moment: string | null;
  /** They chose it, so their words no longer change it. */
  picked: boolean;
}
export const NO_ASK: OwnAsk = { words: "", answer: "yesNo", moment: null, picked: false };

/** The show's moments our AI answers after each episode. */
const answered = (input: Input) => (input.sport ? [] : input.pg.moments.filter((m) => m.label && m.answeredBy !== "couch"));
/** Whether anybody can ask their own here: something has to settle it. */
export const canAsk = (input: Input): boolean => answered(input).length > 0;
/** The moment the words sound like: shared words, whatever their endings. */
function soundsLike(words: string, input: Input): string | null {
  const stem = (w: string) => w.replace(/(ies|es|s|ed|ing)$/, "");
  const cut = (t: string) => t.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map(stem);
  const ws = new Set(cut(words));
  const by = answered(input).map((m) => [m.id, cut(String(m.label)).filter((w) => ws.has(w)).length] as const).sort((a, b) => b[1] - a[1]);
  return by[0]?.[1] ? by[0][0] : null;
}

/** The game it is with this question in it, or why there's none to ask yet. */
export function withAsk(on: On, x: Setting, a: OwnAsk): { x: Setting; why: string | null } {
  const words = a.words.trim().replace(/\s+/g, " ");
  if (words.length < 3) return { x, why: "Ask it first" };
  if (!a.moment) return { x, why: "Say what it’s about" };
  // (What it's worth and how often it's asked were set on the one it takes the place of.)
  const was = ((x.g.spec.ask ?? []) as { own?: boolean; asked?: string; points?: number }[]).find((q) => q.own);
  const r = on.gm.ownQuestion(words, { answer: a.answer, asked: (was?.asked as "each" | undefined) ?? "each", points: was?.points ?? (a.answer === "yesNo" ? 1 : 2), by: "research", moment: a.moment }, on.input.pg);
  if (!r.question) return { x, why: r.why ?? "Ask it another way" };
  const rest = ((x.g.spec.ask ?? []) as { own?: boolean }[]).filter((q) => !q.own && was);
  const put = (s: Spec): Spec => ({ ...s, ask: [r.question, ...rest] }) as Spec;
  return { x: { ...x, came: put(x.came), g: { ...x.g, spec: put(x.g.spec) }, name: words.length > 40 ? `${words.slice(0, 39).trimEnd()}…` : words }, why: null };
}

const SHOWN = 6;
export function AskIt({ input, ask, onAsk }: { input: Input; ask: OwnAsk; onAsk: (a: OwnAsk) => void }) {
  const [all, setAll] = useState(false);
  const moments = answered(input);
  const set = (y: Partial<OwnAsk>) => onAsk({ ...ask, ...y, ...(y.words !== undefined && !ask.picked ? { moment: soundsLike(y.words, input) } : {}) });
  // The one it sounds like first, so it's in sight; one they chose stays where they found it.
  const listed = ask.moment && !ask.picked ? [...moments].sort((a, b) => Number(b.id === ask.moment) - Number(a.id === ask.moment)) : moments;
  const shown = all || listed.findIndex((m) => m.id === ask.moment) >= SHOWN ? listed : listed.slice(0, SHOWN);
  const one = input.nouns.person;
  return (
    <div data-own-ask className="mb-2 flex flex-col gap-2">
      <label className="flex h-[58px] items-center rounded-[4px] bg-card px-3.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground">
        <input data-own-words value={ask.words} onChange={(e) => set({ words: e.target.value })} placeholder="Does somebody cry?" aria-label="Your question" maxLength={199} enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="h-full min-w-0 flex-1 bg-transparent text-num font-bold outline-none placeholder:text-muted-foreground" />
      </label>
      <Levers>
        <Frame tall data="own.answer">
          <Label>Answered with</Label>
          <div className="mt-2.5"><Picks<OwnAsk["answer"]> name="Answered with" on={ask.answer} onPick={(answer) => set({ answer })} options={[{ v: "yesNo", says: "Yes or no" }, { v: "person", says: `${/^[aeiou]/i.test(one) ? "An" : "A"} ${one}` }]} /></div>
        </Frame>
        <Frame tall data="own.about">
          <Label>What it’s about</Label>
          <div className="mt-2.5"><Picks name="What it’s about" cols={2} on={ask.moment ?? undefined} onPick={(moment) => set({ moment, picked: true })} options={shown.map((m) => ({ v: m.id as string, says: String(m.label) }))} /></div>
          {shown.length < listed.length && <button type="button" data-own-more onClick={() => setAll(true)} className="nd-press mt-1.5 min-h-11 w-full rounded-[3px] bg-foreground/[.06] text-row font-bold">All {listed.length}</button>}
        </Frame>
      </Levers>
    </div>
  );
}
/** A kind about one thing that happens: which. */
export function Moments({ input, at, onPick }: { input: Input; at: string | null; onPick: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const of = answered(input);
  const shown = all || of.findIndex((m) => m.id === at) >= SHOWN ? of : of.slice(0, SHOWN);
  return (
    <Levers className="mb-2">
      <Frame tall data="moment">
        <Label>What it’s about</Label>
        <div className="mt-2.5"><Picks name="What it’s about" cols={2} on={at ?? undefined} onPick={onPick} options={shown.map((m) => ({ v: m.id as string, says: String(m.label) }))} /></div>
        {shown.length < of.length && <button type="button" data-moments-more onClick={() => setAll(true)} className="nd-press mt-1.5 min-h-11 w-full rounded-[3px] bg-foreground/[.06] text-row font-bold">All {of.length}</button>}
      </Frame>
    </Levers>
  );
}
