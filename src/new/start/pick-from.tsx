"use client";

// Whose players a sport's game is picked from: both teams', or one's. For Your team's sheet, on a game being set up or one that's going: it's handed the game and hands back what it is then.
import type { Spec } from "@/lib/game/start-gallery/index.js";
import { fromTeams, onlyTeam } from "@/lib/sports/game-ways";
import { Frame, Label, Levers, Picks } from "../manage/board/controls";
import { TeamMark } from "../sports/parts";

export interface PickTeam {
  id: string;
  short: string;
  abbr: string;
  color: string | null;
  alt?: string | null;
  /** Its picture's key (team-badge.ts). */
  key?: string | null;
}
/** `teams`: the two in it. `held`: what "both" has to say, where the page is more than those two teams' (a team's season, one game of it). */
export function PickFrom({ spec, teams, held = false, onSpec }: { spec: Spec; teams: PickTeam[]; held?: boolean; onSpec: (s: Spec) => void }) {
  if (teams.length !== 2) return null;
  const mark = (t: PickTeam) => <TeamMark key={t.id} abbr={t.abbr} color={t.color} alt={t.alt} size="sm" team={t.key} />;
  return (
    <Levers className="mt-2">
      <Frame tall data="pick.from">
        <Label>Pick from</Label>
        <div className="mt-2.5">
          <Picks name="Pick from" on={onlyTeam(spec) ?? "both"} onPick={(v) => onSpec(fromTeams(spec, v !== "both" ? [v] : held ? teams.map((t) => t.id) : null))} options={[{ v: "both", says: "Both teams", art: <span className="flex gap-1">{teams.map(mark)}</span> }, ...teams.map((t) => ({ v: t.id, says: t.short, art: mark(t) }))]} />
        </div>
      </Frame>
    </Levers>
  );
}
