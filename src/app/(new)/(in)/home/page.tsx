import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { lobbyPaths } from "@/lib/lobbies";
import { isGuest } from "@/lib/server/guests";
import { HomeScreen } from "@/new/screens/home";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  // Somebody who's only walked into a lobby has a session and no Home (guests.ts): gameyourshow.com is still the front page to them. (They're asked about by what we named them, so nobody else is asked about at all.)
  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const user = session?.user as { id: string; username?: string | null } | undefined;
  if (user?.username?.startsWith("guest_") && (await isGuest(user.id).catch(() => false))) redirect(lobbyPaths.front);
  return <HomeScreen />;
}
