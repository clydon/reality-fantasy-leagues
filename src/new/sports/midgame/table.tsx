"use client";

// A question's card as a table (picked by the user, 2026-12-27, out of three: src/new/dev/cards-lab on `along-cards`): in a party's room and alone (src/play/game.tsx), on a game with your
// couch (midgame.tsx), and for a friend's call on an episode. It's handed what it needs and knows none of them.
//
// A chip is a thing with weight, and yours is you: tapped, or flicked up from the tray, it turns over in the air and lands on your answer with your face up. Another goes on top of it, and a tap on
// the pile takes the last one back (the user, 2026-12-31: two 20s are 40). Friends' land beside it as they put them down. As it shuts, the tray goes back under the table and there's nothing left to touch. Told, a white tag drops on the side that's right, everything on the table jumps, the table's own
// slant rakes the other side off, and yours is paid and goes home to your points. Called off, every chip goes back to whoever's it was.
//
// With nothing on it (`bet` null: trivia, a friend's call) there are no chips and no numbers: only faces, put down.
//
// Speed (a cheap phone, a dozen in a room): everything that moves is a transform or an opacity handed to the browser once (CSS here, table.css; element.animate in moves.ts), so nothing's
// drawn again while it plays, and it's drawn once as it's told however much happens after.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Minus } from "lucide-react";
import { pileOf, SIZES, sumOf, winOf } from "@/lib/sports/call-points";
import { Avatar } from "../../ui/bars";
import { Chip, type ChipKind } from "../../ui/chip";
import { TeamMark } from "../parts";
import { flyHome, sweep, tossed, type Was } from "./moves";
import { TOLD } from "./told";

/** What a player's known by where there's no picture of him: his number, on his team's color. */
export interface Shirt {
  number: string | null;
  color: string | null;
}
export interface TableAnswer {
  value: string;
  label: string;
  /** How likely, in whole percent; null where nobody's said. */
  pc: number | null;
  team?: { id: string; abbr?: string | null; color?: string | null; alt?: string | null } | null;
  /** Its side's own colour, where it isn't a team's: a tribe's. */
  tint?: string | null;
  /** A player's picture, and what's in its place where there isn't one. */
  photo?: string | null;
  shirt?: Shirt | null;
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
  /** Whoever's asking, small, in the heading's own line: where there's no room for the picture. */
  asker?: ReactNode;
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
  /** The three chips there are, smallest first, where it isn't the page's own three; the most there can be on it; and yours, on your answer or in your hand till there's one, as they went down. */
  chips?: readonly number[];
  most?: number;
  pile?: number[];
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
  onAnswer?: (value: string) => void;
  /** Another chip, and the last one back. */
  onChip?: (n: number) => void;
  onBack?: () => void;
  onSkip?: () => void;
  /** How long it's still open (ms), where it has no chips: the tray starts back under the table a few seconds before. With chips it stays where it is till it shuts: there's a thumb on them. */
  ms?: number;
  /** Less room: a small phone, or its words set large. */
  tight?: boolean;
}

/** Past this many they're piles by size and a count: a face each is a wall. */
const CROWD = 12;
/** And past this many on one side where there's a player's picture on it: no more fit before his face. */
const BESIDE = 4;
/** Who a count counts, said with it wherever there's one on an answer: a number by itself reads as points. */
export const whoIn = (all: number, bots = 0) => (!bots ? "of you" : bots < all ? "with bots" : all === 1 ? "bot" : "bots");
const SOON_MS = 4_000;
const CUT = ["polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)", "polygon(12px 0,100% 0,100% 100%,0 100%)"];
const FOOT = "polygon(0 0,100% 0,100% calc(100% - 12px),0 100%)";
const COLOUR = ["var(--chart-4)", "var(--chart-3)", "var(--chart-1)"];
/** The three sizes there are, smallest first: a chip's color is which of them it is, whatever's on it. The points' own (call-points.ts) but where a page says otherwise. */
export const SizesContext = createContext<readonly number[]>(SIZES);
export const kindIn = (sizes: readonly number[], bet: number): ChipKind => (bet < sizes[1] ? 0 : bet < sizes[2] ? 1 : 2);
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
/** Two taps nearer than this are a slip of one thumb: two 20s take longer than that to mean. */
const SLIP_MS = 120;
const useOnce = () => {
  const last = useRef(0);
  return useCallback((f: () => void) => {
    const [now, was] = [Date.now(), last.current];
    last.current = now;
    if (now - was >= SLIP_MS) f();
  }, []);
};

