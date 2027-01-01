"use client";

// The wall's covers alone, for one night, to stand on a page that isn't Start a game's: the watch along's picker. The same kinds in the same order as the wall has for just the one, drawn from
// the same people; a tap hands back the game it is, set up as its page would open it (setting.ts), and starting it is whoever's page it is' to do (use-start.ts).
import { useMemo, useState } from "react";
import type { CastStats } from "@/lib/game/cast-stats";
import { showWall } from "@/lib/game/start-gallery/wall.js";
import { useHome, useSeasonStats } from "../data";
import { say } from "../couch/gallery-bold/model";
import { CoverProvider } from "../covers/parts";
import { seatsOf, useShowWorld } from "../covers/use-world";
import { showLengths } from "./lengths";
import { openToAll, settingOf, type On, type Setting } from "./setting";
import type { Verdict } from "./show-wall";
import { WallWaiting } from "./stop";
import { KindWall } from "./wall";

/** `on`: a show's season and the couch (use-on.ts `useOn` of Start a game's own read, `useWizardOptions`). */
export function NightKinds({ on, onPick }: { on: On; onPick: (x: Setting) => void }) {
  const { gm, o, input } = on;
  const { data: home } = useHome();
  const [group, setGroup] = useState("all");
  const show = home?.shows.find((s) => s.seasonId === input.seasonId)?.show ?? null;
  const stats = useSeasonStats(input.seasonId, input.couch.id, null, true).data as CastStats | undefined;
  const seats = useMemo(() => seatsOf(home, input.couch.id), [home, input.couch.id]);
  const world = useShowWorld({ seasonId: input.seasonId, art: show?.backdropUrl || show?.artUrl || o.artUrl, stats, seats, again: input.ownPace && o.pace?.here === null });
  const span = showLengths(input).at(-1)!.span;
  const { wall, by } = useMemo(() => {
    const by = new Map(gm.galleryFor(input.pg, span as never).map((v) => [v.id, v as Verdict]));
    const plays = (id: string): Verdict | undefined => {
      const v = by.get(id);
      const b = v?.state === "small" ? gm.baseById(id) : null;
      const spec = b && gm.baseSpec(b, span, input.pg);
      return b && spec && openToAll(on, spec, b) ? { ...v, state: "plays" } : v;
    };
    const w = showWall({ bases: gm.BASES, state: plays, leads: gm.leadsHere(input.pg, span as never, input.ep), one: true, each: "Weekly", goes: input.pg.results, story: input.pg.ctx.story === true, along: true });
    const words = (t: string) => say(t, input.nouns, true);
    return { by, wall: { ...w, kinds: w.kinds.map((k) => ({ ...k, name: words(k.name), line: words(k.line) })) } };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the span is the input's own
  }, [on]);
  if (!stats) return <WallWaiting />;
  return (
    <CoverProvider value={world}>
      <KindWall
        wall={wall}
        bases={gm.BASES}
        group={group}
        onGroup={setGroup}
        onPick={(k) => {
          const [b, v] = [gm.baseById(k.id), by.get(k.id)];
          const x = b && settingOf(on, b, { span, bots: v?.state === "small" && v.bots ? { n: v.bots, level: "normal" } : null });
          if (x) onPick(x);
        }}
      />
    </CoverProvider>
  );
}
