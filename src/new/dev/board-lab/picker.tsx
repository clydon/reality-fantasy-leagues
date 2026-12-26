"use client";
/* eslint-disable design-system/no-hand-typed-size -- the wall as it was drawn, for the lab alone: the app's own covers and wall have the app's own type */

// What we're playing, picked: the game picker held to one night (docs/design-round/game-board-shape.md). Three ways, each on tonight's own game:
//   dial    Start a game's own front: the kinds in a row, the one that's up under them
//   wall    every game there is as a picture, the size of a cover; a tap opens its card
//   deck    one at a time, as big as the phone, with the next one's edge in sight
import { useState, type ReactNode } from "react";
import { Check, ChevronRight, Clock3, Plus, Shuffle } from "lucide-react";
import { Cover, GAMES, type Game } from "./covers";
import { Go, Icon, Num, Over, useWorld } from "./kit";

const useGames = () => GAMES[useWorld().sport ? "sport" : "show"];
const COUNT = { sport: 15, show: 27 };

const Chip = ({ on = false, children, n, onClick }: { on?: boolean; children: ReactNode; n?: number; onClick?: () => void }) => (
  <button type="button" onClick={onClick} className={`nd-press flex h-10 flex-none items-center gap-1.5 whitespace-nowrap rounded-[4px] px-3 text-row font-bold ${on ? "bg-[color-mix(in_oklab,var(--color-foreground)_14%,var(--color-card))] shadow-[inset_0_2px_0_#fff]" : "bg-secondary"}`}>
    {children}
    {n != null && <span className="type-num text-row font-semibold text-muted-foreground">{n}</span>}
  </button>
);
function GroupChips({ at, onPick }: { at: string; onPick: (g: string) => void }) {
  const { groups, games } = useGames();
  const { sport } = useWorld();
  return (
    <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
      <Chip on={at === "all"} n={COUNT[sport ? "sport" : "show"]} onClick={() => onPick("all")}>All</Chip>
      {groups.map(([id, name]) => <Chip key={id} on={at === id} n={games.filter((g) => g.group === id).length} onClick={() => onPick(id)}>{name}</Chip>)}
    </div>
  );
}

/** How it plays, in three pictures' worth of words. */
export const Steps = ({ g }: { g: Game }) => (
  <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[4px] bg-border">
    {g.steps.map((s, i) => (
      <span key={s} className="flex min-h-[62px] flex-col gap-1.5 bg-card px-3 py-2.5">
        <Num size={22} className="text-muted-foreground">{i + 1}</Num>
        <b className="text-row font-bold leading-tight">{s}</b>
      </span>
    ))}
  </div>
);

/** The app's own questions, on already: the first thing on the page, and the one that's lit. */
const OnNow = ({ sport }: { sport: boolean }) => (
  <div className="flex h-14 items-center gap-3 rounded-[4px] bg-card px-3">
    <Icon id="sheet" size={28} />
    <b className="min-w-0 flex-1 text-row font-bold">{sport ? "Questions, all game" : "Questions, all night"}<span className="ml-2 font-semibold text-muted-foreground">on now</span></b>
    <span className="flex h-[30px] w-[52px] items-center justify-end rounded-full bg-good p-[3px]"><span className="grid size-6 place-items-center rounded-full bg-white text-good-foreground"><Check className="size-3.5" strokeWidth={3.5} /></span></span>
  </div>
);

// ---------- the dial ----------

export function Dial({ start = "draft" }: { start?: string }) {
  const { games } = useGames();
  const [at, setAt] = useState(start);
  const [group, setGroup] = useState("all");
  const g = games.find((x) => x.id === at) ?? games[0];
  const row = group === "all" ? games : games.filter((x) => x.group === group);
  return (
    <Over title="Pick a game" foot={<Go line={`about ${g.mins}`}>Add {g.name}</Go>}>
      <GroupChips at={group} onPick={(x) => (setGroup(x), x !== "all" && setAt(games.find((y) => y.group === x)!.id))} />
      <div className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {row.map((x) => (
          <button key={x.id} type="button" onClick={() => setAt(x.id)} className={`nd-press w-[112px] flex-none overflow-hidden rounded-[4px] text-left ${x.id === g.id ? "bg-[color-mix(in_oklab,var(--color-foreground)_16%,var(--color-card))] shadow-[inset_0_3px_0_#fff]" : "bg-card"}`}>
            <span className={`relative block h-[84px] ${x.id === g.id ? "mt-[3px]" : ""}`}><Cover id={x.id} k={1} /></span>
            <b className="block min-h-[46px] px-2 pb-2 pt-1.5 text-body-small font-extrabold leading-[1.15]">{x.name}</b>
          </button>
        ))}
      </div>
      <div className="mt-3 overflow-hidden rounded-[4px] bg-card">
        <span className="relative block h-[186px] bg-background/40"><Cover id={g.id} k={2.3} /></span>
        <div className="flex items-end justify-between gap-3 px-3.5 pb-3.5 pt-3">
          <span className="min-w-0">
            <h3 className="type-section text-[30px] leading-none">{g.name}</h3>
            <p className="mt-1.5 text-body font-semibold text-muted-foreground">{g.line}</p>
          </span>
        </div>
      </div>
      <div className="mt-2"><Steps g={g} /></div>
    </Over>
  );
}

