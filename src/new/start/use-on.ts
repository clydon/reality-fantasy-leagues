"use client";

import { useEffect, useMemo, useState } from "react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type * as SportsModule from "@/lib/game/start-gallery/sports.js";
import { useHome, type WizardOptions } from "../data";
import { inputOf } from "../couch/gallery-bold/model";
import { sportView } from "../couch/gallery-bold/sport";
import type { On } from "./setting";

type GM = typeof GalleryModule;
type SM = typeof SportsModule;
/** The catalogues, kept once they're here: they come when somebody starts a game, never with every page. */
let show: GM | null = null;
let sports: SM | null = null;
const plain = <T,>(m: unknown): T => ((m as { default?: T }).default ?? m) as T;
function useCatalogues(sport: boolean): { gm: GM | null; sm: SM | null } {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!show) void import("@/lib/game/start-gallery/index.js").then((m) => ((show = plain(m)), tick((n) => n + 1)));
    if (sport && !sports) void import("@/lib/game/start-gallery/sports.js").then((m) => ((sports = plain(m)), tick((n) => n + 1)));
  }, [sport]);
  return { gm: show, sm: sport ? sports : null };
}
/** What a season is to start on, once it's all here. */
export function useOn(o: WizardOptions | undefined, couchId: string | null): On | null {
  const { data: home } = useHome();
  const { gm, sm } = useCatalogues(!!o?.sport);
  const input = useMemo(() => (gm && o ? inputOf(o, home, couchId, gm) : null), [gm, o, home, couchId]);
  const sport = useMemo(() => (o?.sport && o.wizard && sm ? sportView(sm, o.wizard.page, o.sport.league) : null), [o, sm]);
  return useMemo(() => (gm && o && input && (!o.sport || sport) ? { gm, o, input, sport } : null), [gm, o, input, sport]);
}
