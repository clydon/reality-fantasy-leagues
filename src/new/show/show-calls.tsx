"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownUp, Check, ChevronRight, Eye, HelpCircle, Minus, MoreHorizontal, Plus, SlidersHorizontal, UserRound, X as Cross, Zap } from "lucide-react";
import { scoreApi, showCallsApi, type CallsRead, type CallView, type ScoreAdd, type ScoreIt } from "../data";
import { toast } from "../ui/toast";
import { CallTally } from "../sports/call-card";
import { Avatar } from "../ui/bars";
import { FoldButton, JustNow } from "../ui/fold";
import { Sheet } from "../ui/sheet";
import { CastFace } from "./live-view";
import { EVEN, ouOptions, shortGroupNames } from "@/lib/game/show-calls";

// Show calls' screens (docs/PLAN-show-calls.md step 5; the design: docs/design-round/night-game-journey.md, its mock
// .impeccable/mocks/night-game/): Make a game on the episode (the sports sheet's shape: chips, squares drawn as the answer, a setup
// of controls, Start it), the call card (the sports call card's anatomy: whose call and the time left on one small line, the
// question, answer buttons, faces on the answers once it closes, "You called it, +1"), and Score it's Calls waiting. What's offered
// is the server's (show-calls.ts callOffers: the rulebook, the stage, your point): nothing here decides what a show can ask.

type Offer = CallsRead["offers"][number];
type Chip = "now" | "calls" | "ou" | "h2h" | "own";
// The sports sheet's chips, as a show has them (BACKLOG 335): Over/under and Head to head only where the rulebook offers one.
const CHIPS: { id: Chip; label: string }[] = [
  { id: "now", label: "For now" },
  { id: "calls", label: "Call it" },
  { id: "ou", label: "Over/under" },
  { id: "h2h", label: "Head to head" },
  { id: "own", label: "Your own" },
];
const chipOf = (o: Offer): Chip => (o.form === "own" ? "own" : o.form === "ou" ? "ou" : o.form === "h2h" ? "h2h" : "calls");
/** A chip's squares at first view (the busy test: BACKLOG 335's review, rule 4); the rest behind its All, the sports sheet's twin. */
const FIRST = 4;
const ALL_WORDS: Partial<Record<Chip, string>> = { calls: "All calls", ou: "All over/unders", h2h: "All head to heads" };
/** How often something happens, said plainly: "About 2 an episode" (a count is only offered from once an episode up). */
const usualWords = (n: number) => (n >= 0.75 ? `about ${Math.round(n)} an episode` : n >= 0.3 ? "about every other episode" : "now and then");
const upFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const SPANS = [1, 2, 5];

