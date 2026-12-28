import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isGameCode } from "@/lib/server/game-invites";
import { wayIn } from "@/lib/server/way-in";
import { JoinScreen } from "@/new/screens/you";
import { Whereabouts } from "@/new/whereabouts";

/** Whether the code's a game's own (docs/PLAN-ways-in.md), asked once for the link's words and its page. */
const justAGame = cache((code: string) => isGameCode(code));

// What a link says where it's pasted: a link to a game is a game; never a name, a face or anything that's happened.
export async function generateMetadata({ params, searchParams }: PageProps<"/join/[code]">): Promise<Metadata> {
  const [{ code }, { game }] = await Promise.all([params, searchParams]);
  // An invitation is whoever's it was sent to, working or not: never in anybody's search results.
  const robots = { index: false, follow: false };
  return game || (await justAGame(code)) ? { title: "Play a game with me", description: "One tap to join, and nothing gets spoiled.", robots } : { title: "Join a couch", robots };
}

// An invite to a couch (step 9), or to one game by its own link. Open signed out too: the couch or the game first, then an account (part 2). ?welcome=1:
// back from Google or an emailed link, carrying on to where you are.
export default async function JoinPage({ params, searchParams }: PageProps<"/join/[code]">) {
  const { code } = await params;
  if (!/^[A-Za-z0-9]{4,12}$/.test(code)) notFound();
  const { welcome, game } = await searchParams;
  const [way, just] = await Promise.all([wayIn(), justAGame(code)]);
  return (
    <>
      <Whereabouts id={way.me?.id ?? null} rooms={way.rooms} />
      <JoinScreen code={code} way={way} welcome={welcome === "1"} game={typeof game === "string" ? game : null} just={just} />
    </>
  );
}
