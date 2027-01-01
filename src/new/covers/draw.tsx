"use client";

// Every kind of game, drawn as the thing you'd do in it (docs/design-round/game-board-shape.md): filled to the edges, no words but a number, the people the season's own and the couch
// yours (cast.ts says who). One drawing at every size: `z` scales what isn't a picture. A kind with none here fails tests/covers.test.js.
import { Fragment, type ComponentType, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Eye, GlassWater, Mic, RefreshCw, Trophy, Tv } from "lucide-react";
import { splitOf, sportOf } from "@/lib/team-look/draw";
import { SportMark } from "@/lib/team-look/view";
import { Badge, Big, Chips, Foot, Gone, Heart, Num, Pick, Plate, Row, Team, Tick, useCovers, useField, usePoints, useTheirs, You } from "./parts";

export interface DrawProps {
  z: (n: number) => number;
  k: number;
  /** The game's own number, where its drawing has one: chips to start with, points to get to. */
  n?: number;
}
type Draw = ComponentType<DrawProps>;
const said = (n: number) => String(Math.round(n * 10) / 10);
const Arrows = ({ s }: { s: number }) => (
  <span className="flex flex-col" style={{ gap: s * 0.15 }}>
    <ArrowUp className="text-good" style={{ width: s, height: s }} strokeWidth={3.5} />
    <ArrowDown className="text-live" style={{ width: s, height: s }} strokeWidth={3.5} />
  </span>
);

