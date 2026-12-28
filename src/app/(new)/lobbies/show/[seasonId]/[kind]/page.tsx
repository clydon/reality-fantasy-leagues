import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lobbyPaths, nameSaid, seasonLine } from "@/lib/lobbies";
import { isUuid } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { lobbyMe } from "@/lib/server/lobby-me";
import { scoringOf } from "@/lib/server/lobby-form";
import { castOf } from "@/lib/server/lobby-pages";
import { lobbyPage } from "@/lib/server/show-lobbies";
import { LobbyDoor } from "@/new/lobbies/door";

// One of an episode's lobbies, before you're in it (docs/PLAN-lobbies.md), open to anybody. ?with=friends: one of your own.
const read = async (id: string, episode: unknown, me: string | null = null) => (isUuid(id) ? lobbyPage(id, Number(episode) || null, me) : Promise.reject(new HttpError(404, "Show not found"))).catch((e) => (e instanceof HttpError && e.status === 404 ? null : Promise.reject(e)));

export async function generateMetadata({ params, searchParams }: PageProps<"/lobbies/show/[seasonId]/[kind]">): Promise<Metadata> {
  const { seasonId, kind } = await params;
  const page = await read(seasonId, (await searchParams).episode);
  const t = page?.lobbies.find((x) => x.kind === kind);
  return page && t ? { title: `${nameSaid(t)}, ${seasonLine(page.season)}`, description: "One tap and you’re in. No account, no spoilers.", alternates: { canonical: `https://www.gameyourshow.com${lobbyPaths.door(page.season.id, t.kind)}` } } : {};
}

export default async function LobbyDoorPage({ params, searchParams }: PageProps<"/lobbies/show/[seasonId]/[kind]">) {
  const [{ seasonId, kind }, q] = await Promise.all([params, searchParams]);
  const me = await lobbyMe();
  const first = await read(seasonId, q.episode, me?.id ?? null);
  if (!first?.lobbies.some((t) => t.kind === kind && t.kind !== "own")) notFound();
  return <LobbyDoor first={first} kind={kind} cast={await castOf(seasonId)} scoring={kind === "few" ? await scoringOf(seasonId, first.episode.n).catch(() => null) : null} me={me} friends={q.with === "friends"} />;
}
