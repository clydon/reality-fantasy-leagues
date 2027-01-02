"use client";

// The reveal's one picture and its parts (docs/design-round/reveal-and-bets-spec.md): everybody stands in a row, you first and under a white line, and what
// each of them did is stacked over their face. What's stacked is the game's own; where you look isn't.
import { Check } from "lucide-react";
import { createContext, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { groundOf } from "@/lib/face/draw";
import { BOT_FACE } from "@/lib/faces";
import { Avatar } from "../../ui/bars";
import { faceUri } from "../../ui/face-art";
import { FitLine, FitName } from "../../ui/fit-line";
import { Face } from "../parts";
import { useLook } from "../people-look";
import { barsOf, num, th, type Card, type Cell, type Col, type Slice, type Who } from "@/lib/game/reveal-cards";

/** The ground of somebody with no colour of their own: a computer player. */
const NOBODY = "#262d3d";
/** Bars are level, so how tall one is and what it's level with are both plain to see. The one switch for the slanted tops they were first drawn with. */
export const Slanted = createContext(false);
/** How far a slanted bar's edge drops across it. */
const CUT = 7;
const slant = (top: boolean, foot: boolean): CSSProperties => ({ clipPath: `polygon(0 ${top ? CUT : 0}px, 100% 0, 100% calc(100% - ${foot ? CUT : 0}px), 0 100%)` });

function Standing({ w, size }: { w: Who; size: number }) {
  const look = useLook();
  const seed = w.bot ? BOT_FACE : look.face(w.id);
  // eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched
  return seed ? <img src={faceUri(seed, w.bot ? null : look.colour(w.id), size)} alt="" draggable={false} style={{ width: size, height: size }} className={`rv-stand mx-auto block flex-none ${size > 50 ? "rv-stand-big" : ""}`} /> : <Avatar id={w.id} name={w.name} size={size} />;
}
export const useGround = () => {
  const look = useLook();
  return (w: { id: string; bot?: boolean }) => (w.bot ? NOBODY : groundOf(look.colour(w.id)));
};
/** You're told which way you went by a mark that points, white for up. Never green: that's for right. */
export function Moved({ was, now }: { was: number; now: number }) {
  // (No place yet, before or now: nobody's gone up or down.)
  if (!was || !now || was === now) return null;
  return (
    <svg viewBox="0 0 10 10" className={`size-2.5 flex-none ${now < was ? "fill-foreground" : "rotate-180 fill-white/55"}`} role="img" aria-label={now < was ? `up from ${th(was)}` : `down from ${th(was)}`}>
      <path d="M5 1 9.6 9H.4Z" />
    </svg>
  );
}

/** Somebody at the foot of their column, on their own colour: who, where they are, and what they have. */
function Base({ w, big, unit }: { w: Who; big: boolean; unit?: string }) {
  const ground = useGround();
  return (
    <span className="relative flex w-full flex-1 flex-col justify-end pb-2 text-center text-white" style={{ background: ground(w) }} data-base={w.id}>
      <span aria-hidden className={`absolute inset-x-0 top-0 ${w.you ? "h-[3px] bg-white" : "h-px bg-white/25"}`} />
      <Standing w={w} size={big ? 68 : 48} />
      <b className="type-caption mt-1.5 block px-0.5"><FitName px={big ? 22 : 17} least={8}>{w.you ? "You" : w.name}</FitName></b>
      {/* (Yours is said under the headline.) */}
      {w.guessed && !w.you && <span className="mt-0.5 block px-0.5 text-badge leading-tight text-white/75" data-guessed>our guess</span>}
      {w.total && <span className={`type-num mt-1.5 block ${big ? "text-num-lead" : "text-num"}`}>{w.total}</span>}
      {w.unit ? <span className={`block px-0.5 leading-tight text-white/75 ${big ? "text-detail" : "text-badge"}`}>{w.unit}</span> : unit && big && <span className="rv-unit block text-detail leading-tight text-white/75">{unit}</span>}
      {w.place > 0 && (
        <span className={`mt-1 flex items-center justify-center gap-1 text-detail leading-none ${w.you ? "font-bold" : "text-white/75"}`}>
          {th(w.place)}
          <Moved was={w.was} now={w.place} />
        </span>
      )}
      {w.upTo && <span className="mt-1 block text-detail leading-none text-white/75">{w.upTo}</span>}
    </span>
  );
}

/** Two names stay on one line over a photo, where a second would cover the face. */
const oneLine = (name: string) => name.replace(/ /g, "\u00a0");
const SHADE = "linear-gradient(0deg, rgba(5,7,12,.88) 0, rgba(5,7,12,.55) 20px, rgba(5,7,12,0) 46px)";
/** The mark in a face's top left corner, as the captain's is everywhere (src/new/ui/captain.tsx on `captain`): small, dark and slanted, never a white block. */
const MARK = { big: "rounded-br-[4px] px-1.5 text-num leading-[28px]", small: "rounded-br-[3px] px-[3px] text-detail leading-[17px]" };
/** One thing somebody did: whose face it was, as tall as it was worth (`h`, the line between it and the next one counted in it), its name along its foot and its
 *  worth at the top right (both smaller where it's short: styles.ts's `rv-piece`). `foot`: nothing under it. */
function Piece({ s, big, top = true, foot, h, beside = false }: { s: Slice; big: boolean; top?: boolean; foot: boolean; h: number | string; /** Much wider than it's tall: the name stands next to the face, not on it. */ beside?: boolean }) {
  const slanted = useContext(Slanted);
  const grey = s.state === "gone" || s.state === "wrong";
  const wide = s.tag && s.tag.length > 2 && !big; // (a long tag in a narrow column has the line to itself)
  const tilt = slanted && top;
  const low = typeof h === "number" && h < 40; // (the points that came off, under the line: the name and the number are nearly side by side)
  const shape: CSSProperties = typeof h === "string" ? { height: h } : slanted ? { height: h + (foot ? 0 : 5), marginBottom: foot ? 0 : -5, ...slant(top, !foot) } : { height: h - (foot ? 0 : 2), marginBottom: foot ? 0 : 2 };
  return (
    <span data-slice={s.state ?? "plain"} className={`rv-piece relative block w-full flex-none overflow-hidden ${big ? "rv-big" : ""} ${s.tag && s.tag.length > 2 ? "rv-tagged" : ""} ${beside ? "rv-beside" : ""}`} style={{ background: BLOCK, ...shape }}>
      {s.photo && !s.also && <Face src={s.photo} name={s.name} className={`rv-photo absolute bottom-0 left-0 ${grey ? "opacity-45 grayscale" : ""}`} />}
      {s.photo && s.also && <span className={`absolute inset-0 grid grid-cols-2 gap-px ${grey ? "opacity-45 grayscale" : ""}`}>{[s.photo, s.also].map((x) => <Face key={x} src={x} className="size-full min-h-0" />)}</span>}
      {s.photo && <span aria-hidden className="rv-shade absolute inset-0" style={{ background: SHADE }} />}
      {s.state === "right" && <span aria-hidden className={`absolute inset-x-0 top-0 bg-good ${tilt ? "h-[11px]" : "h-[4px]"}`} style={tilt ? { clipPath: `polygon(0 ${CUT}px, 100% 0, 100% 4px, 0 ${CUT + 4}px)` } : undefined} />}
      {/* (Flush under the piece's top, or the line of green's foot.) */}
      {s.tag && <b data-mark className={`rv-tag type-num absolute left-0 z-[1] whitespace-nowrap bg-[#0b0e15]/90 uppercase text-[#f5f3ee] ${big ? MARK.big : MARK.small}`} style={{ top: s.state === "right" ? 4 : 0, paddingTop: tilt ? CUT - 2 : 0 }}>{s.tag}</b>}
      <span className={`rv-name absolute left-1 leading-none text-white ${foot || !slanted ? "bottom-[5px]" : "bottom-[11px]"} ${grey ? "opacity-80" : ""} right-1 ${s.photo ? "font-semibold" : "type-caption"}`}>
        {s.photo ? <FitName px={beside ? 20 : low ? 11 : big ? 14 : 12} least={9}>{oneLine(s.name)}</FitName> : <FitName px={big ? 20 : 15} least={10}>{oneLine(s.name)}</FitName>}
      </span>
      {s.worth && <b className={`rv-worth type-num absolute right-1 text-white ${wide ? "top-[30px]" : tilt ? "top-2.5" : "top-1.5"} ${big && !low ? "text-num-lead" : "text-body"} ${grey ? "opacity-75" : ""}`} style={{ textShadow: "0 1px 4px rgba(0,0,0,.9)" }}>{s.worth}</b>}
    </span>
  );
}
/** The least a piece is drawn, so its name and its worth both fit: yours, and everybody else's. */
const TALL = 46, SHORT = 42;
/** What a piece is made of where its photo doesn't reach: lighter than the lane behind it, so how tall it is shows. */
const BLOCK = "#303a50";
/** The night's number over a column: one height for everybody, so every column stands on one line and starts on one. */
const Tonight = ({ c, big }: { c: Col; big: boolean }) => <b className={`type-num flex h-[46px] items-end justify-center pb-1.5 ${big ? "text-headline" : "text-num-lead"} ${c.who.you ? "" : "text-white/85"}`}>{c.top}</b>;
const Nothing = ({ big, children }: { big: boolean; children: ReactNode }) => <span className={`block px-0.5 pb-3 text-center leading-tight text-muted-foreground ${big ? "text-body-small" : "text-detail max-[375px]:text-badge"}`}>{children}</span>;

/** More than this and nobody's column is wide enough for their name: yours stays put and the rest slide under it, the last one showing always cut by the edge. */
const MOST = 6;
/** How wide each of them is: yours half as wide again, and the two of you a half each. A crowd's are as wide as leaves four and a half beside yours on any phone.
 *  `lead`: what stands at the left edge of every row, before yours (an episode's number). */
const colsOf = (n: number, lead = 0) => {
  const mine = lead ? 78 : 92, at = lead ? `${lead}px ` : "";
  return at + (n === 2 ? "minmax(0,1fr) minmax(0,1fr)" : n > MOST ? `${mine}px repeat(${n - 1}, clamp(${lead ? 46 : 48}px, calc((100vw - ${19 + mine + (lead && lead + 3)}px) / 4.55 - 3px), 76px))` : `minmax(0,1.5fr) repeat(${n - 1}, minmax(0,1fr))`);
};
/** What keeps yours where it is while the rest go under it, its own ground to both sides. (The page's margin is inside what slides: on the scroller itself it would
 *  count twice, and yours would stand over the next one.) `under`: the gap under it too, where a run's green line goes on from one row to the next. */
const PUT = "sticky z-10 bg-background";
const putAt = (lead = 0, under = false): CSSProperties => ({ left: 16 + (lead && lead + 3), boxShadow: [...(lead ? [] : ["-16px 0"]), "3px 0", ...(under ? [lead ? "0 3px" : "-16px 3px", "3px 3px"] : [])].map((x) => `${x} 0 var(--background)`).join(",") });
const Slides = ({ n, tall = false, children }: { n: number; /** More than fits: it slides up and down too, in a box as tall as the picture. */ tall?: boolean; children: ReactNode }) =>
  n > MOST || tall ? (
    <div className={`-mx-4 [scrollbar-width:none] ${tall ? "overflow-auto overscroll-contain" : "overflow-x-auto overscroll-x-contain"}`} style={tall ? { height: `calc(${H} + var(--rv-base, 150px))` } : undefined} data-slides={n > MOST || undefined} data-tall={tall || undefined}>
      <div className={`px-4 ${n > MOST ? "w-max" : ""}`}>{children}</div>
    </div>
  ) : <div>{children}</div>;
/** Everybody but whoever's tapped steps back. (Yours can't be seen through where the rest slide under it.) */
const faded = (picked: string | null | undefined, c: Col, many: boolean) => (picked && picked !== c.who.id ? (many && c.who.you ? "brightness-50" : "opacity-45") : "");
/** What a row of faces was picked for, and what happened: the question, and the answer across from it. */
const Ask = ({ ask, was, h = 21, stay = false, className = "" }: { ask: string; was?: string; h?: number; stay?: boolean; className?: string }) => (
  <p className={`flex items-center justify-between gap-2 text-row leading-none ${stay ? "sticky left-4 w-[calc(100vw-32px)]" : ""} ${className}`} style={{ height: h }}>
    <span className="min-w-0 flex-1 text-muted-foreground"><FitLine sizes={[15, 14, 13, 12]} two leading={1}>{ask}</FitLine></span>
    {was && <b className="max-w-[calc(100%-84px)] flex-none text-right font-bold">{was}</b>}
  </p>
);

/** The row: a column each, yours first. `inside`: something around it slides already. */
function Row({ card, render, onPick, picked, inside = false, lead = 0 }: { card: Card; render: (c: Col, big: boolean) => ReactNode; onPick?: (id: string) => void; picked?: string | null; inside?: boolean; lead?: number }) {
  const n = card.cols.length;
  const many = n > MOST;
  const row = (
    <div data-row={n}>
      <div className="grid items-stretch gap-[3px]" style={{ gridTemplateColumns: colsOf(n, lead) }}>
        {lead > 0 && <span className={many ? PUT : ""} style={many ? putAt() : undefined} />}
        {card.cols.map((c, i) => {
          const big = c.who.you || n === 2;
          return (
            <button key={c.who.id} type="button" onClick={onPick && (() => onPick(c.who.id))} aria-label={`${c.who.you ? "You" : c.who.name}: ${c.says}`} data-col={c.who.id} className={`nd-press flex min-w-0 flex-col text-left transition-[opacity,filter] ${many && c.who.you ? PUT : ""} ${faded(picked, c, many)}`} style={{ "--i": i, ...(many && c.who.you ? putAt(lead) : {}) } as CSSProperties}>
              <span className={`w-full flex-none ${card.kind === "bingo" ? "flex h-[66px] flex-col justify-end" : "block"}`}>{render(c, big)}</span>
              <Base w={c.who} big={big} unit={card.unit} />
            </button>
          );
        })}
      </div>
    </div>
  );
  return inside ? row : <Slides n={n}>{row}</Slides>;
}

const H = "var(--rv-h, 300px)";
/** How tall the picture is on this phone, in px: the room a page found for it (pages.tsx's Room). */
export const RoomH = createContext(300);
/** One scale for everybody: how tall a point is, so the tallest column just fits. A piece is never less than its words need. */
function scale(cols: Col[], room: number, least: (c: Col) => number) {
  const tall = (k: number) => Math.max(0, ...cols.map((c) => c.slices.reduce((t, s) => t + Math.max(least(c), s.size * k), 0)));
  let [lo, hi] = [0, room];
  for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; if (tall(k) > room) hi = k; else lo = k; }
  return lo;
}
/** Points: everybody's people, each as tall as what they scored, on one scale; whoever lost points hangs under the line. */
function Stacks(p: { card: Card; onPick?: (id: string) => void; picked?: string | null }) {
  const room = useContext(RoomH);
  const { cols } = p.card;
  const under = 38 * Math.max(0, ...cols.map((c) => c.under?.length ?? 0));
  const least = (c: Col) => (c.who.you || cols.length === 2 ? TALL : SHORT);
  const k = scale(cols, room - 46 - under, least);
  return (
    <Row
      {...p}
      render={(c, big) => (
        <>
          <span className="flex flex-col justify-end" style={{ height: under ? `calc(${H} - ${under}px)` : H }}>
            {c.none ? <Nothing big={big}>{c.none}</Nothing> : (
              <>
                <Tonight c={c} big={big} />
                <span className="rv-grow flex w-full flex-col">
                  {c.slices.map((s, i) => <Piece key={s.key} s={s} big={big} foot={i === c.slices.length - 1} h={Math.max(least(c), s.size * k)} />)}
                </span>
              </>
            )}
          </span>
          {under > 0 && <span className="block" style={{ height: under }}>{c.under?.map((s) => <Piece key={s.key} s={s} big={big} top={false} foot h={38} />)}</span>}
        </>
      )}
    />
  );
}