// ---------- the wall ----------

const Poster = ({ g, big = false, onClick }: { g: Game; big?: boolean; onClick?: () => void }) => (
  <button type="button" onClick={onClick} className={`nd-press relative min-w-0 overflow-hidden rounded-[4px] bg-card text-left ${big ? "col-span-2" : ""}`}>
    <span className={`relative block ${big ? "h-[156px]" : "h-[112px]"}`}><Cover id={g.id} k={big ? 1.9 : 1.35} /></span>
    <b className={`type-caption block px-3 pt-2.5 leading-none ${big ? "text-[27px]" : "text-[21px]"} italic`}>{g.name}</b>
    <span className="flex items-center justify-between gap-2 px-3 pb-3 pt-1.5">
      <span className="min-w-0 truncate text-body-small font-semibold text-muted-foreground">{g.line}</span>
      <span className="flex flex-none items-center gap-1 text-detail font-bold text-muted-foreground">{big && <Clock3 className="size-4" aria-hidden />}{g.mins}</span>
    </span>
  </button>
);
export function Wall({ onPick }: { onPick?: (id: string) => void }) {
  const { games } = useGames();
  const { sport } = useWorld();
  const [group, setGroup] = useState("all");
  const list = group === "all" ? games : games.filter((x) => x.group === group);
  return (
    <Over title="Pick a game" h="93%">
      <OnNow sport={sport} />
      <div className="mt-3"><GroupChips at={group} onPick={setGroup} /></div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {list.map((g, i) => <Poster key={g.id} g={g} big={i === 0} onClick={() => onPick?.(g.id)} />)}
      </div>
      <button type="button" className="nd-press mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[4px] bg-secondary text-row font-bold"><Shuffle className="size-5" aria-hidden />Surprise us</button>
    </Over>
  );
}
/** One game up: its cover, how it plays, how it's set, and in it goes. */
export function CardUp({ id, children }: { id: string; children?: ReactNode }) {
  const { games } = useGames();
  const g = games.find((x) => x.id === id) ?? games[0];
  return (
    <Over title={g.name} h="93%" foot={<Go line={`about ${g.mins}`}>Add it</Go>}>
      <span className="relative block h-[190px] overflow-hidden rounded-[4px] bg-card"><Cover id={g.id} k={2.3} /></span>
      <div className="mt-2"><Steps g={g} /></div>
      {children}
    </Over>
  );
}

// ---------- the deck ----------

export function Deck({ start = 0 }: { start?: number }) {
  const { games } = useGames();
  const { sport } = useWorld();
  const [at, setAt] = useState(start);
  return (
    <Over title="Pick a game" h="93%" aside={<button type="button" className="mr-1 flex h-11 items-center gap-0.5 text-row font-bold text-muted-foreground">All <Num size={18} className="ml-1 text-foreground">{COUNT[sport ? "sport" : "show"]}</Num><ChevronRight className="size-4" aria-hidden /></button>}
      foot={
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><Go line={`about ${games[at].mins}`}>Add {games[at].name}</Go></div>
        </div>
      }>
      <div className="-mx-4 flex h-full flex-col">
        <div className="flex min-h-0 flex-1 gap-2 overflow-hidden px-4">
          {games.slice(at, at + 2).map((g, i) => (
            <button key={g.id} type="button" onClick={() => i && setAt(at + 1)} className={`relative flex w-[86%] flex-none flex-col overflow-hidden rounded-[4px] bg-card text-left ${i ? "opacity-60" : ""}`}>
              <span className="relative block min-h-0 flex-1"><Cover id={g.id} k={2.7} /></span>
              <span className="block px-4 pb-4 pt-3.5">
                <b className="type-section block text-[38px] leading-[.95]">{g.name}</b>
                <span className="mt-2 block text-body font-semibold text-muted-foreground">{g.line}</span>
                <span className="mt-3 flex items-center gap-1.5 text-body-small font-bold">
                  {g.steps.map((s, k) => <span key={s} className="flex items-center gap-1.5">{k > 0 && <ChevronRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />}{s}</span>)}
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-none gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          {games.map((g, i) => (
            <button key={g.id} type="button" onClick={() => setAt(i)} aria-label={g.name} className={`relative h-[54px] w-[58px] flex-none overflow-hidden rounded-[3px] bg-card ${i === at ? "shadow-[0_0_0_2px_#fff]" : "opacity-70"}`}><Cover id={g.id} k={0.55} /></button>
          ))}
        </div>
      </div>
    </Over>
  );
}
export { Plus };