/** Where the k-th of `of` stands on a side: up to four large; more, smaller and in two rows, the first of them in front; never past its end, and never on the words over them. `four`: beside the answer,
 *  from the far end. Yours is the first, and stands lowest: it's the one that grows (RISE). `most`: how many the fullest side has, so a
 *  chip's the same size on every side (a chip's size reads as how much was bet on it). `face`: there's a player's picture at the end of it, which the row stops short of: yours whole and in front, the rest
 *  tucked behind it one after another. */
function placed(k: number, of: number, most: number, four: boolean, tight: boolean, bare: boolean, face: boolean): { s: number; style: CSSProperties } {
  const put = (s: number, k: number, of: number, step: number, bottom: number): { s: number; style: CSSProperties } => ({ s, style: { width: s, height: s, bottom, [four ? "right" : "left"]: of < 2 ? 0 : `min(${k * step}px, calc((100% - ${s}px) * ${(k / (of - 1)).toFixed(4)}))` } });
  // (With no numbers there's only the name over it, and a long one has its whole line.)
  if (face && !four) return ((x) => ({ s: x.s, style: { ...x.style, zIndex: 19 - k } }))(put(tight || most > 2 ? 36 : 44, k, of, tight ? 33 : 40, k % 2 ? 3 : 0));
  if (four) return bare ? put(28, k, of, 23, 0) : put(tight ? 28 : 32, k, of, 25, (k % 2) * 4);
  if (most <= 4) return put(tight ? 36 : 44, k, of, tight ? 33 : 40, k % 2 ? (tight ? 2 : 4) : 0);
  const [small, step] = tight ? [24, 27] : [29, 32];
  if (of <= 4) return put(small, k, of, step, k % 2 ? 2 : 0);
  const per = Math.ceil(of / 2);
  const row = k < per ? 0 : 1;
  const x = put(small, k - row * per, Math.max(2, per), step, row ? (tight ? 17 : 24) : 0);
  return { s: x.s, style: { ...x.style, marginLeft: row * 10, zIndex: row ? k - per + 1 : k + 9 } };
}

/** How much higher than one chip a pile of yours can stand. */
const RISE = { roomy: 6, tight: 4 };

