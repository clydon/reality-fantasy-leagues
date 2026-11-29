import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isLeagueTab, paths } from "@/new/routes";
import { LeagueTabScreen } from "@/new/screens/league-page";

export const metadata: Metadata = { title: "League" };

export default async function LeagueTabPage({ params }: PageProps<"/league/[sport]/[code]/[tab]">) {
  const { sport, code, tab } = await params;
  // Scores and Standings folded into Schedule (docs/PLAN-sport-show.md slice 3): an old link lands there.
  if (tab === "scores" || tab === "standings") redirect(paths.league(`${sport}/${code}`.toLowerCase(), "schedule"));
  if (!isLeagueTab(tab)) notFound();
  return <LeagueTabScreen league={`${sport}/${code}`.toLowerCase()} tab={tab} />;
}