/** How wide the episodes' numbers are, at the left edge. */
const LEAD = 22;
/** An episode a row, the latest on top and a little taller, every row level and the same height for everybody, its number at the left edge: across is who they all
 *  had that week, down is somebody's run, a line of green down its side for as long as it lasted. More of them than there's room for: they slide up and down
 *  behind the people, who stay, and the edge cuts through one. */
function Weeks(p: { card: Card; onPick?: (id: string) => void; picked?: string | null }) {
  const room = useContext(RoomH);
  const { cols, rows = [] } = p.card;
  const n = cols.length, many = n > MOST, before = rows.length - 1;
  // (The first episode's on its own has the whole height: nothing stands over it.)
  const first = before ? Math.min(118, Math.max(60, Math.round(room * (before > 4 ? 0.22 : 0.3)))) : room;
  const left = room - first - 3, all = before ? left / before - 3 : 0;
  // (A number over a name, in a column no wider than the name, needs the two lines.)
  const tall = before > 0 && all < (n > 2 && cols.some((c) => c.cells?.some((x) => x?.worth)) ? 40 : 34);
  // (Where they can't all be as tall as a face and its name need, as many as can, and a good half of the next.)
  const some = Math.max(1, Math.floor(left / 41 - 0.55));
  const h = tall ? left / (some + 0.55) - 3 : Math.min(104, all);
  const end = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = end.current; e?.parentElement?.parentElement?.style.setProperty("--rv-base", `${e.offsetHeight}px`); });
  return (
    <div className={`rv-weeks ${before > 4 ? "rv-tight" : before ? "" : "rv-one"}`}>
      {tall && <Ask {...p.card.ask!} className="mb-[3px]" />}
      <Slides n={n} tall={tall}>
      {/* (The question stands right over the rows, however few there are: its own 24px are over the picture's height either way.) */}
      <div className="flex flex-col justify-end" style={tall ? undefined : { height: `calc(${H} + 24px)` }}>
        {!tall && <Ask {...p.card.ask!} stay={many} className="mb-[3px]" />}
        {rows.map((r, q) => (
          <div key={r.ask} className="mb-[3px] grid gap-[3px]" style={{ gridTemplateColumns: colsOf(n, LEAD), height: q ? h : first }} data-week={r.ask}>
            <span className={`flex flex-col items-center justify-center leading-none ${many ? PUT : ""}`} style={many ? putAt(0, true) : undefined}>
              {!q && <span className="mb-0.5 text-badge font-semibold">Ep</span>}
              <b className={`type-num ${q ? "text-num-row text-muted-foreground" : "text-num"}`}>{r.ask}</b>
            </span>
            {cols.map((c, i) => {
              const x = c.cells?.[q], big = !!c.who.you || n === 2, on = x?.state === "right";
              return (
                <span key={c.who.id} onClick={p.onPick && (() => p.onPick?.(c.who.id))} data-cell={x?.state ?? "none"} style={{ "--i": i, ...(many && c.who.you ? putAt(LEAD, true) : {}) } as CSSProperties} className={`relative block min-w-0 ${many && c.who.you ? PUT : ""} ${faded(p.picked, c, many)}`}>
                  {x ? <Piece s={{ key: r.ask, name: x.name, photo: x.photo, also: x.also, size: 1, worth: x.worth, state: !x.state || on || x.worth ? undefined : "gone" }} big={big} foot h="100%" beside={n === 2 && before > 0} /> : <span className="grid h-full place-items-center bg-card text-center text-badge leading-tight text-muted-foreground">{q ? null : (c.none ?? "No pick")}</span>}
                  {on && <span aria-hidden className="absolute left-0 top-0 w-[4px] bg-good" style={{ bottom: c.cells?.[q + 1]?.state === "right" ? -3 : 0 }} />}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div ref={end} className={tall ? "sticky bottom-0 z-20 bg-background" : undefined}><Row {...p} inside lead={LEAD} render={() => null} /></div>
      </Slides>
    </div>
  );
}

/** Bets: a question a row, what it was across its top, and everybody's on it off one line, each as tall as what they put on it. One scale for all of them, so how
 *  brave somebody was reads the same in every row; what they came away with stands by their face. More of them than this phone is tall enough for: the rows
 *  slide up and down behind the people, who stay. */
function Bets(p: { card: Card; onPick?: (id: string) => void; picked?: string | null }) {
  const room = useContext(RoomH);
  const { cols, rows = [] } = p.card;
  const n = cols.length, many = n > MOST;
  const [ask, foot, least, gap] = room < 275 ? [18, 28, 38, 3] : rows.length > 3 ? [20, 32, 40, 4] : rows.length > 2 ? [21, 36, 42, 5] : [21, 42, 46, 5];
  // (Where they don't all fit, the edge cuts through somebody's bar, a good way in from both its ends.)
  const edge = (tall: number[]) => { let y = 0; return tall.some((t) => { const from = y + ask + 2, to = from + t; y = to + 1 + gap; return room - foot > from + 14 && room - foot < to - 12; }); };
  const bars = barsOf(rows.map((_, q) => cols.map((c) => c.bets?.[q] ?? [])), room - foot - rows.length * (ask + 3 + gap), least, 52, edge);
  const tall = rows.length > 0 && !bars.fits;
  // (Somebody who hasn't watched says so in the row with the most room for it.)
  const roomy = bars.rows.indexOf(Math.max(...bars.rows));
  const end = useRef<HTMLDivElement>(null);
  // (How tall the people are, for the box the rows slide in: read before Room reads the box.)
  useLayoutEffect(() => { const e = end.current; e?.parentElement?.parentElement?.style.setProperty("--rv-base", `${e.offsetHeight - foot}px`); });
  return (
    <div className={`rv-bets ${rows.length > 3 ? "rv-tight" : ""}`}>
      <Slides n={n} tall={tall}>
        <div className="flex flex-col justify-end" style={tall ? undefined : { height: `calc(${H} - ${foot}px)` }}>
          {rows.map((r, q) => (
            <div key={r.ask} style={{ marginBottom: gap }} data-ask={r.ask}>
              <Ask {...r} h={ask} stay={many} />
              <div className="grid gap-[3px] border-b border-white/25" style={{ gridTemplateColumns: colsOf(n), height: bars.rows[q] + 3 }}>
                {cols.map((c, i) => {
                  const l = c.bets?.[q] ?? [];
                  return (
                    <span key={c.who.id} onClick={p.onPick && (() => p.onPick?.(c.who.id))} style={{ "--i": i, ...(many && c.who.you ? putAt() : {}) } as CSSProperties} className={`flex min-w-0 flex-col justify-end ${many && c.who.you ? PUT : ""} ${faded(p.picked, c, many)}`}>
                      {c.none ? q === roomy && <span className="grid h-full place-items-center text-center text-badge leading-tight text-muted-foreground">{c.none}</span> : (
                        <span className="rv-grow flex w-full flex-col">
                          {l.map((s, j) => <Piece key={s.key} s={s} big={!!c.who.you || n === 2} foot={j === l.length - 1} h={bars.of(s.size)} />)}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div ref={end} className={tall ? "sticky bottom-0 z-20 bg-background" : undefined}>
          <Row {...p} inside render={(c, big) => (
            <span className="flex items-center justify-center" style={{ height: foot }}>
              {c.none ? (rows.length ? null : <span className="text-center text-detail leading-none text-muted-foreground">{c.none}</span>) : <b className={`type-num ${big ? (foot > 40 ? "text-headline" : "text-headline-card") : foot > 40 ? "text-num-lead" : "text-num"} ${c.who.you ? "" : "text-white/85"}`}>{c.top}</b>}
            </span>
          )} />
        </div>
      </Slides>
    </div>
  );
}

/** How sure: the same face in everybody's column, as high as they had them, their place on it. */
function Ranks(p: { card: Card; onPick?: (id: string) => void; picked?: string | null }) {
  const of = p.card.of ?? 13;
  const two = p.card.cols.length === 2;
  // (Two of them in one column have to clear each other on a short phone.)
  const tall = useContext(RoomH) - 46, each = Math.max(58, Math.floor((tall - 4) / Math.max(1, ...p.card.cols.map((c) => c.ranks?.length ?? 0))));
  // (One height for everybody, so the same place is level all the way across.)
  const size = Math.min(each, two ? 112 : p.card.cols.some((c) => (c.ranks?.length ?? 0) > 1) ? 80 : 94), over = 26;
  return (
    <Row
      {...p}
      render={(c, big) => {
        const at = [...(c.ranks ?? [])].sort((a, b) => a.at - b.at);
        const share = (r: number) => (of > 1 ? (r - 1) / (of - 1) : 0);
        // Two of them close together are drawn one under the other, never over each other: the place is written on each.
        const spots = at.map((r, i) => ({ ...r, top: `clamp(${i * size}px, calc((100% - ${size}px) * ${share(r.at)}), calc(100% - ${(at.length - i) * size}px))`, after: i ? share(r.at) - share(at[i - 1].at) : 1 }));
        const push = spots.some((r, i) => i > 0 && r.after * (tall - size) < size + 4);
        const from = (i: number) => Math.min(Math.max(i * size, (tall - size) * share(at[i]?.at ?? 1)), tall - (at.length - i) * size);
        // (Where the first one starts and the last one ends: the words at either end of yours are only there with the room.)
        const starts = push ? Math.min(from(0), tall - at.length * size - 4) : from(0), ends = !at.length ? 0 : push ? starts + at.length * size + 4 : from(at.length - 1) + size;
        return (
          <>
            <Tonight c={c} big={big} />
            <span className="relative block bg-card" style={{ height: `calc(${H} - 46px)` }} data-lane={c.who.id}>
              {c.none && <span className="absolute inset-0 grid place-items-center"><Nothing big={big}>{c.none}</Nothing></span>}
              {c.who.you && (at.length ? starts > 20 : true) && <span className="absolute inset-x-0 top-1.5 text-center text-detail font-semibold leading-none">{p.card.ends?.[0] ?? "Surest"}</span>}
              {c.who.you && ends < tall - 20 && <span className="absolute inset-x-0 bottom-1.5 text-center text-detail font-semibold leading-none">{p.card.ends?.[1] ?? "Least sure"}</span>}
              {spots.map((r, i) => (
                <span key={r.key} className="rv-drop absolute inset-x-0 block" style={{ height: size, top: push && i ? `calc(${spots[0].top} + ${size + 4}px)` : push ? `min(${r.top}, calc(100% - ${at.length * size + 4}px))` : r.top }} data-rank={r.at}>
                  <b className={`type-num block text-center leading-none ${big ? "text-num-lead" : "text-num"}`} style={{ height: over }}>{th(r.at)}</b>
                  <Piece s={{ key: r.key, name: r.name, photo: r.photo, size: 1 }} big={big} top={false} foot h={size - over} />
                </span>
              ))}
            </span>
          </>
        );
      }}
    />
  );
}

/** The mark on an answer: green and a tick for right; a wrong one only steps back. */
function Said({ c, big, h }: { c: Cell | null; big: boolean; h: number }) {
  if (!c) return <span className="block bg-card" style={{ height: h }} />;
  const off = c.state === "wrong" || c.state === "gone";
  return (
    <span data-cell={c.state ?? "plain"} className="relative block overflow-hidden bg-secondary" style={{ height: h }}>
      {c.photo && !c.also ? <Face src={c.photo} name={c.name} className={`absolute inset-0 size-full ${off ? "opacity-40 grayscale" : ""}`} /> : null}
      {c.photo && c.also ? <span className={`absolute inset-0 grid grid-cols-2 gap-px ${off ? "opacity-40 grayscale" : ""}`}>{[c.photo, c.also].map((x) => <Face key={x} src={x} className="size-full min-h-0" />)}</span> : null}
      {c.photo && <span aria-hidden className="absolute inset-0" style={{ background: SHADE }} />}
      {c.photo ? (
        <span className={`absolute inset-x-1 bottom-1 text-center font-semibold leading-none ${off ? "text-white/70" : "text-white"}`}><FitName px={big ? 14 : 12} least={9}>{oneLine(c.name)}</FitName></span>
      ) : (
        // (A word or a number as big as it goes; more than that keeps every letter, under the tick and over whose guess it was.)
        <span className={`absolute inset-x-1 grid place-items-center text-center ${c.state === "right" && c.name.length > 4 ? "top-[22px]" : "top-1"} ${c.left ? "bottom-3.5" : "bottom-1"} ${off ? "text-muted-foreground" : ""}`}>
          {c.name.length > 4 ? <FitLine two tall least={8} leading={1.05} className={c.name.length > 10 ? "font-semibold" : "type-caption name-gap"} sizes={c.name.length > 10 ? (big ? [14, 13, 12, 11, 10] : [11, 10]) : big ? [26, 24, 22, 20, 18, 16, 14, 12] : [22, 20, 18, 16, 14, 12, 11, 10]}>{c.name}</FitLine> : <b className={`type-caption ${big ? "text-num-lead" : "text-num"}`}>{c.name}</b>}
        </span>
      )}
      {c.left && !c.photo && <small className="absolute inset-x-0 bottom-1 text-center text-badge leading-none text-muted-foreground">our guess</small>}
      {c.tag && <b className={`type-caption absolute left-0 top-0 px-1 py-0.5 italic ${c.tag === "Out" ? "bg-live text-live-foreground" : c.tag === "Won" ? "bg-good text-good-foreground" : "bg-quiet-tag text-foreground"} ${big ? "text-body-small" : "text-detail"}`}>{c.tag}</b>}
      {c.state === "right" && (
        <>
          <span aria-hidden className="absolute inset-x-0 top-0 h-[4px] bg-good" />
          <span className="absolute right-0 top-0 grid size-5 place-items-center bg-good text-good-foreground"><Check className="size-3.5" strokeWidth={3.5} aria-label="Right" /></span>
        </>
      )}
    </span>
  );
}
/** What everybody said, a question a row: the question and what it was across the top of each. More of them than this phone is tall enough for: they slide up and
 *  down behind the people, who stay, and the edge cuts through one. */
function Grid(p: { card: Card; onPick?: (id: string) => void; picked?: string | null }) {
  const room = useContext(RoomH);
  const rows = p.card.rows ?? [];
  const n = p.card.cols.length;
  const many = n > MOST;
  const asks = rows.filter((r) => r.ask).length;
  const tall = rows.length > 1 && (room - asks * 24 - rows.length * 3) / rows.length < 44;
  const cuts = (each: number) => { let y = 0; return rows.some((r) => { const from = y + (r.ask ? 24 : 0), to = from + each; y = to + 3; return room > from + 14 && room < to - 12; }); };
  let each = 50;
  while (tall && each < 90 && !cuts(each)) each++;
  const h = tall ? each : `calc((${H} - ${asks * 24 + rows.length * 3}px) / ${rows.length})`;
  const end = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = end.current; e?.parentElement?.parentElement?.style.setProperty("--rv-base", `${e.offsetHeight}px`); });
  return (
    <Slides n={n} tall={tall}>
      {rows.map((r, i) => (
        <div key={i} className="mb-[3px]">
          {r.ask && (
            <Ask {...r} stay={many} className={i ? "mt-[3px]" : ""} />
          )}
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: colsOf(n) }}>
            {p.card.cols.map((c) => (
              <span key={c.who.id} style={{ height: h, ...(many && c.who.you ? putAt() : {}) }} className={`block ${many && c.who.you ? PUT : ""} ${faded(p.picked, c, many)}`}>
                {!i && c.none ? <span className="grid size-full place-items-center bg-card px-0.5 text-center text-badge leading-tight text-muted-foreground">{c.none}</span> : <SaidFill c={c.cells?.[i] ?? null} big={!!c.who.you || n === 2} />}
              </span>
            ))}
          </div>
        </div>
      ))}
      <div ref={end} className={tall ? "sticky bottom-0 z-20 bg-background" : undefined}><Row {...p} inside render={() => null} /></div>
    </Slides>
  );
}
const SaidFill = ({ c, big }: { c: Cell | null; big: boolean }) => <span className="relative block size-full [&>span]:!h-full"><Said c={c} big={big} h={0} /></span>;

/** A card of squares: what came up is lit, a line is green. */
export function Squares({ on, line, words, size }: { on: number[]; line: number[]; words?: string[]; size: "big" | "small" }) {
  // (A short phone's squares are short: smaller words, and all of them.)
  const tall = (useContext(RoomH) - 6) / 3;
  return (
    <span className="grid w-full grid-cols-3 gap-[3px]" data-bingo={size}>
      {Array.from({ length: 9 }, (_, i) => {
        const lit = on.includes(i), won = line.includes(i);
        return size === "big" ? (
          <span key={i} style={{ height: `calc((${H} - 6px) / 3)` }} className={`relative grid place-items-center px-1.5 text-center font-semibold leading-tight ${tall > 76 ? "text-row" : tall > 64 ? "text-detail" : "text-badge"} ${won ? "bg-good text-good-foreground" : lit ? "chosen" : "bg-card text-muted-foreground"}`}>
            {words?.[i]}
          </span>
        ) : (
          <span key={i} className={`block aspect-square ${won ? "bg-good" : lit ? "bg-foreground/70" : "bg-card"}`} />
        );
      })}
    </span>
  );
}
function Bingo(p: { card: Card; onPick?: (id: string) => void; picked?: string | null }) {
  const me = p.card.cols[0];
  return (
    <div>
      {me.bingo ? <Squares size="big" on={me.bingo.on} line={me.bingo.line} words={me.bingo.words} /> : <span className="block" style={{ height: H }} />}
      <div className="mt-4">
        <Row {...p} render={(c, big) => (c.bingo ? <span className={`mx-auto block pb-2 ${big ? "w-[56px]" : "w-[40px]"}`}><Squares size="small" on={c.bingo.on} line={c.bingo.line} /></span> : <span className="flex h-full flex-col justify-end"><Nothing big={big}>{c.none ?? "No card"}</Nothing></span>)} />
      </div>
    </div>
  );
}

export function Picture(p: { card: Card; onPick?: (id: string) => void; picked?: string | null }) {
  const P = { stack: Stacks, bets: Bets, rank: Ranks, grid: Grid, weeks: Weeks, bingo: Bingo }[p.card.kind];
  return p.card.ask && p.card.kind !== "weeks" ? <><Ask {...p.card.ask} className="mb-[3px]" /><P {...p} /></> : <P {...p} />;
}

/** Whose games these are, over the headline: the game's colour and its name. */
export function Kicker({ card, episode }: { card: { game: string; colour: string }; episode: string }) {
  return (
    <p data-night-head className="type-kicker flex items-center gap-2 text-muted-foreground">
      <i className="size-2.5 flex-none" style={{ background: card.colour }} aria-hidden />
      {`${card.game} · ${episode}`}
    </p>
  );
}
export const Headline = ({ children, card = false }: { children: string; card?: boolean }) => (
  <h2 className={`rv-head type-caption italic text-balance leading-[.95] [word-spacing:.12em] ${card ? "text-headline-card" : "text-headline max-[375px]:text-headline-card"}`}>{children}</h2>
);

/** One person's night, line by line: who they had, and what each did for it. */
export function Detail({ card, id, onClose }: { card: Card; id: string; onClose: () => void }) {
  const c = card.cols.find((x) => x.who.id === id);
  if (!c || !(c.lines?.length || c.none)) return null; // (nothing to add: a tap only sets their column apart)
  return (
    <section className="rv-up absolute inset-x-0 bottom-0 z-20 rounded-t-[4px] bg-plate px-4 pb-4 pt-3" style={{ boxShadow: "var(--sheet-shadow)" }} data-detail={id}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="type-section min-w-0">{c.who.you ? "Your night" : `${c.who.name}’s night`}</h3>
        <button type="button" onClick={onClose} className="-mr-2 h-11 flex-none px-2 text-row font-bold">Close</button>
      </div>
      {c.none && <p className="type-row border-t border-border py-3 text-plate-muted">{c.none}</p>}
      <ul className="mt-1">
        {(c.lines ?? []).map((l) => (
          <li key={l.name + l.why} className="flex min-h-[52px] items-center gap-3 border-t border-border py-1.5">
            <Face src={l.photo} name={l.name} className="size-10 flex-none rounded-[3px]" />
            <span className="min-w-0 flex-1">
              <b className="type-row block">{l.name}{l.tag ? <span className="text-muted-foreground">{` · ${l.tag}`}</span> : null}</b>
              <span className="type-small block text-plate-muted">{l.why}</span>
            </span>
            <b className="type-num flex-none text-num">{num(l.p)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