export function Table(p: TableProps) {
  const page = useContext(SizesContext);
  return (
    <SizesContext.Provider value={p.chips ?? page}>
      <Laid {...p} />
    </SizesContext.Provider>
  );
}
function Laid(p: TableProps) {
  const { id, ms, answers, phase, bet, on, told = null, tight = false } = p;
  const root = useRef<HTMLDivElement>(null);
  const was = useRef<Was | null>(null);
  const four = answers.length > 2;
  const open = phase === "ask" || phase === "mine";
  const crowd = on.length > CROWD || (!four && answers.some((a) => a.photo && on.filter((x) => x.answer === a.value).length > BESIDE));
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
  const sig = `${on.map((x) => `${x.who}:${x.answer}:${x.bet}`).join()}|${p.pile?.length ?? 0}`;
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
  const left = p.left ?? 0;
  const pile = p.pile?.length ? p.pile : you?.bet ? pileOf(you.bet, [...three]) : [];
  const down = sumOf(pile);
  /** How much more there's room for. */
  const room = Math.min(left, p.most ?? three[2]) - down;
  const sizes = points && open && left > 0 ? three : [];
  const free = (p.waiting ?? []).filter((w) => !on.some((x) => x.who === w.who));
  const once = useOnce();
  const back = open && p.onBack ? () => once(p.onBack!) : undefined;
  const mine = you && answers.find((a) => a.value === you.answer);
  const would = mine?.pc != null && bet ? winOf(bet, mine.pc) : null;

  return (
    <div ref={root} data-table={phase} className="relative text-plate-foreground">
      <div className={`relative z-[2] pb-4 ${told ? "tb-thud" : ""}`} style={told ? delay(TOLD.tag + 180) : undefined}>
        <i aria-hidden className="absolute inset-x-0 -bottom-4 h-8 bg-gradient-to-b from-black/60 to-transparent" />
        <i aria-hidden className="absolute inset-0 bg-plate" style={{ clipPath: FOOT }} />
        <div className={`relative flex items-start gap-3 px-4 ${tight ? "pb-2 pt-2" : "pb-2.5 pt-3"}`}>
          {!tight && <span className="mt-0.5 flex-none">{p.mark}</span>}
          <span className="min-w-0 flex-1" aria-live="polite">
            <span className={`text-body-small font-semibold leading-tight text-plate-muted ${tight && p.asker ? "flex items-center gap-1.5" : "block"}`}>
              {tight && p.asker && <span className="-my-1 flex-none">{p.asker}</span>}
              {p.lead}
            </span>
            <b data-ask-text className={`type-title mt-1 block text-balance leading-[.96] ${tight || (typeof p.ask === "string" && p.ask.length > 44) ? "text-num" : "text-num-lead"}`}>
              {p.ask}
            </b>
          </span>
          {p.aside}
        </div>
        {p.middle && <div className="relative px-4 pb-2">{p.middle}</div>}
        <div role="group" data-mid-pair className="relative grid grid-cols-2 gap-y-1 px-3">
          {answers.map((a, i) => (
            <Side key={a.value} a={a} i={i} p={p} pile={pile} onBack={back} four={four} tight={tight} crowd={crowd} here={on.filter((x) => x.answer === a.value).sort((x, y) => Number(y.you) - Number(x.you))} mine={you?.answer === a.value} open={open} win={win} />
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
            <div className={`relative flex items-center gap-1 pl-2.5 pt-2 ${phase === "ask" && p.onSkip ? "pr-1" : "pr-3.5"} ${tight ? "min-h-[58px]" : "min-h-[68px]"}`}>
              {sizes.length > 0 && (
                <span role="group" aria-label={`Chips. ${bet} of your ${left}`} data-mid-stake={bet} className="flex flex-none">
                  {sizes.map((n) => (
                    <InTray
                      key={n} n={n} usual={!you && !pile.length && n === bet} full={room <= 0} onPut={() => once(() => p.onChip?.(n))}
                      onFlick={(to) => once(() => ((v) => (room > 0 && p.onChip?.(n), v !== you?.answer && p.onAnswer?.(v)))(answers[Math.min(to, answers.length - 1)].value))}
                    />
                  ))}
                </span>
              )}
              {/* In your hand till an answer's tapped. */}
              {!you && pile.length > 0 && (
                <button type="button" data-in-hand={down} data-pile-back onClick={back} aria-label={`${down} in your hand. Take ${pile[pile.length - 1]} back`} className="nd-press flex h-12 flex-none items-center gap-1.5 px-1.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
                  <b className="type-num text-num-lead leading-none">{down}</b>
                  <Back />
                </button>
              )}
              {!p.words && you && points && left > 0 && p.onChip && (
                <span data-bet-says aria-live="polite" className="type-small min-w-0 flex-1 px-1.5 leading-tight text-plate-muted">
                  {bet && would != null ? (
                    <>
                      <b className="font-bold text-foreground">{bet}</b> on {mine!.label} wins <b className="font-bold text-foreground">{would}</b>
                    </>
                  ) : (
                    "No chips on it. It still counts"
                  )}
                  {room <= 0 && bet ? <span className="block">{bet >= left ? "That’s all you have" : "That’s the most"}</span> : null}
                </span>
              )}
              {!sizes.length && !you && (
                <span className="px-1 py-1" data-chip-home="face">
                  <Theirs x={p.me ?? { who: "you", name: "You" }} s={tight ? 34 : 40} />
                </span>
              )}
              {p.words && <span className="type-small min-w-0 flex-1 px-1.5 leading-tight text-plate-muted">{p.words}</span>}
              <span className="ml-auto flex flex-none items-center gap-1" data-chip-from>
                {on.length > CROWD || free.length > CROWD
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

/** That a tap takes one back. */
const Back = ({ className = "", style }: { className?: string; style?: CSSProperties }) => (
  <span aria-hidden style={style} className={`grid size-4 place-items-center rounded-full bg-foreground text-background ${className}`}>
    <Minus className="size-3" strokeWidth={3.5} />
  </span>
);

/** A chip in the tray: a tap puts it on what's tapped already, or in your hand for what's tapped next; a flick up throws it, at whichever side it was thrown. `usual`: what one tap on an answer puts
 *  there. `full`: there's no room for it. */
function InTray({ n, usual, full, onPut, onFlick }: { n: number; usual: boolean; full: boolean; onPut: () => void; onFlick: (to: number) => void }) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const three = useContext(SizesContext);
  return (
    <button
      type="button"
      data-mid-size={n}
      aria-label={`Put ${n} on it`}
      disabled={full}
      onClick={onPut}
      onPointerDown={(e) => {
        from.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerUp={(e) => {
        const f = from.current;
        from.current = null;
        if (f && f.y - e.clientY > 24) onFlick(e.clientX + (e.clientX - f.x) * 1.4 > window.innerWidth / 2 ? 1 : 0);
      }}
      className="nd-press group/size grid size-12 touch-none place-items-center transition-opacity focus-visible:outline-none disabled:opacity-35"
    >
      <span className={`tb-move block rounded-full group-focus-visible/size:outline-[3px] group-focus-visible/size:outline-foreground ${usual ? "outline-2 outline-offset-[3px] outline-foreground" : ""}`}>
        <span className="block" data-chip-home={n}>
          <Disc size={36} kind={kindIn(three, n)} n={n} />
        </span>
      </span>
    </button>
  );
}

/** Yours on your answer: every chip you've put there, your face on the top one, and while it's open a tap takes that one back. */
function Mine({ x, pile, s, to, tall, told, paid, onBack }: { x: OnTable; pile: number[]; s: number; to: string; /** What there is over one chip before it's on the words. */ tall: number; told: boolean; paid: number; onBack?: () => void }) {
  const three = useContext(SizesContext);
  const lift = Math.min(6, tall / Math.max(1, pile.length - 1));
  const chips = pile.length ? pile : [0];
  const top = chips.length - 1;
  const body = (
    <span data-chip-you data-chip-on={x.bet || undefined} data-bet-of={x.name} data-bet={x.bet ?? 0} className="absolute inset-0 block">
      <i className="absolute block rounded-[50%] bg-black/45" style={{ inset: "66% 0 -14% 0" }} />
      {chips.map((n, j) => (
        <span key={j} data-chip-of={`${x.who}#${j}`} data-chip-mine data-chip-on={n || undefined} data-bet={n} data-to={to} className="absolute left-0 block" style={{ width: s, height: s, bottom: j * lift }}>
          <span data-chip-up className="relative block">
            <span className={`relative block ${told ? "tb-jump" : ""}`} style={told ? delay(TOLD.tag + 190) : undefined}>
              <span data-chip-turn className="relative block">
                {j === top ? <Theirs x={x} s={s} bet={n} /> : <Disc size={s} kind={kindIn(three, n)} />}
                {n && onBack ? (
                  <span data-chip-back className="absolute inset-0 opacity-0">
                    <Disc size={s} kind={kindIn(three, n)} n={n} />
                  </span>
                ) : null}
              </span>
              {/* Paid: on yours, one after another. */}
              {j === top && paid > 0 && n
                ? (paid < x.bet! ? [1, 2] : [1, 2, 3]).map((m, k, all) => (
                    <span key={m} className="tb-drop absolute left-0 block" style={{ top: -m * s * 0.13, ...delay(TOLD.pay + k * 70) }}>
                      {k === all.length - 1 ? <Theirs x={x} s={s} bet={n} /> : <Disc size={s} kind={kindIn(three, n)} />}
                    </span>
                  ))
                : null}
            </span>
          </span>
        </span>
      ))}
    </span>
  );
  if (!onBack || !pile.length) return body;
  return (
    <button type="button" data-pile-back onClick={onBack} aria-label={`${x.bet} on it. Take ${pile[top]} back`} className="pointer-events-auto absolute inset-0 block rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground">
      {/* A thumb's width, whatever size the chips are. */}
      <i aria-hidden className="absolute -inset-x-1.5 -bottom-1.5 block" style={{ top: -6 - top * lift }} />
      {body}
      {/* Under what it wins, never on it. */}
      <Back className="absolute -right-1.5 z-10" style={{ top: 5 - top * lift }} />
    </button>
  );
}

function Side({ a, i, p, pile, onBack, four, tight, crowd, here, mine, open, win }: { a: TableAnswer; i: number; p: TableProps; pile: number[]; onBack?: () => void; four: boolean; tight: boolean; crowd: boolean; here: OnTable[]; mine: boolean; open: boolean; win: number }) {
  const three = useContext(SizesContext);
  const t = p.told ?? null;
  const right = t?.right ?? null;
  const good = !!t && a.value === right;
  const wrong = !!t && right != null && !good;
  const flip = i % 2 === 1;
  const most = Math.max(...p.answers.map((x) => p.on.filter((y) => y.answer === x.value).length));
  /** Where the chips end: short of his picture, where there is one (as wide as it is, and as far in). */
  const before = a.photo ? (tight ? (flip ? "right-[52px]" : "right-[60px]") : flip ? "right-[68px]" : "right-[76px]") : flip ? "right-2" : four ? "right-4" : "right-5";
  /** The last of an odd number has the row to itself. */
  const alone = four && !flip && i === p.answers.length - 1;
  const bet = p.bet ?? 0;
  const wins = a.pc != null && bet ? winOf(bet, a.pc) : null;
  const bots = here.filter((x) => x.bot).length;
  const names = here.map((x) => (x.you ? "You" : `${x.name}${x.bet ? ` ${x.bet}` : ""}`)).join(", ");
  // What you've won is said where the other side's chips were, once it's clear: there's room, and that's where it came from.
  const beside = win > 0 && !good && p.answers.findIndex((x) => x.value === right) === (flip ? i - 1 : i + 1);
  // As large as its own side has room for, and never cut: a capital's about half as wide as it's tall.
  const size = `min(${four ? 20 : tight ? 21 : 26}px, calc(100cqw / ${Math.max(4, a.label.length * 0.49 + (a.label.length > 8 ? 0.4 : 0.9)).toFixed(2)}))`;
  return (
    <div data-table-side={a.value} className={`relative min-w-0 ${alone ? "col-span-2" : flip ? "-ml-1" : "-mr-1"} ${four ? (p.bet == null ? "h-[58px]" : tight ? "h-[66px]" : "h-[76px]") : tight ? "h-[94px]" : "h-[116px]"}`}>
    <button
      type="button"
      data-mid-answer={a.value}
      data-right={good || undefined}
      aria-pressed={mine}
      disabled={!open || !p.onAnswer}
      onClick={() => p.onAnswer?.(a.value)}
      aria-label={`${a.label}${a.pc != null ? `, ${a.pc}% likely` : ""}${wins ? `, ${bet} wins ${wins}` : ""}${here.length ? `. ${crowd ? `${here.length} ${whoIn(here.length, bots)}` : names}` : ""}${good ? ". Right" : ""}`}
      className="nd-press group/answer absolute inset-0 block size-full text-left focus-visible:outline-none"
    >
      {/* Its ground, cut on the slant; what's on it isn't cut. */}
      <span aria-hidden className="absolute inset-0 block overflow-hidden" style={{ clipPath: alone ? undefined : CUT[i % 2], background: a.team ? ground(a.team.color) : a.tint ? ground(a.tint.replace("#", "")) : "var(--card)" }}>
        {mine && <i className={`absolute inset-0 bg-foreground/10 ${t ? "tb-out" : ""}`} style={t ? delay(TOLD.tag) : undefined} />}
        {good && <i className={`tb-lit absolute inset-0 ${a.team || a.tint ? "bg-foreground/15" : "bg-good/20"}`} style={delay(TOLD.tag + 160)} />}
        {(mine || good) && <i className={`tb-rule absolute inset-x-0 top-0 h-[3px] ${flip ? "origin-right" : "origin-left"} ${good ? "bg-good" : "bg-foreground"}`} style={good ? delay(TOLD.tag + 160) : undefined} />}
        {a.photo && <Portrait key={a.photo} src={a.photo} shirt={a.shirt ?? null} bare={!!a.team || !!a.tint} className={`absolute bottom-0 ${tight ? "size-[52px]" : "size-[68px]"} ${flip ? "right-0" : "right-2"}`} />}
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
      {p.bet == null && !open && !four && !crowd && !a.photo && !(t && a.n != null) && (
        <span aria-hidden className={`tb-in absolute top-2 ${flip ? "right-3" : "right-5"}`}>
          <Count n={here.length} bots={bots} small={tight} end />
        </span>
      )}
    </button>
      <span data-side={a.value} className={`pointer-events-none absolute block ${before} ${four ? "bottom-1.5 left-[46%] top-0" : `bottom-1 ${flip ? "left-5" : "left-3"} ${tight ? "h-[46px]" : "h-[58px]"}`}`}>
        {crowd ? (
          <Piles here={here} bots={bots} tight={tight || four} told={!!t} clear={!!a.photo} own={(x, s, tall) => <Mine x={x} pile={pile} s={s} to={a.value} tall={tall} told={!!t} paid={good ? win : 0} onBack={onBack} />} />
        ) : (
          here.map((x, k) => {
            const at = placed(k, here.length, most, four, tight, p.bet == null, !!a.photo);
            if (x.you)
              return (
                <span key={x.who} className="absolute block" style={{ ...at.style, zIndex: 20 }}>
                  <Mine x={x} pile={pile} s={at.s} to={a.value} tall={tight ? RISE.tight : RISE.roomy} told={!!t} paid={good ? win : 0} onBack={onBack} />
                </span>
              );
            return (
              <span key={x.who} data-chip-of={x.who} data-bet-of={x.name} data-bet={x.bet ?? 0} data-to={a.value} className="absolute block" style={{ zIndex: k + 1, ...at.style }}>
                <i className="absolute block rounded-[50%] bg-black/45" style={{ inset: "66% 0 -14% 0" }} />
                <span data-chip-up className="relative block">
                  <span className={`relative block ${t ? "tb-jump" : ""}`} style={t ? delay(TOLD.tag + 190 + (k % 3) * 24) : undefined}>
                    <span data-chip-turn className="relative block">
                      {/* More than one of the biggest is two of them. */}
                      {x.bet && x.bet > three[2] ? (
                        <span className="absolute left-0 top-1 block">
                          <Disc size={at.s} kind={2} />
                        </span>
                      ) : null}
                      <Theirs x={x} s={at.s} bet={x.bet} />
                    </span>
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
    </div>
  );
}

/** A player on his own side of it: his picture, or his number as large, on his team's color. `bare`: his side is that color already, and lighter once it's yours or right. With neither there's his name
 *  over it, and nothing else. */
function Portrait({ src, shirt, bare, className }: { src: string; shirt: Shirt | null; bare: boolean; className: string }) {
  const [gone, setGone] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element -- ESPN's own picture of a player
  if (!gone) return <img src={src} alt="" onError={() => setGone(true)} className={`block max-w-none object-cover ${className}`} />;
  return shirt?.number ? (
    <span data-shirt={shirt.number} className={`grid place-items-center [container-type:size] ${className}`} style={bare ? undefined : { background: ground(shirt.color) }}>
      <span className="type-num not-italic leading-none text-foreground" style={{ fontSize: "66cqmin" }}>
        {shirt.number}
      </span>
    </span>
  ) : null;
}

/** How many are on an answer, and of whom. */
const Count = ({ n, bots, small = false, end = false }: { n: number; bots: number; small?: boolean; end?: boolean }) => (
  <span className={`flex flex-col ${end ? "items-end" : ""}`}>
    <b data-side-count={n} className={`type-num leading-none ${small ? "text-num" : "text-num-lead"}`}>
      {n}
    </b>
    <small data-side-who className={`text-detail font-semibold leading-none text-foreground/80 ${bots ? "" : "whitespace-nowrap"}`}>
      {whoIn(n, bots)}
    </small>
  </span>
);

/** A crowd: how many, yours as it always is, and everybody else's in three piles by how much, each as tall as how many there are: under the words over them, however many that is. With no points in it, the
 *  count and a few of the faces. `clear`: there's a player's picture there, which nothing goes over: how many, and yours. */
function Piles({ here, bots, tight, told, clear = false, own }: { here: OnTable[]; bots: number; tight: boolean; told: boolean; clear?: boolean; own: (x: OnTable, s: number, tall: number) => ReactNode }) {
  const three = useContext(SizesContext);
  const you = here.find((x) => x.you);
  const [s, room, yours] = tight ? [20, 14, 30] : [24, 20, clear ? 36 : 40];
  const sizes = [0, 1, 2].map((k) => here.filter((x) => !x.you && x.bet && kindIn(three, x.bet) === k).length);
  const most = Math.max(12, ...sizes);
  return (
    <span data-side-pile className="absolute inset-0 flex items-end gap-2">
      <span className={`pb-1 ${clear ? "min-w-0" : "flex-none"}`}>
        <Count n={here.length} bots={bots} small={tight} />
      </span>
      {you && (you.bet != null || clear) && (
        <span className="relative mb-1 block flex-none" style={{ width: yours, height: yours }}>
          {own(you, yours, tight ? RISE.tight : RISE.roomy)}
        </span>
      )}
      {!clear && (
        <span className="relative flex h-full min-w-0 flex-1 items-end overflow-hidden">
          {sizes.every((n) => !n) && you?.bet == null
            ? here.slice(0, 3).map((x) => (
                <span key={x.who} className="-mr-2 block pb-1">
                  <Theirs x={x} s={s} />
                </span>
              ))
            : sizes.map((n, k) => (
                  <span key={k} className={`relative block h-full flex-none ${n ? "" : "hidden"}`} style={{ width: s - 5 }}>
                    {n > 0 && (
                      <span className="tb-move absolute left-0 block" style={{ width: s, height: s, bottom: 4, transform: `translateY(${-Math.round((n / most) * room)}px)` }}>
                        <i className="absolute left-0 block" style={{ width: s, top: s / 2, height: s / 2 + room, background: `repeating-linear-gradient(180deg, color-mix(in oklab, ${COLOUR[k]} 58%, black) 0 2.4px, color-mix(in oklab, ${COLOUR[k]} 88%, white) 2.4px 3.4px)` }} />
                        <span className={`relative block ${told ? "tb-jump" : ""}`} style={told ? delay(TOLD.tag + 190) : undefined}>
                          <Disc size={s} kind={k as ChipKind} />
                        </span>
                      </span>
                    )}
                  </span>
              ))}
        </span>
      )}
    </span>
  );
}
