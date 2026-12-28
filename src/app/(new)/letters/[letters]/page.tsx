import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isLobbys, tidyLetters } from "@/lib/letters";
import { lobbyPaths } from "@/lib/lobbies";
import { HttpError } from "@/lib/server/db";
import { atDoor } from "@/lib/server/letters";
import { whence } from "@/lib/server/letters-gate";
import { lobbyMe } from "@/lib/server/lobby-me";
import { castOf } from "@/lib/server/lobby-pages";
import { atLobby } from "@/lib/server/show-lobbies";
import { FriendsDoor, TakenOut } from "@/new/lobbies/own";
import { LettersDoor, LettersShut, StraightIn } from "@/new/welcome/letters-door";

// Pasted, it says what it's for and nothing more: whose it is and which game are the page's to say.
export const metadata: Metadata = { title: "Watch it with me", description: "Say who wins, and you’re in. No app, no password.", robots: { index: false, follow: false } };

// Four letters at the top of the site (gameyourshow.com/AKRM, next.config.ts): a couch's own watch along (server/letters.ts), whose always begin with one that a
// party's never have. A party's four never get this far (scripts/server/Caddyfile), so four that are neither are a slip, and are told so with a box to try again.
export default async function LettersPage({ params }: PageProps<"/letters/[letters]">) {
  const { letters } = await params;
  if (!/^[A-Za-z0-9]{4}$/.test(letters)) notFound();
  const h = await headers();
  const session = await auth.api.getSession({ headers: h }).catch(() => null);
  // A private lobby's (docs/PLAN-lobbies.md): a game on a show's episode, whoever's it is and in.
  if (isLobbys(tidyLetters(letters))) {
    const found = await atLobby(letters, whence(h), session?.user.id ?? null).catch((e) => (e instanceof HttpError && (e.status === 403 || e.status === 404 || e.status === 429) ? e : Promise.reject(e)));
    if (found instanceof HttpError && found.status === 403) return <TakenOut />;
    if (found instanceof HttpError) return <LettersShut why={found.status === 429 ? { why: "wait", wait: Number(found.more?.wait) || 60_000 } : { why: "none" }} />;
    if (found.yours) redirect(lobbyPaths.mine(found.yours));
    const [cast, me] = await Promise.all([castOf(found.season.id), lobbyMe()]);
    return <FriendsDoor found={found} cast={cast} me={me} />;
  }
  const at = await atDoor(letters, session?.user.id ?? null, whence(h));
  if (!("found" in at)) return <LettersShut why={at} />;
  const { found } = at;
  if (found.you) return <StraightIn found={found} />;
  if (found.door !== "open") return <LettersShut why={{ why: found.door }} by={found.by} />;
  return <LettersDoor found={found} me={session ? { id: session.user.id, name: session.user.name } : null} />;
}
