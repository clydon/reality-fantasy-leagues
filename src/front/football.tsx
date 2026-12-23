"use client";

// The first thing on the page is something to do (docs/design-round/front-door-spec.md, "First view"): a question from a real finished game,
// up as the page arrives. A tap, the drive drawn on the field, what it came to, and the way on into that very game. The parts are the watch
// along's own; what's asked and how it's settled is drive.ts's.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronRight } from "lucide-react";
import { TAP, winOf } from "../lib/sports/call-points";
import { viewOf } from "../lib/sports/call-view";
import { colourField } from "../new/sports/team-field";
import { SpotStrip, type FieldState } from "../new/sports/live-strip";
import { kindOf } from "../new/sports/midgame/parts";
import { Chip, useChipMoves } from "../new/ui/chip";
import { YOU } from "../play/alone";
import { BASE } from "../play/base";
import { readGame, writeGame, writeMe, type Me } from "../play/keep";

import { Pet } from "../play/pet";
import { ASKED_AT, Drive, type Beat, type Kept } from "./drive";
import { taken } from "./taps";

const SLANT = "polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)";
const PLAY = BASE.replace(/\/$/, "");
/** The day it was played, where it was. */
const DAY = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "short", day: "numeric" });
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Seconds on a clock. */
const clockOf = (c: string | null | undefined) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : 0))(/^(\d+):(\d+)$/.exec(c ?? ""));
const COUNT = ["None", "One", "Two", "Three", "Four", "Five", "Six"];
/** Whoever of the computers said what you did: good company, right or wrong. */
function withYou(said: { you: boolean; answer: string }[]): string {
  const mine = said.find((x) => x.you)?.answer;
  const n = said.filter((x) => !x.you && x.answer === mine).length;
  return `${COUNT[n] ?? n} of the computers said ${mine} too.`;
}

/** The score where the two colours meet, the names in them (DESIGN.md: the score bug). */
function Bug({ sides, score, clock }: { sides: Kept["facts"]["sides"]; score: number[]; clock: string }) {
  return (
    <div className="fd-score-row grid grid-cols-[1fr_auto_1fr] items-stretch" style={{ "--away": colourField(`#${sides[0].color}`, "lit", true), "--home": colourField(`#${sides[1].color}`, "rest") } as CSSProperties} role="img" aria-label={`${sides[0].short} ${score[0]}, ${sides[1].short} ${score[1]}. ${clock}`}>
      {sides.map((s, i) => (
        <b key={s.id} className={`type-caption fd-team flex items-center ${i ? "order-3 justify-end pr-4 text-right" : "pl-4"}`}>
          {s.short}
        </b>
      ))}
      <span className="fd-bug order-2 flex flex-col items-center bg-[#0b0e15] px-6 pb-2 pt-2.5 [clip-path:polygon(12px_0,100%_0,calc(100%_-_12px)_100%,0_100%)]">
        <span className="type-score fd-score flex items-center gap-3 leading-none">
          {score.map((n, i) => (
            <span key={i} className={n >= score[1 - i] ? "" : "text-[#9aa4b8]"}>
              <span key={n} className="gl-roll inline-block">
                {n}
              </span>
            </span>
          ))}
        </span>
        <span className="type-small mt-1.5 whitespace-nowrap font-semibold tabular-nums text-[#aab3c6]">{clock}</span>
      </span>
    </div>
  );
}

