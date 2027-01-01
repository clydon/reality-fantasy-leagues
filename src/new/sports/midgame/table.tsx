"use client";

// A question's card as a table (picked by the user, 2026-12-27, out of three: src/new/dev/cards-lab on `along-cards`): in a party's room and alone (src/play/game.tsx), on a game with your
// couch (midgame.tsx), and for a friend's call on an episode. It's handed what it needs and knows none of them.
//
// A chip is a thing with weight, and yours is you: tapped, or flicked up from the tray, it turns over in the air and lands on your answer with your face up. Friends' land beside it as they put
// them down. As it shuts, the tray goes back under the table and there's nothing left to touch. Told, a white tag drops on the side that's right, everything on the table jumps, the table's own
// slant rakes the other side off, and yours is paid and goes home to your points. Called off, every chip goes back to whoever's it was.
//
// With nothing on it (`bet` null: trivia, a friend's call) there are no chips and no numbers: only faces, put down.
//
// Speed (a cheap phone, a dozen in a room): everything that moves is a transform or an opacity handed to the browser once (CSS here, table.css; element.animate in moves.ts), so nothing's
// drawn again while it plays, and it's drawn once as it's told however much happens after.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check } from "lucide-react";
import { SIZES, sizesFrom, winOf } from "@/lib/sports/call-points";
import { Avatar } from "../../ui/bars";
import { Chip, type ChipKind } from "../../ui/chip";
import { TeamMark } from "../parts";
import { flyHome, sweep, tossed, type Was } from "./moves";
import { TOLD } from "./told";

export interface TableAnswer {
  value: string;
  label: string;
  /** How likely, in whole percent; null where nobody's said. */
  pc: number | null;
  team?: { id: string; abbr?: string | null; color?: string | null; alt?: string | null } | null;
  /** Its side's own colour, where it isn't a team's: a tribe's. */
  tint?: string | null;
  /** A player's picture. */
  photo?: string | null;
  /** Told, his number. */
  n?: string;
}
/** Somebody's, on an answer. `bet`: 0 or null, only their face. */
export interface OnTable {
  who: string;
  name: string;
  you: boolean;
  bot?: boolean;
  answer: string;
  bet: number | null;
}
export interface Told {
  /** The answer that was right; null where it counts for nobody. */
  right: string | null;
  /** What happened, in a word or three: a number, "Touchdown, 0:29". */
  fact: string;
  /** What it did for you: what you win, less what you put on it, nothing. */
  points: number;
}
export interface TableProps {
  id: string;
  lead: ReactNode;
  ask: ReactNode;
  mark: ReactNode;
  /** Beside the question, and under it, for whoever wants numbers. */
  aside?: ReactNode;
  middle?: ReactNode;
  league: string;
  answers: TableAnswer[];
  /** Open; yours is on it and can be changed; shut, and nothing's known yet; told. */
  phase: "ask" | "mine" | "closed" | "told";
  /** What's on it, or would be; null where there are no points in it. */
  bet: number | null;
  left?: number;
  on: OnTable[];
  /** Who you are, for the face you put down where there are no points. */
  me?: { who: string; name: string };
  /** In, and it isn't said where: yours isn't on it yet. */
  waiting?: { who: string; name: string; bot?: boolean }[];
  told?: Told | null;
  /** One small line under the answers, once there's no tray. */
  note?: ReactNode;
  /** In the tray, when there's something to say. */
  words?: ReactNode;
  /** How long it's still open (ms): the tray starts back under the table a few seconds before. */
  ms?: number;
  onAnswer?: (value: string, bet?: number) => void;
  onSize?: (n: number) => void;
  onSkip?: () => void;
  /** Less room: a small phone, or its words set large. */
  tight?: boolean;
}

