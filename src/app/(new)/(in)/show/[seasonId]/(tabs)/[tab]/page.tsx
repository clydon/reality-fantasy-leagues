import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { sportSeasonDoor } from "@/lib/server/sports/season-door";
import { isShowTab } from "@/new/routes";
import { TabScreen } from "@/new/screens/show-space";

export const metadata: Metadata = { title: "Show" };

export default async function ShowTabPage({ params, searchParams }: PageProps<"/show/[seasonId]/[tab]">) {
  const { seasonId, tab } = await params;
  if (!isShowTab(tab)) notFound();
  // A sport season's tabs land on the league's pages (decisions.md 2026-11-30, "A sports game's place": sports/season-door.ts).
  const door = /^[0-9a-f-]{36}$/i.test(seasonId) ? await sportSeasonDoor(seasonId, tab, await searchParams) : null;
  if (door) redirect(door);
  return <TabScreen seasonId={seasonId} tab={tab} />;
}
