"use client";

// Tonight's one quiet line when a fix changed your points (docs/PLAN-episodes-tab.md part 3): which episode, and by how much in each game of
// yours. It opens that episode, and once you've opened it, here or from the notice, the line is gone (record/fixing.tsx useLookedFixes). A
// total that moved with nothing said reads as a mistake; one with a line reads as put right. Never yellow: there's nothing to do.
import { ChevronRight, PencilLine } from "lucide-react";
import { epTitle } from "@/lib/game/show-words";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import type { ShowData } from "../../screens/show-space";
import { IconBox } from "../parts";
import { useLookedFixes } from "../record/fixing";
import { listed, signed } from "../record/moments";

export function FixedLine({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const [looked] = useLookedFixes();
  const f = show.episodes?.fixed;
  if (!f || show.readOnly || f.ids.every((id) => looked.includes(id))) return null;
  return (
    <NavLink href={`${paths.show(seasonId, "episodes")}?page=ep${f.ep}`} data-fixed-line={f.ep} className="nd-press mx-4 flex min-h-[64px] items-center gap-3 border-b border-border py-3">
      <IconBox icon={PencilLine} />
      <span className="min-w-0 flex-1">
        <b className="type-row block leading-tight">{epTitle(show.words, f.ep, "long")} was fixed</b>
        <small className="type-small mt-0.5 block text-muted-foreground">You {listed(f.games.map((g) => `${signed(g.points)} in ${g.name}`))}</small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}
