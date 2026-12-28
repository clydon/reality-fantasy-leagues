import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { faceSeed } from "@/lib/faces";
import { colourOf } from "@/lib/people";
import type { LobbyMe } from "@/new/lobbies/parts";
import { isGuest } from "./guests";
import { readOwnFace } from "./own-face";
import { personName } from "./person-name";

/** Whoever's looking at a lobby's page, as they see themself: null for a stranger. (These pages are open to anybody: src/app/(new)/lobbies.) */
export async function lobbyMe(): Promise<LobbyMe | null> {
  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!session) return null;
  const { id, name, username } = session.user as typeof session.user & { username?: string | null };
  const own = await readOwnFace(id).catch(() => null);
  return { id, name: personName({ name, username }), face: faceSeed(id, own?.face), colour: colourOf(id, own?.colour), picture: own?.picture ?? null, guest: await isGuest(id) };
}
