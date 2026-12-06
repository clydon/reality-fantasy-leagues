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
/** D4: the game an answer shows now (a sure answer's, or the one picked in a choice), for the sheet to open under it. */
export type AnswerGame = { key: string; spec: Spec; name: string; bots: BotsHeard | null; said: string | null; fitted: Option["fitted"] | null; parts: string[] };

/** What the wait expects (the bot's ask with search off, ahead of its queue): the wait's words count down from it (etaWords). */
const EXPECT_MS = 40_000;

const EXAMPLES = ["Each episode, pick who goes home; a bonus for calling the winner", "Draft 3 each, no negative points, most points wins", "Head to head every week, only the challenges count"];

export function DescribeBody({
  input,
  words: initial,
  bases,
  onGame,
  onBase,
  onAdded,
}: {
  input: Input;
  words: string;
  bases: Base[];
  /** D4: the game the answer shows now (a sure answer's, or the one picked in a choice), or none: its own screen opens under the
   *  answer (bold-sheet). */
  onGame: (g: AnswerGame | null) => void;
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
  const showing = !!job && job.state === "done" && !editing && !which;
  useEffect(() => {
    if (!showing) onGame(null);
  }, [showing, onGame]);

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
        <div role="status" aria-live="polite" className="w-full rounded-[4px] bg-secondary p-3">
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
  if (res.state === "choice" || res.meant) return <Choosing input={input} job={job} r={res} bases={bases} onGame={onGame} onBase={onBase} onWords={again} />;
  return <Heard input={input} job={job} r={res} onGame={onGame} onAdded={onAdded} onWords={again} />;
}

/**
 * D4 (docs/design-round/describe-choice-shape.md; its check; the user's rounds: "polished and approachable, not gimmicky", then
 * "view and tweak the settings if we changed our minds", the game preview, no white blocks, connected groups): the words fit more
 * than one game. A plain question; the games in one quiet group, the closest picked to begin with (rows that never move: a tap
 * can't slide another under the finger). The picked game's own screen opens under this (bold-sheet: its title card over the show's
 * art with their words, Try it, every setting a tap from its control, Start). With `meant`, the game they mean isn't built yet:
 * said in a sentence, and the closest that play now are the same group. Every option was built before the answer came, so picking
 * asks nothing; the pick is kept on the answer's job, so Back from a setting comes back to it as it was.
 */
function Choosing({ input, job, r, bases, onGame, onBase, onWords }: { input: Input; job: Job; r: Result; bases: Base[]; onGame: (g: AnswerGame | null) => void; onBase: (b: Base) => void; onWords: () => void }) {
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
  // The picked game, for its own screen under this.
  useEffect(() => {
    // The settings their words gave a value (the AI's order, for its closest game): those aren't asked again.
    const parts = chosen?.set ?? [];
    onGame(chosen ? { key: `${askId}|${chosen.base}`, spec: chosen.spec as Spec, name: nameOf(chosen), bots: null, said: chosen.quote && chosen.why ? chosen.why : null, fitted: chosen.fitted ?? null, parts } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askId, chosen?.base]);
  useEffect(() => () => onGame(null), [onGame]);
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
        <h3 ref={head} tabIndex={-1} data-describe-question className="text-[21px] font-semibold leading-tight outline-none [text-wrap:balance]">
          {meant ? `${nameOf(meant)} ${meant.state === "coming" ? "isn't ready yet" : meant.state === "needs" ? "needs a setup first" : "doesn't play here"}` : "Which game did you mean?"}
        </h3>
        <p data-describe-words className="mt-1.5 line-clamp-2 text-[15px] leading-snug text-muted-foreground">&ldquo;{heard}&rdquo;</p>
        {meant && (
          <p className="mt-3 text-[15px] leading-snug">
            {meant.state === "coming" ? "We're still building it." : meant.state === "needs" ? `It needs ${meant.needs ?? "its own setup"} first: words can't set that up yet.` : n(meant.off ?? "")} {options.some((o) => can(o)) ? "These play now:" : ""}
          </p>
        )}
      </div>
      {options.length > 0 && (
        <div role="radiogroup" aria-label={meant ? "Games that play now" : "Which game did you mean?"} className={GROUP}>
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
      <button type="button" data-gallery-describe-words-again onClick={onWords} className="-my-2 h-11 self-start text-[14px] font-semibold underline decoration-1 underline-offset-[3px]">
        Change the words
      </button>
    </div>
  );
}

/** One connected group of choices (the user, 2026-12-05): a single panel, hairlines between its rows. */
const GROUP = "overflow-hidden rounded-[6px] bg-secondary outline-1 -outline-offset-1 outline-input";
/** A row of a group, picked: the lighter grey lift (no white blocks). */
const ROW = "flex w-full items-center gap-3 border-t border-border/70 px-3.5 text-left transition-colors duration-150 first:border-t-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-chyron-line";

/** A radio's mark at a row's end: an empty ring, or picked, a bone circle with a tick. */
function Radio({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`grid size-[22px] flex-none place-items-center rounded-full transition-colors duration-150 ${on ? "bg-foreground text-background" : "outline-2 -outline-offset-2 outline-edge"}`}>
      {on ? <Check className="size-[14px]" strokeWidth={3.5} /> : null}
    </span>
  );
}

/** Focus on what just landed (the answer after the wait), so a screen reader starts there. */
function useLandFocus<T extends HTMLElement>() {
  const el = useRef<T>(null);
  useEffect(() => {
    el.current?.focus({ preventScroll: true });
  }, []);
  return el;
}

/** One game in the group: the gallery's pictogram and name, what you do in it, the closest said so; a radio at the end. A row never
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
      className={`${ROW} min-h-[72px] py-3 ${chosen ? "bg-foreground/[0.08]" : "active:bg-foreground/[0.04]"}`}
    >
      <Pictogram id={o.base} className={`size-9 flex-none ${off ? "text-muted-foreground opacity-50" : "text-foreground"}`} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <b id={`${id}-name`} className={`type-caption text-[20px] leading-none ${off ? "text-muted-foreground" : ""}`}>
            {name}
          </b>
          {o.state === "coming" && <span className="type-caption rounded-[2px] border border-edge px-1.5 py-[2px] text-[11px] tracking-[0.05em] text-muted-foreground">Coming</span>}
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
      {!off && <Radio on={chosen} />}
    </button>
  );
}

/**
 * The answer when our AI is sure: a plain heading, their words with what made it in marked and what can't count yet struck, and its
 * questions, each answered from one connected group with its first answer picked (no white blocks). The game itself opens under
 * this, on its own screen (bold-sheet), where every setting is a tap from its control.
 */
function Heard({ input, job, r, onGame, onAdded, onWords }: { input: Input; job: Job; r: Result; onGame: (g: AnswerGame | null) => void; onAdded: () => void; onWords: () => void }) {
  const [picks, setPicks] = useState<Record<number, number>>({});
  const askId = job.result!.id;
  const playable = !!(r.spec && r.describe && !r.problems.length);
  const segs = segments(job.words, r.said.map((s) => s.quote), r.cantYet.map((x) => x.what));
  const name = r.describe?.short.title ?? "Your game";
  const head = useLandFocus<HTMLHeadingElement>();
  // The game, for its own screen under this.
  useEffect(() => {
    onGame(playable ? { key: askId, spec: r.spec as Spec, name, bots: r.offers.bots ?? null, said: null, fitted: null, parts: r.set ?? [] } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askId, playable]);
  useEffect(() => () => onGame(null), [onGame]);
  const change = (text: string) =>
    runJob({ seasonId: input.seasonId, couchId: input.couch.id, words: job.words }, (ask) => wizardApi.change(input.seasonId, input.couch.id, { from: askId, words: text }, ask));
  // Decided 7: what the game leaves open is asked from the bank, as its own settings, under this (bold-sheet LeftOpen); of the AI's
  // own questions only a moment to add for research stays (it isn't a setting). A playable game's are its settings; one that can't
  // play yet keeps them all, since there's no game for the bank to ask about.
  const asks = r.ask.map((a, qi) => ({ a, qi })).filter(({ a }) => !playable || (a.part === "newMoment" && !!a.moment));
  return (
    <div data-gallery-describe="result" className="flex flex-col gap-5">
      <div>
        <h3 ref={head} tabIndex={-1} data-describe-question className="text-[21px] font-semibold leading-tight outline-none">
          {playable ? "Here's your game" : "Not a game our engine can play yet"}
        </h3>
        <p data-gallery-heard className="mt-1.5 text-[15px] leading-snug text-muted-foreground">
          {segs.map((s, i) =>
            s.k === "ok" ? (
              <mark key={i} className="rounded-[2px] bg-foreground/15 px-0.5 text-foreground">
                {s.t}
              </mark>
            ) : s.k === "cant" ? (
              <span key={i} className="line-through decoration-1">
                {s.t}
              </span>
            ) : (
              <span key={i}>{s.t}</span>
            )
          )}
        </p>
        {r.cantYet.length > 0 && <p className="mt-2 line-clamp-3 text-[14px] leading-snug text-muted-foreground">{r.cantYet.map((x) => x.why).join(" ")}</p>}
        {playable && (
          <p data-describe-game-line className="mt-3 text-[15px] leading-snug">
            <b className="font-semibold">{name}</b>
            {r.describe?.short.line ? <span className="text-muted-foreground"> · {r.describe.short.line}</span> : null}
          </p>
        )}
      </div>
      {asks.length > 0 && (
        <div data-gallery-interview className="flex flex-col gap-4">
          {asks.map(({ a, qi }) => (
            <div key={qi}>
              <p className="mb-2 text-[16px] font-semibold leading-snug">{a.question}</p>
              <div role="radiogroup" aria-label={a.question} className={GROUP}>
                {a.options.map((opt, oi) => {
                  const on = (picks[qi] ?? 0) === oi;
                  return (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      data-gallery-answer={`${qi}:${oi}`}
                      onClick={() => {
                        if (on) return;
                        setPicks({ ...picks, [qi]: oi });
                        // The first is what it chose; another goes back to our AI as a typed change (its wait again).
                        if (oi > 0 && !(a.part === "newMoment" && a.moment)) change(`${a.question} ${opt}`);
                      }}
                      className={`${ROW} min-h-[52px] py-2.5 text-[15px] ${on ? "bg-foreground/[0.08] font-semibold" : "active:bg-foreground/[0.04]"}`}
                    >
                      <span className="min-w-0 flex-1 leading-snug">{opt}</span>
                      <Radio on={on} />
                    </button>
                  );
                })}
              </div>
              {!(a.part === "newMoment" && a.moment) && a.options.length > 1 && <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">Another answer asks our AI again, using one of today&rsquo;s asks.</p>}
              {a.part === "newMoment" && a.moment && <NewMoment input={input} askId={askId} index={r.offers.moments?.findIndex((m) => m.label === a.moment!.label) ?? 0} moment={a.moment} onAgain={() => runJob({ seasonId: input.seasonId, couchId: input.couch.id, words: job.words }, (ask) => wizardApi.words(input.seasonId, input.couch.id, job.words, ask))} onAdded={onAdded} />}
            </div>
          ))}
        </div>
      )}
      <button type="button" data-gallery-describe-words-again onClick={onWords} className="-my-2 h-11 self-start text-[14px] font-semibold underline decoration-1 underline-offset-[3px]">
        Change the words
      </button>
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