/** Past this many they're piles by size and a count: a face each is a wall. */
const CROWD = 12;
const SOON_MS = 4_000;
const CUT = ["polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)", "polygon(12px 0,100% 0,100% 100%,0 100%)"];
const FOOT = "polygon(0 0,100% 0,100% calc(100% - 12px),0 100%)";
const COLOUR = ["var(--chart-4)", "var(--chart-3)", "var(--chart-1)"];
/** The three sizes there are, smallest first: a chip's color is which of them it is, whatever's on it. The points' own (call-points.ts) but where a page says otherwise. */
export const SizesContext = createContext<readonly number[]>(SIZES);
const kindIn = (sizes: readonly number[], bet: number): ChipKind => (bet < sizes[1] ? 0 : bet < sizes[2] ? 1 : 2);
/** A team's side: its colour, deep enough for white on it and a chip to stand out from; a black one, a grey. */
export const ground = (c: string | null | undefined) => `color-mix(in oklab, ${c && c !== "000000" ? `#${c}` : "#3d4452"} 58%, #0a0d14)`;
const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

/** A chip you could pick up: the app's own (ui/chip.tsx) with the edge it stands on. `face`: whose it is, in place of its number; with no `kind`, a face to put down and nothing on it. */
export function Disc({ size, kind, n, face }: { size: number; kind: ChipKind | null; n?: number; face?: ReactNode }) {
  const inset = size * (kind == null ? 0.07 : 0.155);
  return (
    <span className="relative block" style={{ width: size, height: size }}>
      <svg viewBox="0 0 32 32" width={size} height={size} className="absolute inset-0 block overflow-visible" aria-hidden>
        <circle cx={16} cy={18.8} r={16} fill={kind == null ? "#5d6880" : `color-mix(in oklab, ${COLOUR[kind]} 52%, black)`} />
        {kind == null ? (
          <circle cx={16} cy={16} r={16} fill="#dfe5ef" />
        ) : (
          <path d="M10.500 31.200L12 34A16 16 0 0 0 20 34L21.500 31.200ZM1.500 23.800L2.600 27.300 6 31.300 5 26.800ZM30.500 23.800L29.400 27.300 26 31.300 27 26.800Z" fill="#fff" fillOpacity=".55" />
        )}
      </svg>
      {kind != null && (
        <span className="absolute inset-0">
          <Chip size={size} kind={kind} n={face ? undefined : n} />
        </span>
      )}
      {face && (
        <span className="absolute overflow-hidden rounded-full" style={{ inset }}>
          {face}
        </span>
      )}
    </span>
  );
}
type Person = { who: string; name: string; bot?: boolean };
/** Somebody's, face up. */
export const Theirs = ({ x, s, bet = null }: { x: Person; s: number; bet?: number | null }) => {
  const three = useContext(SizesContext);
  const kind = bet ? kindIn(three, bet) : null;
  return <Disc size={s} kind={kind} face={<Avatar id={x.who} name={x.name} size={Math.ceil(s * (kind == null ? 0.86 : 0.69))} bot={x.bot} />} />;
};

/** Where the k-th of `of` stands on a side: up to four large; more, smaller and in two rows; never past its end. `four`: beside the answer, from the far end. */
function placed(k: number, of: number, four: boolean, tight: boolean, bare: boolean): { s: number; style: CSSProperties } {
  const put = (s: number, k: number, of: number, step: number, bottom: number): { s: number; style: CSSProperties } => ({ s, style: { width: s, height: s, bottom, [four ? "right" : "left"]: of < 2 ? 0 : `min(${k * step}px, calc((100% - ${s}px) * ${(k / (of - 1)).toFixed(4)}))` } });
  // (With no numbers there's only the name over it, and a long one has its whole line.)
  if (four) return bare ? put(28, k, of, 23, 0) : put(tight ? 28 : 32, k, of, 25, 4 + (k % 2) * 4);
  if (of <= 4) return put(tight ? 36 : 44, k, of, tight ? 33 : 40, 4 + (k % 2 ? 0 : 3));
  const per = Math.ceil(of / 2);
  const row = k < per ? 0 : 1;
  const x = put(tight ? 25 : 29, k - row * per, Math.max(2, per), tight ? 27 : 32, row ? 2 : tight ? 21 : 27);
  return { s: x.s, style: { ...x.style, marginLeft: row * 10 } };
}

