import type { Couch } from "../data";
import type { CouchDoor } from "./here";

/**
 * The couch as who can come in (here.tsx): on, they can walk in, and see you're there; off, neither, for this one game or episode (just-me.ts). Null with nobody
 * else on it. `told`: they're told what you watch at all (Settings, Who sees what I watch); without it they can walk in, and only aren't told.
 */
export function couchDoor(o: { couch: Couch | null; /** You're on more than one, so it goes by its name. */ many: boolean; me: string; told: boolean; just: boolean; of: "game" | "episode"; turn: (on: boolean) => void }): CouchDoor | null {
  const who = (o.couch?.members ?? []).filter((m) => m.userId !== o.me).map((m) => ({ id: m.userId, name: m.name }));
  if (!who.length) return null;
  return { name: o.many ? o.couch!.name : "The couch", who, on: !o.just, line: o.just ? `Can’t see you this ${o.of}` : o.told ? "Can walk in" : "Can walk in, isn’t told", turn: o.turn };
}
