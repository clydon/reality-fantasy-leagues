import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lobbyPaths, seasonLine } from "@/lib/lobbies";
import { isUuid } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { lobbyMe } from "@/lib/server/lobby-me";
import { castOf } from "@/lib/server/lobby-pages";
import { lobbyPage } from "@/lib/server/show-lobbies";
import { ShowLobbies } from "@/new/lobbies/show";

// A show's lobbies (docs/PLAN-lobbies.md), open to anybody. ?episode=<n>: one of its episodes, else the one it opens on; ?with=friends: they came to make one of their own.
const read = async (id: string, episode: unknown, me: string | null = null) => (isUuid(id) ? lobbyPage(id, Number(episode) || null, me) : Promise.reject(new HttpError(404, "Show not found"))).catch((e) => (e instanceof HttpError && e.status === 404 ? null : Promise.reject(e)));

export async function generateMetadata({ params, searchParams }: PageProps<"/lobbies/show/[seasonId]">): Promise<Metadata> {
  const page = await read((await params).seasonId, (await searchParams).episode);
  return page ? { title: `${seasonLine(page.season)}: play along`, description: "Watch along, or play a game on it with whoever’s there. No account, no spoilers.", alternates: { canonical: `https://www.gameyourshow.com${lobbyPaths.show(page.season.id)}` } } : {};
}

export default async function ShowLobbiesPage({ params, searchParams }: PageProps<"/lobbies/show/[seasonId]">) {
  const [{ seasonId }, q] = await Promise.all([params, searchParams]);
  const me = await lobbyMe();
  const first = await read(seasonId, q.episode, me?.id ?? null);
  if (!first) notFound();
  return <ShowLobbies first={first} cast={await castOf(seasonId)} me={me} friends={q.with === "friends"} />;
}
