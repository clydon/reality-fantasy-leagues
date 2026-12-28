import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { lobbyPaths } from "@/lib/lobbies";
import { HttpError } from "@/lib/server/db";
import { seasonNow } from "@/lib/server/lobby-board";
import { formOf } from "@/lib/server/lobby-form";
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
  const { id } = await params;
  const lobby = await lobbyOf(me.id, id).catch((e) => {
    // A seat in a watch along has no page of its own: it is the watch along.
    if (e instanceof HttpError && typeof e.more?.go === "string") return `${e.more.go}&lobby=${encodeURIComponent(id)}&only=1`;
    return e instanceof HttpError && e.status === 404 ? null : Promise.reject(e);
  });
  if (!lobby) notFound();
  if (typeof lobby === "string") redirect(lobby);
  const [cast, { episodes }, form] = await Promise.all([castOf(lobby.season.id), seasonNow(lobby.season.id), lobby.you.open ? formOf(lobby.season.id, lobby.episode.n, lobby.kind).catch(() => null) : null]);
  const next = episodes.find((e) => e.n === lobby.episode.n + 1)?.n ?? null;
  return <LobbyIn first={lobby} cast={cast} me={me} next={next} form={form} />;
}
