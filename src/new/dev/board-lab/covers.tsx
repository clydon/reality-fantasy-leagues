"use client";

// What to play tonight, as pictures (docs/design-round/game-board-shape.md): each game drawn as the thing you'd do in it, with tonight's own people and teams. One drawing
// at three sizes: in a row, on the wall, and as the whole card once it's up. `sport`: on a football game; else on a show's episode.
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Mic, Tv } from "lucide-react";
import { teamField } from "../../sports/team-field";
import { KindPic } from "../../couch/start-range/kind-pic";
import { Chips, Versus } from "./board";
import { MORE } from "./covers-more";
import { headshot, Heart, Logo, Num, Pick, STARS, TEAMS, Tick, useWorld, You, type Who } from "./kit";

export interface Game {
  id: string;
  name: string;
  /** What you do, three words or four. */
  line: string;
  group: string;
  /** How long it takes you before it starts. */
  mins: string;
  /** Three steps, two words each. */
  steps: [string, string, string];
}

export const GAMES: Record<"sport" | "show", { groups: [string, string][]; games: Game[] }> = {
  sport: {
    groups: [["quick", "Quick"], ["team", "Pick players"], ["bets", "Bets"]],
    games: [
      { id: "td", name: "Touchdowns", line: "Who’ll score?", group: "team", mins: "1 min", steps: ["Pick 3", "They score", "A point each"] },
      { id: "draft", name: "Fantasy draft", line: "3 players each", group: "team", mins: "5 min", steps: ["Take turns", "Fantasy points", "Most points wins"] },
      { id: "few", name: "Pick a few", line: "Fantasy points", group: "team", mins: "1 min", steps: ["Pick any 3", "Fantasy points", "Most points wins"] },
      { id: "squares", name: "Squares", line: "Pure luck", group: "quick", mins: "1 min", steps: ["Take squares", "Score’s last digits", "Your square pays"] },
      { id: "three", name: "Three picks", line: "Winner, star, total", group: "quick", mins: "1 min", steps: ["Tap three", "Watch", "Most right wins"] },
      { id: "ou", name: "Over or under", line: "Total points", group: "quick", mins: "10 sec", steps: ["One number", "Over or under", "Right scores"] },
      { id: "bets", name: "Betting pool", line: "200 chips each", group: "bets", mins: "2 min", steps: ["200 chips", "Bet what you like", "Most chips wins"] },
      { id: "own", name: "Your own", line: "Ask anything", group: "quick", mins: "1 min", steps: ["You ask", "They answer", "You say who’s right"] },
      { id: "winner", name: "Who wins", line: "Pick a side", group: "quick", mins: "10 sec", steps: ["Pick a side", "Watch", "Right scores"] },
      { id: "parlay", name: "Parlay", line: "All right: ×6", group: "bets", mins: "1 min", steps: ["Three calls", "All or nothing", "Pays six times"] },
      { id: "margin", name: "By how much", line: "Closest wins", group: "quick", mins: "10 sec", steps: ["Say a number", "Watch", "Closest wins"] },
      { id: "yards", name: "Most yards", line: "Name one player", group: "team", mins: "10 sec", steps: ["Name one", "They play", "Most yards wins"] },
      { id: "teams", name: "Two teams", line: "You vs each other", group: "team", mins: "5 min", steps: ["Split up", "Draft", "Best side wins"] },
    ],
  },
  show: {
    groups: [["quick", "Quick"], ["team", "Pick people"], ["bets", "Bets"], ["twist", "Twists"]],
    games: [
      { id: "out", name: "Who’s going home", line: "Pick one", group: "quick", mins: "10 sec", steps: ["Pick one", "Watch", "Right scores"] },
      { id: "draft", name: "Fantasy draft", line: "3 people each", group: "team", mins: "5 min", steps: ["Take turns", "Fantasy points", "Most points wins"] },
      { id: "few", name: "Pick a few", line: "Fantasy points", group: "team", mins: "1 min", steps: ["Pick any 3", "Fantasy points", "Most points wins"] },
      { id: "three", name: "Three guesses", line: "About tonight", group: "quick", mins: "1 min", steps: ["Tap three", "Watch", "Most right wins"] },
      { id: "traitors", name: "Secret traitors", line: "Two have a secret", group: "twist", mins: "5 min", steps: ["Two get a secret", "Everyone drafts", "Find them"] },
      { id: "bets", name: "Betting pool", line: "200 chips each", group: "bets", mins: "2 min", steps: ["200 chips", "Bet what you like", "Most chips wins"] },
      { id: "majority", name: "Read each other", line: "Say what they’ll say", group: "twist", mins: "1 min", steps: ["Same question", "All answer", "Match most of you"] },
      { id: "own", name: "Your own", line: "Ask anything", group: "quick", mins: "1 min", steps: ["You ask", "They answer", "You say who’s right"] },
      { id: "coop", name: "All together", line: "You vs the show", group: "twist", mins: "1 min", steps: ["Share 3 hearts", "Guess together", "Outlast it"] },
      { id: "ou", name: "Over or under", line: "How many votes?", group: "quick", mins: "10 sec", steps: ["One number", "Over or under", "Right scores"] },
      { id: "cap", name: "On a budget", line: "$100 for a team", group: "team", mins: "3 min", steps: ["$100 each", "Buy three", "Most points wins"] },
      { id: "host", name: "You ask", line: "Be the host", group: "twist", mins: "3 min", steps: ["You write three", "They answer", "Most right wins"] },
      { id: "parlay", name: "Parlay", line: "All right: ×6", group: "bets", mins: "1 min", steps: ["Three calls", "All or nothing", "Pays six times"] },
    ],
  },
};

