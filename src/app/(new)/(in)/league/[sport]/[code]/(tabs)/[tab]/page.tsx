import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isLeagueTab, paths } from "@/new/routes";
import { LeagueTabScreen } from "@/new/screens/league-page";

export const metadata: Metadata = { title: "League" };

export default async function LeagueTabPage({ params, searchParams }: PageProps<"/league/[sport]/[code]/[tab]">) {
  const { sport, code, tab } = await params;
  const league = `${sport}/${code}`.toLowerCase();
  // Scores and Standings folded into Schedule (docs/PLAN-sport-show.md slice 3), and This week retired into it (2026-12-06): an old
  // link lands there, its own words kept (the live view's ?page=live&event=, Standings' view).
  if (tab === "scores" || tab === "standings" || tab === "week") {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(await searchParams)) for (const x of Array.isArray(v) ? v : v != null ? [v] : []) q.append(k, x);
    if (tab === "standings" && !q.has("view")) q.set("view", "standings");
    redirect(`${paths.league(league, "schedule")}${q.size ? `?${q}` : ""}`);
  }
  if (!isLeagueTab(tab)) notFound();
  return <LeagueTabScreen league={league} tab={tab} />;
}
