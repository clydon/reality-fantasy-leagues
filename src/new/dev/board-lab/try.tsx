"use client";

// The board round, to tap through (scripts/dev-test/board-lab.js try): three tabs in plain sight. Start a game (the wall, the one you tap, Start it, and the settings it then has), a game's
// settings (which game, or which time), and the same wall at a watch along; under them the screen itself. The address says which (#start, #start-nfl, #game-bank, #tonight), so a link can open
// on one. What a tap changes is the catalogue's own answer (start-gallery's setControl and applyChange), so a game can only be set to what it can really have.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FAR, GAMES, type LabGame } from "./games";
import type { World } from "./kit";
import { Night, Settings, Tonight } from "./lab";
import { CardUp, Wall } from "./picker";
import { StartOne, StartWall, type Kind } from "./start";

const BIG: Record<string, string> = { "far-team": "14 each, 8 play, 30 episodes", "far-best": "Your best 5 of 14", "far-all": "10 each", "far-picks": "8 picks a week", "far-asks": "12 long questions, 100 people", "far-bank": "10,000 chips", "far-stages": "Six stages", "far-lives": "5 lives, 100 people", "far-cap": "13 on a budget of $1,000", "far-roles": "5 traitors among 12", "far-mlb": "A baseball roster", "far-nba": "A basketball roster", "far-nhl": "A hockey roster", "far-daily": "162 games" };
const TIMES = [["before", "outlast", "Before it starts"], ["asks", "league", "Somebody asks to join"], ["over", "league", "Over"], ["theirs", "lives", "A game somebody else runs"], ["frozen", "bank", "Frozen for the season"]] as const;
const LIT = "bg-foreground/[.18] shadow-[inset_0_2px_0_#fff]";

/** The wall, held to the night you're watching. */
function Watch({ sport, world }: { sport: boolean; world: World }) {
  const [up, setUp] = useState<string | null>(null);
  return (
    <Tonight world={world} sport={sport}>
      {up ? (
        <div className="contents" onClick={(e) => (e.target as HTMLElement).closest("[aria-label=Close], [data-go]") && setUp(null)}>
          <CardUp id={up}>{up === "draft" && <Night sport={sport} world={world} />}</CardUp>
        </div>
      ) : (
        <Wall onPick={setUp} />
      )}
    </Tonight>
  );
}

const pane = () => document.querySelector("[data-try]");
/** From every kind there is to a game that's going, the same block all the way. Back is where you were. */
function Start({ sport, world }: { sport: boolean; world: World }) {
  const was = useRef<{ len?: string; group?: string; y: number }>({ y: 0 });
  const [up, setUp] = useState<{ k: Kind; len: string } | null>(null);
  const [made, setMade] = useState<LabGame | null>(null);
  const go = (f: () => void) => {
    if (!up && !made) was.current.y = pane()?.scrollTop ?? 0;
    f();
  };
  useLayoutEffect(() => {
    pane()?.scrollTo({ top: up || made ? 0 : was.current.y, behavior: "instant" });
  }, [up, made]);
  if (made)
    return (
      <div className="contents" onClick={(e) => (e.target as HTMLElement).closest("header [data-out]") && go(() => (setMade(null), setUp(null)))}>
        <Settings world={world} id={made.id} game={made} live />
      </div>
    );
  if (up) return <StartOne world={world} sport={sport} k={up.k} len={up.len} live onBack={() => go(() => setUp(null))} onStart={(g) => go(() => setMade(g))} />;
  return <StartWall world={world} sport={sport} len={was.current.len} group={was.current.group} onAt={(len, group) => (was.current = { ...was.current, len, group })} onPick={(k, len) => go(() => setUp({ k, len }))} />;
}

const fromHash = () => {
  const [tab, a] = (typeof location === "undefined" ? "" : location.hash.slice(1)).split("-");
  return { tab: tab === "game" ? "set" : tab === "tonight" ? "watch" : "start", sport: a === "nfl", set: tab === "game" && GAMES.some((g) => g.id === a) ? `set-${a}` : "set-league" };
};
export function TryBoard({ world }: { world: World }) {
  const [v, setV] = useState(fromHash);
  const [n, setN] = useState(0);
  useEffect(() => {
    const on = () => setV(fromHash());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  const [kind, a, b] = v.set.split("-");
  const tab = (id: string, name: string) => (
    <button key={id} type="button" aria-pressed={v.tab === id} data-tab={id} onClick={() => (setN(n + 1), setV({ ...v, tab: id }))} className={`h-11 min-w-0 flex-1 truncate rounded-[3px] px-1 text-body-small font-bold ${v.tab === id ? LIT : "bg-background text-muted-foreground"}`}>
      {name}
    </button>
  );
  const on = (sport: boolean, name: string) => (
    <button type="button" data-on={sport ? "sport" : "show"} aria-pressed={v.sport === sport} onClick={() => (setN(n + 1), setV({ ...v, sport }))} className={`h-11 min-w-0 flex-1 rounded-[3px] text-body-small font-bold ${v.sport === sport ? LIT : "bg-background text-muted-foreground"}`}>
      {name}
    </button>
  );
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className="flex flex-none flex-col gap-1.5 border-b border-border bg-plate p-2">
        <div className="flex gap-1.5">
          {tab("start", "Start a game")}
          {tab("set", "Its settings")}
          {tab("watch", "Watch along")}
        </div>
        {v.tab !== "set" ? (
          <div className="flex gap-1.5">
            {on(false, "On a show")}
            {on(true, "On football")}
          </div>
        ) : (
          <select aria-label="Which game" value={v.set} onChange={(e) => setV({ ...v, set: e.target.value })} className="h-11 w-full rounded-[3px] bg-background px-2.5 text-body font-semibold">
            <optgroup label="Kinds of game">{GAMES.map((g) => <option key={g.id} value={`set-${g.id}`}>{g.name}{g.sport ? " (NFL)" : ""}</option>)}</optgroup>
            <optgroup label="At other times">{TIMES.map(([st, g, name]) => <option key={st} value={`is-${st}-${g}`}>{name}</option>)}</optgroup>
            <optgroup label="As big as it gets">{FAR.map((g) => <option key={g.id} value={`big_${g.id}`}>{BIG[g.id]}</option>)}</optgroup>
          </select>
        )}
      </div>
      <div key={v.tab === "set" ? v.set : `${v.tab}${v.sport}${n}`} data-try className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden [transform:translateZ(0)]">
        {v.tab === "start" ? <Start sport={v.sport} world={world} /> : v.tab === "watch" ? <Watch sport={v.sport} world={world} /> : v.set.startsWith("big_") ? <Settings world={world} id={v.set.slice(4)} live /> : kind === "is" ? <Settings world={world} id={b} live state={a as "before"} /> : <Settings world={world} id={a} live />}
      </div>
    </div>
  );
}
