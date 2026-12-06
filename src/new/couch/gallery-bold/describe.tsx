"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import type { GameWordsResult } from "@/lib/server/game-words";
import { etaWords } from "@/lib/season-fill";
import { wizardApi } from "../../data";
import { useNow } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { jobKey, pickIn, runJob, setLooking, useJobs, type Job } from "./ai-jobs";
import { Pictogram } from "./icons";
import { say, searchBases, type Input } from "./model";
import { BaseSquare, FOCUS, Label } from "./parts";

// Describe your game (docs/PLAN-start-a-game-redo.md B1; the bold pass's Describe, Round 2's fixture made real): your words, our AI's
// one turn (the wait, about 40 seconds, kept past the sheet: ai-jobs.ts), its errors (away, today's asks used, no game in the words),
// and the result as the design drew it: What we heard (what made it in marked, what can't count yet struck), One thing to settle (our
// check's questions; an answer our check can't make alone goes back to our AI as a typed change), then Start it or Open it to change
// more. A moment the show doesn't track yet can be added for research from here, as today's wizard did.

type Result = Extract<GameWordsResult["result"], { spec: unknown }>;
/** E1d: the computer players their words asked for (our check's offer), for Who's playing. */
type BotsHeard = NonNullable<Result["offers"]["bots"]>;
/** D4: a game the answer offers, built already. */
type Option = NonNullable<Result["choices"]>[number];

/** What the wait expects (the bot's ask with search off, ahead of its queue): the wait's words count down from it (etaWords). */
const EXPECT_MS = 40_000;

const EXAMPLES = ["Each episode, pick who goes home; a bonus for calling the winner", "Draft 3 each, no negative points, most points wins", "Head to head every week, only the challenges count"];