/** mm:ss of an episode moment. */
export const clockWords = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}`;

/** A group's colour, from Score it's groups. */
const colourOf = (sc: ScoreIt | null, g: string) => sc?.groups.find((x) => x.name === g)?.color ?? "var(--color-edge)";

/** A square's picture: the answers themselves (the groups' colours, four faces, Yes and No). */
function Art({ o, sc, people }: { o: Offer; sc: ScoreIt | null; people: string[] }) {
  if (o.answers === "groups")
    return (
      <span className="flex gap-1.5" aria-hidden>
        {o.options.slice(0, 4).map((g) => (
          <i key={g} className="block h-[54px] w-[26px] rounded-[6px]" style={{ background: `linear-gradient(180deg, ${colourOf(sc, g)} 0 7px, color-mix(in srgb, ${colourOf(sc, g)} 30%, var(--color-secondary)) 7px)` }} />
        ))}
      </span>
    );
  if (o.form === "ou")
    return (
      <span className="flex items-center gap-1.5" aria-hidden>
        <span className="type-num text-[44px] leading-none">{o.options[0]?.replace(/^Under /, "") ?? ""}</span>
        <ArrowDownUp className="size-6" />
      </span>
    );
  // Head to head: two empty face frames, "or" between them (the two are yours to pick in the setup; real faces here read as a pick).
  if (o.form === "h2h")
    return (
      <span className="flex items-center gap-2" aria-hidden>
        <span className="grid size-10 place-items-center rounded-[8px] bg-foreground/[.08] text-muted-foreground outline-1 -outline-offset-1 outline-dashed outline-edge">
          <UserRound className="size-5" />
        </span>
        <span className="type-caption text-[15px] text-muted-foreground">or</span>
        <span className="grid size-10 place-items-center rounded-[8px] bg-foreground/[.08] text-muted-foreground outline-1 -outline-offset-1 outline-dashed outline-edge">
          <UserRound className="size-5" />
        </span>
      </span>
    );
  if (o.answers === "people" && sc)
    return (
      <span className="flex items-center -space-x-3" aria-hidden>
        {people.slice(0, 4).map((p) => (
          <CastFace key={p} name={p} sc={sc} size={34} />
        ))}
        {people.length > 4 && <span className="pl-4 text-[15px] font-extrabold text-muted-foreground">+{people.length - 4}</span>}
      </span>
    );
  // Sized to the square at 390 (its Yes and No ran past the edge beside the question's tile: PLAN-show-calls.md, Noticed; BACKLOG 342).
  return (
    <span className="flex min-w-0 items-center gap-1" aria-hidden>
      {o.form === "own" && (
        <span className="grid size-11 flex-none place-items-center rounded-[10px] bg-foreground/[.08]">
          <HelpCircle className="size-6" />
        </span>
      )}
      <span className="type-caption grid h-9 flex-none place-items-center rounded-[8px] bg-foreground/[.08] px-2.5 text-[18px]">Yes</span>
      <span className="type-caption grid h-9 flex-none place-items-center rounded-[8px] bg-foreground/[.08] px-2.5 text-[18px]">No</span>
    </span>
  );
}

/** A square's one line under its question: the segment (unless the question already names it), or what settles it. */
const subOf = (o: Offer) =>
  o.form === "own"
    ? "You and the couch say what happened"
    : o.form === "ou" && o.count
      ? o.count.sofar
        ? `${o.count.sofar} so far tonight`
        : o.count.usual != null
          ? upFirst(usualWords(o.count.usual))
          : "All episode, as it's scored"
      : o.form === "ou"
        ? "The couch says, research checks it"
        : o.form === "h2h"
          ? "Pick the two"
          : o.next
            ? "The next one, from your point"
            : o.segmentName && !o.question.includes(o.segmentName)
              ? o.segmentName
              : o.form === "anyone"
                ? "Any time tonight"
                : "";

export interface MakeCallBody {
  offer: string;
  span: number;
  bots?: number;
  question?: string;
  choices?: string[];
  answer?: string | null;
  line?: number;
  pair?: string[];
  people?: boolean;
  /** Your own question as an over/under (B0): its line and unit (minutes, votes, times, or ""). */
  ou?: boolean;
  unit?: string;
}

/** Your own question's answers: yes or no, the maker's own words, or the cast's faces. */
// "ou": your own over/under on a line in a unit (B0; its row in the setup is B4's).
type OwnKind = "yesNo" | "choices" | "people" | "ou";

/**
 * Make a game on the episode: the menu (For now: the first three the rules offer at your point and your own question; Call it:
 * every call left tonight; Your own), then a setup (the answers, yours tapped in it or later on the card, how long answers stay open,
 * the one line of what happens), Start it. Back goes from the setup to the menu, keeping what was set on that square.
 */
export function MakeCallSheet({ open, onClose, read, sc, episode, at, onStart, onEvery, solo = false }: { open: boolean; onClose: () => void; read: CallsRead | null; sc: ScoreIt | null; episode: number; at: number; onStart: (b: MakeCallBody) => Promise<boolean>; onEvery?: () => void; solo?: boolean }) {
  const [chip, setChip] = useState<Chip>("now");
  const [picked, setPicked] = useState<string | null>(null);
  // The chip's All list is open (Back from a setup picked there comes back to it).
  const [listing, setListing] = useState(false);
  const [kept, setKept] = useState<Record<string, { span: number; answer: string | null; question: string; own: OwnKind; choices: string[]; bots: number; line: number; pair: string[]; unit: string }>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const offers = read?.offers ?? [];
  const people = read?.people ?? [];
  const out = new Set(read?.out ?? []);
  const calls = offers.filter((o) => o.form !== "own");
  const own = offers.find((o) => o.form === "own") ?? null;
  const chips = CHIPS.filter((c) => c.id === "now" || c.id === "own" || offers.some((o) => chipOf(o) === c.id));
  const list = chip === "now" ? [...calls.slice(0, 3), ...(own ? [own] : [])] : offers.filter((o) => chipOf(o) === chip);
  // At most four at first view, most frequent first (the server's order); the rest behind All.
  const shown = chip === "now" || chip === "own" ? list : list.slice(0, FIRST);
  const most = Math.max(1, ...list.map((x) => x.usual ?? 0));
  const offer = offers.find((o) => o.id === picked) ?? null;
  // The square chosen was scored at your point while the sheet was open: the next one instead, said once.
  const moved = picked && !offer && picked !== "own" ? calls[0] ?? null : null;
  const o = offer ?? moved;
  // Computer players are optional (the user, 2026-12-02): off unless added; alone, offered at 2 from the start.
  const k = o ? (kept[o.id] ?? { span: 2, answer: null, question: "", own: "yesNo", choices: ["", ""], bots: solo ? 2 : 0, line: o.line ?? 2.5, pair: [], unit: "" }) : null;
  const set = (patch: Partial<NonNullable<typeof k>>) => o && k && setKept((x) => ({ ...x, [o.id]: { ...k, ...patch } }));
  const line = k?.line ?? 2.5;
  // An over/under on a count starts above what's been counted at your point, and never under 1.5 (0.5 asks what Anyone asks).
  const floor = o?.count ? Math.max(1.5, o.count.sofar + 0.5) : 0.5;
  const typed = (k?.choices ?? []).map((c) => c.trim()).filter(Boolean);
  const ownOptions = k?.own === "people" ? people : k?.own === "choices" ? typed : k?.own === "ou" ? ouOptions(k.line, k.unit) : ["Yes", "No"];
  const options = o
    ? o.form === "own"
      ? ownOptions
      : o.form === "h2h"
        ? (k?.pair ?? [])
        : o.answers === "people"
          ? people
          : o.form === "ou"
            ? [`Under ${line}`, `Over ${line}`]
            : o.options
    : [];
  const ownReady = k?.own !== "choices" || (typed.length >= 2 && new Set(typed.map((c) => c.toLowerCase())).size === typed.length);
  const closes = at + (k?.span ?? 2) * 60_000;
  const close = () => {
    setPicked(null);
    setListing(false);
    setFailed(false);
    onClose();
  };
  const start = async () => {
    if (!o || !k || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await onStart({
      offer: o.id, span: k.span, answer: options.includes(k.answer ?? "") ? k.answer : null, bots: k.bots,
      ...(o.form === "own" ? (k.own === "people" ? { question: k.question, people: true } : k.own === "ou" ? { question: k.question, ou: true, line: k.line, unit: k.unit } : { question: k.question, choices: k.own === "choices" ? typed : ["Yes", "No"] }) : {}),
      ...(o.form === "ou" ? { line: k.line } : {}),
      ...(o.form === "h2h" ? { pair: k.pair } : {}),
    });
    setBusy(false);
    if (ok) close();
    else setFailed(true);
  };
  const canStart = !!o && (o.form !== "own" || ((k?.question.trim().length ?? 0) >= 3 && ownReady)) && (o.form !== "h2h" || k?.pair.length === 2);
  // How it's decided, in one line before Start (R5).
  const how =
    o?.form === "own" || (o?.form === "ou" && !o.count)
      ? o?.form === "ou"
        ? "You and the couch say what happened. Research checks it after."
        : "You and the couch say what happened."
      : o?.form === "ou"
        ? `Over the moment the count passes ${line}, Under at the episode's end. Research corrects it if it's wrong.`
        : o?.form === "h2h" && o.versus?.by === "more"
          ? "Decided at the episode's end, from what's scored. Research corrects it if it's wrong."
          : o?.entry || o?.form === "who" || o?.form === "h2h"
            ? "Decided the moment someone scores it. Research corrects it if it's wrong."
            : "Research fills it in with tomorrow's results.";
  return (
    <Sheet
      open={open}
      tall
      onOpenChange={(x) => !x && close()}
      title={o ? (o.form === "own" ? "Your own question" : o.form === "ou" ? o.question.replace(/[\d.]+\?$/, `${line}?`) : o.question) : listing ? (ALL_WORDS[chip] ?? "Make a game") : "Make a game"}
      subtitle={<span data-call-sub>Episode {episode} · at your {clockWords(at)}</span>}
      back={o ? { label: "Back", onClick: () => { setPicked(null); setFailed(false); } } : listing ? { label: "Back", onClick: () => setListing(false) } : undefined}
      foot={
        o ? (
          <div data-call-foot-setup>
            {moved && <p data-call-moved className="mb-1 text-[14px] font-bold text-chyron-line">That&rsquo;s been scored at your point: {moved.question} instead</p>}
            {failed && <p data-call-failed className="mb-1 text-[14px] font-bold text-destructive">Didn&rsquo;t start. Try again.</p>}
            <p data-call-summary className="text-[14px] leading-snug text-muted-foreground">
              <b className="font-bold text-foreground">
                {o.form === "own" ? "Everyone answers your question." : `${solo ? "You" : "Everyone"}${k?.bots ? ` and ${k.bots} computer ${k.bots === 1 ? "player" : "players"}` : ""} call: ${o.question}`}
              </b> Answers close at {clockWords(closes)} in the
              episode, for everyone at their own point. {how}
            </p>
            <button type="button" data-call-start disabled={!canStart || busy} onClick={() => void start()} className="nd-press type-caption mt-2.5 grid h-14 w-full place-items-center rounded-[10px] bg-chyron text-[26px] text-chyron-foreground disabled:opacity-50">
              {failed ? "Try again" : "Start it"}
            </button>
          </div>
        ) : undefined
      }
    >
      {!o && listing ? (
        // All of a chip (the sports sheet's All stats, its twin): most likely first, how often each happens this season.
        <ul data-call-all={chip}>
          {list.map((x) => (
            <li key={x.id}>
              <button type="button" data-call-row={x.id} onClick={() => setPicked(x.id)} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2.5 text-left">
                <span className="min-w-0 flex-1">
                  <b className="block text-[16px] font-semibold leading-snug">{x.question}</b>
                  {x.usual != null && (
                    <span aria-hidden className="mt-1.5 block h-1 rounded-full bg-secondary">
                      <span className="block h-1 rounded-full bg-muted-foreground" style={{ width: `${Math.max(3, Math.round((Math.log10(x.usual + 1) / Math.log10(most + 1)) * 100))}%` }} />
                    </span>
                  )}
                </span>
                <span className="w-[92px] flex-none text-right text-[13px] leading-snug text-muted-foreground">{x.usual != null ? upFirst(usualWords(x.usual)) : subOf(x)}</span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : !o ? (
        <>
          <div role="tablist" aria-label="Kinds of game" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {chips.map((c) => (
              <button key={c.id} type="button" role="tab" aria-selected={chip === c.id} data-call-chip={c.id} onClick={() => setChip(c.id)} className={`nd-press h-11 flex-none rounded-full px-4 text-[15px] font-semibold ${chip === c.id ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}>
                {c.label}
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-2 text-[14px] leading-snug text-muted-foreground">
            <SlidersHorizontal className="mt-0.5 size-4 flex-none" aria-hidden />
            <span>One question on what happens next: everyone answers it in a tap, at their own point in the episode.</span>
          </p>
          {!read ? (
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[176px] animate-pulse rounded-[12px] bg-secondary" />
              ))}
            </div>
          ) : (
            <ul data-call-squares className="mt-3 grid grid-cols-2 gap-2.5">
              {shown.map((x) => (
                <li key={x.id} data-call-square={x.id} className="relative flex min-h-[176px] flex-col rounded-[12px] bg-secondary p-3">
                  <button type="button" aria-label={`${x.form === "own" ? "Your own question" : x.question}: set it up`} onClick={() => setPicked(x.id)} className="absolute inset-0 rounded-[12px] focus-visible:outline-2 focus-visible:outline-foreground" />
                  <div className="pointer-events-none flex min-h-[60px] items-center">
                    <Art o={x} sc={sc} people={people} />
                  </div>
                  <b className="pointer-events-none mt-3 text-[17px] font-bold leading-tight">{x.form === "own" ? "Your own question" : x.question}</b>
                  <span className="pointer-events-none mt-auto pt-2 text-[13px] leading-snug text-muted-foreground">{subOf(x)}</span>
                </li>
              ))}
            </ul>
          )}
          {read && list.length > shown.length && (
            <button type="button" data-call-all-open={chip} onClick={() => setListing(true)} className="nd-press mt-2.5 flex h-14 w-full items-center gap-3 rounded-[12px] px-4 text-left outline-1 -outline-offset-1 outline-edge">
              <span className="type-caption text-[26px] leading-none tabular-nums">{list.length}</span>
              <span className="flex-1 text-[15px] font-bold">{ALL_WORDS[chip]}</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </button>
          )}
          {onEvery && (
            <button type="button" data-call-every onClick={onEvery} className="nd-press mt-3 flex h-12 w-full items-center justify-center gap-1 text-[15px] font-bold text-muted-foreground">
              Every kind of game <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </>
      ) : (
        <div data-call-setup={o.id}>
          {o.form === "own" && (
            <>
              <Label>The question</Label>
              <input
                data-call-question
                value={k?.question ?? ""}
                maxLength={120}
                onChange={(e) => set({ question: e.target.value })}
                placeholder="Ask anything that happens tonight"
                aria-label="Your question"
                className="h-14 w-full rounded-[10px] bg-secondary px-3.5 text-[17px] font-bold outline-1 -outline-offset-1 outline-edge focus:outline-foreground"
              />
            </>
          )}
          {o.form === "own" && k && (
            <>
              <Label>Answered with</Label>
              <div role="radiogroup" aria-label="Answered with" className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["yesNo", "Yes or No"],
                    ["choices", "Your answers"],
                    ["people", sc?.words.people ? sc.words.people.replace(/^./, (c) => c.toUpperCase()) : "The cast"],
                  ] as [OwnKind, string][]
                ).map(([id, label]) => (
                  <button key={id} type="button" role="radio" aria-checked={k.own === id} data-call-own-kind={id} onClick={() => set({ own: id, answer: null })} className={`nd-press h-12 rounded-[8px] px-1 text-[15px] font-bold ${k.own === id ? "bg-foreground text-background" : "outline-[1.5px] -outline-offset-[1.5px] outline-edge"}`}>
                    {label}
                  </button>
                ))}
              </div>
              {k.own === "choices" && (
                <div data-call-choices className="mt-2.5 flex flex-col gap-2">
                  {k.choices.map((c, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        data-call-choice={i}
                        value={c}
                        maxLength={40}
                        onChange={(e) => set({ choices: k.choices.map((x, j) => (j === i ? e.target.value : x)), answer: null })}
                        placeholder={i === 0 ? "An answer" : i === 1 ? "Another" : "One more"}
                        aria-label={`Answer ${i + 1}`}
                        className="h-12 min-w-0 flex-1 rounded-[8px] bg-secondary px-3 text-[16px] font-bold outline-1 -outline-offset-1 outline-edge focus:outline-foreground"
                      />
                      {i >= 2 && (
                        <button type="button" aria-label={`Remove answer ${i + 1}`} onClick={() => set({ choices: k.choices.filter((_, j) => j !== i), answer: null })} className="nd-press grid size-12 flex-none place-items-center rounded-[8px] text-muted-foreground">
                          <Cross className="size-5" aria-hidden />
                        </button>
                      )}
                    </div>
                  ))}
                  {k.choices.length < 4 && (
                    <button type="button" data-call-add-choice onClick={() => set({ choices: [...k.choices, ""] })} className="nd-press flex h-11 items-center gap-1.5 self-start text-[15px] font-bold text-muted-foreground">
                      <Plus className="size-4" aria-hidden /> An answer <small className="font-semibold">· up to 4</small>
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {o.form === "ou" && k && (
            <>
              <Label>The line</Label>
              {/* The sports sheet's over/under control (make-game.tsx): − the number +. */}
              <div data-call-line className="flex items-center gap-4">
                <StepButton label="Lower the line" onClick={() => set({ line: Math.max(floor, line - 1), answer: null })} disabled={line <= Math.max(0.5, floor)}>
                  <Minus className="size-5" aria-hidden />
                </StepButton>
                <span className="type-caption min-w-[4ch] text-center text-[56px] leading-none tabular-nums" aria-live="polite">
                  {line}
                </span>
                <StepButton label="Raise the line" onClick={() => set({ line: Math.min(19.5, line + 1), answer: null })} disabled={line >= 19.5}>
                  <Plus className="size-5" aria-hidden />
                </StepButton>
              </div>
              <p data-call-line-note className="mt-2 text-[14px] text-muted-foreground">
                {o.count
                  ? [o.count.sofar ? `${o.count.sofar} so far, at your point` : "None yet, at your point", o.count.usual != null ? usualWords(o.count.usual) : null].filter(Boolean).join(" · ")
                  : "Votes against whoever leaves"}
              </p>
            </>
          )}
          {o.form === "h2h" && k && (
            <>
              <Label>
                The two <small className="ml-1.5 text-[13px] font-semibold normal-case tracking-normal text-muted-foreground">{k.pair.length === 2 ? "tap another to swap" : `tap ${2 - k.pair.length} more`}</small>
              </Label>
              <PickTwo people={people.filter((p) => !out.has(p))} sc={sc} pair={k.pair} onPair={(pair) => set({ pair, answer: pair.includes(k.answer ?? "") ? k.answer : null })} />
            </>
          )}
          {(o.form !== "h2h" || (k?.pair.length ?? 0) === 2) && options.length > 0 && (
            <>
              <Label>
                {o.form === "who" && o.many ? "Your call" : "The answers"}{" "}
                <small className="ml-1.5 text-[13px] font-semibold normal-case tracking-normal text-muted-foreground">
                  {o.form === "who" && o.many ? "more than one can be right · tap one" : "tap yours now, or on the card"}
                </small>
              </Label>
              <Answers options={options} kind={o.form === "own" && k?.own === "people" ? "people" : o.form === "own" && k?.own === "choices" ? "choices" : o.answers} sc={sc} mine={k?.answer ?? null} onPick={(a) => set({ answer: k?.answer === a ? null : a })} />
            </>
          )}
          <Label>Answers close in</Label>
          <div role="radiogroup" aria-label="Answers close in" className="grid grid-cols-3 gap-2">
            {SPANS.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={k?.span === m} data-call-span={m} onClick={() => set({ span: m })} className={`nd-press h-12 rounded-[8px] text-[15px] font-bold ${k?.span === m ? "bg-foreground text-background" : "outline-[1.5px] -outline-offset-[1.5px] outline-edge"}`}>
                {m} min
              </button>
            ))}
          </div>
          {k && (k.bots > 0 || solo) ? (
            <>
              <Label>
                Computer players <small className="ml-1.5 text-[13px] font-semibold normal-case tracking-normal text-muted-foreground">someone to beat</small>
              </Label>
              <div data-call-bots className="flex items-center gap-4">
                <button type="button" aria-label="One fewer computer player" disabled={k.bots === 0} onClick={() => set({ bots: Math.max(0, k.bots - 1) })} className="nd-press grid size-12 place-items-center rounded-[8px] text-[22px] font-bold outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-40">
                  −
                </button>
                <span className="type-num w-6 text-center text-[36px]" aria-live="polite">
                  {k.bots}
                </span>
                <button type="button" aria-label="One more computer player" disabled={k.bots === 5} onClick={() => set({ bots: Math.min(5, k.bots + 1) })} className="nd-press grid size-12 place-items-center rounded-[8px] text-[22px] font-bold outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-40">
                  +
                </button>
              </div>
            </>
          ) : (
            <button type="button" data-call-add-bots onClick={() => set({ bots: 2 })} className="nd-press mt-4 flex h-11 items-center gap-1.5 text-[15px] font-bold text-muted-foreground">
              + Add computer players <small className="font-semibold">· optional</small>
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-2.5 mt-5 text-[13px] font-extrabold uppercase tracking-[.1em] text-muted-foreground first:mt-1">{children}</p>;
}

/** The sports sheet's step button (make-game.tsx's StepButton, its look). */
function StepButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="nd-press grid size-12 place-items-center rounded-[6px] outline-1 -outline-offset-1 outline-edge disabled:opacity-40">
      {children}
    </button>
  );
}

/**
 * A head to head's two, picked from the cast still in at your point: the answers' face grid, two can be on (a third tap swaps out the
 * one picked first; a tap on one picked takes it off).
 */
function PickTwo({ people, sc, pair, onPair }: { people: string[]; sc: ScoreIt | null; pair: string[]; onPair: (p: string[]) => void }) {
  return (
    <div role="group" aria-label="The two" data-call-pick-two className="grid grid-cols-4 gap-2">
      {people.map((p) => {
        const on = pair.includes(p);
        return (
          <button
            key={p}
            type="button"
            aria-pressed={on}
            data-call-pick={p}
            onClick={() => onPair(on ? pair.filter((x) => x !== p) : [...pair, p].slice(-2))}
            className={`nd-press relative flex flex-col items-center gap-1 rounded-[8px] px-1 py-1.5 text-center text-[13px] font-bold ${on ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}
          >
            {sc ? <CastFace name={p} sc={sc} size={50} /> : null}
            <span className="w-full truncate">{p.split(" ")[0]}</span>
            {on && <Check className="absolute right-1 top-1 size-4 stroke-[3]" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

/**
 * A call's answers as buttons (the sports card's): groups with their colour, people as faces with their names (four across, the
 * rest behind "+N"), Yes / No or the maker's own. Faces of who called each once it's closed (`who`). A tap on yours takes it back.
 */
function Answers({ options, kind, sc, mine, onPick, who, right, disabled }: {
  options: string[];
  kind: CallView["answers"];
  sc: ScoreIt | null;
  mine: string | null;
  onPick?: (a: string) => void;
  who?: Map<string, { name: string; you: boolean; key: string }[]>;
  /** What happened: the right answer (or answers, where several can be). */
  right?: string[] | null;
  disabled?: boolean;
}) {
  const [all, setAll] = useState(false);
  const two = kind === "two" && !!sc;
  const faces = (kind === "people" || kind === "two") && !!sc;
  const shown = faces && !all && options.length > 8 ? options.slice(0, 7) : options;
  const short = kind === "groups" ? shortGroupNames(options) : null;
  const label = (a: string) => short?.get(a) ?? a;
  // Three across leaves about 75 px for a name: a word longer than that ("Gladiators") stacks the three as rows instead.
  const across = options.length !== 3 || options.every((a) => label(a).split(/\s+/).every((w) => w.length <= 8));
  return (
    <div role="radiogroup" className={`grid gap-2 ${two ? "grid-cols-2" : faces ? "grid-cols-4" : !across ? "grid-cols-1" : options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {shown.map((a) => {
        const on = mine === a;
        const won = !!right?.includes(a);
        const lost = on && !!right && !won;
        const by = who?.get(a) ?? [];
        return (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={on}
            data-call-answer={a}
            disabled={disabled}
            aria-label={`${a}${on ? ". Your call. Double tap to take it back" : ""}`}
            onClick={() => onPick?.(a)}
            className={`nd-press relative flex disabled:opacity-100 ${faces ? "flex-col items-center gap-1 rounded-[8px] px-1 py-1.5 text-center" : "min-h-12 items-center gap-2 rounded-[6px] px-2.5 text-left"} text-[15px] font-bold ${
              on ? "bg-foreground text-background" : won ? "bg-secondary outline-[1.5px] -outline-offset-[1.5px] outline-good" : "outline-1 -outline-offset-1 outline-edge"
            }`}
          >
            {faces ? <CastFace name={a} sc={sc!} size={two ? 64 : 50} /> : kind === "groups" ? <i aria-hidden className="block h-[22px] w-3 flex-none rounded-[3px]" style={{ background: colourOf(sc, a) }} /> : null}
            {/* Faces carry first names, as Score it's do (the full name is the button's label). */}
            {/* Anything else wraps to a second line rather than cutting off ("Orange …"). */}
            <span className={faces ? "w-full truncate text-[13px]" : "line-clamp-2 min-w-0 flex-1 break-words py-1 leading-tight"}>{faces ? a.split(" ")[0] : label(a)}</span>
            {won && <Check className="size-4 flex-none stroke-[3] text-good" aria-label="What happened" />}
            {lost && <Cross className="size-4 flex-none stroke-[3]" aria-label="Not this time" />}
            {by.length > 0 && !won && !lost && (
              <span className="flex flex-none -space-x-1" aria-label={by.map((f) => (f.you ? "You" : f.name)).join(", ")}>
                {by.slice(0, 3).map((f) => (
                  <Avatar key={f.key} id={f.key} name={f.name} size={16} />
                ))}
              </span>
            )}
          </button>
        );
      })}
      {shown.length < options.length && (
        <button type="button" data-call-more onClick={() => setAll(true)} aria-label={`${options.length - shown.length} more`} className="nd-press type-caption grid place-items-center rounded-[8px] text-[20px] text-muted-foreground outline-1 -outline-offset-1 outline-edge">
          +{options.length - shown.length}
        </button>
      )}
    </div>
  );
}

/** Score it's write for a call's answer, from the call itself (its shortcut, the card's What happened?); null when it can't be. */
export function scoreFor(v: CallView, answer: string): ScoreAdd | null {
  if (!v.entry) return null;
  if (v.form === "leaves") return { entry: v.entry, out: true, people: [answer], call: v.id, at: 0 };
  if (v.form === "who") return { entry: v.entry, moment: v.scoreMoment ?? undefined, people: [answer], call: v.id, at: 0 };
  if (v.form === "wins") return v.answers === "groups" ? { entry: v.entry, moment: v.scoreMoment ?? undefined, group: answer, call: v.id, at: 0 } : { entry: v.entry, moment: v.scoreMoment ?? undefined, people: [answer], call: v.id, at: 0 };
  return null;
}

/** Calls undecided at your point that Score it can settle (its Calls waiting). */
export const waitingOf = (calls: CallView[]) => calls.filter((v) => v.openness !== "notYet" && !v.decision && !v.letGo && !v.carriedTo && !!v.entry && v.form !== "own");

export interface CardActs {
  answer: (v: CallView, a: string | null) => void;
  score: (v: CallView, a: string) => void;
  say: (v: CallView, a: string) => void;
  end: (v: CallView) => void;
  /** Its maker deletes it while it's open (the live view's clock): gone for everyone. Absent where there's no clock. */
  remove?: (v: CallView) => void;
  carry: (v: CallView) => void;
  letGo: (v: CallView) => void;
}

/**
 * A call, as the sports call card draws one: whose call and the time left (or Closed, Decided), the question, its answers (buttons
 * while it's open, the same with everyone's faces once closed, the compact row once it's decided), the line under it, and the ways
 * to settle it: Score it or tomorrow's results, What happened? when nobody's scored it, the couch's say on its own question, Carry
 * it once research says it wasn't shown.
 */
export function ShowCallCard({ v, sc, at, acts, busy, fold }: { v: CallView; sc: ScoreIt | null; at: number | null; acts: CardActs; busy?: boolean; fold?: { onFold: () => void; just: boolean } }) {
  const [uncovered, setUncovered] = useState(false);
  const [ending, setEnding] = useState(false);
  const open = v.openness === "open";
  // While it's open on your clock you can still take it back entirely (the server says no once it's closed or decided).
  const canDelete = !!acts.remove && at != null;
  const d = v.decision;
  const decided = !!d?.answer && (!d.covered || uncovered);
  const covered = !!d?.covered && !uncovered;
  const left = at == null ? null : Math.max(0, v.closesAtMs - at);
  const who = new Map<string, { name: string; you: boolean; key: string }[]>();
  for (const c of v.called ?? []) who.set(c.answer, [...(who.get(c.answer) ?? []), { name: c.name, you: c.you, key: c.who }]);
  const waiting = !open && !d && v.openness === "closed" && !v.letGo && !v.carriedTo;
  // The couch says what happened on its own question and the vote's over/under (research checks it after); the rest are scored.
  const says = v.says;
  const rights = d?.answers?.length ? d.answers : d?.answer && d.answer !== EVEN ? [d.answer] : [];
  const even = decided && d!.answer === EVEN;
  const when = open ? (left != null ? `${clockWords(left)} left` : "Open until you start") : decided ? "Decided" : v.carriedTo ? "Carried" : "Closed";
  const foot = decided
    ? even
      ? `${v.versus === "lasts" ? "Both still in" : "Level"} · no points either way`
      : v.yours && rights.includes(v.yours)
        ? `${d!.answer} · You called it, +1`
        : `${d!.answer}${v.yours ? ` · You had ${v.yours}` : ""}`
    : open
      ? `${v.count} in · ${v.yours ? "change it until it closes" : "one tap"}`
      : v.carriedTo
        ? "Carried to the next episode · calls change until it starts"
        : v.letGo
          ? "Let go · no points either way"
          : `Closed · ${v.count} in`;
  return (
    <section data-show-call={v.id} data-call-state={decided ? "decided" : covered ? "covered" : open ? "open" : "closed"} aria-label={`${v.maker.you ? "Your" : `${v.maker.name}'s`} call: ${v.question}`} className="rounded-[12px] bg-card p-3">
      <div className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold">
        <Avatar id={v.maker.userId} name={v.maker.name} size={20} />
        <span className="min-w-0 truncate">{v.maker.you ? "Your call" : `${v.maker.name}'s call`}</span>
        {fold?.just && <JustNow />}
        <span className="ml-auto flex-none font-semibold tabular-nums text-muted-foreground">{fold?.just ? "" : when}</span>
        {v.maker.you && open && !ending && (
          <button type="button" data-call-more-menu aria-label={canDelete ? "End or delete this call" : "End this call"} onClick={() => setEnding(true)} className="-my-1 -mr-1 grid size-8 place-items-center rounded-full text-muted-foreground">
            <MoreHorizontal className="size-4" />
          </button>
        )}
        {fold && <FoldButton onFold={fold.onFold} label={v.question} />}
      </div>
      <p className="type-caption text-[20px] leading-tight">{v.question}</p>
      {v.next && <p className="mt-1 text-[13px] text-muted-foreground">The next one after {clockWords(v.madeAtMs)} · not the one before it</p>}
      <div className="mt-2.5">
        {covered ? (
          <button type="button" data-call-uncover onClick={() => setUncovered(true)} className="nd-press flex h-14 w-full items-center justify-center gap-2 rounded-[8px] bg-secondary text-[15px] font-extrabold">
            <Eye className="size-4" aria-hidden />
            Decided · tap to see
          </button>
        ) : (
          <Answers
            options={decided && v.answers !== "two" ? v.options.filter((a) => rights.includes(a) || a === v.yours || who.has(a)) : v.options}
            kind={v.answers}
            sc={sc}
            mine={v.yours}
            right={decided ? rights : null}
            who={open ? undefined : who}
            disabled={busy || (!open && !waiting) || (waiting && !says && !v.entry)}
            onPick={(a) => (open ? acts.answer(v, v.yours === a ? null : a) : waiting ? (says ? acts.say(v, a) : acts.score(v, a)) : undefined)}
          />
        )}
      </div>
      {decided && d!.split && !d!.corrected && <p className="mt-2 text-[13px] text-muted-foreground">Two answers came in: the most recent counts. Tap the right one to say so.</p>}
      {(open || waiting) && !covered && (
        <p data-call-hint className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
          <Zap className="mt-px size-3.5 flex-none" aria-hidden />
          {v.sofar != null && v.line != null ? (
            <span data-call-count>
              <b className="text-foreground">{v.sofar ? `${v.sofar} so far` : "None yet"}</b> · {waiting ? `Under at the end unless it passes ${v.line}` : `Over once it passes ${v.line}`}. Score each one in Score it.
            </span>
          ) : says ? (
            <span>{waiting ? <><b className="text-foreground">What happened?</b> Tap it when you see it.</> : "Say what happened on this card when you see it."}</span>
          ) : v.entry || v.form === "who" || v.form === "h2h" ? (
            <span>{waiting && v.entry ? <><b className="text-foreground">What happened?</b> Tap it to score it for the couch, or it&rsquo;s filled in with tomorrow&rsquo;s results.</> : <><b className="text-foreground">Score it</b> when it happens, or it&rsquo;s filled in with tomorrow&rsquo;s results.</>}</span>
          ) : (
            <span>It&rsquo;s filled in with tomorrow&rsquo;s results.</span>
          )}
        </p>
      )}
      {v.canCarry && (
        <div data-call-carry className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
          <p className="min-w-0 flex-[1_1_160px] text-[13.5px] text-muted-foreground">
            <b className="block text-[15px] text-foreground">Not shown this episode</b>
            Carry it to the next one, everyone&rsquo;s calls kept?
          </p>
          <button type="button" data-call-letgo disabled={busy} onClick={() => acts.letGo(v)} className="nd-press h-10 rounded-full bg-secondary px-4 text-[14px] font-bold">
            Let it go
          </button>
          <button type="button" data-call-carry-it disabled={busy} onClick={() => acts.carry(v)} className="nd-press h-10 rounded-full bg-foreground px-4 text-[14px] font-bold text-background">
            Carry it
          </button>
        </div>
      )}
      {ending ? (
        <div data-call-end-ask className="mt-2 flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-[1_1_100%] text-[13px] leading-snug">
            <b>{canDelete ? "End it or delete it?" : "End it?"}</b> {v.count > 1 ? `${v.count - 1} ${v.count === 2 ? "has" : "have"} answered.` : "Nobody else has answered."}
            {canDelete && <span className="text-muted-foreground"> Ending stops new answers and keeps these. Deleting takes it away for everyone.</span>}
          </span>
          <button type="button" onClick={() => setEnding(false)} className="nd-press ml-auto h-9 rounded-full bg-secondary px-3.5 text-[14px] font-bold">
            Keep it
          </button>
          <button type="button" data-call-end onClick={() => { setEnding(false); acts.end(v); }} className="nd-press h-9 rounded-full bg-foreground px-3.5 text-[14px] font-bold text-background">
            End it
          </button>
          {canDelete && (
            <button type="button" data-call-delete onClick={() => { setEnding(false); acts.remove!(v); }} className="nd-press h-9 rounded-full bg-live px-3.5 text-[14px] font-bold text-live-foreground">
              Delete
            </button>
          )}
        </div>
      ) : (
        <p data-call-foot aria-live="polite" className={`mt-2 text-[13px] ${decided && !!v.yours && rights.includes(v.yours) ? "font-bold text-good" : "text-muted-foreground"}`}>
          {foot}
        </p>
      )}
    </section>
  );
}

/** Score it's Calls waiting: each call undecided at your point, its answers a tap from scoring what happened. */
export function CallsWaiting({ calls, sc, onScore }: { calls: CallView[]; sc: ScoreIt; onScore: (v: CallView, a: string) => void }) {
  if (!calls.length) return null;
  return (
    <div data-calls-waiting className="mb-4">
      <p className="mb-2 text-[13px] font-extrabold uppercase tracking-[.1em] text-muted-foreground">
        Calls waiting <small className="ml-1.5 text-[13px] font-semibold normal-case tracking-normal">tap what happened</small>
      </p>
      <div className="flex flex-col gap-2">
        {calls.map((v) => (
          <div key={v.id} data-call-waiting={v.id} className="rounded-[12px] bg-card p-3 outline-[1.5px] -outline-offset-[1.5px] outline-edge">
            <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-muted-foreground">
              <Avatar id={v.maker.userId} name={v.maker.name} size={18} />
              {v.maker.you ? "Your call" : `${v.maker.name}'s call`} · {v.count} in
            </p>
            <p className="mt-1 text-[16px] font-bold">{v.question}</p>
            <div className="mt-2">
              <Answers options={v.options} kind={v.answers} sc={sc} mine={null} onPick={(a) => onScore(v, a)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The game button at the thumb (the Games tab's own icon), wearing the ring of an open call's time left. */
export function GameButton({ onClick, left, of, bar = false }: { onClick: () => void; left: number | null; of: number; bar?: boolean }) {
  // In the chat bar (W1) it's the sports bar's round 44 px button; the ring runs just inside its edge.
  const box = bar ? 44 : 56;
  const r = box / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <button type="button" data-call-game onClick={onClick} aria-haspopup="dialog" aria-label={`Make a game on this episode${left != null ? `. A call is open, ${Math.ceil(left / 1000)} seconds left` : ""}`} className={`nd-press relative grid flex-none place-items-center bg-card ${bar ? "size-11 rounded-full" : "h-14 rounded-[10px]"}`}>
      <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <line x1="6" x2="10" y1="11" y2="11" />
        <line x1="8" x2="8" y1="9" y2="13" />
        <line x1="15" x2="15.01" y1="12" y2="12" />
        <line x1="18" x2="18.01" y1="10" y2="10" />
        <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
      </svg>
      {left != null && (
        <svg viewBox={`0 0 ${box} ${box}`} className="pointer-events-none absolute inset-0 size-full -rotate-90 motion-reduce:hidden" aria-hidden>
          <circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke="var(--color-chyron)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, left / of))} />
        </svg>
      )}
    </button>
  );
}

/** Undo's toast for a call just made, read by the caller. */
export const UNDO_WORDS = { made: "Made · the couch hears in 10 s", alone: "Made", carried: "Carried to the next episode · the couch is told" };

/**
 * The couch's calls on an episode you haven't started (Tonight, behind; the journey's "Behind without the live view"): read with no
 * clock (open until you start watching), the ones still waiting on you counted for Tonight's row.
 */
export function useCallsBefore(seasonId: string | null, couchId: string | null, n: number | null) {
  const [read, setRead] = useState<CallsRead | null>(null);
  const [sc, setSc] = useState<ScoreIt | null>(null);
  const load = useCallback(async () => {
    if (!seasonId || !n) return;
    try {
      setRead(await showCallsApi.read(seasonId, couchId, n, null));
    } catch {
      setRead(null);
    }
  }, [seasonId, couchId, n]);
  useEffect(() => {
    if (!seasonId || !n) return;
    let on = true;
    showCallsApi.read(seasonId, couchId, n, null).then(
      (r) => on && setRead(r),
      () => on && setRead(null)
    );
    return () => {
      on = false;
    };
  }, [seasonId, couchId, n]);
  useEffect(() => {
    if (!seasonId || !n || !read?.calls.length || sc) return;
    scoreApi.shapes(seasonId, couchId, n).then(setSc, () => {});
  }, [seasonId, couchId, n, read, sc]);
  const waiting = (read?.calls ?? []).filter((v) => v.openness === "open" && !v.yours && !v.maker.you);
  return { read, sc, waiting, load };
}

/** The calls on an episode, answered before you start: each card, your call a tap (it closes for you once you start watching). */
export function CallsBeforeSheet({ open, onClose, seasonId, couchId, n, title, before }: { open: boolean; onClose: () => void; seasonId: string; couchId: string | null; n: number; title: string; before: ReturnType<typeof useCallsBefore> }) {
  const [busy, setBusy] = useState(false);
  const write = async (f: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
      await before.load();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const nothing = () => {};
  const acts: CardActs = {
    answer: (v, a) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { answer: a, before: true })),
    score: nothing,
    say: nothing,
    end: (v) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { end: true })),
    carry: nothing,
    letGo: nothing,
  };
  const calls = (before.read?.calls ?? []).filter((v) => v.openness === "open");
  return (
    <Sheet open={open} onOpenChange={(x) => !x && onClose()} title="The couch's calls" subtitle={title}>
      <div data-calls-before className="flex flex-col gap-2">
        {calls.map((v) => (
          <ShowCallCard key={v.id} v={v} sc={before.sc} at={null} acts={acts} busy={busy} />
        ))}
        <p className="mt-1 text-[14px] leading-snug text-muted-foreground">
          Answer them now, before you start. Or start watching in the live view and each one meets you at its moment, with the same time
          everyone had. How each went stays covered until you reach it.
        </p>
      </div>
    </Sheet>
  );
}

/**
 * The calls on the episode you last watched (Tonight's You last watched chapter): the night's tally and each call as it went, the
 * couch's say on its own question still to give, and, the morning after, research's corrections and Carry it to the next episode
 * where research says it wasn't shown. Nothing when the episode had no calls. Watchers too: a call is anyone's on the couch.
 */
export function CallsAfter({ seasonId, couchId, n, title }: { seasonId: string; couchId: string | null; n: number; title: string }) {
  const calls = useCallsBefore(seasonId, couchId, n);
  const [busy, setBusy] = useState(false);
  const list = calls.read?.calls ?? [];
  if (!list.length) return null;
  const write = async (f: () => Promise<unknown>, after?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
      await calls.load();
      if (after) toast(after);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const nothing = () => {};
  const acts: CardActs = {
    answer: nothing,
    score: nothing,
    end: nothing,
    say: (v, a) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { said: a, at: v.closesAtMs })),
    carry: (v) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { carry: true }), "Carried to the next episode · the couch is told"),
    letGo: (v) => void write(() => showCallsApi.act(seasonId, couchId, n, v.id, { letGo: true })),
  };
  return (
    <section data-calls-after={n} className="mx-4 mt-[26px]">
      <p className="type-caption pb-1.5 text-[13px] tracking-[0.06em] text-muted-foreground">Calls on {title}</p>
      {list.some((v) => v.decision?.answer) && <CallTally rows={calls.read!.tally} />}
      <div className="flex flex-col gap-2">
        {list.map((v) => (
          <ShowCallCard key={v.id} v={v} sc={calls.sc} at={null} acts={acts} busy={busy} />
        ))}
      </div>
    </section>
  );
}
