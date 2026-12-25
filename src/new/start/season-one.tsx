"use client";

// The page of a kind that's played on a season of its own: one real game, or every game a team plays. Its cover and its name are up at once; the season behind it is found, or made, and
// read as the page stands there, and then it's the same page as any other (one.tsx). Nothing's followed by it: that's for whoever starts the game.
import { useEffect, useRef, useState } from "react";
import { fromTeams } from "@/lib/sports/game-ways";
import { sportsApi, useWizardOptions } from "../data";
import { Btn } from "../ui/parts";
import { StartIt } from "./foot";
import { StartFrame } from "./frame";
import { One, OneHead, type OneProps } from "./one";
import { settingOf, spanOf, type Door, type Setting } from "./setting";
import { OneWaiting } from "./stop";
import { useOn } from "./use-on";
import { keyOf } from "../couch/gallery-bold/saved";

export interface SeasonAsk {
  /** The wall's kind, for the cover it had; and what it is there. */
  kind: string;
  base: string;
  name: string;
  line: string;
  often: string;
  bots: number;
  add: Parameters<typeof sportsApi.add>[0];
  door: Door;
  pickFrom?: string | null;
}
type Passed = Pick<OneProps, "open" | "onBack" | "starting" | "people" | "marks" | "flavor" | "onInvite" | "over">;

export function SeasonOne({ ask, couchId, savedKeys, onSave, ...p }: Passed & { ask: SeasonAsk; couchId: string | null; savedKeys: Set<string>; onSave: (x: Setting) => void }) {
  const [seasonId, setSeasonId] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const asked = useRef(-1);
  useEffect(() => {
    if (asked.current === tries) return;
    asked.current = tries;
    sportsApi.add({ ...ask.add, follow: false }).then((r) => setSeasonId(r.seasonId), (e: Error) => setFailed(e.message));
  }, [ask, tries]);
  const read = useWizardOptions(seasonId, couchId, !!seasonId, false, null, null);
  const o = read.data && read.data.seasonId === seasonId ? read.data : undefined;
  const on = useOn(o, couchId);
  // (Just made, it has its players in a moment.)
  const filling = !!o?.wizard?.scope?.filling;
  const [x, setX] = useState<Setting | null>(null);
  if (on && !filling && !x) {
    const base = on.sport?.bases.find((b) => b.id === ask.base);
    const spec = on.sport?.specs.get(ask.base) ?? null;
    const v = on.sport?.verdicts.get(ask.base);
    const it = base && spec ? settingOf(on, base, { spec, span: spec.span ? spanOf(spec) : undefined, door: ask.door, name: ask.name, bots: v?.state === "small" && v.bots ? { n: v.bots, level: "normal" } : null }) : null;
    if (it) {
      const came = ask.pickFrom ? fromTeams(it.came, [ask.pickFrom]) : it.came;
      setX({ ...it, came, g: { ...it.g, spec: came } });
    } else if (!failed) setFailed(v?.why ?? "That one can’t be played on this game");
  }
  if (on && x) return <One {...p} on={on} x={x} onChange={setX} waiting={read.isPlaceholderData && read.isFetching} late={false} onStarts={() => {}} saved={savedKeys.has(keyOf(x.base.id, x.g.spec))} onSave={() => onSave(x)} />;
  const why = failed ?? (read.error as Error | null)?.message ?? (o?.blocked ? `${o.blocked}.` : null);
  return (
    <StartFrame open={p.open} onClose={p.onBack} data="one" foot={<StartIt when="" off={why ? "Not yet" : "One moment"} busy={false} onStart={() => {}} />}>
      <OneHead kind={ask.kind} bots={ask.bots} name={ask.name} line={ask.line} often={ask.often} onBack={p.onBack} />
      <div data-one-waiting className="px-4 pb-6">
        {why ? (
          <div role="alert" className="rounded-[4px] bg-card p-3.5">
            <p className="text-row font-bold leading-snug">{why}</p>
            <Btn wide className="mt-3" action={async () => (setFailed(null), setTries(tries + 1), seasonId ? await read.refetch() : undefined)}>Try again</Btn>
          </div>
        ) : (
          <OneWaiting />
        )}
      </div>
    </StartFrame>
  );
}
