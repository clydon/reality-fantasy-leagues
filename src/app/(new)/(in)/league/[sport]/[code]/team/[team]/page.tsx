import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { paths } from "@/new/routes";

// A team's page was here (docs/PLAN-sports-couch.md B2). No team pages now (docs/PLAN-sport-show.md slice 3b): an old link lands on its
// league's Schedule, filtered to the team.
export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({ params, searchParams }: PageProps<"/league/[sport]/[code]/team/[team]">) {
  const { sport, code, team } = await params;
  const league = `${sport}/${code}`.toLowerCase();
  const id = decodeURIComponent(team);
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || league.length > 80 || !/^[\w.-]{1,40}$/.test(id)) notFound();
  const against = (await searchParams).against;
  redirect(paths.team(league, id, typeof against === "string" ? against : null));
}