export function DescribeBody({
  input,
  words: initial,
  bases,
  art = null,
  onOpen,
  onStart,
  onBase,
  onAdded,
}: {
  input: Input;
  words: string;
  bases: Base[];
  /** The show's art, behind a picked game's card (D4). */
  art?: string | null;
  /** The game our AI made, opened on its screen to change more. */
  onOpen: (spec: Spec, name: string, bots?: BotsHeard) => void;
  /** Start it as it is. */
  onStart: (spec: Spec, name: string, askId: string, bots?: BotsHeard) => void;
  /** A base by tapping instead (the closest to their words). */
  onBase: (b: Base) => void;
  /** A moment added to the season for research: the page read again. */
  onAdded: () => void;
}) {
  const job = useJobs()[jobKey(input.seasonId)] ?? null;
  const [words, setWords] = useState(job?.words ?? initial);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setLooking(input.seasonId);
    return () => setLooking(null);
  }, [input.seasonId]);
  const build = (text: string) => {
    const w = text.trim();
    if (!w) return toast.quiet("Say the game in your words first");
    setEditing(false);
    runJob({ seasonId: input.seasonId, couchId: input.couch.id, words: w }, (ask) => wizardApi.words(input.seasonId, input.couch.id, w, ask));
  };
  const err = job?.state === "error" ? job.error ?? null : null;
  const r = job?.state === "done" ? job.result?.result ?? null : null;
  const nothing = !!r && (r.state === "unreadable" || r.state === "none");
  // Our bot down (503) or failing (502: its message is the bot's own internals) reads as away; neither counts against the day.
  const which = err?.status === 503 || err?.status === 502 ? "away" : err?.status === 429 ? "used" : nothing ? "none" : err ? "other" : null;
  // The same words again can work: our AI away, a lost connection, a server's failure (not a refusal of the words: a 4xx).
  const retry = which === "away" || (which === "other" && !(err!.status >= 400 && err!.status < 500));
  const closest = searchBases(words, bases).slice(0, 2);
  const now = useNow(job?.state === "wait");

  // Change the words from an answer: the answer is kept until a new one comes (Back to the answer: a mis-tap costs nothing).
  const answered = editing && !which && job?.state === "done";
  if (!job || editing || which) {
    return (
      <div data-gallery-describe={which ?? "compose"} className="flex flex-col gap-3">
        <div>
          <label htmlFor="describe-words" className="type-caption mb-1.5 block text-[13px] tracking-[0.05em] text-muted-foreground">
            Your game, in your words
          </label>
          <textarea
            id="describe-words"
            data-gallery-describe-words
            value={words}
            onChange={(e) => setWords(e.target.value)}
            maxLength={2000}
            placeholder="Say it like you'd tell the couch"
            className="min-h-28 w-full resize-none rounded-[4px] border border-input bg-background p-3 text-[16px] leading-[1.45] outline-none placeholder:text-muted-foreground/70 focus:border-chyron-line"
          />
        </div>
        {which && which !== "used" && !editing && (
          <div role="alert" className="rounded-[4px] border border-dashed border-edge p-3">
            <b className="block text-[15px] font-semibold">{which === "away" ? "Our AI is away right now" : which === "none" ? "No game in those words yet" : "That one didn't build"}</b>
            <p className="mt-1 text-[14px] leading-snug text-muted-foreground">
              {which === "away"
                ? "That one didn't count, and your words are kept. Everything in the gallery works by tapping: the closest games are below."
                : which === "none"
                  ? "Our AI couldn't find what everyone does or how someone wins. Say it like you'd tell the couch."
                  : err?.message}
            </p>
          </div>
        )}
        {which === "used" ? (
          <div role="alert" className="rounded-[4px] border border-dashed border-edge p-3">
            <b className="block text-[15px] font-semibold">That&rsquo;s today&rsquo;s asks</b>
            <p className="mt-1 text-[14px] leading-snug text-muted-foreground">More tomorrow; your words are kept. Every game in the gallery still works by tapping.</p>
          </div>
        ) : (
          <button type="button" data-gallery-describe-build onClick={() => build(words)} className={`nd-press type-caption flex h-[52px] w-full items-center justify-center rounded-[3px] text-[20px] ${words.trim() ? "bg-chyron text-chyron-foreground" : "bg-secondary text-muted-foreground"} ${FOCUS}`}>
            {retry ? "Try again" : "Build it"}
          </button>
        )}
        {answered && (
          <button type="button" data-gallery-describe-back onClick={() => setEditing(false)} className={`nd-press h-12 w-full rounded-[3px] text-[15px] font-bold outline-1 -outline-offset-1 outline-input ${FOCUS}`}>
            Back to the answer
          </button>
        )}
        <p className="text-[13px] leading-snug text-muted-foreground">
          Our AI reads {input.label}&rsquo;s rules and moments and writes a game our engine can play, in about 40 seconds{input.asksLeft != null ? ` · ${input.asksLeft} asks left today` : ""}. You see what it heard before anything starts.
        </p>
        {which && closest.length > 0 ? (
          <div>
            <Label>Closest by tapping</Label>
            <div className="grid grid-cols-2 gap-3">
              {closest.map(({ base }) => (
                <BaseSquare key={base.id} base={base} state="plays" onOpen={() => onBase(base)} />
              ))}
            </div>
          </div>
        ) : !which ? (
          <div>
            <Label>Or start from one of these</Label>
            <div className="flex flex-col gap-2">
              {EXAMPLES.map((x) => (
                <button key={x} type="button" onClick={() => setWords(x)} className="nd-press min-h-12 rounded-[4px] border border-input px-3 py-2.5 text-left text-[14px] leading-snug">
                  {x}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }
  if (job.state === "wait")
    return (
      <div data-gallery-describe="wait" className="flex flex-col items-start gap-3">
        <p className="text-[15px] leading-snug">&ldquo;{job.words}&rdquo;</p>
        <div className="w-full rounded-[4px] bg-secondary p-3">
          <span className="type-caption text-[17px]">Our AI is building it</span>
          <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-background">
            <i className="roll-sweep absolute inset-y-0 left-0 w-1/3 rounded-full bg-foreground/70" />
          </div>
          <p data-gallery-describe-eta className="mt-2 text-[13px] text-muted-foreground">
            {etaWords(Math.max(0, now - job.started), EXPECT_MS)}. Leave if you like: we&rsquo;ll tell you when it&rsquo;s in.
          </p>
        </div>
      </div>
    );
  const again = () => {
    setWords(job.words);
    setEditing(true);
  };
  const res = r as Result;
  if (res.state === "choice" || res.meant) return <Choosing input={input} job={job} r={res} bases={bases} art={art} onOpen={onOpen} onStart={onStart} onBase={onBase} onWords={again} />;
  return <Heard input={input} job={job} r={res} onOpen={onOpen} onStart={onStart} onAdded={onAdded} onWords={again} />;
}

/**
 * D4 (docs/design-round/describe-choice-shape.md, its check describe-choice-check.md, and the user's "polished and approachable,
 * not gimmicky" round): the words fit more than one game. A plain question; the games in one quiet list, the closest picked to
 * begin with (rows that never move: a tap can't slide another under the finger); the picked game's card under them, over the
 * show's art, with their own words and how it plays; Start, naming it, kept on screen. With `meant`, the game they mean isn't
 * built yet: said in a sentence, and the closest that play now are the same list. Every option was built before the answer
 * came, so picking asks nothing; the pick is kept on the answer's job, so Back from the game's screen comes back to it.
 */
function Choosing({ input, job, r, bases, art, onOpen, onStart, onBase, onWords }: { input: Input; job: Job; r: Result; bases: Base[]; art: string | null; onOpen: (spec: Spec, name: string) => void; onStart: (spec: Spec, name: string, askId: string) => void; onBase: (b: Base) => void; onWords: () => void }) {
  const k = jobKey(input.seasonId);
  const options = r.choices ?? [];
  const can = (o: Option | undefined): o is Option => !!o && o.state === "plays" && !!o.spec;
  const first = options.findIndex((o) => can(o));
  const pick = job.pick != null && can(options[job.pick]) ? job.pick : first;
  const chosen = pick >= 0 ? options[pick] : null;
  const meant = r.meant ?? null;
  const askId = job.result!.id;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const head = useLandFocus<HTMLHeadingElement>();
  const n = (t: string) => say(t, input.nouns, true);
  // The name they chose it by (the gallery's), not the engine's kind of game ("Predictions" for a Betting pool).
  const nameOf = (o: Option) => n(o.name);
  const held = (o: Option) => (o.state === "coming" ? `${nameOf(o)} is coming: it isn't ready yet` : o.state === "needs" ? `${nameOf(o)} needs ${o.needs ?? "its own setup"} first` : `${nameOf(o)}: ${n(o.off ?? "it doesn't play here")}`);
  // A radiogroup: the arrows move along every game, and the pick with them onto the ones that play.
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const by = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!by || !options.length) return;
    e.preventDefault();
    const j = (((i + by) % options.length) + options.length) % options.length;
    if (can(options[j])) pickIn(k, j);
    refs.current[j]?.focus();
  };
  // Nothing offered that plays now (the server finds the nearest when our AI didn't): the closest by tapping.
  const closest = options.some((o) => can(o)) ? [] : searchBases(job.words, bases).slice(0, 2);
  const heard = meant?.quote && meant.why ? meant.why : job.words;
  const lead = options[0] && can(options[0]) && !meant ? options[0] : null;
  return (
    <div data-gallery-describe={meant ? "not-yet" : "choice"} className="flex flex-col gap-5">
      <div>
        <h4 ref={head} tabIndex={-1} data-describe-question className="text-[21px] font-semibold leading-tight outline-none [text-wrap:balance]">
          {meant ? `${nameOf(meant)} ${meant.state === "coming" ? "isn't ready yet" : meant.state === "needs" ? "needs a setup first" : "doesn't play here"}` : "Which game did you mean?"}
        </h4>
        <p data-describe-words className="mt-1.5 line-clamp-3 text-[15px] leading-snug text-muted-foreground">&ldquo;{heard}&rdquo;</p>
        {meant && (
          <p className="mt-3 text-[15px] leading-snug">
            {meant.state === "coming" ? "We're still building it." : meant.state === "needs" ? `It needs ${meant.needs ?? "its own setup"} first: words can't set that up yet.` : n(meant.off ?? "")} {options.some((o) => can(o)) ? "These play now:" : ""}
          </p>
        )}
      </div>
      {options.length > 0 && (
        <div role="radiogroup" aria-label={meant ? "Games that play now" : "Which game did you mean?"} className="overflow-hidden rounded-[6px] bg-secondary outline-1 -outline-offset-1 outline-border">
          {options.map((o, i) => (
            <GameRow
              key={o.base}
              o={o}
              name={nameOf(o)}
              line={o.state === "off" ? n(o.off ?? "") : o.state === "needs" ? `Needs ${o.needs ?? "its own setup"}` : n(o.plain ?? bases.find((b) => b.id === o.base)?.plain ?? "")}
              closest={o === lead}
              chosen={i === pick}
              tabIndex={i === pick || (pick < 0 && i === 0) ? 0 : -1}
              ref={(el) => {
                refs.current[i] = el;
              }}
              onPick={() => (can(o) ? pickIn(k, i) : toast.quiet(held(o)))}
              onKey={(e) => onKey(e, i)}
            />
          ))}
        </div>
      )}
      {chosen && <ChosenCard o={chosen} name={nameOf(chosen)} said={chosen.quote && chosen.why ? chosen.why : null} art={art} people={input.nouns.people} />}
      {chosen && (
        <div data-describe-foot className="sticky bottom-0 z-[1] -mx-4 -my-2 bg-card px-4 py-2 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-gradient-to-t before:from-card before:to-transparent">
          <button type="button" data-gallery-describe-start onClick={() => onStart(chosen.spec as Spec, nameOf(chosen), askId)} className={`nd-press type-caption flex min-h-[52px] w-full items-center justify-center rounded-[3px] bg-chyron px-3 text-center text-[20px] leading-none text-chyron-foreground ${FOCUS}`}>
            Start {nameOf(chosen)}
          </button>
        </div>
      )}
      {closest.length > 0 && (
        <div>
          <Label>These play now</Label>
          <div className="grid grid-cols-2 gap-3">
            {closest.map(({ base }) => (
              <BaseSquare key={base.id} base={{ ...base, name: n(base.name) }} state="plays" line={n(base.plain)} onOpen={() => onBase(base)} />
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1">
        {chosen && (
          <button type="button" data-gallery-describe-open onClick={() => onOpen(chosen.spec as Spec, nameOf(chosen))} className={`nd-press h-12 w-full rounded-[3px] text-[15px] font-bold outline-1 -outline-offset-1 outline-input ${FOCUS}`}>
            Open it to change more
          </button>
        )}
        <button type="button" data-gallery-describe-words-again onClick={onWords} className="h-11 text-[14px] font-semibold underline decoration-1 underline-offset-[3px]">
          Change the words
        </button>
      </div>
    </div>
  );
}

/** The engine's sentence without its opener ("A Weekly Lineup for Survivor 51: "): what you do, first. */
function plainRules(sentence: string) {
  const s = sentence.replace(/^An? [^:]{1,60}? for [^:]{1,80}?:\s*/, "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** As many whole sentences as fit in `max` characters (at least the first), so a card never stops mid-word. */
function wholeSentences(text: string, max: number) {
  let out = "";
  for (const s of text.split(/(?<=\.)\s+/)) {
    if (out && out.length + 1 + s.length > max) break;
    out = out ? `${out} ${s}` : s;
  }
  return out;
}

/** A draft fitted to who's left, as the game's screen says it (bold-sheet.tsx fitNote). */
function fitNote(f: { each: number; to: number | "shared"; pool: number; people: number }, people: string) {
  return f.to === "shared" ? `Two of you can have the same one: ${f.pool} left for ${f.people}` : `${f.to} each: ${f.pool} ${people} left for ${f.people} of you`;
}

/** Focus on what just landed (the answer after the wait), so a screen reader starts there. */
function useLandFocus<T extends HTMLElement>() {
  const el = useRef<T>(null);
  useEffect(() => {
    el.current?.focus({ preventScroll: true });
  }, []);
  return el;
}

/** One game in the list: the gallery's pictogram and name, what you do in it, the closest said so; a radio at the end. A row never
 *  changes size when picked. One that can't be had is quiet, with why (a tap says it). */
function GameRow({ o, name, line, closest, chosen, tabIndex, ref, onPick, onKey }: { o: Option; name: string; line: string; closest: boolean; chosen: boolean; tabIndex: number; ref: (el: HTMLButtonElement | null) => void; onPick: () => void; onKey: (e: KeyboardEvent<HTMLButtonElement>) => void }) {
  const off = o.state !== "plays" || !o.spec;
  const id = useId();
  return (
    <button
      ref={ref}
      type="button"
      role="radio"
      aria-checked={chosen}
      aria-disabled={off || undefined}
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-line${closest ? ` ${id}-closest` : ""}`}
      tabIndex={tabIndex}
      data-describe-option={o.base}
      data-state={o.state}
      data-chosen={chosen ? "" : undefined}
      onClick={() => !chosen && onPick()}
      onKeyDown={onKey}
      className={`flex min-h-[72px] w-full items-center gap-3 border-t border-border/70 px-3.5 py-3 text-left transition-colors duration-150 first:border-t-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-chyron-line ${chosen ? "bg-foreground/[0.08]" : "active:bg-foreground/[0.04]"}`}
    >
      <Pictogram id={o.base} className={`size-9 flex-none ${off ? "text-muted-foreground opacity-50" : "text-foreground"}`} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <b id={`${id}-name`} className={`type-caption text-[20px] leading-none ${off ? "text-muted-foreground" : ""}`}>
            {name}
          </b>
          {o.state === "coming" && <span className="rounded-full px-2 py-[1px] text-[12px] font-semibold text-muted-foreground outline-1 -outline-offset-1 outline-edge">Coming</span>}
        </span>
        <span id={`${id}-line`} className="mt-1 block text-[14px] leading-snug text-muted-foreground">
          {line}
        </span>
        {closest && (
          <span id={`${id}-closest`} className="mt-1 block text-[13px] font-semibold leading-snug text-foreground/85">
            Closest to your words
          </span>
        )}
      </span>
      {!off && (
        <span aria-hidden className={`grid size-[22px] flex-none place-items-center rounded-full transition-colors duration-150 ${chosen ? "bg-foreground text-background" : "outline-2 -outline-offset-2 outline-edge"}`}>
          {chosen ? <Check className="size-[14px]" strokeWidth={3.5} /> : null}
        </span>
      )}
    </button>
  );
}

/** The picked game, as its own card: its name over the show's art (the title card's colour and wash), their words when it's the
 *  one their words pointed to, how it plays in three lines at most, its length and size. The rest is on the game's screen. */
function ChosenCard({ o, name, said, art, people }: { o: Option; name: string; said: string | null; art: string | null; people: string }) {
  const rules = o.describe ? wholeSentences(plainRules(o.describe.sentence), 170) : null;
  return (
    <div data-describe-rules className="relative overflow-hidden rounded-[6px] bg-secondary">
      {/* eslint-disable-next-line @next/next/no-img-element -- a show's art from wherever it was found (as the title card) */}
      {art && <img src={art} alt="" aria-hidden className="absolute inset-0 size-full object-cover" style={{ objectPosition: "center 25%" }} />}
      {art && <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-card/60 via-card/85 to-card/95" />}
      <div key={o.base} className="describe-open relative px-4 pb-4 pt-5">
        <h5 className="type-caption text-[30px] leading-[0.9]">{name}</h5>
        {said && <p className="mt-2.5 text-[15px] leading-snug">You said &ldquo;{said}&rdquo;</p>}
        {rules && <p className="mt-2 line-clamp-4 text-[15px] leading-snug text-foreground/80">{rules}</p>}
        {o.describe?.short.line && <p className="mt-3 text-[13px] font-semibold leading-snug text-muted-foreground">{o.describe.short.line}</p>}
        {o.fitted && <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{fitNote(o.fitted, people)}</p>}
      </div>
    </div>
  );
}

/** The result: what we heard, what's left to settle, and the game. */
function Heard({ input, job, r, onOpen, onStart, onAdded, onWords }: { input: Input; job: Job; r: Result; onOpen: (spec: Spec, name: string, bots?: BotsHeard) => void; onStart: (spec: Spec, name: string, askId: string, bots?: BotsHeard) => void; onAdded: () => void; onWords: () => void }) {
  const [picks, setPicks] = useState<Record<number, number>>({});
  const askId = job.result!.id;
  const playable = !!(r.spec && r.describe && !r.problems.length);
  const segs = segments(job.words, r.said.map((s) => s.quote), r.cantYet.map((x) => x.what));
  const name = r.describe?.short.title ?? "Your game";
  const change = (text: string) =>
    runJob({ seasonId: input.seasonId, couchId: input.couch.id, words: job.words }, (ask) => wizardApi.change(input.seasonId, input.couch.id, { from: askId, words: text }, ask));
  const land = useLandFocus<HTMLDivElement>();
  return (
    <div data-gallery-describe="result" className="flex flex-col gap-4">
      <div ref={land} tabIndex={-1} className="outline-none">
        <Label>What we heard</Label>
        <p data-gallery-heard className="text-[15px] leading-snug">
          {segs.map((s, i) =>
            s.k === "ok" ? (
              <mark key={i} className="rounded-[2px] bg-foreground/15 px-0.5 text-foreground">
                {s.t}
              </mark>
            ) : s.k === "cant" ? (
              <span key={i} className="text-muted-foreground line-through decoration-1">
                {s.t}
              </span>
            ) : (
              <span key={i}>{s.t}</span>
            )
          )}
        </p>
        {r.cantYet.length > 0 && <p className="mt-2 text-[13px] leading-snug text-muted-foreground">{r.cantYet.map((x) => x.why).join(" ")}</p>}
      </div>
      {playable ? (
        <div className="rounded-[4px] bg-secondary p-3">
          <b className="type-caption block text-[22px]">{name}</b>
          <p className="mt-1 text-[14px]">{r.describe!.short.line}</p>
          <p className="mt-2 text-[14px] leading-snug text-muted-foreground">{r.describe!.sentence}</p>
        </div>
      ) : (
        <p className="type-caption text-[20px]">Not a game our engine can play yet</p>
      )}
      {r.ask.length > 0 && (
        <div data-gallery-interview>
          <Label>{r.ask.length === 1 ? "One thing to settle" : `${r.ask.length} things to settle`}</Label>
          {r.ask.map((a, qi) => (
            <div key={qi} className="mt-2 first:mt-0">
              <p className="mb-2 text-[15px] font-semibold">{a.question}</p>
              <div className="flex flex-col gap-2">
                {a.options.map((opt, oi) => {
                  const on = (picks[qi] ?? 0) === oi;
                  return (
                    <button
                      key={opt}
                      type="button"
                      data-gallery-answer={`${qi}:${oi}`}
                      aria-pressed={on}
                      onClick={() => {
                        setPicks({ ...picks, [qi]: oi });
                        // The first is what it chose; another goes back to our AI as a typed change (its wait again).
                        if (oi > 0 && !(a.part === "newMoment" && a.moment)) change(`${a.question} ${opt}`);
                      }}
                      className={`nd-press rounded-[4px] p-3 text-left text-[15px] font-semibold ${on ? "bg-foreground text-background" : "bg-secondary"}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {a.part === "newMoment" && a.moment && <NewMoment input={input} askId={askId} index={r.offers.moments?.findIndex((m) => m.label === a.moment!.label) ?? 0} moment={a.moment} onAgain={() => runJob({ seasonId: input.seasonId, couchId: input.couch.id, words: job.words }, (ask) => wizardApi.words(input.seasonId, input.couch.id, job.words, ask))} onAdded={onAdded} />}
            </div>
          ))}
        </div>
      )}
      {r.assumed.length > 0 && (
        <div>
          <Label>We filled in</Label>
          {r.assumed
            .filter((x, i, all) => all.findIndex((y) => y.why === x.why && String(y.value) === String(x.value)) === i)
            .slice(0, 4)
            .map((x, i) => (
              <p key={i} className="mt-1 text-[14px] leading-snug text-muted-foreground">
                <b className="font-semibold text-foreground">{typeof x.value === "object" ? x.part : String(x.value)}</b> · {x.why}
              </p>
            ))}
        </div>
      )}
      <div className="flex flex-col gap-2">
        {playable && (
          <>
            <button type="button" data-gallery-describe-start onClick={() => onStart(r.spec as Spec, name, askId, r.offers.bots)} className={`nd-press type-caption flex h-[52px] w-full items-center justify-center rounded-[3px] bg-chyron text-[20px] text-chyron-foreground ${FOCUS}`}>
              Start it
            </button>
            <button type="button" data-gallery-describe-open onClick={() => onOpen(r.spec as Spec, name, r.offers.bots)} className="nd-press h-12 w-full rounded-[3px] text-[15px] font-bold outline-1 -outline-offset-1 outline-input">
              Open it to change more
            </button>
          </>
        )}
        <button type="button" data-gallery-describe-words-again onClick={onWords} className="h-11 text-[14px] font-semibold underline decoration-1 underline-offset-[3px]">
          Change the words
        </button>
      </div>
    </div>
  );
}

/** A moment our check offered: add it to the season (research asks it from the next episode), then ask again to count it. */
function NewMoment({ input, askId, index, moment, onAgain, onAdded }: { input: Input; askId: string; index: number; moment: { label: string; question: string; reliable: string; why: string }; onAgain: () => void; onAdded: () => void }) {
  const [state, setState] = useState<"idle" | "adding" | "added">("idle");
  return (
    <div data-gallery-new-moment className="mt-2 rounded-[4px] bg-secondary p-3">
      <p className="text-[14px] leading-snug">
        <b className="font-semibold">{moment.reliable === "high" ? "Recaps always say" : "Recaps usually say"}</b> · {moment.why}
      </p>
      {state === "added" ? (
        <div className="mt-2 flex flex-col items-start gap-2">
          <p className="text-[13px] text-muted-foreground">
            Research asks &ldquo;{moment.question}&rdquo; from the next {input.ep}. Ask again and your game counts it.
          </p>
          <button type="button" onClick={onAgain} className="min-h-11 rounded-[4px] border border-foreground px-3.5 text-[14px] font-semibold">
            Ask again with it
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={state === "adding"}
          onClick={async () => {
            setState("adding");
            try {
              await wizardApi.addMoment(input.seasonId, askId, Math.max(0, index));
              setState("added");
              onAdded();
            } catch (e) {
              setState("idle");
              toast.quiet((e as Error).message);
            }
          }}
          className="mt-2 min-h-11 rounded-[4px] border border-foreground px-3.5 text-[14px] font-semibold disabled:opacity-50"
        >
          {state === "adding" ? "Adding…" : `Add “${moment.label}” for research`}
        </button>
      )}
    </div>
  );
}

/** Their words cut into runs: in a said quote (made it in), in a can't-yet (struck), or neither. */
function segments(words: string, said: string[], cant: string[]) {
  const tag = new Array<string>(words.length).fill("");
  const lw = words.toLowerCase();
  const mark = (q: string, k: string) => {
    let s = q.toLowerCase().trim();
    let i = lw.indexOf(s);
    if (i < 0) {
      s = s.replace(/[.]$/, "");
      i = lw.indexOf(s);
    }
    if (i < 0 || !s) return;
    for (let j = i; j < i + s.length; j++) tag[j] = tag[j] === "cant" ? "cant" : k;
  };
  for (const q of said) mark(q, "ok");
  for (const q of cant) mark(q, "cant");
  const out: { k: string; t: string }[] = [];
  for (let j = 0; j < words.length; j++) {
    if (!out.length || out[out.length - 1].k !== tag[j]) out.push({ k: tag[j], t: "" });
    out[out.length - 1].t += words[j];
  }
  return out;
}


