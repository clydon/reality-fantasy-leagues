"use client";

// The rest of the covers (docs/design-round/game-board-shape.md, "Start a game"): the kinds a season has that one night hasn't, each drawn as the thing you'd do. The same rules as
// covers.tsx: filled to the edges, tonight's own people, no words but a number. A kind with nothing here is drawn by the small scene today's Start a game has for it, made bigger.
import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Eye, RefreshCw, Trophy } from "lucide-react";
import { Blank, Heart, Num, Pick, Stroke, Tick, You, type Who } from "./kit";

type Z = (n: number) => number;
type Draw = (z: Z, k: number, sport: boolean) => ReactNode;

/** Side by side, edge to edge. */
const Faces = ({ of, dim = [], children }: { of: number[]; dim?: number[]; children?: (x: number) => ReactNode }) => (
  <span className="flex size-full">
    {of.map((i, x) => (
      <span key={x} className="relative min-w-0 flex-1 overflow-hidden">
        <Pick i={i} w="100%" h="100%" className={`!rounded-none ${dim.includes(x) ? "opacity-40" : ""}`} />
        {children?.(x)}
      </span>
    ))}
  </span>
);
const Tray = ({ children }: { children: ReactNode }) => <span className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-gradient-to-t from-background/95 to-transparent pb-[5%] pt-[16%]">{children}</span>;