export function Table(p: TableProps) {
  const { id, ms, answers, phase, bet, on, told = null, tight = false } = p;
  const root = useRef<HTMLDivElement>(null);
  const was = useRef<Was | null>(null);
  const four = answers.length > 2;
  const open = phase === "ask" || phase === "mine";
  const crowd = on.length > CROWD;
  const you = on.find((x) => x.you) ?? null;
  const points = bet != null;
  const right = told?.right ?? null;
  const [soon, setSoon] = useState(false);
  useEffect(() => {
    if (!open || ms == null) return;
    const t = window.setTimeout(() => setSoon(true), Math.max(0, ms - SOON_MS));
    return () => (window.clearTimeout(t), setSoon(false));
  }, [open, ms, id]);
  // Whoever's new is thrown to their place, whoever's changed their mind goes across, and nobody already there as it came up moves.
  const sig = on.map((x) => `${x.who}:${x.answer}:${x.bet}`).join();
  useLayoutEffect(() => {
    if (root.current) was.current = tossed(root.current, told ? null : was.current, open);
  }, [sig, open, told]);
  // Told once, all of it handed to the screen in one go.
  const win = told && told.points > 0 && you ? told.points : 0;
  const key = told && `${id}:${right}:${win}`;
  useEffect(() => {
    const el = root.current;
    if (!key || !el) return;
    const back = right != null ? sweep(el, right, TOLD.sweep) : null;
    const t = right == null || win ? window.setTimeout(() => flyHome(el, right == null), right == null ? TOLD.sweep : TOLD.home) : 0;
    return () => (back?.(), window.clearTimeout(t));
  }, [key, right, win]);
  const three = useContext(SizesContext);
  const sizes = points && open ? sizesFrom(p.left ?? 0, three) : [];
  const free = (p.waiting ?? []).filter((w) => !on.some((x) => x.who === w.who));

  return (
    <div ref={root} data-table={phase} className="relative text-plate-foreground">
      <div className={`relative z-[2] pb-4 ${told ? "tb-thud" : ""}`} style={told ? delay(TOLD.tag + 180) : undefined}>
        <i aria-hidden className="absolute inset-x-0 -bottom-4 h-8 bg-gradient-to-b from-black/60 to-transparent" />
        <i aria-hidden className="absolute inset-0 bg-plate" style={{ clipPath: FOOT }} />
        <div className={`relative flex items-start gap-3 px-4 ${tight ? "pb-2 pt-2" : "pb-2.5 pt-3"}`}>
          {!tight && <span className="mt-0.5 flex-none">{p.mark}</span>}
          <span className="min-w-0 flex-1" aria-live="polite">
            <span className="block text-body-small font-semibold leading-tight text-plate-muted">{p.lead}</span>
            <b data-ask-text className={`type-title mt-1 block text-balance leading-[.96] ${tight || (typeof p.ask === "string" && p.ask.length > 44) ? "text-num" : "text-num-lead"}`}>
              {p.ask}
            </b>
          </span>
          {p.aside}
        </div>
        {p.middle && <div className="relative px-4 pb-2">{p.middle}</div>}
        <div role="group" data-mid-pair className="relative grid grid-cols-2 gap-y-1 px-3">
          {answers.map((a, i) => (
            <Side key={a.value} a={a} i={i} p={p} four={four} tight={tight} crowd={crowd} here={on.filter((x) => x.answer === a.value).sort((x, y) => Number(y.you) - Number(x.you))} mine={you?.answer === a.value} open={open} win={win} />
          ))}
          {/* It counts for nobody: said across the two of them. */}
          {told && right == null && told.fact && (
            <span className="tb-tag pointer-events-none absolute left-1/2 top-[50px] z-10 block" style={delay(TOLD.tag)}>
              <b data-table-fact className="type-caption block -translate-x-1/2 whitespace-nowrap bg-white px-3 pb-1 pt-1.5 text-body text-[#0b0e15]">
                {told.fact}
              </b>
            </span>
          )}
          {!four && right != null && <i aria-hidden data-rake className="pointer-events-none absolute bottom-0 left-0 top-0 z-[4] block w-[7px] bg-white opacity-0" />}
        </div>
        {!open && p.note && (
          <p role={told ? "status" : undefined} data-table-note className={`relative px-4 pt-2 text-body-small leading-snug text-plate-muted ${told ? "tb-in" : ""}`} style={told ? delay(TOLD.tag + 200) : undefined}>
            {p.note}
          </p>
        )}
      </div>

      {/* The tray: out from under the table while there's something to put down. */}
      {open && (
        <div data-tray={soon ? "soon" : "open"} className="relative z-[1] -mt-3 overflow-hidden">
          <div className="tb-tray relative" style={{ transform: soon ? "translateY(-13px)" : undefined }}>
            <i aria-hidden className="absolute inset-0 bg-secondary" style={{ clipPath: FOOT }} />
            <div className={`relative flex items-center gap-1 pl-2.5 pr-1 pt-2 ${tight ? "min-h-[58px]" : "min-h-[68px]"}`}>
              {sizes.length > 0 && (
                <span role="group" aria-label={`Bet ${bet} of ${p.left}`} data-mid-stake={bet} className="flex flex-none">
                  {sizes.map((n) => (
                    <InTray key={n} n={n} on={n === bet} gone={you?.bet === n} onSize={p.onSize} onFlick={(to) => p.onAnswer?.(answers[Math.min(to, answers.length - 1)].value, n)} />
                  ))}
                </span>
              )}
              {!sizes.length && !you && (
                <span className="px-1 py-1" data-chip-home="face">
                  <Theirs x={p.me ?? { who: "you", name: "You" }} s={tight ? 34 : 40} />
                </span>
              )}
              {p.words && <span className="type-small min-w-0 flex-1 px-1.5 leading-tight text-plate-muted">{p.words}</span>}
              <span className="ml-auto flex flex-none items-center gap-1" data-chip-from>
                {crowd || free.length > CROWD
                  ? free.length > 0 && <span className="type-small px-1 font-semibold text-plate-muted">{free.length} in</span>
                  : free.slice(0, p.words ? 3 : 4).map((w) => (
                      <span key={w.who} className="tb-in block">
                        <Avatar id={w.who} name={w.name} size={24} bot={w.bot} />
                      </span>
                    ))}
              </span>
              {phase === "ask" && p.onSkip && (
                <button type="button" data-skip-ask data-mid-away onClick={p.onSkip} className="nd-press h-11 flex-none rounded-[3px] px-3 text-row font-bold text-plate-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
                  Skip
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** A size in the tray: a tap puts it on whatever's tapped next, or what's tapped already; a flick up throws it, at whichever side it was thrown. */
function InTray({ n, on, gone, onSize, onFlick }: { n: number; on: boolean; gone: boolean; onSize?: (n: number) => void; onFlick: (to: number) => void }) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const three = useContext(SizesContext);
  return (
    <button
      type="button"
      data-mid-size={n}
      aria-pressed={on}
      aria-label={`Bet ${n}`}
      onClick={() => onSize?.(n)}
      onPointerDown={(e) => {
        from.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerUp={(e) => {
        const f = from.current;
        from.current = null;
        if (f && f.y - e.clientY > 24) onFlick(e.clientX + (e.clientX - f.x) * 1.4 > window.innerWidth / 2 ? 1 : 0);
      }}
      className="group/size grid size-12 touch-none place-items-center focus-visible:outline-none"
    >
      <span className={`tb-move block rounded-full group-focus-visible/size:outline-[3px] group-focus-visible/size:outline-foreground ${on ? "outline-2 outline-offset-[3px] outline-foreground" : ""}`} style={{ transform: on ? undefined : "scale(.82)" }}>
        <span className={`block ${gone ? "opacity-0" : ""}`} data-chip-home={n}>
          <Disc size={36} kind={kindIn(three, n)} n={n} />
        </span>
      </span>
    </button>
  );
}

function Side({ a, i, p, four, tight, crowd, here, mine, open, win }: { a: TableAnswer; i: number; p: TableProps; four: boolean; tight: boolean; crowd: boolean; here: OnTable[]; mine: boolean; open: boolean; win: number }) {
  const three = useContext(SizesContext);
  const t = p.told ?? null;
  const right = t?.right ?? null;
  const good = !!t && a.value === right;
  const wrong = !!t && right != null && !good;
  const flip = i % 2 === 1;
  /** The last of an odd number has the row to itself. */
  const alone = four && !flip && i === p.answers.length - 1;
  const bet = p.bet ?? 0;
  const wins = a.pc != null && bet ? winOf(bet, a.pc) : null;
  const names = here.map((x) => (x.you ? "You" : `${x.name}${x.bet ? ` ${x.bet}` : ""}`)).join(", ");
  // What you've won is said where the other side's chips were, once it's clear: there's room, and that's where it came from.
  const beside = win > 0 && !good && p.answers.findIndex((x) => x.value === right) === (flip ? i - 1 : i + 1);
  // As large as its own side has room for, and never cut: a capital's about half as wide as it's tall.
  const size = `min(${four ? 20 : tight ? 21 : 26}px, calc(100cqw / ${Math.max(4, a.label.length * 0.49 + (a.label.length > 8 ? 0.4 : 0.9)).toFixed(2)}))`;
  return (
    <button
      type="button"
      data-mid-answer={a.value}
      data-right={good || undefined}
      aria-pressed={mine}
      disabled={!open || !p.onAnswer}
      onClick={() => p.onAnswer?.(a.value)}
      aria-label={`${a.label}${a.pc != null ? `, ${a.pc}% likely` : ""}${wins ? `, ${bet} wins ${wins}` : ""}${here.length ? `. ${crowd ? `${here.length} of you` : names}` : ""}${good ? ". Right" : ""}`}
      className={`nd-press group/answer relative min-w-0 text-left focus-visible:outline-none ${alone ? "col-span-2" : flip ? "-ml-1" : "-mr-1"} ${four ? (p.bet == null ? "h-[58px]" : tight ? "h-[66px]" : "h-[76px]") : tight ? "h-[94px]" : "h-[116px]"}`}
    >
      {/* Its ground, cut on the slant; what's on it isn't cut. */}
      <span aria-hidden className="absolute inset-0 block overflow-hidden" style={{ clipPath: alone ? undefined : CUT[i % 2], background: a.team ? ground(a.team.color) : a.tint ? ground(a.tint.replace("#", "")) : "var(--card)" }}>
        {mine && <i className={`absolute inset-0 bg-foreground/10 ${t ? "tb-out" : ""}`} style={t ? delay(TOLD.tag) : undefined} />}
        {good && <i className={`tb-lit absolute inset-0 ${a.team || a.tint ? "bg-foreground/15" : "bg-good/20"}`} style={delay(TOLD.tag + 160)} />}
        {(mine || good) && <i className={`tb-rule absolute inset-x-0 top-0 h-[3px] ${flip ? "origin-right" : "origin-left"} ${good ? "bg-good" : "bg-foreground"}`} style={good ? delay(TOLD.tag + 160) : undefined} />}
        {/* eslint-disable-next-line @next/next/no-img-element -- ESPN's own picture of a player; one it hasn't got leaves his name */}
        {a.photo && <img src={a.photo} alt="" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className={`absolute bottom-0 block max-w-none object-cover ${tight ? "size-[52px]" : "size-[68px]"} ${flip ? "right-0" : "right-2"}`} />}
        <i className="absolute inset-0 hidden border-[3px] border-foreground group-focus-visible/answer:block" />
      </span>
      <span className={`absolute inset-x-0 top-0 block ${flip ? "pl-[22px] pr-2" : "pl-3.5 pr-4"} ${tight ? "pt-2" : four ? "pt-2.5" : "pt-3"} ${wrong ? "tb-dim" : ""}`} style={wrong ? delay(TOLD.sweep + 200) : undefined}>
        <span className="block [container-type:inline-size]">
          <b data-answer-label className="type-title block whitespace-nowrap leading-[.95]" style={{ fontSize: size }}>
            {a.label}
            {good && <Check className="tb-lit ml-1.5 inline size-[.8em] align-[-.08em] text-good" style={delay(TOLD.tag + 160)} strokeWidth={4} aria-hidden />}
          </b>
        </span>
        {a.pc != null && (
          <span data-mid-odds={a.pc} data-mid-wins={wins ?? undefined} className={`mt-1 block whitespace-nowrap text-body-small leading-tight text-foreground/70 ${t ? "tb-out" : ""}`} style={t ? delay(TOLD.tag) : undefined}>
            {wins ? (
              <>
                {a.pc}%{four ? <br /> : " · "}
                <span className="text-foreground">
                  wins <b className="font-bold tabular-nums">{wins}</b>
                </span>
              </>
            ) : (
              `${a.pc}% likely`
            )}
          </span>
        )}
      </span>
      {a.team && !here.length && !four && !t && (
        <span aria-hidden className={`absolute bottom-2.5 ${flip ? "right-3" : "right-6"}`}>
          <TeamMark abbr={a.team.abbr} color={a.team.color} alt={a.team.alt} size="xs" team={`team:${p.league}:${a.team.id}`} />
        </span>
      )}
      {/* His number, once it's told, in place of how many said him. */}
      {t && a.n != null && (
        <b className={`type-num tb-in absolute top-2 text-num-lead leading-none ${good ? "" : "text-foreground/60"} ${flip ? "right-3" : "right-5"}`} style={delay(TOLD.tag + 160)}>
          {a.n}
        </b>
      )}
      {p.bet == null && !open && !four && !crowd && !(t && a.n != null) && (
        <b aria-hidden data-side-count={here.length} className={`type-num tb-in absolute top-2 text-num-lead leading-none ${flip ? "right-3" : "right-5"}`}>
          {here.length}
        </b>
      )}
      <span aria-hidden data-side={a.value} className={`absolute block ${four ? `bottom-1.5 left-[46%] top-0 ${flip ? "right-2" : "right-4"}` : `bottom-1 ${flip ? "left-5 right-2" : "left-3 right-5"} ${tight ? "h-[46px]" : "h-[58px]"}`}`}>
        {crowd ? (
          <Piles here={here} tight={tight || four} told={!!t} />
        ) : (
          here.map((x, k) => {
            const at = placed(k, here.length, four, tight, p.bet == null);
            return (
              <span key={`${x.who}${x.you ? x.bet : ""}`} data-chip-of={x.who} data-chip-you={x.you || undefined} data-chip-on={x.you && x.bet ? x.bet : undefined} data-bet-of={x.name} data-bet={x.bet ?? 0} data-to={a.value} className="absolute block" style={{ ...at.style, zIndex: x.you ? 20 : k + 1 }}>
                <i className="absolute block rounded-[50%] bg-black/45" style={{ inset: "66% 0 -14% 0" }} />
                <span data-chip-up className="relative block">
                  <span className={`relative block ${t ? "tb-jump" : ""}`} style={t ? delay(TOLD.tag + 190 + (k % 3) * 24) : undefined}>
                    <span data-chip-turn className="relative block">
                      <Theirs x={x} s={at.s} bet={x.bet} />
                      {x.you && x.bet && open ? (
                        <span data-chip-back className="absolute inset-0 opacity-0">
                          <Disc size={at.s} kind={kindIn(three, x.bet)} n={x.bet} />
                        </span>
                      ) : null}
                    </span>
                    {/* Paid: on yours, one after another. */}
                    {x.you && good && win > 0 && x.bet
                      ? (win < x.bet ? [1, 2] : [1, 2, 3]).map((n, j, all) => (
                          <span key={n} className="tb-drop absolute left-0 block" style={{ top: -n * at.s * 0.13, ...delay(TOLD.pay + j * 70) }}>
                            {j === all.length - 1 ? <Theirs x={x} s={at.s} bet={x.bet} /> : <Disc size={at.s} kind={kindIn(three, x.bet!)} />}
                          </span>
                        ))
                      : null}
                  </span>
                </span>
              </span>
            );
          })
        )}
      </span>
      {good && t!.fact && (
        <span className={`tb-tag pointer-events-none absolute z-10 block ${four ? "left-3 top-[34px]" : `${flip ? "right-2.5" : "right-[18px]"} ${tight ? "top-[28px]" : "top-[37px]"}`}`} style={delay(TOLD.tag)}>
          <b data-table-fact className="type-caption block whitespace-nowrap bg-white pb-1 pl-2 pr-[13px] pt-1.5 text-body text-[#0b0e15]" style={{ clipPath: "polygon(0 0,100% 0,calc(100% - 7px) 100%,0 100%)" }}>
            {t!.fact}
          </b>
        </span>
      )}
      {beside && (
        <b aria-hidden data-table-won={win} className={`type-num tb-won pointer-events-none absolute z-10 text-good [text-shadow:0_2px_10px_rgba(0,0,0,.6)] ${four ? "bottom-1.5 left-6" : flip ? "bottom-3 left-10" : "bottom-3 left-8"}`} style={{ fontSize: four || tight ? 30 : win >= 40 ? 56 : 40, ...delay(TOLD.pay + 240) }}>
          +{win}
        </b>
      )}
      {wrong && mine && t!.points < 0 && (
        <b aria-hidden data-table-lost className={`type-num tb-in absolute text-num-lead text-foreground/60 ${four ? "bottom-1.5 left-6" : "bottom-4 left-7"}`} style={delay(TOLD.sweep + 330)}>
          −{-t!.points}
        </b>
      )}
    </button>
  );
}

/** A crowd: a pile for each size, as tall as how many are on it, and how many that is altogether. With no points in it, the count and a few of the faces. Yours is on top of its own. */
function Piles({ here, tight, told }: { here: OnTable[]; tight: boolean; told: boolean }) {
  const three = useContext(SizesContext);
  const you = here.find((x) => x.you);
  const s = tight ? 24 : 32;
  const room = tight ? 14 : 22;
  const sizes = [0, 1, 2].map((k) => here.filter((x) => x.bet && kindIn(three, x.bet) === k).length);
  const most = Math.max(12, ...sizes);
  return (
    <span data-side-pile className="absolute inset-0 flex items-end gap-2">
      <b data-side-count={here.length} className="type-num min-w-7 flex-none pb-1 text-headline-card leading-none">
        {here.length}
      </b>
      <span className="relative flex h-full min-w-0 flex-1 items-end gap-1 overflow-hidden">
        {sizes.every((n) => !n)
          ? here.slice(0, 3).map((x) => (
              <span key={x.who} className="-mr-2 block pb-1">
                <Theirs x={x} s={s} />
              </span>
            ))
          : sizes.map((n, k) => {
              const own = !!you?.bet && kindIn(three, you.bet) === k;
              return (
                <span key={k} className="relative block h-full flex-none" style={{ width: s }}>
                  {n > 0 && (
                    <span className="tb-move absolute left-0 block" style={{ width: s, height: s, bottom: 4, transform: `translateY(${-Math.round((n / most) * room)}px)` }}>
                      <i className="absolute left-0 block" style={{ width: s, top: s / 2, height: s / 2 + room, background: `repeating-linear-gradient(180deg, color-mix(in oklab, ${COLOUR[k]} 58%, black) 0 2.4px, color-mix(in oklab, ${COLOUR[k]} 88%, white) 2.4px 3.4px)` }} />
                      <span className={`relative block ${told ? "tb-jump" : ""}`} style={told ? delay(TOLD.tag + 190) : undefined} {...(own ? { "data-chip-you": true, "data-chip-on": you!.bet! } : {})}>
                        {own ? <Theirs x={you!} s={s} bet={you!.bet} /> : <Disc size={s} kind={k as ChipKind} n={three[k]} />}
                      </span>
                    </span>
                  )}
                </span>
              );
            })}
      </span>
    </span>
  );
}
