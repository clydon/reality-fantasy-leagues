import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { atDoor } from "@/lib/server/letters";
import { whence } from "@/lib/server/letters-gate";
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
  const at = await atDoor(letters, session?.user.id ?? null, whence(h));
  if (!("found" in at)) return <LettersShut why={at} />;
  const { found } = at;
  if (found.you) return <StraightIn found={found} />;
  if (found.door !== "open") return <LettersShut why={{ why: found.door }} by={found.by} />;
  return <LettersDoor found={found} me={session ? { id: session.user.id, name: session.user.name } : null} />;
}
