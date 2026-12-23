"use client";

// The first thing on the page is something to do (docs/design-round/front-door-spec.md, "First view"): a question from a real finished game,
// up as the page arrives. A tap, the drive drawn on the field, what it came to, and the way on into that very game. The parts are the watch
// along's own; what's asked and how it's settled is drive.ts's.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { TAP } from "../lib/sports/call-points";
import { viewOf } from "../lib/sports/call-view";
import { SpotStrip, type FieldState } from "../new/sports/live-strip";
import { kindOf, Pair } from "../new/sports/midgame/parts";
import { Chip, useChipMoves } from "../new/ui/chip";
import { YOU } from "../play/alone";
import { BASE } from "../play/base";
import { readGame, writeGame, writeMe, type Me } from "../play/keep";

import { Pet } from "../play/pet";
import { LEAGUE } from "../play/sports";
import { ASKED_AT, Drive, type Beat, type Kept } from "./drive";
import { taken } from "./taps";

const SLANT = "polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)";
const PLAY = BASE.replace(/\/$/, "");
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The score where the two colours meet, the names in them (DESIGN.md: the score bug). */
function Bug({ sides, score, clock }: { sides: Kept["facts"]["sides"]; score: number[]; clock: string }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-stretch" role="img" aria-label={`${sides[0].short} ${score[0]}, ${sides[1].short} ${score[1]}. ${clock}`}>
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

export function Football({ kept, me, when }: { kept: Kept; /** Null until the phone's said. */ me: Me | null; /** "Sunday’s game", by the phone's clock. */ when: string }) {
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
  const lead = score[0] === score[1] ? null : sides[score[1] > score[0] ? 1 : 0];
  const at = kept.facts.plays[ASKED_AT - 1].spot as { ball: string; yardLine: number };
  const ball = sides.find((s) => s.id === at.ball)!;
  const where = `${ball.short}’ ball, ${ball.home ? 100 - at.yardLine : at.yardLine} yards from the end zone`;
  const clock = (last.clock ?? "").replace(/^0(?=\d:)/, "");
  return (
    <div data-football={beat} data-reached={g.saved.upTo}>
      <Bug sides={sides} score={score} clock={`${clock} to halftime`} />
      <div className="fd-strip dark relative z-10 bg-[#0b0e15] pb-4 pt-1 text-foreground" data-quiet={beat === "ask" || beat === "mine" || undefined}>
        {/* Its place is the field's own head's, which says a down and a distance: nobody needs one yet. */}
        <p className="fd-where type-sub absolute inset-x-4 top-3.5 font-semibold transition-opacity duration-300">{where}</p>
        <SpotStrip sides={sides} plays={g.plays} lines={{}} people={kept.facts.people} onField={setField} />
      </div>
      <div className="dark relative -mt-2 pr-3 text-foreground" style={{ filter: "drop-shadow(0 14px 22px rgba(0,0,0,.45))" }}>
        <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
          <div data-ask={a.q.id} className="pb-3 pl-4 pr-7 pt-5">
            {came && bet && you ? (
              <div role="status" data-came={bet.came} className="gl-in flex min-h-[74px] items-start gap-3">
                <span className="min-w-0 flex-1">
                  <b className="type-title fd-ask block">{won ? "You called it" : "Not this time"}</b>
                  <span className="mt-2 block type-body text-muted-foreground">
                    Touchdown with {Number(clock.split(":")[1])} seconds left.
                  </span>
                </span>
                <span className="flex flex-none items-center gap-2 pt-0.5">
                  <Chip n={bet.bet} kind={kindOf(bet.bet)} size={30} className={won ? "" : "grayscale"} />
                  <b className={`type-num gl-34 leading-none ${won ? "text-good" : "text-muted-foreground"}`}>{won ? `+${bet.win}` : `−${bet.bet}`}</b>
                </span>
              </div>
            ) : (
              <div className="min-h-[74px]">
                <h2 className="type-title fd-ask text-balance">{v.ask}</h2>
                <p className="mt-2 type-body text-muted-foreground">Either team counts.</p>
              </div>
            )}
            <div className="mt-3">
              <Pair v={v} odds={a.q.odds} bet={TAP} sides={sides} league={LEAGUE} mine={mine} said={said} onAnswer={beat === "ask" ? choose : undefined} />
            </div>
            <p className="mt-2 flex h-8 items-center gap-2 type-small text-muted-foreground">
              {beat === "ask" && <Chip n={TAP} kind={1} size={24} data-chip-home={TAP} />}
              <span>{beat === "ask" ? "20 points on it. Points, never money." : beat === "mine" ? "" : "Six computer players answered too."}</span>
            </p>
          </div>
        </div>
      </div>
      <div className="relative z-10 px-4 pt-3">
        <a
          href={came ? `${PLAY}#${kept.facts.event}` : PLAY}
          data-keep-playing={came ? "on" : "whole"}
          className={`nd-press relative isolate flex min-h-[66px] items-center gap-3 px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${came ? "text-chyron-foreground" : "text-white"}`}
        >
          <span aria-hidden className={`absolute inset-0 -z-10 transition-colors duration-300 [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] ${came ? "bg-chyron" : "bg-[rgba(6,8,12,.62)]"}`} />
          {came && <Pet id={YOU} size={38} />}
          <span className="min-w-0 flex-1">
            <b className="type-caption gl-26 block">{came ? "Keep playing" : "Play a whole game"}</b>
            <span className={`mt-1 block type-sub font-semibold ${came ? "opacity-80" : "text-white/85"}`}>{came && you ? `You have ${you.bank} points${lead ? `, and the ${lead.short} just took the lead` : ""}` : `${when}, or one that’s on now`}</span>
          </span>
          <ChevronRight className="mr-3 size-7 flex-none" strokeWidth={2.75} aria-hidden />
        </a>
      </div>
    </div>
  );
}