/** The catalogue's own ids for the games drawn above (start-gallery's bases, a show's and a sport's). */
const SAME: Record<string, string> = {
  sheet: "three", bank: "bets", overunder: "ou", reversed: "reverse",
  "sp-league": "h2h", "sp-points": "fantasy", "sp-bestball": "bestball", "sp-cats": "cats", "sp-roto": "cats", "sp-guillotine": "guillotine", "sp-keeper": "keeper", "sp-auction": "auction", "sp-week-draft": "draft", "sp-game-draft": "draft",
  "sp-playoff-draft": "fantasy", "sp-pickem": "winner", "sp-pickem-team": "winner", "sp-confidence": "confidence", "sp-h2h-pickem": "h2hpicks", "sp-pick-a-few": "few", "sp-scorer-pool": "td", "sp-props": "three", "sp-ou": "ou", "sp-totals": "ou",
  "sp-margin": "margin", "sp-squares": "squares", "sp-bank": "bets", "sp-parlay": "parlay", "sp-bracket": "bracket", "sp-weeks": "weeks",
};
/** The drawing alone, filling whatever box it's in. `k`: how big, 1 in a row, 1.4 on the wall, 2.2 as the card. */
export function Cover({ id: kind, k = 1, n, from = 0 }: { id: string; k?: number; /** Its own number, where the drawing has one: how many chips. */ n?: number; /** Where the drawing starts, for a page's head with its buttons over it: only the ground is behind them. */ from?: number }) {
  const { sport, world } = useWorld();
  const id = SAME[kind] ?? kind;
  const z = (n: number) => Math.round(n * k);
  // Behind each one, tonight's own colours: the two teams', or the show's picture gone dark.
  const ground = sport ? (
    <span className="absolute inset-0" style={{ background: `linear-gradient(112deg, ${teamField(TEAMS.MIN.color, "rest")} 38%, ${teamField(TEAMS.DET.color, "rest")} 62%)` }} />
  ) : (
    <span className="absolute inset-0 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- the lab's */}
      <img src={world.art} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-55 blur-[3px]" style={{ objectPosition: `${(id.charCodeAt(0) * 37) % 100}% 30%` }} />
      <span className="absolute inset-0 bg-[#131824]/55" />
    </span>
  );
  const field = (t: "MIN" | "DET") => teamField(TEAMS[t].color, "lit");
  const wrap = (children: ReactNode, bg?: string) => (
    <span className="absolute inset-0 flex items-center justify-center overflow-hidden" style={{ background: bg }}>
      {ground}
      <span className={from ? "absolute inset-x-0 bottom-0 flex items-center justify-center" : "relative flex size-full items-center justify-center"} style={from ? { top: from } : undefined}>{children}</span>
    </span>
  );
  const more = MORE[id];
  if (more) return wrap(more(z, k, sport));
  switch (id) {
    case "draft":
      return wrap(
        <span className="flex size-full items-end">
          {([[1, "sam", 82], [0, "mo", 100], [2, "rose", 82]] as [number, Who, number][]).map(([i, w, h]) => (
            <span key={i} className="relative min-w-0 flex-1" style={{ height: `${h}%` }}>
              <Pick i={i} w="100%" h="100%" className="!rounded-none" />
              <span className="absolute left-1 top-1"><You who={w} size={z(22)} /></span>
              <b className="type-num absolute inset-x-0 bottom-0 bg-background/85 py-[3px] text-center leading-none" style={{ fontSize: z(16) }}>{(sport ? ["18.4", "24.1", "12.6"] : ["6.5", "9", "4.5"])[[1, 0, 2].indexOf(i)]}</b>
            </span>
          ))}
        </span>
      );
    case "squares":
      return wrap(
        <span className="grid size-[90%] grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-[3px]">
          <span />
          <span className="grid grid-cols-5 text-center">{[4, 0, 7, 3, 1].map((n) => <Num key={n} size={z(11)}>{n}</Num>)}</span>
          <span className="grid grid-rows-5 items-center">{[7, 1, 0, 3, 6].map((n) => <Num key={n} size={z(11)}>{n}</Num>)}</span>
        <span className="grid min-h-0 grid-cols-5 grid-rows-5 gap-[2px]">
          {Array.from({ length: 25 }, (_, i) => {
            const who = ({ 6: "sam", 8: "mo", 12: "rose", 16: "sam", 19: "kim", 2: "kim" } as Record<number, Who>)[i];
            return (
              <span key={i} className="grid min-h-0 place-items-center overflow-hidden rounded-[2px]" style={{ background: i === 12 ? "var(--color-good)" : `color-mix(in oklab, ${i % 5 < 2 ? field("MIN") : i % 5 > 2 ? field("DET") : "#2c3448"} 55%, #131824)` }}>
                {who && <You who={who} size={z(14)} />}
              </span>
            );
          })}
        </span>
        </span>
      );
    case "three": {
      const box = "relative grid place-items-center overflow-visible rounded-[3px]";
      const size = { width: z(33), height: z(38) };
      const tick = <span className="absolute z-10" style={{ right: -z(4), top: -z(5) }}><Tick size={z(15)} /></span>;
      return wrap(
        <span className="flex items-center" style={{ gap: z(5) }}>
          {sport ? <span className={box} style={{ ...size, background: field("MIN") }}><Logo t="MIN" size={z(30)} />{tick}</span> : <span className={box} style={size}><Pick i={2} w="100%" h="100%" out />{tick}</span>}
          <span className={box} style={size}><Pick i={sport ? 1 : 4} w="100%" h="100%" />{tick}</span>
          <span className={`${box} bg-background/70`} style={size}><Num size={z(sport ? 20 : 17)}>{sport ? "47+" : "YES"}</Num>{tick}</span>
        </span>
      );
    }
    case "td":
      return wrap(
        <span className="absolute inset-0" style={{ background: field("MIN") }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the lab's */}
          <img src={headshot(STARS[0].id)} alt="" className={`absolute bottom-0 h-[96%] max-w-none object-contain ${k > 2.5 ? "left-1/2 -translate-x-1/2" : k < 1.2 ? "right-[-22%]" : "right-[-8%]"}`} />
          <b className={`type-score absolute left-[7%] leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,.85)] ${k > 2.5 ? "bottom-[5%]" : "top-1/2 -translate-y-1/2"}`} style={{ fontSize: z(k < 1.2 ? 24 : k < 1.6 ? 25 : 29) }}>TD?</b>
        </span>
      );
    case "yards":
      return wrap(
        <span className="flex size-full flex-col justify-center gap-[6%] p-[8%]">
          {([[2, 88], [0, 60], [5, 38]] as const).map(([i, w]) => (
            <span key={i} className="flex h-[26%] items-center" style={{ width: `${w}%` }}>
              <i className="h-[36%] flex-1 rounded-l bg-foreground/30" />
              <Pick i={i} w={z(24)} h="100%" />
            </span>
          ))}
        </span>
      );
    case "out":
      return wrap(
        <span className="grid size-full grid-cols-3 gap-[3px]">
          {[2, 7, 4].map((i, x) => <Pick key={i} i={i} w="100%" h="100%" out={x === 1} className={`!rounded-none ${x === 1 ? "" : ""}`} />)}
        </span>
      );
    case "ou":
      return wrap(
        <span className="flex items-center" style={{ gap: z(6) }}>
          <b className="type-score leading-none" style={{ fontSize: z(38) }}>{sport ? "47" : "5"}</b>
          <span className="flex flex-col" style={{ gap: z(3) }}>
            <ArrowUp className="text-good" style={{ width: z(20), height: z(20) }} strokeWidth={3.5} />
            <ArrowDown className="text-live" style={{ width: z(20), height: z(20) }} strokeWidth={3.5} />
          </span>
        </span>
      );
    case "bets":
      return wrap(
        <span className="flex items-center" style={{ gap: z(5) }}>
          <Chips size={z(42)} />
          <b className="type-score leading-none" style={{ fontSize: z(27) }}>{n ?? 200}</b>
        </span>
      );
    case "winner":
      return wrap(
        <span className="flex size-full">
          {(["MIN", "DET"] as const).map((t) => <span key={t} className="grid flex-1 place-items-center" style={{ background: field(t) }}><Logo t={t} size={z(38)} /></span>)}
        </span>
      );
    case "margin":
      return wrap(
        <span className="flex items-center" style={{ gap: z(6) }}>
          <Logo t="DET" size={z(32)} />
          <b className="type-score leading-none" style={{ fontSize: z(32) }}>+7</b>
        </span>
      );
    case "parlay":
      return wrap(
        <span className="flex flex-col items-center" style={{ gap: z(5) }}>
          <span className="flex items-center">{[0, 1, 2].map((i) => <span key={i} className="flex items-center">{i > 0 && <i className="h-[3px] bg-good" style={{ width: z(7) }} />}<Tick size={z(22)} /></span>)}</span>
          <b className="type-score leading-none" style={{ fontSize: z(30) }}>×6</b>
        </span>
      );
    case "own":
      return wrap(
        <span className="flex size-full flex-col justify-center gap-[6%] p-[9%]">
          <span className="grid flex-1 place-items-center rounded-[3px] bg-foreground/[.14]"><b className="type-score leading-none" style={{ fontSize: z(34) }}>?</b></span>
          <span className="flex h-[30%] gap-[4%]"><span className="grid flex-1 place-items-center rounded-[2px] bg-foreground/25 shadow-[inset_0_2px_0_#fff]"><Num size={z(13)}>YES</Num></span><span className="grid flex-1 place-items-center rounded-[2px] bg-foreground/10 text-muted-foreground"><Num size={z(13)}>NO</Num></span></span>
        </span>
      );
    case "teams":
      return wrap(
        <span className="flex size-full">
          {([["sam", "kim"], ["mo", "rose"]] as Who[][]).map((g, i) => <span key={i} className="flex flex-1 flex-col items-center justify-center gap-1" style={{ background: i ? "#7a3f22" : "#264c77" }}>{g.map((w) => <You key={w} who={w} size={z(29)} />)}</span>)}
        </span>
      );
    case "traitors":
      return wrap(
        <span className="grid grid-cols-2" style={{ gap: z(4) }}>
          {(["sam", "mo", "rose", "kim"] as Who[]).map((w, i) => (
            <span key={w} className="relative">
              <You who={w} size={z(32)} dim={i === 1 || i === 2} />
              {(i === 1 || i === 2) && <span className="absolute inset-0 grid place-items-center"><b className="type-score leading-none text-live" style={{ fontSize: z(20) }}>?</b></span>}
            </span>
          ))}
        </span>
      );
    case "majority":
      return wrap(
        <span className="flex items-end" style={{ gap: z(5) }}>
          {([["sam", 2], ["mo", 2], ["rose", 6]] as [Who, number][]).map(([w, i]) => (
            <span key={w} className="flex flex-col items-center" style={{ gap: z(3) }}>
              <span className={i === 2 ? "rounded-[3px] shadow-[0_0_0_2px_var(--color-good)]" : "opacity-50"}><Pick i={i} w={z(27)} h={z(31)} /></span>
              <You who={w} size={z(24)} />
            </span>
          ))}
        </span>
      );
    case "coop":
      return wrap(
        <span className="flex flex-col items-center" style={{ gap: z(5) }}>
          <span className="flex items-center" style={{ gap: z(5) }}>
            <span className="grid grid-cols-2 gap-[2px]">{(["sam", "mo", "rose", "kim"] as Who[]).map((w) => <You key={w} who={w} size={z(20)} />)}</span>
            <Tv style={{ width: z(38), height: z(38) }} strokeWidth={1.75} />
          </span>
          <span className="flex gap-[2px]">{[0, 1, 2].map((i) => <Heart key={i} size={z(18)} on={i < 2} />)}</span>
        </span>
      );
    case "cap":
      return wrap(
        <span className="flex size-full items-end">
          {([[1, 48], [5, 31], [8, 21]] as const).map(([i, c]) => (
            <span key={i} className="relative h-full min-w-0 flex-1">
              <Pick i={i} w="100%" h="100%" className="!rounded-none" />
              <b className="type-num absolute inset-x-0 bottom-0 bg-background/85 py-[3px] text-center leading-none" style={{ fontSize: z(16) }}>${c}</b>
            </span>
          ))}
        </span>
      );
    case "host":
      return wrap(
        <span className="relative">
          <You who="sam" size={z(56)} />
          <span className="absolute -bottom-1 -right-2 grid place-items-center rounded-full bg-foreground text-background" style={{ width: z(28), height: z(28) }}><Mic style={{ width: z(16), height: z(16) }} strokeWidth={2.75} /></span>
        </span>
      );
    // Two calls on a show, three on a match: what the ticket pays is its own (the catalogue's).
    case "both":
      return wrap(
        <span className="flex size-full items-center">
          {[6, 9].map((i) => <span key={i} className="relative h-full min-w-0 flex-1"><Pick i={i} w="100%" h="100%" className="!rounded-none" /><span className="absolute bottom-[8%] left-[8%]"><Tick size={z(18)} /></span></span>)}
          <span className="grid w-[34%] place-items-center"><b className="type-score leading-none" style={{ fontSize: z(30) }}>×3</b></span>
        </span>
      );
    default:
      return wrap(<span className="flex" style={{ transform: `scale(${k * 1.5})` }}><KindPic id={id} /></span>);
  }
}
export { STARS, Versus };
