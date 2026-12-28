import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { lobbyPaths } from "@/lib/lobbies";
import { HttpError } from "@/lib/server/db";
import { lobbyMe } from "@/lib/server/lobby-me";
import { castOf } from "@/lib/server/lobby-pages";
import { lobbyOf } from "@/lib/server/show-lobbies";
import { LobbyIn } from "@/new/lobbies/in";

// A lobby somebody has a seat in, for them alone (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts): nobody else is told it's there.
export const metadata: Metadata = { title: "Your lobby", robots: { index: false, follow: false } };

export default async function LobbyInPage({ params }: PageProps<"/lobbies/[id]">) {
  const me = await lobbyMe();
  // Nobody's signed in on this phone: whoever they were, what's open is there to walk into.
  if (!me) redirect(lobbyPaths.front);
  const lobby = await lobbyOf(me.id, (await params).id).catch((e) => (e instanceof HttpError && e.status === 404 ? null : Promise.reject(e)));
  if (!lobby) notFound();
  return <LobbyIn first={lobby} cast={await castOf(lobby.season.id)} me={me} />;
}