export function Football({ kept, me }: { kept: Kept; /** Null until the phone's said. */ me: Me | null }) {
  const [drive] = useState(() => new Drive(kept.facts, kept.averages));
  const [beat, setBeat] = useState<Beat>("ask");
  const [, setStep] = useState(0);
  const [field, setField] = useState<FieldState | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const g = drive.g;
  const a = drive.asked;
  const { sides } = g.facts;
  const v = useMemo(() => viewOf(a.q.make, a.q.at, kept.facts.plays.slice(0, ASKED_AT), sides, kept.facts.people), [a, kept, sides]);

  const save = useCallback(() => writeGame(drive.save()), [drive]);
  const choose = useCallback(
    (answer: string) => {
      if (drive.beat !== "ask") return;
      if (me) writeMe(me);
      const first = drive.choose(answer);
      setBeat(first.beat);
      if (still()) {
        drive.finish();
        setBeat("came");
        return save();
      }
      const wait = (ms: number | null) => {
        if (ms == null) return save();
        timer.current = window.setTimeout(() => {
          const m = drive.next();
          setBeat(m.beat);
          setStep((n) => n + 1);
          wait(m.ms);
        }, ms);
      };
      wait(first.ms);
    },
    [drive, me, save]
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Tapped before the page's code came; or answered on an earlier visit, and it stands as they left it.
  /* eslint-disable react-hooks/set-state-in-effect -- the phone's own, known only once it's here */
  useEffect(() => {
    if (!me || drive.beat !== "ask") return;
    const early = taken("answer");
    if (early) return choose(early);
    const was = readGame(kept.facts.event, "back")?.asked.find((x) => x.q.id === drive.asked.q.id)?.mine;
    if (!was) return;
    drive.choose(was.answer);
    drive.finish();
    setBeat("came");
  }, [me, drive, kept, choose]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const mine = a.mine?.answer ?? null;
  useChipMoves(mine, mine ? TAP : null);
  const last = g.plays[g.plays.length - 1];
  const now = field?.hold ?? last.score;
  const score = sides.map((s) => now[s.id] ?? 0);
  const came = beat === "came";
  const bet = came ? g.betOn(a, drive.now) : null;
  const won = bet?.came === "won";
  const you = came ? g.table(drive.now).find((x) => x.you)! : null;
  const said = !mine
    ? []
    : beat === "mine"
      ? [{ who: YOU, name: "You", userId: YOU, you: true, bot: false, answer: mine, bet: TAP }]
      : g.calls(drive.now)[0].answers.map((x) => ({ who: x.who, name: x.name, userId: x.who, you: x.you, bot: !x.you, answer: x.answer, bet: x.bet }));
  const at = kept.facts.plays[ASKED_AT - 1].spot as { ball: string };
  const ball = sides.find((s) => s.id === at.ball)!;
  const left = clockOf(last.clock);
  const clock = (last.clock ?? "").replace(/^0(?=\d:)/, "");
  return (
    <div data-football={beat} data-reached={g.saved.upTo}>
      <Bug sides={sides} score={score} clock={`${clock} to halftime`} />
      <div className="fd-strip dark relative z-10 bg-[#0b0e15] pb-3 pt-1 text-foreground" data-quiet={beat === "ask" || beat === "mine" || undefined}>
        {/* Its place is the field's own head's, which says a down and a distance: nobody needs one yet. */}
        <p className="fd-where type-sub absolute inset-x-4 top-3.5 flex justify-between gap-3 whitespace-nowrap font-semibold transition-opacity duration-300">
          <span>{ball.short}’ ball</span>
          <span className="text-white/80">Played {DAY.format(kept.facts.starts ?? 0)}</span>
        </p>
        <SpotStrip sides={sides} plays={g.plays} lines={{}} people={kept.facts.people} onField={setField} />
      </div>
      <div className="dark relative -mt-2 pr-3 text-foreground" style={{ filter: "drop-shadow(0 14px 22px rgba(0,0,0,.45))" }}>
        <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
          <div data-ask={a.q.id} className="pb-3.5 pl-4 pr-7 pt-5">
            {came && bet ? (
              <div role="status" data-came={bet.came} className="gl-in flex min-h-[94px] items-start gap-3">
                <span className="min-w-0 flex-1">
                  <b className="type-title fd-came block">{won ? "You called it" : "So close"}</b>
                  <span className="mt-2 block type-sub">{won ? `Touchdown, with ${left} seconds left.` : `You were right for ${120 - left} seconds. Then, with ${left} to go, touchdown.`}</span>
                </span>
                <span className="flex flex-none items-center gap-2 pt-0.5">
                  <Chip n={bet.bet} kind={kindOf(bet.bet)} size={30} className={won ? "" : "grayscale"} />
                  <b className={`type-num gl-34 leading-none ${won ? "text-good" : "text-muted-foreground"}`}>{won ? `+${bet.win}` : `−${bet.bet}`}</b>
                </span>
              </div>
            ) : (
              <div className="min-h-[94px]">
                <h2 className="type-title fd-ask text-balance">{v.ask}</h2>
                <p className="mt-2 type-sub text-muted-foreground">{beat === "ask" ? "By either team. Tap your guess." : "By either team."}</p>
              </div>
            )}
            {/* The way on takes the answers' own place: it's where the thumb is, and nothing on the page moves for it. */}
            {came && you ? (
              <a href={`${PLAY}#${kept.facts.event}`} data-keep-playing className="nd-press gl-in relative isolate -mr-3 flex h-[84px] items-center gap-3 pl-3.5 pr-7 text-chyron-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#121018]">
                <span aria-hidden className="absolute inset-0 -z-10 bg-chyron [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />
                <Pet id={YOU} size={40} />
                <span className="min-w-0 flex-1">
                  <b className="type-caption gl-26 block">Keep playing</b>
                  <span className="mt-1 block type-sub font-semibold opacity-85">{won ? `${you.bank} points. The second half’s about 10 minutes` : `${you.bank} points. Win it back in the second half`}</span>
                </span>
                <ChevronRight className="size-7 flex-none" strokeWidth={2.75} aria-hidden />
              </a>
            ) : (
              <div role="group" aria-label={v.ask} className="flex gap-[3px]">
                {v.answers.map((x, i) => (
                  <Half key={x.value} i={i} value={x.value} label={x.label} wins={winOf(TAP, a.q.odds?.[x.value] ?? 50)} on={mine === x.value} here={said.filter((s) => s.answer === x.value)} onAnswer={beat === "ask" ? choose : undefined} />
                ))}
              </div>
            )}
            <p className="mt-2.5 flex min-h-[36px] items-center gap-2 type-small text-white/85">
              {beat === "ask" && <Chip n={TAP} kind={1} size={24} data-chip-home={TAP} />}
              <span>{beat === "ask" ? "You have 200 points, and 20 are on this. Only points, never money." : beat === "mine" ? "" : came ? withYou(said) : "Six computer players answered too."}</span>
            </p>
          </div>
        </div>
      </div>
      <p className="relative z-10 px-4 pt-1">
        <a href={PLAY} data-whole className="nd-press inline-flex min-h-11 items-center gap-1 type-row underline decoration-white/50 underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">
          {came ? "Or play a different game" : "Or play a whole football game, on your own"}
        </a>
      </p>
    </div>
  );
}

const CUT = ["polygon(0 0,100% 0,calc(100% - 10px) 100%,0 100%)", "polygon(10px 0,100% 0,100% 100%,0 100%)"];
/** One of the two answers, the app's own pair (sports/midgame/parts.tsx Pair) at the size of the only thing there is to do: what it wins, then
 *  whoever said it, in the same room. Yours: the white rule, your animal ringed and called You. */
function Half({ i, value, label, wins, on, here, onAnswer }: { i: number; value: string; label: string; wins: number; on: boolean; here: { who: string; name: string; you: boolean }[]; onAnswer?: (value: string) => void }) {
  const others = here.filter((x) => !x.you);
  return (
    <button type="button" data-mid-answer={value} aria-pressed={on} aria-label={`${label}. Right wins ${wins}${here.length ? `. ${here.map((x) => (x.you ? "You" : x.name)).join(", ")}` : ""}`} disabled={!onAnswer} onClick={() => onAnswer?.(value)} style={{ clipPath: CUT[i] }} className="nd-press group/answer relative min-w-0 flex-1 bg-edge p-px text-left focus-visible:outline-none">
      <span
        className={`flex h-[82px] flex-col justify-center gap-1.5 bg-plate group-focus-visible/answer:[box-shadow:inset_0_0_0_3px_var(--foreground)] ${i ? "pl-5 pr-2" : "pl-3.5 pr-4"} ${on ? "[background-image:linear-gradient(color-mix(in_oklab,var(--foreground)_14%,transparent),color-mix(in_oklab,var(--foreground)_14%,transparent))] [box-shadow:inset_0_3px_0_var(--foreground)]" : ""}`}
        style={{ clipPath: CUT[i] }}
      >
        <span className="flex items-center gap-2">
          <b className="type-caption gl-30 leading-none">{label}</b>
          {on && <Chip n={TAP} kind={1} size={26} data-chip-on={TAP} />}
        </span>
        <span className="flex h-6 items-center gap-[3px] type-sub">
          {here.length ? (
            <>
              {on && (
                <span className="mr-1.5 flex items-center gap-1.5">
                  <span className="block rounded-[3px] outline-2 outline-offset-1 outline-foreground">
                    <Pet id={YOU} size={20} />
                  </span>
                  <b className="font-bold">You</b>
                </span>
              )}
              {others.map((x, n) => (
                <span key={x.who} className="gl-in" style={{ animationDelay: `${n * 60}ms` }}>
                  <Pet id={x.who} size={20} />
                </span>
              ))}
            </>
          ) : (
            <span className="text-white/85">
              wins <b className="font-bold">{wins}</b>
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