// (No points on them: under your friends' own faces those read as how a game of yours stands.)
const draft: Draw = function Draft({ z }) {
  return (
    <span className="flex size-full items-end">
      {([[1, 82], [0, 100], [2, 82]] as const).map(([who, h], i) => (
        <span key={i} className="relative min-w-0 flex-1" style={{ height: `${h}%` }}>
          <Pick i={i} className="!rounded-none" />
          <span className="absolute left-1 top-1">
            <You i={who} size={z(22)} />
          </span>
        </span>
      ))}
    </span>
  );
};
/** Three of them, each picked: a white line along the top, as everywhere, and what they've made so far where that's known. (Never a tick: green is for right, and nobody's face is under anything.) */
const few: Draw = function Few({ z }) {
  const points = usePoints([0, 1, 2]);
  return (
    <span className="flex size-full gap-[2px]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="relative min-w-0 flex-1 overflow-hidden">
          <Pick i={i} className="!rounded-none" />
          <span className="absolute inset-x-0 top-0 bg-foreground" style={{ height: z(2) }} />
          {points[i] != null && (
            <Foot>
              <Num size={z(20)}>{said(points[i])}</Num>
            </Foot>
          )}
        </span>
      ))}
    </span>
  );
};
// Who's playing, over who's on the bench.
const fantasy: Draw = () => (
  <span className="flex size-full flex-col gap-[3px]">
    <span className="flex h-[66%] gap-[3px]">{[0, 1, 2].map((i) => <Pick key={i} i={i} className="!rounded-none" />)}</span>
    <span className="flex h-[34%] gap-[3px] opacity-45">{[3, 4].map((i) => <Pick key={i} i={i} className="!rounded-none" />)}</span>
  </span>
);
const h2h: Draw = ({ z }) => (
  <span className="relative flex size-full gap-[3px]">
    {[0, 1].map((x) => (
      <span key={x} className="relative min-w-0 flex-1">
        <Row n={3} from={x * 3} />
        <span className={`absolute bottom-[7%] ${x ? "right-[5%]" : "left-[5%]"}`}>
          <You i={x} size={z(32)} />
        </span>
      </span>
    ))}
    <Badge size={z(30)}>
      <b className="type-caption leading-none" style={{ fontSize: z(14) }}>
        VS
      </b>
    </Badge>
  </span>
);
// As long as each one lasted; the third's gone.
const outlast: Draw = ({ z }) => (
  <span className="flex size-full flex-col justify-center gap-[5%] p-[7%]">
    {[100, 74, 46].map((w, i) => (
      <span key={i} className="flex h-[30%] items-center" style={{ width: `${w}%` }}>
        <i className={`h-[26%] flex-1 rounded-l ${i === 2 ? "bg-foreground/25" : "bg-foreground/70"}`} />
        {i === 2 ? <Gone w={z(34)} /> : <Pick i={i} w={z(34)} />}
      </span>
    ))}
  </span>
);
const out: Draw = () => (
  <span className="flex size-full gap-[3px]">
    <Pick i={0} className="!rounded-none" />
    <Gone className="!rounded-none" />
    <Pick i={1} className="!rounded-none" />
  </span>
);
// Yes to one, no to another, and one still to say.
const see: Draw = ({ z }) => (
  <span className="flex size-full gap-[3px]">
    {["YES", "NO", "?"].map((w, i) => (
      <span key={w} className="relative min-w-0 flex-1">
        <Pick i={i} className="!absolute !inset-0 !rounded-none" dim={i === 2} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.75))]" />
        <span className={`absolute inset-x-[8%] bottom-[7%] grid place-items-center rounded-[2px] ${i === 2 ? "bg-background/70" : "bg-[#3b414e] shadow-[inset_0_2px_0_#fff]"}`} style={{ height: z(20) }}>
          <Num size={z(13)}>{w}</Num>
        </span>
      </span>
    ))}
  </span>
);
// One of everybody; as many squares as there are people for them.
const pool: Draw = function Pool({ z }) {
  const n = useCovers().people.length;
  const [cols, on] = n >= 8 ? [4, 5] : n >= 6 ? [3, 4] : [2, 1];
  return (
    <span className="grid size-full grid-rows-2 gap-[2px]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: cols * 2 }, (_, i) => (
        <span key={i} className="relative min-h-0 overflow-hidden">
          <Pick i={i} className={`!rounded-none ${i === on ? "" : "opacity-35"}`} />
          {i === on && (
            <>
              <span className="absolute inset-0 shadow-[inset_0_0_0_2px_#fff]" />
              <span className="absolute bottom-[8%] right-[6%]">
                <Tick size={z(18)} />
              </span>
            </>
          )}
        </span>
      ))}
    </span>
  );
};
const three: Draw = function Three({ z }) {
  const { sport, line: total } = useCovers();
  const box = { width: z(33), height: z(38) };
  const field = useField(0);
  const tick = (
    <span className="absolute z-10" style={{ right: -z(4), top: -z(5) }}>
      <Tick size={z(15)} />
    </span>
  );
  return (
    <span className="flex items-center" style={{ gap: z(5) }}>
      <span className="relative grid place-items-center rounded-[3px]" style={{ ...box, background: sport ? field : undefined }}>
        {sport ? <Team i={0} size={z(28)} /> : <Gone />}
        {tick}
      </span>
      <span className="relative" style={box}>
        <Pick i={1} />
        {tick}
      </span>
      <span className="relative grid place-items-center rounded-[3px] bg-background/70" style={box}>
        <Num size={z(17)}>{sport ? (total ? `${Math.ceil(total)}+` : "+") : "YES"}</Num>
        {tick}
      </span>
    </span>
  );
};
const scores: Draw = function Scores({ z, k }) {
  const { scores: what = "+1" } = useCovers();
  const field = useTheirs(0);
  return (
    <span className="relative size-full overflow-hidden" style={{ background: field }}>
      <Pick i={0} w={k < 1.6 ? "66%" : "52%"} className="!absolute bottom-0 right-0 !rounded-none" style={{ background: field }} />
      <Big size={z(what.length > 4 ? 18 : 25)} className="absolute left-[6%] top-1/2 -translate-y-1/2 drop-shadow-[0_2px_8px_rgba(0,0,0,.85)]">
        {what}
      </Big>
    </span>
  );
};
const yards: Draw = ({ z }) => (
  <span className="flex size-full flex-col justify-center gap-[6%] p-[8%]">
    {[88, 60, 38].map((w, i) => (
      <span key={i} className="flex h-[26%] items-center" style={{ width: `${w}%` }}>
        <i className="h-[36%] flex-1 rounded-l bg-foreground/30" />
        <Pick i={i} w={z(24)} />
      </span>
    ))}
  </span>
);
const ou: Draw = function OverUnder({ z }) {
  const { sport, line: total } = useCovers();
  const n = sport ? total : 5;
  return (
    <span className="flex items-center" style={{ gap: z(6) }}>
      {n != null && <Big size={z(said(n).length > 3 ? 29 : 38)}>{said(n)}</Big>}
      <Arrows s={z(n != null ? 20 : 32)} />
    </span>
  );
};
// One player's number.
const line: Draw = ({ z }) => (
  <span className="flex size-full items-center">
    <span className="h-full w-[52%]">
      <Pick i={0} className="!rounded-none" />
    </span>
    <span className="flex flex-1 justify-center">
      <Arrows s={z(28)} />
    </span>
  </span>
);
const bets: Draw = ({ z, n = 200 }) => (
  <span className="flex items-center" style={{ gap: z(5) }}>
    <Chips size={z(42)} />
    <Big size={z(n > 999 ? 21 : 27)}>{n.toLocaleString("en-US")}</Big>
  </span>
);
const winner: Draw = function Winner({ z }) {
  const fields = [useField(0), useField(1)];
  const sport = sportOf(useCovers().teams[0]?.key?.split(":")[1]);
  // Who wins is the two of them, on the split their game's card has.
  return (
    <span className="relative flex size-full" style={{ background: splitOf(fields[0], fields[1]) }}>
      {fields.map((_, i) => (
        <span key={i} className={`grid flex-1 place-items-center ${i ? "pl-[6%]" : "pr-[6%]"}`}>
          <Team i={i} size={z(36)} field />
        </span>
      ))}
      {sport && <SportMark sport={sport} size={z(19)} ring className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />}
    </span>
  );
};
const margin: Draw = ({ z }) => (
  <span className="flex items-center" style={{ gap: z(6) }}>
    <Team i={1} size={z(32)} />
    <Big size={z(32)}>+7</Big>
  </span>
);
// All of theirs, one after another.
const every: Draw = ({ z }) => (
  <span className="flex flex-col items-center" style={{ gap: z(7) }}>
    <Team i={1} size={z(36)} />
    <span className="flex" style={{ gap: z(3) }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Tick key={i} size={z(12)} />
      ))}
    </span>
  </span>
);
const wins: Draw = ({ z }) => (
  <span className="flex items-center" style={{ gap: z(8) }}>
    <Team i={1} size={z(34)} />
    <Trophy style={{ width: z(34), height: z(34) }} strokeWidth={2.25} />
  </span>
);
// What a ticket pays is its own (the catalogue's): two right, three times.
const parlay: Draw = ({ z }) => (
  <span className="flex size-full items-center">
    {[0, 1].map((i) => (
      <span key={i} className="relative h-full min-w-0 flex-1">
        <Pick i={i} className="!rounded-none" />
        <span className="absolute bottom-[8%] left-[8%]">
          <Tick size={z(18)} />
        </span>
      </span>
    ))}
    <span className="grid w-[34%] place-items-center">
      <Big size={z(25)}>×3</Big>
    </span>
  </span>
);
const own: Draw = ({ z }) => (
  <span className="flex size-full flex-col justify-center gap-[6%] p-[9%]">
    <span className="grid flex-1 place-items-center rounded-[3px] bg-foreground/[.14]">
      <Big size={z(34)}>?</Big>
    </span>
    <span className="flex h-[30%] gap-[4%]">
      <span className="grid flex-1 place-items-center rounded-[2px] bg-foreground/25 shadow-[inset_0_2px_0_#fff]">
        <Num size={z(13)}>YES</Num>
      </span>
      <span className="grid flex-1 place-items-center rounded-[2px] bg-foreground/10 text-muted-foreground">
        <Num size={z(13)}>NO</Num>
      </span>
    </span>
  </span>
);
const teams: Draw = ({ z }) => (
  <span className="flex size-full">
    {[[0, 2], [1, 3]].map((side, x) => (
      <span key={x} className="flex flex-1 flex-col items-center justify-center gap-1" style={{ background: x ? "#7a3f22" : "#264c77" }}>
        {side.map((i) => (
          <You key={i} i={i} size={z(29)} />
        ))}
      </span>
    ))}
  </span>
);
const traitors: Draw = ({ z }) => (
  <span className="grid grid-cols-2" style={{ gap: z(4) }}>
    {[0, 1, 2, 3].map((i) => {
      const secret = i === 1 || i === 2;
      return (
        <span key={i} className="relative">
          <You i={i} size={z(32)} dim={secret} />
          {secret && (
            <span className="absolute inset-0 grid place-items-center text-live">
              <Big size={z(20)}>?</Big>
            </span>
          )}
        </span>
      );
    })}
  </span>
);
// Two of you said the same.
const majority: Draw = ({ z }) => (
  <span className="flex items-end" style={{ gap: z(5) }}>
    {[0, 0, 1].map((p, i) => (
      <span key={i} className="flex flex-col items-center" style={{ gap: z(3) }}>
        <span className={i < 2 ? "rounded-[3px] shadow-[0_0_0_2px_var(--color-good)]" : "opacity-50"}>
          <Pick i={p} w={z(27)} h={z(31)} />
        </span>
        <You i={i} size={z(24)} />
      </span>
    ))}
  </span>
);
const coop: Draw = ({ z }) => (
  <span className="flex flex-col items-center" style={{ gap: z(5) }}>
    <span className="flex items-center" style={{ gap: z(5) }}>
      <span className="grid grid-cols-2 gap-[2px]">
        {[0, 1, 2, 3].map((i) => (
          <You key={i} i={i} size={z(20)} />
        ))}
      </span>
      <Tv style={{ width: z(38), height: z(38) }} strokeWidth={1.75} />
    </span>
    <span className="flex gap-[2px]">
      {[0, 1, 2].map((i) => (
        <Heart key={i} size={z(18)} on={i < 2} />
      ))}
    </span>
  </span>
);
const cap: Draw = ({ z }) => (
  <span className="flex size-full">
    {[48, 31, 21].map((c, i) => (
      <span key={i} className="relative h-full min-w-0 flex-1">
        <Pick i={i} className="!rounded-none" />
        <Plate size={z(16)}>${c}</Plate>
      </span>
    ))}
  </span>
);
const host: Draw = ({ z }) => (
  <span className="relative">
    <You i={0} size={z(56)} />
    <span className="absolute -bottom-1 -right-2 grid place-items-center rounded-full bg-foreground text-background" style={{ width: z(28), height: z(28) }}>
      <Mic style={{ width: z(16), height: z(16) }} strokeWidth={2.75} />
    </span>
  </span>
);
// A thing each, and the glass.
const sip: Draw = ({ z }) => (
  <span className="flex size-full items-stretch gap-[4%] p-[7%]">
    <span className="flex min-w-0 flex-1 flex-col justify-center" style={{ gap: z(4) }}>
      {[86, 62, 74].map((w, i) => (
        <span key={i} className="flex items-center rounded-[3px] bg-foreground/[.16]" style={{ gap: z(5), padding: z(3) }}>
          <You i={i} size={z(20)} />
          <span className="min-w-0 flex-1">
            <i className="block rounded-[1px] bg-foreground/60" style={{ height: z(4), width: `${w}%` }} />
          </span>
        </span>
      ))}
    </span>
    <span className="grid w-[36%] place-items-center">
      <GlassWater style={{ width: z(46), height: z(46) }} strokeWidth={1.75} />
    </span>
  </span>
);
const lives: Draw = ({ z }) => (
  <span className="flex" style={{ gap: z(5) }}>
    <Heart size={z(44)} />
    <Heart size={z(44)} on={false} />
  </span>
);
// Three of you by what you've made, and who's last.
const guillotine: Draw = ({ z }) => (
  <span className="flex items-end" style={{ gap: z(5) }}>
    {[0, 1, 2].map((i) => (
      <span key={i} className="flex flex-col items-center" style={{ gap: z(3) }}>
        <You i={i} size={z(30)} cut={i === 2} />
        <i className={`block rounded-[2px] ${i === 2 ? "bg-foreground/25" : "bg-foreground/60"}`} style={{ width: z(30), height: z(26 - i * 9) }} />
      </span>
    ))}
  </span>
);
const auction: Draw = ({ z }) => (
  <span className="flex size-full items-stretch">
    <span className="w-[46%]">
      <Pick i={0} className="!rounded-none" />
    </span>
    <span className="flex flex-1 flex-col justify-center pl-[8%]">
      {([[22, 1, 1], [19, 2, 0.45], [14, 0, 0.28]] as const).map(([n, who, o], i) => (
        <span key={n} className="flex items-center" style={{ gap: z(4), opacity: o, marginTop: i ? z(3) : 0 }}>
          <Num size={z(i ? 16 : 28)}>${n}</Num>
          <You i={who} size={z(i ? 14 : 22)} />
        </span>
      ))}
    </span>
  </span>
);
// Five of them; the best three count.
const bestball: Draw = () => (
  <span className="flex size-full items-end gap-[3px] px-[4%]">
    {[88, 38, 100, 30, 72].map((h, i) => (
      <span key={i} className="relative min-w-0 flex-1" style={{ height: `${h}%` }}>
        <Pick i={i} className={`!rounded-none ${h < 50 ? "opacity-35" : ""}`} />
        {h > 50 && <i className="absolute inset-x-0 top-0 h-[3px] bg-good" />}
      </span>
    ))}
  </span>
);
const seasonpred: Draw = ({ z }) => (
  <span className="relative size-full">
    <Row n={3} dim={[0, 2]} />
    <Foot>
      <Trophy style={{ width: z(34), height: z(34) }} strokeWidth={2.25} />
    </Foot>
  </span>
);
const race: Draw = ({ z, n = 50 }) => (
  <span className="flex size-full items-center p-[7%]">
    <span className="flex flex-1 flex-col justify-center" style={{ gap: z(6) }}>
      {[86, 62, 38].map((p, i) => (
        <span key={i} className="flex items-center" style={{ width: `${p}%` }}>
          <i className="h-[3px] flex-1 rounded bg-foreground/35" />
          <You i={i} size={z(20)} />
        </span>
      ))}
    </span>
    <span className="flex h-full items-center border-l-2 border-foreground/70 pl-[6%]">
      <Num size={z(n > 99 ? 26 : 34)}>{n}</Num>
    </span>
  </span>
);
const market: Draw = ({ z }) => (
  <span className="relative size-full">
    <Row n={2} />
    <Foot>
      <span className="flex w-full">
        {([["+$4", ArrowUp, "text-good"], ["−$2", ArrowDown, "text-live"]] as const).map(([n, A, c]) => (
          <span key={n} className={`flex flex-1 items-center justify-center ${c}`}>
            <Num size={z(20)}>{n}</Num>
            <A style={{ width: z(16), height: z(16) }} strokeWidth={3.5} />
          </span>
        ))}
      </span>
    </Foot>
  </span>
);
const picks: Draw = ({ z }) => (
  <span className="flex size-full items-center">
    <span className="h-full w-[48%]">
      <Pick i={0} className="!rounded-none" />
    </span>
    <span className="flex flex-1 justify-center">
      <Num size={z(38)}>+6</Num>
    </span>
  </span>
);
// Two you've had, and the one you haven't.
const norepeat: Draw = ({ z }) => (
  <span className="relative size-full">
    <Row n={3} dim={[0, 1]}>
      {(x) => (
        <span className="absolute bottom-[7%] left-1/2 -translate-x-1/2">
          {x < 2 ? <Num size={z(20)} className="text-foreground/80">{x + 1}</Num> : <Tick size={z(20)} />}
        </span>
      )}
    </Row>
  </span>
);
const objectives: Draw = ({ z }) => (
  <span className="flex size-full flex-col justify-center" style={{ gap: z(4), padding: `0 ${z(12)}px` }}>
    {[1, 1, 0].map((hit, i) => (
      <span key={i} className="flex items-center" style={{ gap: z(5) }}>
        <Pick i={i} w={z(20)} h={z(22)} />
        <span className="h-[5px] flex-1 overflow-hidden rounded bg-foreground/20">
          <i className={`block h-full ${hit ? "bg-good" : "bg-foreground/55"}`} style={{ width: hit ? "100%" : "45%" }} />
        </span>
        {hit ? <Tick size={z(15)} /> : <span className="flex-none rounded-full bg-foreground/20" style={{ width: z(15), height: z(15) }} />}
      </span>
    ))}
  </span>
);
const beatbot: Draw = ({ z }) => (
  <span className="flex items-center" style={{ gap: z(7) }}>
    <You i={0} size={z(44)} />
    <Num size={z(18)} className="text-muted-foreground">
      VS
    </Num>
    <You i={-1} size={z(44)} />
  </span>
);
const solo: Draw = ({ z }) => <You i={0} size={z(56)} />;
// A bet on each of them.
const props: Draw = ({ z }) => (
  <span className="relative size-full">
    <Row n={3}>
      {(x) => (
        <b className="type-num absolute bottom-[8%] left-1/2 grid -translate-x-1/2 place-items-center rounded-full bg-live leading-none text-white shadow-[inset_0_0_0_2px_#fff,0_1px_4px_rgba(0,0,0,.6)]" style={{ width: z(28), height: z(28), fontSize: z(14) }}>
          {[5, 10, 5][x]}
        </b>
      )}
    </Row>
  </span>
);
const calls: Draw = ({ z }) => (
  <span className="flex flex-col items-center" style={{ gap: z(5) }}>
    <span className="flex" style={{ gap: z(3) }}>
      {[0, 1, 2].map((i) => (
        <You key={i} i={i} size={z(26)} />
      ))}
    </span>
    <span className="flex" style={{ gap: z(3) }}>
      {["YES", "YES", "NO"].map((v, i) => (
        <b key={i} className={`type-num grid place-items-center rounded-[2px] leading-none ${v === "YES" ? "bg-good text-good-foreground" : "bg-foreground/20"}`} style={{ width: z(26), height: z(17), fontSize: z(11) }}>
          {v}
        </b>
      ))}
    </span>
  </span>
);
const confidence: Draw = ({ z }) => (
  <span className="flex size-full items-end">
    {[100, 78, 56].map((h, i) => (
      <span key={i} className="relative min-w-0 flex-1" style={{ height: `${h}%` }}>
        <Pick i={i} className="!rounded-none" />
        <Plate size={z(17)}>{3 - i}</Plate>
      </span>
    ))}
  </span>
);
const bootorder: Draw = ({ z }) => (
  <span className="relative size-full">
    <Row n={4}>
      {(x) => (
        <b className="type-num absolute left-[6%] top-[5%] grid place-items-center rounded-[2px] bg-background/85 leading-none" style={{ width: z(16), height: z(18), fontSize: z(13) }}>
          {x + 1}
        </b>
      )}
    </Row>
  </span>
);
const pairs: Draw = () => (
  <span className="relative flex size-full items-end gap-[3px]">
    <span className="relative h-full flex-1">
      <Pick i={0} className="!rounded-none" />
      <i className="absolute inset-x-0 top-0 h-[3px] bg-good" />
    </span>
    <span className="h-[72%] flex-1 opacity-45">
      <Pick i={1} className="!rounded-none" />
    </span>
  </span>
);
const most: Draw = () => (
  <span className="flex size-full items-end gap-[3px] px-[5%]">
    {[42, 96, 30].map((h, i) => (
      <span key={i} className="flex min-w-0 flex-1 flex-col" style={{ height: `${h}%` }}>
        <Pick i={i} h={h > 60 ? "58%" : "100%"} className={`!rounded-none ${h > 60 ? "" : "opacity-40"}`} />
        {h > 60 && <i className="flex-1 bg-foreground" />}
      </span>
    ))}
  </span>
);
const split: Draw = ({ z }) => (
  <span className="flex items-end" style={{ gap: z(8) }}>
    {[5, 3].map((n, i) => (
      <span key={i} className="flex flex-col items-center" style={{ gap: z(3) }}>
        <Pick i={i} w={z(34)} h={z(36)} />
        <Num size={z(24)} className={n < 5 ? "text-muted-foreground" : ""}>
          {n}
        </Num>
      </span>
    ))}
  </span>
);
/** One of them, beside what's said: on the wide ones, where a face from edge to edge would lose its chin. */
const Alone = ({ z, children }: { z: DrawProps["z"]; children: ReactNode }) => (
    <span className="flex size-full items-center">
      <span className="h-full w-[46%]">
        <Pick i={0} className="!rounded-none" />
      </span>
      <span className="flex flex-1 items-center justify-center" style={{ gap: z(6) }}>
        {children}
      </span>
    </span>
);
const seal: Draw = ({ z, k }) => {
  const falling = [30, 22, 16, 11].map((n, i) => (
    <Num key={n} size={z(n)} className={i ? "opacity-60" : ""}>
      {[12, 9, 6, 3][i]}
    </Num>
  ));
  return k > 1.6 ? (
    <Alone z={z}>
      <span className="flex items-end" style={{ gap: z(6) }}>{falling}</span>
    </Alone>
  ) : (
    <span className="relative size-full">
      <Pick i={0} className="!rounded-none" />
      <Foot>
        <span className="flex items-end" style={{ gap: z(6) }}>{falling}</span>
      </Foot>
    </span>
  );
};
const callearly: Draw = ({ z }) => (
  <span className="flex w-full items-end gap-[3px] px-[9%]">
    {Array.from({ length: 9 }, (_, i) => (
      <i key={i} className={`flex-1 rounded-[1px] ${i < 5 ? "bg-foreground/25" : i === 5 ? "bg-foreground" : "bg-foreground/60"}`} style={{ height: z(i === 5 ? 30 : 16) }} />
    ))}
    <Trophy className="ml-0.5 flex-none" style={{ width: z(26), height: z(26) }} strokeWidth={2.25} />
  </span>
);
const SIDES = ["#d9483b", "#3c7fd0", "#e2b13c"];
const spread: Draw = () => (
  <span className="relative size-full">
    <Row n={3}>{(x) => <i className="absolute inset-x-0 bottom-0 h-[7%]" style={{ background: SIDES[x] }} />}</Row>
  </span>
);
const reverse: Draw = ({ z }) => (
  <span className="flex size-full">
    {["+20", "+12", "+4"].map((n, i) => (
      <span key={n} className="relative h-full min-w-0 flex-1">
        {i ? <Pick i={i} className="!rounded-none" /> : <Gone className="!rounded-none" />}
        <Plate size={z(16)}>{n}</Plate>
      </span>
    ))}
  </span>
);
// Theirs, gone: struck, and it pays you.
const bounty: Draw = ({ z }) => (
  <span className="flex size-full items-stretch">
    <span className="relative w-[52%]">
      <Gone className="!rounded-none" />
      <span className="absolute bottom-[6%] left-[8%]">
        <You i={1} size={z(26)} />
      </span>
    </span>
    <span className="flex flex-1 items-center justify-center" style={{ gap: z(5) }}>
      <You i={0} size={z(24)} />
      <Num size={z(28)}>+2</Num>
    </span>
  </span>
);
const onemoment: Draw = ({ z, k }) =>
  k > 1.6 ? (
    <Alone z={z}>
      <Eye style={{ width: z(30), height: z(30) }} strokeWidth={2.25} />
      <Num size={z(36)}>+1</Num>
    </Alone>
  ) : (
    <span className="relative size-full">
      <Pick i={0} className="!rounded-none" />
      <span className="absolute bottom-[8%] left-[6%] flex items-center rounded-[3px] bg-background/85" style={{ gap: z(4), padding: `${z(3)}px ${z(6)}px` }}>
        <Eye style={{ width: z(17), height: z(17) }} strokeWidth={2.5} />
        <Num size={z(20)}>+1</Num>
      </span>
    </span>
  );
