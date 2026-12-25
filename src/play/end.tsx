"use client";

// How you did (docs/design-round/guests-shape.md, the podium and Your night, drawn for a room): who won, where you came, your points through the
// game, your best answer, then another one. One quiet line says what else there is; nothing asks for anything.
import { useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { START, type PointCall } from "../lib/sports/call-points";
import { viewOf } from "../lib/sports/call-view";
import { colourField } from "../new/sports/team-field";
import { wonWords, YOU, type Alone } from "./alone";
import { SITE } from "./base";
import type { Card } from "./board";
import { COMPUTERS } from "./computers";
import { cameOf, label, Record, SaidBy, Table } from "./game";
import { turnsOf } from "./record";
import type { Me } from "./keep";
import { calledOf } from "./me";
import { Bar, Fit, ordinal } from "./parts";
import { FacesContext, Pet } from "./pet";

const STAND = [
  { at: 1, h: 46, face: 78, delay: 350 },
  { at: 0, h: 104, face: 124, delay: 900 },
  { at: 2, h: 22, face: 66, delay: 0 },
];

export function End({ game: g, now, me, next, onAgain, onDoor, note, talk, along }: { /** What you played along with, a row each. */ along?: ReactNode; /** A room's: it goes on under who won. */ talk?: ReactNode; /** Said under who won: what could still change it. */ note?: string | null; game: Alone; now: number; me: Me | null; /** What Play another plays. */ next: Card | null; onAgain: (c: Card) => void; onDoor: () => void }) {
  const calls = useMemo(() => g.calls(now), [g, now]);
  const table = g.table(now);
  const you = table.find((r) => r.you)!;
  const played = g.saved.asked.some((a) => a.mine);
  const won = table[0];
  const level = won.place == null;
  const ranked = table.filter((r) => r.place != null).length;
  const faces = useContext(FacesContext);
  const colour = ((c) => (c === "#cfc8bb" ? "#7c86a3" : c))((won.you ? me?.colour : (faces.get(won.who)?.colour ?? COMPUTERS.find((c) => c.id === won.who)?.colour)) ?? "#39435a");
  const name = (r: typeof won) => (r.you ? calledOf(me) : r.name);
  const [away, home] = g.facts.sides;
  const final = [away, home].map((s) => g.plays[g.plays.length - 1]?.score[s.id] ?? 0);
  const said = wonWords(table, name, g.mode === "live" ? "the night" : "this one");
  const tied = you.place != null && table.some((r) => !r.you && r.place === you.place);
  return (
    <main data-end className="absolute inset-0 overflow-y-auto overscroll-contain bg-[#06080c] text-white outline-none" tabIndex={-1}>
      <section data-podium className="relative isolate flex min-h-[min(calc(100svh-84px),660px)] flex-col overflow-hidden px-4 pb-4 pt-[calc(28px+env(safe-area-inset-top,0px))]">
        <span aria-hidden className="absolute inset-0 -z-10" style={{ background: `linear-gradient(170deg, ${colourField(colour, "lit")}, ${colourField(colour, "rest")} 62%, #06080c)` }} />
        <h1 className="type-title">
          <Fit max={104}>{said.big}</Fit>
          {said.line && <span className="gl-44 mt-1.5 block">{said.line}</span>}
        </h1>
        <p className="mt-3 text-body font-semibold text-white/85" data-final={final.join("-")}>
          {g.off ? "Called off" : g.stopped ? "Ended early" : "Final"}: {away.short} {final[0]}, {home.short} {final[1]}
        </p>
        {note && (
          <p role="status" data-end-note className="mt-2 text-body-small font-semibold text-white/85">
            {note}
          </p>
        )}
        <div className="mx-auto mt-auto flex w-full items-end gap-1.5 pt-6" aria-hidden>
          {STAND.map((s) => {
            const r = table[s.at];
            if (!r || (!level && r.place == null)) return null;
            // Level with somebody is on the same step as them.
            const h = STAND.find((x) => x.at === (s.at && table[1]?.place === r.place ? 1 : s.at))!.h;
            return (
              <div key={s.at} className="flex min-w-0 flex-1 flex-col items-center overflow-hidden pt-1.5" style={s.at ? undefined : { flex: 1.35 }}>
                <span className="gl-rise flex w-full flex-col items-center" style={{ animationDelay: `${s.delay}ms` }}>
                  <span className={`play-face block rounded-[3px] ${r.you ? "outline-[3px] outline-offset-2 outline-white" : ""}`}>
                    <Pet id={r.who} size={s.face} />
                  </span>
                  {s.at > 0 && <b className="mt-2.5 max-w-full truncate text-body font-bold">{name(r)}</b>}
                  <span className={`mt-2 flex w-full flex-col items-center bg-[rgba(6,8,12,.5)] pt-2.5 ${s.at ? "" : "mt-3 shadow-[inset_0_3px_0_#fff]"}`} style={{ height: h + 44 }}>
                    <b className={s.at ? "type-num gl-30" : "type-score gl-44"}>{r.bank}</b>
                  </span>
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 flex min-h-[58px] items-center gap-3 border-t-[3px] border-white bg-[rgba(6,8,12,.55)] px-3" data-came-in={you.place ?? ""}>
          <Pet id={YOU} size={34} />
          <b className="gl-20 min-w-0 flex-1 font-bold leading-tight">{!played ? (g.room ? "You watched this one" : "You let them all go by") : you.place === 1 && !tied ? "That’s you" : you.place ? `${tied ? "You tied for" : "You came"} ${ordinal(you.place)} of ${ranked}` : "Everyone finished level"}</b>
          {(you.place !== 1 || tied) && (
            <b className="type-num gl-30" data-final-bank>
              {you.bank}
            </b>
          )}
        </p>
      </section>
      {along && <div className="px-4 text-foreground">{along}</div>}
      {talk}
      {played && <YourGame g={g} calls={calls} now={now} place={you.place} />}
      <div className="px-4 pt-7">
        <Bar data="again" title={g.room ? "Play something else" : "Play another"} line={next ? `${next.teams.map((t) => t.name).join(" at ")}, ${next.mode === "live" ? "on now" : next.when}` : "See what there is"} onClick={() => (next ? onAgain(next) : onDoor())} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
        {next && (
          <button type="button" data-door onClick={onDoor} className="nd-press mt-1.5 h-12 w-full rounded-[3px] bg-white/[.14] text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
            Pick a different game
          </button>
        )}
      </div>
      <section className="px-4 pt-8">
        <h2 className="type-section mb-2">Everyone</h2>
        <div className="dark text-foreground">
          <Table rows={table} me={me} room={g.room} notes={g.room ? new Map(table.filter((r) => r.place == null && !level).map((r) => [r.who, r.of ? "removed" : "watched"])) : undefined} who={(id) => <SaidBy g={g} id={id} now={now} />} />
        </div>
      </section>
      <p className="px-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] pt-8 text-body-small text-white/75">
        This is by{" "}
        <a data-site href={SITE} className="font-bold text-white underline underline-offset-4">
          Game Your Show
        </a>
        , where you play whole seasons with your friends.
      </p>
    </main>
  );
}

/** Your points after each question, over the middle of the computers'; and the one you had that fewest of them did. */
function YourGame({ g, calls, now, place }: { g: Alone; calls: PointCall[]; now: number; /** Where you finished. */ place: number | null }) {
  const others = g.others(now);
  const them = !g.room ? "Bots" : others.length === 1 ? others[0].name : "The rest";
  // As it was settled, which is the night you had; never as it was asked.
  const steps = useMemo(() => ((x) => turnsOf(x.all, x.inIt))(g.split(now)), [g, now]);
  const top = steps.reduce<(typeof steps)[number] | null>((a, x) => (x.place != null && (!a || x.place < a.place!) ? x : a), null);
  const worst = useMemo(() => {
    const of = calls.flatMap((c, k) => ((b) => (b?.came === "lost" ? [{ k, bet: b.bet }] : []))(g.saved.asked[k] && g.betOn(g.saved.asked[k], now)));
    return of.sort((a, b) => b.bet - a.bet || b.k - a.k)[0] ?? null;
  }, [calls, g, now]);
  const best = useMemo(() => {
    const of = calls.flatMap((c, k) => {
      const mine = c.answers.find((x) => x.you);
      return mine && !c.off && c.right?.includes(mine.answer) ? [{ k, pc: c.odds?.[mine.answer] ?? 50, others: c.answers.filter((x) => !x.you && c.right!.includes(x.answer)).length }] : [];
    });
    return of.sort((a, b) => a.pc - b.pc || a.others - b.others)[0] ?? null;
  }, [calls]);
  // The names at the end of the lines take what they need: large text needs more.
  const names = useRef<SVGGElement>(null);
  const [R, setR] = useState(106);
  const [W, H, L, T, B] = [358, 168, 8, 14, 14];
  const pts = [{ bank: START, mid: START, right: null as boolean | null }, ...steps];
  const all = pts.flatMap((p) => [p.bank, p.mid]);
  const [min, max] = [Math.min(...all) - 12, Math.max(...all) + 12];
  const x = (i: number) => L + (i / Math.max(1, pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const line = (k: "bank" | "mid") => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const end = pts[pts.length - 1];
  // The two ends' numbers never sit on each other.
  const [ye, ym] = [y(end.bank), y(end.mid)];
  const gap = 19 - Math.abs(ye - ym);
  const apart = gap > 0 ? (ye <= ym ? [ye - gap / 2, ym + gap / 2] : [ye + gap / 2, ym - gap / 2]) : [ye, ym];
  useLayoutEffect(() => {
    const wide = Math.max(0, ...[...(names.current?.children ?? [])].map((t) => (t as SVGTextElement).getComputedTextLength()));
    setR(Math.min(180, Math.max(106, Math.ceil(wide) + 11)));
  }, [end.bank, end.mid, them]);
  const { right, of } = g.count(now);
  const a = best && g.saved.asked[best.k];
  const v = a && viewOf(a.q.make, a.q.at, g.plays, g.facts.sides, g.facts.people);
  const said = a && v ? (v.answers.find((z) => z.value === a.mine!.answer)?.label ?? "") : "";
  const won = a ? g.betOn(a, now) : null;
  return (
    <section data-your-game className="px-4 pt-9">
      <h2 className="type-title gl-44">Your game</h2>
      <p className="gl-20 mt-2 font-semibold" data-right={`${right}/${of}`}>
        {right} of {of} right
        {top && place != null && top.place! < place && top.place! <= 3 && <span data-top={top.place}>. You were {ordinal(top.place!)} for a while, with {top.bank}</span>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 block w-full" role="img" aria-label={`Your points as each of ${calls.length} questions was settled, from 200 to ${end.bank}. The middle one of ${g.room ? "the room" : "the bots"} ended on ${end.mid}`}>
        <path d={line("mid")} fill="none" stroke="rgba(255,255,255,.42)" strokeWidth="1.5" />
        <path d={line("bank")} fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => i > 0 && p.right != null && <circle key={i} cx={x(i)} cy={y(p.bank)} r={5} fill={p.right ? "var(--good)" : "#06080c"} stroke={p.right ? "#06080c" : "#fff"} strokeWidth="2" />)}
        <g ref={names}>
          <text x={W - R + 9} y={apart[0] + 5} className="text-body font-bold" fill="#fff">
            You {end.bank}
          </text>
          <text x={W - R + 9} y={apart[1] + 5} className="text-body-small" fill="rgba(255,255,255,.72)">
            {them} {end.mid}
          </text>
        </g>
      </svg>
      {a && v && best && (
        <div className="mt-5 border-t border-white/20 pt-5" data-best={a.q.id}>
          <h3 className="text-body font-semibold text-white/80">The longest shot you had right</h3>
          <b className="gl-20 mt-1.5 block font-bold leading-snug">{cameOf(g, a, v, now).what}</b>
          <span className="mt-1.5 block text-body text-white/85">
            You said {said}, a {best.pc}% chance{won?.bet ? `, for +${won.win}` : ""}. {g.room ? (best.others === 0 ? "Nobody else did" : `So did ${best.others} of the other ${others.length}`) : best.others === 0 ? "None of the bots did" : best.others === COMPUTERS.length ? "So did all of them" : `So did ${best.others} of the ${COMPUTERS.length} bots`}.
          </span>
        </div>
      )}
      {worst && a && worst.bet >= 20 && <Costly g={g} k={worst.k} bet={worst.bet} now={now} />}
      {g.room && (
        <div className="mt-5 text-foreground">
          <Record g={g} now={now} />
        </div>
      )}
    </section>
  );
}
/** The one that cost the most, by the one that did best. */
function Costly({ g, k, bet, now }: { g: Alone; k: number; bet: number; now: number }) {
  const a = g.saved.asked[k];
  const v = viewOf(a.q.make, a.q.at, g.plays, g.facts.sides, g.facts.people);
  return (
    <div data-costly={a.q.id} className="mt-5 border-t border-white/20 pt-5">
      <h3 className="text-body font-semibold text-white/80">The one that cost you most</h3>
      <b className="gl-20 mt-1.5 block font-bold leading-snug">{cameOf(g, a, v, now).what}</b>
      <span className="mt-1.5 block text-body text-white/85">
        You said {label(v, a.mine!.answer)}, for −{bet}.
      </span>
    </div>
  );
}