export const MORE: Record<string, Draw> = {
  // As long as each one lasted; the third's gone.
  outlast: (z) => (
    <span className="flex size-full flex-col justify-center gap-[5%] p-[7%]">
      {([[2, 100, 0], [5, 74, 0], [7, 46, 1]] as const).map(([i, w, out]) => (
        <span key={i} className="flex h-[30%] items-center" style={{ width: `${w}%` }}>
          <i className={`h-[26%] flex-1 rounded-l ${out ? "bg-foreground/25" : "bg-foreground/70"}`} />
          <Pick i={i} w={z(34)} h="100%" out={!!out} />
        </span>
      ))}
    </span>
  ),
  // Who's playing, over who's on the bench.
  fantasy: () => (
    <span className="flex size-full flex-col gap-[3px]">
      <span className="flex h-[66%] gap-[3px]">{[1, 4, 6].map((i) => <Pick key={i} i={i} w="100%" h="100%" className="!rounded-none" />)}</span>
      <span className="flex h-[34%] gap-[3px] opacity-45">{[3, 8].map((i) => <Pick key={i} i={i} w="100%" h="100%" className="!rounded-none" />)}</span>
    </span>
  ),
  h2h: (z) => (
    <span className="relative flex size-full">
      {([["sam", [2, 0, 5]], ["mo", [6, 3, 8]]] as [Who, number[]][]).map(([w, of], x) => (
        <span key={w} className="relative flex-1" style={{ marginRight: x ? 0 : 3 }}>
          <Faces of={of} />
          <span className={`absolute bottom-[7%] ${x ? "right-[5%]" : "left-[5%]"}`}><You who={w} size={z(32)} /></span>
        </span>
      ))}
      <b className="type-caption absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background leading-none" style={{ width: z(30), height: z(30), fontSize: z(14) }}>VS</b>
    </span>
  ),
  // One of everybody.
  pool: (z) => (
    <span className="relative grid size-full grid-cols-4 grid-rows-2 gap-[2px]">
      {[3, 5, 8, 0, 6, 2, 7, 4].map((i, x) => (
        <span key={i} className="relative min-h-0 overflow-hidden">
          <Pick i={i} w="100%" h="100%" className={`!rounded-none ${x === 5 ? "" : "opacity-35"}`} />
          {x === 5 && <span className="absolute bottom-[8%] right-[6%]"><Tick size={z(18)} /></span>}
          {x === 5 && <span className="absolute inset-0 shadow-[inset_0_0_0_2px_#fff]" />}
        </span>
      ))}
    </span>
  ),
  lives: (z) => <span className="flex" style={{ gap: z(5) }}><Heart size={z(44)} /><Heart size={z(44)} on={false} /></span>,
  // The four of you, and who's last.
  guillotine: (z) => (
    <span className="flex items-end" style={{ gap: z(4) }}>
      {(["sam", "rose", "mo"] as Who[]).map((w, i) => <span key={w} className="flex flex-col items-center" style={{ gap: z(3) }}><You who={w} size={z(27)} /><i className="block rounded-[2px] bg-foreground/60" style={{ width: z(27), height: z(24 - i * 6) }} /></span>)}
      <i className="self-stretch bg-live" style={{ width: 2, marginLeft: z(1), marginRight: z(1) }} />
      <span className="relative"><You who="kim" size={z(27)} dim /><Stroke /></span>
    </span>
  ),
  auction: (z) => (
    <span className="flex size-full items-stretch">
      <span className="w-[46%]"><Pick i={6} w="100%" h="100%" className="!rounded-none" /></span>
      <span className="flex flex-1 flex-col justify-center pl-[8%]">
        {([[22, "rose", 1], [19, "mo", 0.45], [14, "sam", 0.28]] as [number, Who, number][]).map(([n, w, o], i) => (
          <span key={n} className="flex items-center" style={{ gap: z(4), opacity: o, marginTop: i ? z(3) : 0 }}><Num size={z(i ? 16 : 28)}>${n}</Num><You who={w} size={z(i ? 14 : 22)} /></span>
        ))}
      </span>
    </span>
  ),
  // Five of them; the best three count.
  bestball: () => (
    <span className="flex size-full items-end gap-[3px] px-[4%]">
      {([[1, 88], [8, 38], [4, 100], [3, 30], [6, 72]] as const).map(([i, h]) => (
        <span key={i} className="relative min-w-0 flex-1" style={{ height: `${h}%` }}>
          <Pick i={i} w="100%" h="100%" className={`!rounded-none ${h < 50 ? "opacity-35" : ""}`} />
          {h > 50 && <i className="absolute inset-x-0 top-0 h-[3px] bg-good" />}
        </span>
      ))}
    </span>
  ),
  seasonpred: (z) => (
    <span className="relative size-full">
      <Faces of={[4, 1, 8]} dim={[0, 2]} />
      <Tray><Trophy style={{ width: z(34), height: z(34) }} strokeWidth={2.25} aria-hidden /></Tray>
    </span>
  ),
  race: (z) => (
    <span className="flex size-full items-center p-[7%]">
      <span className="flex flex-1 flex-col justify-center" style={{ gap: z(6) }}>
        {([["rose", 86], ["sam", 62], ["mo", 38]] as [Who, number][]).map(([w, p]) => (
          <span key={w} className="flex items-center" style={{ width: `${p}%` }}><i className="h-[3px] flex-1 rounded bg-foreground/35" /><You who={w} size={z(20)} /></span>
        ))}
      </span>
      <span className="flex h-full flex-col items-center justify-center border-l-2 border-dotted border-foreground/60 pl-[6%]"><Num size={z(34)}>50</Num></span>
    </span>
  ),
  market: (z) => (
    <span className="relative size-full">
      <Faces of={[5, 7]} />
      <Tray>
        <span className="flex w-full">
          {([["+$4", ArrowUp, "text-good"], ["−$2", ArrowDown, "text-live"]] as const).map(([n, A, c]) => (
            <span key={n} className={`flex flex-1 items-center justify-center ${c}`}><Num size={z(20)}>{n}</Num><A style={{ width: z(16), height: z(16) }} strokeWidth={3.5} aria-hidden /></span>
          ))}
        </span>
      </Tray>
    </span>
  ),
  picks: (z) => (
    <span className="flex size-full items-center">
      <span className="h-full w-[48%]"><Pick i={2} w="100%" h="100%" className="!rounded-none" /></span>
      <span className="flex flex-1 justify-center"><Num size={z(38)}>+6</Num></span>
    </span>
  ),
  norepeat: () => (
    <span className="relative size-full">
      <Faces of={[1, 5, 3]} dim={[0, 1]}>{(x) => (x < 2 ? <Stroke /> : null)}</Faces>
    </span>
  ),
  objectives: (z) => (
    <span className="flex size-full flex-col justify-center" style={{ gap: z(4), padding: `0 ${z(12)}px` }}>
      {([[2, 1], [6, 1], [4, 0]] as const).map(([i, hit]) => (
        <span key={i} className="flex items-center" style={{ gap: z(5) }}>
          <Pick i={i} w={z(20)} h={z(22)} />
          <span className="h-[5px] flex-1 overflow-hidden rounded bg-foreground/20"><i className={`block h-full ${hit ? "bg-good" : "bg-foreground/55"}`} style={{ width: hit ? "100%" : "45%" }} /></span>
          {hit ? <Tick size={z(15)} /> : <span className="rounded-full bg-foreground/20" style={{ width: z(15), height: z(15) }} />}
        </span>
      ))}
    </span>
  ),
  beatbot: (z) => <span className="flex items-center" style={{ gap: z(7) }}><You who="sam" size={z(44)} /><Num size={z(18)} className="text-muted-foreground">VS</Num><You who="bot" size={z(44)} /></span>,
  solo: (z) => <You who="sam" size={z(56)} />,
  // A bet on each of tonight's three.
  props: (z) => (
    <span className="relative size-full">
      <Faces of={[3, 6, 0]}>{(x) => <b className="type-num absolute bottom-[8%] left-1/2 grid -translate-x-1/2 place-items-center rounded-full border-2 border-dashed border-white bg-live leading-none text-white" style={{ width: z(30), height: z(30), fontSize: z(14) }}>{[5, 10, 5][x]}</b>}</Faces>
    </span>
  ),
  calls: (z) => (
    <span className="flex flex-col items-center" style={{ gap: z(5) }}>
      <span className="flex" style={{ gap: z(3) }}>{(["sam", "mo", "rose"] as Who[]).map((w) => <You key={w} who={w} size={z(26)} />)}</span>
      <span className="flex" style={{ gap: z(3) }}>{["YES", "YES", "NO"].map((v, i) => <b key={i} className={`type-num grid place-items-center rounded-[2px] leading-none ${v === "YES" ? "bg-good text-good-foreground" : "bg-foreground/20"}`} style={{ width: z(26), height: z(17), fontSize: z(11) }}>{v}</b>)}</span>
    </span>
  ),
  confidence: (z) => (
    <span className="flex size-full items-end">
      {([[5, 3, 100], [1, 2, 78], [7, 1, 56]] as const).map(([i, n, h]) => (
        <span key={i} className="relative min-w-0 flex-1" style={{ height: `${h}%` }}>
          <Pick i={i} w="100%" h="100%" className="!rounded-none" />
          <b className="type-num absolute inset-x-0 bottom-0 bg-background/85 py-[3px] text-center leading-none" style={{ fontSize: z(17) }}>{n}</b>
        </span>
      ))}
    </span>
  ),
  bootorder: (z) => (
    <span className="relative size-full">
      <Faces of={[8, 6, 4, 1]}>
        {(x) => <b className="type-num absolute left-[6%] top-[5%] grid place-items-center rounded-[2px] bg-background/85 leading-none" style={{ width: z(16), height: z(18), fontSize: z(13) }}>{x + 1}</b>}
      </Faces>
    </span>
  ),
  pairs: () => (
    <span className="relative flex size-full items-end gap-[3px]">
      <span className="h-full flex-1"><Pick i={2} w="100%" h="100%" className="!rounded-none" /><i className="absolute left-0 top-0 h-[3px] w-1/2 bg-good" /></span>
      <span className="h-[72%] flex-1 opacity-45"><Pick i={7} w="100%" h="100%" className="!rounded-none" /></span>
    </span>
  ),
  most: () => (
    <span className="flex size-full items-end gap-[3px] px-[5%]">
      {([[4, 42], [0, 96], [5, 30]] as const).map(([i, h]) => (
        <span key={i} className="flex min-w-0 flex-1 flex-col" style={{ height: `${h}%` }}>
          <Pick i={i} w="100%" h={h > 60 ? "58%" : "100%"} className={`!rounded-none ${h > 60 ? "" : "opacity-40"}`} />
          {h > 60 && <i className="flex-1 bg-foreground" />}
        </span>
      ))}
    </span>
  ),
  split: (z) => (
    <span className="flex items-end" style={{ gap: z(8) }}>
      {([[1, 5], [4, 3]] as const).map(([i, n]) => <span key={i} className="flex flex-col items-center" style={{ gap: z(3) }}><Pick i={i} w={z(34)} h={z(36)} /><Num size={z(24)} className={n < 5 ? "text-muted-foreground" : ""}>{n}</Num></span>)}
    </span>
  ),
  seal: (z) => (
    <span className="relative size-full">
      <Pick i={3} w="100%" h="100%" className="!rounded-none" />
      <Tray><span className="flex items-end" style={{ gap: z(6) }}>{[30, 22, 16, 11].map((n, i) => <Num key={n} size={z(n)} className={i ? "opacity-60" : ""}>{[12, 9, 6, 3][i]}</Num>)}</span></Tray>
    </span>
  ),
  callearly: (z) => (
    <span className="flex size-full flex-col justify-center p-[9%]" style={{ gap: z(7) }}>
      <span className="flex items-end" style={{ gap: 3 }}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={`flex-1 rounded-[1px] ${i < 5 ? "bg-foreground/25" : i === 5 ? "bg-foreground" : "bg-foreground/60"}`} style={{ height: z(i === 5 ? 30 : 16) }} />)}<Trophy className="flex-none" style={{ width: z(26), height: z(26) }} strokeWidth={2.25} aria-hidden /></span>
    </span>
  ),
  spread: () => (
    <span className="relative size-full">
      <Faces of={[0, 3, 6]}>{(x) => <i className="absolute inset-x-0 bottom-0 h-[7%]" style={{ background: ["#d9483b", "#3c7fd0", "#e2b13c"][x] }} />}</Faces>
    </span>
  ),
  reverse: (z) => (
    <span className="relative size-full">
      <Faces of={[7, 5, 2]}>{(x) => <><b className="type-num absolute inset-x-0 bottom-0 bg-background/85 py-[3px] text-center leading-none" style={{ fontSize: z(16) }}>{["+20", "+12", "+4"][x]}</b>{!x && <Stroke />}</>}</Faces>
    </span>
  ),
  // Mo's, voted out: struck, and it pays you.
  bounty: (z) => (
    <span className="flex size-full items-stretch">
      <span className="relative w-[52%]"><Pick i={5} w="100%" h="100%" out className="!rounded-none" /><span className="absolute bottom-[6%] left-[8%]"><You who="mo" size={z(26)} /></span></span>
      <span className="flex flex-1 items-center justify-center" style={{ gap: z(5) }}><You who="sam" size={z(26)} /><Num size={z(32)}>+2</Num></span>
    </span>
  ),
  onemoment: (z) => (
    <span className="relative size-full">
      <Pick i={4} w="100%" h="100%" className="!rounded-none" />
      <span className="absolute bottom-[8%] left-[6%] flex items-center rounded-[3px] bg-background/85" style={{ gap: z(4), padding: `${z(3)}px ${z(6)}px` }}><Eye style={{ width: z(17), height: z(17) }} strokeWidth={2.5} aria-hidden /><Num size={z(20)}>+1</Num></span>
    </span>
  ),
  h2hpicks: (z) => (
    <span className="relative flex size-full gap-[3px]">
      {([["sam", 1], ["mo", 5]] as [Who, number][]).map(([w, i], x) => (
        <span key={w} className="relative flex-1"><Pick i={i} w="100%" h="100%" className="!rounded-none" /><span className={`absolute bottom-[7%] ${x ? "right-[7%]" : "left-[7%]"}`}><You who={w} size={z(28)} /></span></span>
      ))}
    </span>
  ),
  halves: (z) => (
    <span className="relative flex size-full gap-[3px]">
      <span className="flex flex-1 opacity-40">{[3, 6].map((i) => <Pick key={i} i={i} w="100%" h="100%" className="!rounded-none" />)}</span>
      <span className="flex flex-1">{[1, 8].map((i) => <Pick key={i} i={i} w="100%" h="100%" className="!rounded-none" />)}</span>
      <span className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background" style={{ width: z(28), height: z(28) }}><ArrowRight style={{ width: z(17), height: z(17) }} strokeWidth={3} aria-hidden /></span>
    </span>
  ),
  redraft: (z) => (
    <span className="relative size-full">
      <Faces of={[2, 7, 0]} />
      <span className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background" style={{ width: z(36), height: z(36) }}><RefreshCw style={{ width: z(20), height: z(20) }} strokeWidth={2.75} aria-hidden /></span>
    </span>
  ),
  // ---------- a sport's own ----------
  // Your three, and what they add up to.
  few: (z, _, sport) => (
    <span className="relative size-full">
      <Faces of={[0, 1, 2]} />
      <Tray><Num size={z(27)}>{sport ? "61.4" : "20.5"}</Num></Tray>
    </span>
  ),
  weeks: (z) => (
    <span className="flex size-full items-end p-[8%]" style={{ gap: z(4) }}>
      {([["sam", 46], ["rose", 100], ["mo", 60], ["kim", 34]] as [Who, number][]).map(([w, h], i) => (
        <span key={w} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" style={{ gap: 3 }}><You who={w} size={z(20)} /><i className={`block w-full rounded-t-[2px] ${i === 1 ? "bg-foreground" : "bg-foreground/30"}`} style={{ height: `${h * 0.5}%` }} /></span>
      ))}
    </span>
  ),
  cats: (z) => (
    <span className="flex size-full flex-col justify-center" style={{ gap: z(4), padding: `0 ${z(12)}px` }}>
      {([["YDS", 64], ["TD", 38], ["REC", 78]] as const).map(([n, w]) => (
        <span key={n} className="flex items-center" style={{ gap: z(4) }}><b className="type-num leading-none text-muted-foreground" style={{ fontSize: z(12), width: z(22) }}>{n}</b><span className="flex h-[9px] flex-1 gap-[2px]"><i className={w > 50 ? "bg-foreground" : "bg-foreground/30"} style={{ width: `${w}%` }} /><i className={w > 50 ? "bg-foreground/30 flex-1" : "bg-foreground flex-1"} /></span></span>
      ))}
    </span>
  ),
  keeper: (z) => (
    <span className="flex size-full items-center">
      <span className="h-full w-[36%] opacity-55"><Pick i={0} w="100%" h="100%" className="!rounded-none" /></span>
      <span className="flex flex-1 justify-center"><ArrowRight style={{ width: z(24), height: z(24) }} strokeWidth={3} aria-hidden /></span>
      <span className="relative h-full w-[42%]"><Pick i={0} w="100%" h="100%" className="!rounded-none" /><span className="absolute bottom-[6%] right-[6%]"><Tick size={z(18)} /></span></span>
    </span>
  ),
  bracket: (z) => (
    <svg viewBox="0 0 72 48" width={z(96)} height={z(64)} aria-hidden className="fill-none stroke-foreground" strokeWidth={2.5}>
      <path d="M2 5h16v12H2M2 31h16v12H2M18 11h16v26H18M34 24h12" className="opacity-60" />
      <rect x="48" y="15" width="20" height="18" rx="2" className="fill-foreground stroke-none" />
    </svg>
  ),
};
export { Blank };