const h2hpicks: Draw = ({ z }) => (
  <span className="relative flex size-full gap-[3px]">
    {[0, 1].map((x) => (
      <span key={x} className="relative flex-1">
        <Pick i={x} className="!rounded-none" />
        <span className={`absolute bottom-[7%] ${x ? "right-[7%]" : "left-[7%]"}`}>
          <You i={x} size={z(28)} />
        </span>
      </span>
    ))}
  </span>
);
const halves: Draw = ({ z }) => (
  <span className="relative flex size-full gap-[3px]">
    <span className="flex flex-1 opacity-40">{[0, 1].map((i) => <Pick key={i} i={i} className="!rounded-none" />)}</span>
    <span className="flex flex-1">{[2, 3].map((i) => <Pick key={i} i={i} className="!rounded-none" />)}</span>
    <Badge size={z(28)}>
      <ArrowRight style={{ width: z(17), height: z(17) }} strokeWidth={3} />
    </Badge>
  </span>
);
const redraft: Draw = ({ z }) => (
  <span className="relative size-full">
    <Row n={3} />
    <Badge size={z(36)}>
      <RefreshCw style={{ width: z(20), height: z(20) }} strokeWidth={2.75} />
    </Badge>
  </span>
);
const hat: Draw = ({ z }) => (
  <span className="relative block" style={{ width: z(78), height: z(72) }}>
    <span className="absolute left-1/2 top-0 -translate-x-1/2 -rotate-6">
      <Pick i={0} w={z(40)} h={z(46)} />
    </span>
    <svg viewBox="0 0 54 30" className="absolute inset-x-0 bottom-0 fill-foreground" width={z(78)} height={z(43)}>
      <path d="M11 3h32l-3 25H14z" />
      <rect x="2" y="0" width="50" height="6" rx="3" />
    </svg>
  </span>
);
const double: Draw = ({ z }) => <Big size={z(56)}>×2</Big>;
/** One of a few goes home: grey, and nobody you haven't seen go. */
const pot: Draw = () => (
  <span className="flex size-full gap-[2px]">
    {[0, 1, 2, 3].map((x) => (x === 2 ? <Gone key={x} className="!rounded-none" /> : <Pick key={x} i={x > 2 ? 2 : x} className="!rounded-none" />))}
  </span>
);
const jackpot: Draw = ({ z }) => (
  <span className="flex items-end" style={{ gap: z(5) }}>
    {[16, 23, 32, 46].map((s, i) => (
      <Num key={s} size={z(s)} className={i === 3 ? "" : "opacity-45"}>
        {(i + 1) * 5}
      </Num>
    ))}
  </span>
);
const keeper: Draw = ({ z }) => (
  <span className="flex size-full items-center">
    <span className="h-full w-[36%] opacity-55">
      <Pick i={0} className="!rounded-none" />
    </span>
    <span className="flex flex-1 justify-center">
      <ArrowRight style={{ width: z(24), height: z(24) }} strokeWidth={3} />
    </span>
    <span className="relative h-full w-[42%]">
      <Pick i={0} className="!rounded-none" />
      <span className="absolute bottom-[6%] right-[6%]">
        <Tick size={z(18)} />
      </span>
    </span>
  </span>
);
const twovone: Draw = ({ z }) => (
  <span className="flex items-center" style={{ gap: z(7) }}>
    <span className="flex gap-[2px]">
      <You i={1} size={z(32)} />
      <You i={2} size={z(32)} />
    </span>
    <Num size={z(16)} className="text-muted-foreground">
      VS
    </Num>
    <You i={0} size={z(32)} />
  </span>
);
// A few games, one after another.
const minis: Draw = ({ z }) => (
  <span className="flex items-center" style={{ gap: z(4) }}>
    {[0, 1, 2].map((i) => (
      <Fragment key={i}>
        {i > 0 && <ArrowRight className="flex-none text-foreground/60" style={{ width: z(12), height: z(12) }} strokeWidth={3} />}
        <span className="grid place-items-center overflow-hidden rounded-[3px] bg-background/70" style={{ width: z(30), height: z(38) }}>
          {i === 0 ? <Chips size={z(25)} /> : i === 1 ? <Pick i={0} className="!rounded-none" /> : <Heart size={z(23)} />}
        </span>
      </Fragment>
    ))}
  </span>
);
const twoshows: Draw = ({ z }) => (
  <span className="flex items-center" style={{ gap: z(6) }}>
    <Tv style={{ width: z(42), height: z(42) }} strokeWidth={2} />
    <Num size={z(24)}>+</Num>
    <Tv style={{ width: z(42), height: z(42) }} strokeWidth={2} />
  </span>
);
const bingo: Draw = ({ z }) => (
  <span className="grid grid-cols-3" style={{ gap: z(3) }}>
    {[1, 0, 0, 0, 1, 0, 0, 0, 1].map((on, i) => (
      <span key={i} className={`grid place-items-center rounded-[2px] ${on ? "bg-foreground/25" : "bg-foreground/10"}`} style={{ width: z(24), height: z(21) }}>
        {on ? <Tick size={z(15)} /> : null}
      </span>
    ))}
  </span>
);
const live: Draw = ({ z }) => (
  <span className="flex items-center" style={{ gap: z(8) }}>
    <Tv style={{ width: z(48), height: z(48) }} strokeWidth={1.75} />
    <span className="flex flex-col items-start" style={{ gap: z(3) }}>
      {[26, 19, 13].map((s, i) => (
        <Num key={s} size={z(s)} className={i ? "opacity-50" : ""}>
          {[8, 5, 2][i]}
        </Num>
      ))}
    </span>
  </span>
);
const quote: Draw = ({ z }) => (
  <span className="flex size-full items-center">
    <span className="h-full w-[50%]">
      <Pick i={0} className="!rounded-none" />
    </span>
    <span className="flex flex-1 justify-center">
      <Big size={z(52)} className="translate-y-[18%]">
        “”
      </Big>
    </span>
  </span>
);
const trivia: Draw = ({ z }) => (
  <span className="flex flex-col" style={{ gap: z(4) }}>
    {["A", "B", "C"].map((l, i) => (
      <span key={l} className={`flex items-center rounded-[2px] ${i === 1 ? "bg-foreground/25 shadow-[inset_0_2px_0_#fff]" : "bg-foreground/10"}`} style={{ gap: z(6), width: z(88), height: z(20), padding: `0 ${z(6)}px` }}>
        <Num size={z(13)}>{l}</Num>
        <i className="h-[3px] rounded bg-foreground/40" style={{ width: z([44, 56, 34][i]) }} />
      </span>
    ))}
  </span>
);

