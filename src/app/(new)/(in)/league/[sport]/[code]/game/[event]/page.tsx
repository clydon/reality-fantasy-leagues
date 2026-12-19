import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MatchupScreen } from "@/new/sports/matchup/screen";

export const metadata: Metadata = { title: "Game" };

// One sports game, its matchup screen (docs/design-round/matchup-spec.md, the general redesign's piece 1): every door to a game lands
// here, under its league (decisions.md 2026-11-30: the league is the home, the game is the place).
export default async function MatchupPage({ params }: PageProps<"/league/[sport]/[code]/game/[event]">) {
  const { sport, code, event } = await params;
  const league = `${sport}/${code}`.toLowerCase();
  const id = decodeURIComponent(event);
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || league.length > 80 || !/^\d{1,20}$/.test(id)) notFound();
  return <MatchupScreen league={league} event={id} />;
}
