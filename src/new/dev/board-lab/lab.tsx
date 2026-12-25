"use client";

// The board round's pictures, one a frame: ?f=<frame>. Shot by scripts/dev-test/board-lab.js. Drawing only: nothing here is kept or sent.
import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, Lock, Plus, UserPlus } from "lucide-react";
import { Board, cellsOf } from "./board";
import * as C from "@/lib/game/start-gallery/index.js";
import { GAMES, NFL, NFL_PG, nightDraft, SHOW, SHOW_PG, TONIGHT } from "./games";
import { Levers } from "./levers";
import { More } from "./more";
import { COUCH, Lab, Num, PEOPLE, TEAMS, You, type World } from "./kit";
import { CardUp, Deck, Dial, Wall } from "./picker";
import { teamField } from "../../sports/team-field";

// ---------- a game's settings page ----------

/** The page's head, as Scoring's: the show's picture, the page's name, whose it is. */
function Head({ world, name, sport }: { world: World; name: string; sport?: boolean }) {
  return (
    <header className="relative h-[162px] overflow-hidden">
      {sport ? <span className="absolute inset-0" style={{ background: "linear-gradient(120deg,#16305c,#0b0e15 78%)" }} /> : (
        // eslint-disable-next-line @next/next/no-img-element -- the lab's
        <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%] opacity-80" />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-background via-background/35 to-transparent" />
      <span className="absolute left-2.5 top-2.5 flex h-11 items-center gap-1 rounded-[4px] bg-background/70 pl-2 pr-3.5 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />Back</span>
      <div className="absolute inset-x-4 bottom-2.5">
        <span className="type-kicker mb-1 block">{sport ? "NFL" : "Survivor · Season 51"}</span>
        <h1 className="type-title text-[42px] leading-[.86]">Settings</h1>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="min-w-0 truncate text-row font-semibold">{name}</p>
          <span className="flex flex-none items-center gap-1">
            {COUCH.map((w) => <You key={w} who={w} size={26} />)}
            <span className="grid size-[26px] place-items-center rounded-[3px] bg-foreground/20"><Plus className="size-4" strokeWidth={3} aria-label="Invite" /></span>
          </span>
        </div>
      </div>
    </header>
  );
}
const People = () => (
  <section className="mt-6">
    <h2 className="type-section mb-2">Who’s in</h2>
    <div className="flex items-center gap-2 rounded-[4px] bg-card p-3">
      {COUCH.map((w) => (
        <span key={w} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <You who={w} size={44} ring={w === "sam"} />
          <span className="text-detail font-semibold">{w === "sam" ? "You" : PEOPLE[w].name}</span>
        </span>
      ))}
      <span className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
        <span className="grid size-11 place-items-center rounded-[3px] bg-foreground/[.1]"><UserPlus className="size-5" aria-hidden /></span>
        <span className="text-detail font-semibold text-muted-foreground">Invite</span>
      </span>
    </div>
  </section>
);
/** Set for good once people have picked: how the draft ran, how many each, whether two can have the same one. */
const FIXED = /^(draft\.|size\.each|spread\.|keepers\.|pool\.|cap\.total)/;
export function Settings({ world, id, open = null, live = false }: { world: World; id: string; open?: string | null; /** It can be tapped through. */ live?: boolean }) {
  const g = GAMES.find((x) => x.id === id) ?? GAMES[0];
  const [spec, setSpec] = useState(() => g.spec());
  const [at, setAt] = useState(open);
  const pg = g.sport ? NFL_PG : SHOW_PG;
  const se = g.sport ? NFL : SHOW;
  const cells = useMemo(() => cellsOf(spec, se, g.sport), [spec, se, g.sport]);
  const change = (f: (s: typeof spec) => typeof spec) => {
    const next = f(spec);
    setSpec(C.fitToLimits(next, pg).spec);
  };
  const cell = cells.find((c) => c.id === at);
  return (
    <Lab world={world} sport={g.sport}>
      <div className={at && !live ? "h-dvh overflow-hidden" : ""}>
        <Head world={world} name={g.name} sport={g.sport} />
        <main className="px-4 pb-14 pt-1">
          <Board cells={cells} open={at} onOpen={(x) => x !== "points" && setAt(x)} />
          <People />
          <More s={spec} pg={pg} onAdd={(ch) => change((s) => C.applyChange(s, ch, pg) as typeof spec)} />
        </main>
      </div>
      {at && (
        <div className={live ? "fixed inset-0 z-50" : "absolute inset-x-0 top-0 z-50 h-dvh"} onClick={(e) => { if ((e.target as HTMLElement).closest("[aria-label=Close]") || !(e.target as HTMLElement).closest("[role=dialog]")) setAt(null); }}>
          <Levers
            id={at}
            s={spec}
            pg={pg}
            se={se}
            art={cell?.whole ? cell.art : <span className="flex h-[92px] items-center justify-center">{cell?.art}</span>}
            fixed={(k) => FIXED.test(k)}
            onSet={(ch, c, v) => change((s) => C.setControl(s, ch, c, v, pg) as typeof spec)}
            onSpec={(f) => change(f as (x: typeof spec) => typeof spec)}
            onChange={(ch) => change((s) => C.applyChange(s, ch, pg) as typeof spec)}
          />
        </div>
      )}
    </Lab>
  );
}

// ---------- tonight, behind the picker ----------

function Behind({ sport, world }: { sport: boolean; world: World }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-background">
      <div className="flex h-14 items-center justify-between px-4 pt-3">
        <b className="type-caption text-[19px]">{sport ? "Vikings at Lions" : "Survivor 51 · Ep 8"}</b>
        <b className="type-caption text-[17px]">{sport ? "1:00 PM" : "8:00 PM"}</b>
      </div>
      <div className="relative mx-4 mt-3 h-[190px] overflow-hidden rounded-[4px]" style={{ background: sport ? `linear-gradient(100deg, ${teamField(TEAMS.MIN.color, "lit")} 46%, ${teamField(TEAMS.DET.color, "lit")} 54%)` : undefined }}>
        {!sport && (
          // eslint-disable-next-line @next/next/no-img-element -- the lab's
          <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%]" />
        )}
        <span className="absolute inset-x-0 top-6 flex items-baseline justify-center gap-2"><b className="type-score text-[64px]">14</b><b className="type-caption text-[22px]">minutes</b></span>
      </div>
      <div className="mt-[-46px] flex justify-center gap-2.5">{(["sam", "mo", "rose", "kim"] as const).map((w) => <You key={w} who={w} size={62} ring={w === "sam"} />)}</div>
    </div>
  );
}
export const Tonight = ({ world, sport, children }: { world: World; sport: boolean; children: ReactNode }) => (
  <Lab world={world} sport={sport}>
    <div className="relative h-dvh overflow-hidden [[data-try]_&]:h-full">
      <Behind sport={sport} world={world} />
      {children}
    </div>
  </Lab>
);