// ---------- a sport's own ----------

const MINE: Record<number, number> = { 2: 3, 6: 0, 8: 1, 12: 2, 16: 0, 19: 3 };
const squares: Draw = function Squares({ z }) {
  const a = useField(0);
  const b = useField(1);
  return (
    <span className="grid size-[90%] grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-[3px]">
      <span />
      <span className="grid grid-cols-5 text-center">{[4, 0, 7, 3, 1].map((n) => <Num key={n} size={z(11)}>{n}</Num>)}</span>
      <span className="grid grid-rows-5 items-center">{[7, 1, 0, 3, 6].map((n) => <Num key={n} size={z(11)}>{n}</Num>)}</span>
      <span className="grid min-h-0 grid-cols-5 grid-rows-5 gap-[2px]">
        {Array.from({ length: 25 }, (_, i) => (
          <span key={i} className="grid min-h-0 place-items-center overflow-hidden rounded-[2px]" style={{ background: i === 12 ? "var(--color-good)" : `color-mix(in oklab, ${i % 5 < 2 ? a : i % 5 > 2 ? b : "#2c3448"} 55%, #131824)` }}>
            {i in MINE && <You i={MINE[i]} size={z(14)} />}
          </span>
        ))}
      </span>
    </span>
  );
};
const weeks: Draw = ({ z }) => (
  <span className="flex size-full items-end p-[8%]" style={{ gap: z(4) }}>
    {[46, 100, 60].map((h, i) => (
      <span key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" style={{ gap: 3 }}>
        <You i={i} size={z(22)} />
        <i className={`block w-full rounded-t-[2px] ${i === 1 ? "bg-foreground" : "bg-foreground/30"}`} style={{ height: `${h * 0.5}%` }} />
      </span>
    ))}
  </span>
);
const cats: Draw = function Cats({ z }) {
  const { stats = ["PTS", "REB", "AST"] } = useCovers();
  return (
    <span className="flex size-full flex-col justify-center" style={{ gap: z(5), padding: `0 ${z(12)}px` }}>
      {[64, 38, 78].map((w, i) => (
        <span key={i} className="flex items-center" style={{ gap: z(4) }}>
          <b className="type-num flex-none leading-none text-muted-foreground" style={{ fontSize: z(12), width: z(22) }}>
            {stats[i]}
          </b>
          <span className="flex flex-1 gap-[2px]" style={{ height: z(7) }}>
            <i className={w > 50 ? "bg-foreground" : "bg-foreground/30"} style={{ width: `${w}%` }} />
            <i className={`flex-1 ${w > 50 ? "bg-foreground/30" : "bg-foreground"}`} />
          </span>
        </span>
      ))}
    </span>
  );
};
const bracket: Draw = ({ z }) => (
  <svg viewBox="0 0 72 48" width={z(96)} height={z(64)} className="fill-none stroke-foreground" strokeWidth={2.5}>
    <path d="M2 5h16v12H2M2 31h16v12H2M18 11h16v26H18M34 24h12" className="opacity-60" />
    <rect x="48" y="15" width="20" height="18" rx="2" className="fill-foreground stroke-none" />
  </svg>
);

