"use client";

import { useRef, useState } from "react";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import { startWith } from "@/lib/game/start-board";
import { setCouch, useAfterReveal, wizardApi, type SpecStarted } from "../data";
import { fitWords, say, sizeFit } from "../couch/gallery-bold/model";
import { picksPlayers, sayWhose, whoseOf } from "../couch/gallery-bold/whose";
import { nameAlone } from "@/lib/game/spans";
import { useNav } from "../nav";
import { paths } from "../routes";
import { failWords } from "../ui/busy";
import { doneAndTells } from "@/lib/who-hears";
import { toast } from "../ui/toast";
import { nameSaid, spanOf, type On, type Setting } from "./setting";

// Starting a game: the game as it stands on the phone, to the server (which checks it all again: server/start-spec.ts), then its own page, with Undo for as long as nobody's been told.

/** Your own first move, made with it (server/first-move.ts), and what it was in a word ("Fraser"). */
export interface FirstTapped {
  first: { people: string[] } | { answers: Record<string, unknown> };
  says: string;
}
/** The words its page's card says of it, its kind's own; none for one somebody typed or played before, whose own rules say it. */
const aboutOf = (on: On, x: Setting): string | null => {
  if (x.from === "describe" || x.from === "again") return null;
  const { spec } = x.g;
  return sayWhose(fitWords(say(on.gm.baseHere(x.base as Base, on.input.pg)?.about ?? x.base.about, on.input.nouns), sizeFit(on.gm, x.base as Base, spec)), picksPlayers(spec) ? whoseOf(on.o, spanOf(spec)) : null).split(/(?<=\.)\s+/)[0] || null;
};

export function useStart({ again, door, onGone }: { again: string | null; door: string | null; /** It's started, and Start a game's done with. */ onGone: () => void }) {
  const nav = useNav();
  const refresh = useAfterReveal();
  // eslint-disable-next-line design-system/waited-write -- the button at the foot holds the page while it's on (foot.tsx useHeld); a tap on a face starts it as well as a tap on that
  const [busy, setBusy] = useState(false);
  // One start, however fast the second tap.
  const going = useRef(false);
  /** Seen all of it: a game here starts the season over, and their place goes back with it, so that's asked first. */
  const [ask, setAsk] = useState<(() => void) | null>(null);

  const arrived = (r: Pick<SpecStarted, "leagueId" | "name" | "told" | "tells" | "holdMs"> & { from?: number | null; to?: number | null }, o: { seasonId: string; couchId: string | null; says?: string | null }) => {
    const name = nameAlone({ name: r.name, from: r.from ?? null, to: r.to ?? null });
    toast(doneAndTells(o.says ? `${o.says}’s your pick` : `${name} started`, r.tells ?? [], r.holdMs), {
      ms: r.holdMs,
      undo: () => {
        wizardApi.undo(o.seasonId, o.couchId, r.leagueId).then(
          () => {
            nav.replace(paths.show(o.seasonId, "games"));
            void refresh();
            toast(`${name} taken back${r.told ? ": nobody heard" : ""}`);
          },
          (e: Error) => toast.quiet(e.message)
        );
      },
    });
    onGone();
    nav.push(paths.gamePage(o.seasonId, r.leagueId));
  };

  const start = async (on: On, x: Setting, first: FirstTapped | null = null, o: { /** The one that's on now is counted in. */ late?: boolean; another?: boolean; agreed?: boolean } = {}): Promise<void> => {
    if (going.current) return;
    const { input } = on;
    if (input.ownPace && on.o.pace?.here === null && !o.agreed) return setAsk(() => () => (setAsk(null), void start(on, x, first, { ...o, agreed: true })));
    going.current = true;
    setBusy(true);
    const { spec, pace, bots, ...rest } = startWith(x.g);
    const about = aboutOf(on, x);
    const changed = JSON.stringify(spec) !== JSON.stringify(x.came);
    try {
      const r = await wizardApi.start(input.seasonId, input.couch.id, {
        ...rest,
        spec,
        name: nameSaid(x, input),
        ...(x.named ? { typed: true } : {}),
        // Nobody new can come in: nobody to tell.
        tell: (spec.extras as { join?: string } | undefined)?.join !== "locked",
        ...(o.another ? { another: true } : {}),
        ...(o.late ? { late: true } : {}),
        ...(input.ownPace ? {} : { pace }),
        // (A change since may have made it one they don't play yet.)
        ...(bots && !on.gm.botsFit(spec as Spec) ? { bots } : {}),
        made: { how: x.from, base: x.base.id, ...(about ? { about, unchanged: !changed } : {}), ...(again ? { again } : {}), ...(door ? { door } : {}) },
        ...(first ? { first: first.first } : {}),
      });
      // The first game of somebody on no couch: it's on one of their own now, and so are they.
      if (r.couchId) setCouch(r.couchId);
      void refresh();
      if (r.already) {
        toast(`${r.name} is on your couch already`, { label: "Start another", undo: () => void start(on, x, first, { ...o, another: true, agreed: true }) });
        onGone();
        nav.push(paths.gamePage(input.seasonId, r.leagueId));
        return;
      }
      arrived(r, { seasonId: input.seasonId, couchId: input.couch.id ?? r.couchId ?? null, says: first?.says });
    } catch (e) {
      toast.quiet(failWords(e));
    } finally {
      going.current = false;
      setBusy(false);
    }
  };
  return { busy, start, arrived, ask, setAsk };
}
export type Starting = ReturnType<typeof useStart>;