/** The same block as a game's settings, for the one that's about to go in: only what one night has. */
export const Night = ({ sport = false }: { sport?: boolean }) => (
  <div className="mt-2">
    <Board cells={cellsOf(nightDraft(sport), TONIGHT, sport).filter((c) => !["season", "out"].includes(c.id)).map((c) => (c.id === "team" ? { id: "team", w: 4 as const, name: sport ? "Players each" : "People each", art: <Num size={40}>3</Num> } : { ...c, fixed: false })).sort((a, b) => Number(a.w !== 4) - Number(b.w !== 4))} />
  </div>
);

// ---------- the frames ----------

type F = (p: { world: World }) => ReactNode;
export const FRAMES: Record<string, F> = {
  ...Object.fromEntries(GAMES.map((g) => [`set-${g.id}`, ({ world }: { world: World }) => <Settings world={world} id={g.id} live />])),
  "open-team": ({ world }) => <Settings world={world} id="league" open="team" />,
  "open-win": ({ world }) => <Settings world={world} id="league" open="win" />,
  "open-out": ({ world }) => <Settings world={world} id="league" open="out" />,
  "open-lives": ({ world }) => <Settings world={world} id="lives" open="lives" />,
  "open-bank": ({ world }) => <Settings world={world} id="bank" open="asks" />,
  "open-season": ({ world }) => <Settings world={world} id="league" open="season" />,
  "open-due": ({ world }) => <Settings world={world} id="league" open="due" />,
  "open-cap": ({ world }) => <Settings world={world} id="cap" open="cap" />,
  "open-roles": ({ world }) => <Settings world={world} id="traitors" open="roles" />,
  "open-way": ({ world }) => <Settings world={world} id="outlast" open="way" />,
  "open-pick": ({ world }) => <Settings world={world} id="pool" open="pick" />,
  "pick-dial": ({ world }) => <Tonight world={world} sport><Dial /></Tonight>,
  "pick-wall": ({ world }) => <Tonight world={world} sport><Wall /></Tonight>,
  "pick-deck": ({ world }) => <Tonight world={world} sport><Deck /></Tonight>,
  "pick-card": ({ world }) => <Tonight world={world} sport><CardUp id="draft"><Night sport /></CardUp></Tonight>,
  "pick-squares": ({ world }) => <Tonight world={world} sport><CardUp id="squares" /></Tonight>,
  "pick-show-dial": ({ world }) => <Tonight world={world} sport={false}><Dial start="traitors" /></Tonight>,
  "pick-show-wall": ({ world }) => <Tonight world={world} sport={false}><Wall /></Tonight>,
  "pick-show-deck": ({ world }) => <Tonight world={world} sport={false}><Deck /></Tonight>,
};
export function BoardLab({ world, f }: { world: World; f: string }) {
  const Frame = FRAMES[f] ?? FRAMES["set-league"];
  return <div data-ready={f} className="min-h-dvh bg-background text-foreground"><Frame world={world} /></div>;
}
export { Lock, Num };
