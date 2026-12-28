import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { matchLine } from "@/lib/lobbies";
import { HttpError } from "@/lib/server/db";
import { lobbyMe } from "@/lib/server/lobby-me";
import { examplesOn, matchPage } from "@/lib/server/lobby-pages";
import { MatchLobbies } from "@/new/lobbies/match";

// A game's lobbies (docs/PLAN-lobbies.md), open to anybody. Its live one is a room of the party's (/play#join-<event>).
type Props = PageProps<"/lobbies/game/[sport]/[code]/[event]">;
const read = async (params: Props["params"]) => {
  const { sport, code, event } = await params;
  return matchPage(`${sport}/${code}`, event).catch((e) => (e instanceof HttpError && e.status === 404 ? null : Promise.reject(e)));
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await read(params);
  return page ? { title: `${matchLine(page.match)}: play along`, description: "Call what happens next with whoever’s watching. No account needed." } : {};
}

export default async function MatchLobbiesPage({ params, searchParams }: Props) {
  const [first, me, q] = await Promise.all([read(params), lobbyMe(), searchParams]);
  if (!first) notFound();
  return <MatchLobbies first={first} me={me} friends={q.with === "friends"} examples={examplesOn()} />;
}