export const DRAW: Record<string, Draw> = {
  see, draft, few, fantasy, h2h, outlast, out, pool, three, scores, yards, ou, line, bets, winner, margin, every, wins, parlay, own, teams, traitors, majority, coop, cap, host, sip, lives, guillotine, auction, bestball, seasonpred, race, market, picks, norepeat, objectives,
  beatbot, solo, props, calls, confidence, bootorder, pairs, most, split, seal, callearly, spread, reverse, bounty, onemoment, h2hpicks, halves, redraft, hat, double, pot, jackpot, keeper, twovone, minis, twoshows, bingo, live, quote, trivia, squares, weeks, cats, bracket,
};
/** The catalogue's own ids (a show's, a sport's), and a matchup's own (`mk-`), for the drawings above; any other goes by its own. */
export const SAME: Record<string, string> = {
  winners: "few", "films-hat": "hat", sheet: "three", bank: "bets", overunder: "ou", bingotrivia: "bingo", livecalls: "live", twist: "redraft", vsbot: "beatbot",
  "sp-league": "h2h", "sp-points": "fantasy", "sp-bestball": "bestball", "sp-cats": "cats", "sp-roto": "cats", "sp-guillotine": "guillotine", "sp-keeper": "keeper", "sp-dynasty": "keeper", "sp-auction": "auction", "sp-cap": "cap", "sp-week-draft": "draft", "sp-game-draft": "draft",
  "sp-playoff-draft": "fantasy", "sp-pickem": "winner", "sp-pickem-team": "winner", "sp-ats": "margin", "sp-survivor": "norepeat", "sp-confidence": "confidence", "sp-h2h-pickem": "h2hpicks", "sp-pick-a-few": "few", "sp-scorer-pool": "scores", "sp-hr-pool": "most", "sp-streak": "lives",
  "sp-props": "three", "sp-ou": "ou", "sp-totals": "ou", "sp-margin": "margin", "sp-score": "margin", "sp-first-scorer": "scores", "sp-squares": "squares", "sp-bank": "bets", "sp-parlay": "parlay", "sp-bracket": "bracket", "sp-cup-bracket": "bracket", "sp-weeks": "weeks", "sp-live": "live",
  "ev-season": "fantasy", "ev-draft": "draft", "ev-bestball": "bestball", "ev-winner": "seasonpred", "ev-pick-a-few": "few", "ev-top": "confidence", "ev-one-and-done": "norepeat", "ev-tiers": "spread", "ev-budget": "cap", "ev-card-pickem": "h2hpicks", "ev-method": "own", "ev-bracket": "bracket",
  "mk-winner": "winner", "mk-total": "ou", "mk-player": "line", "mk-pool": "scores", "mk-most": "yards", "mk-season": "every", "mk-meet": "every", "mk-wins": "wins",
};
export const drawingOf = (kind: string): string => SAME[kind] ?? kind;
