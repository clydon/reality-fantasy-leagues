import type { Couch } from "../data";

/** Your friends, as who can join you: a switch and a word on what it does. */
export type CouchDoor = { name: string; who: { id: string; name: string }[]; on: boolean; line: string; turn: (on: boolean) => void };

/**
 * Your friends, as who can join you (watch/with-you.tsx): on, they can, and see you're there; off, neither: you're watching alone, for this one game or episode (just-me.ts) or
 * because the show's kept from them (`kept`). Null with nobody else on the couch. `told`: they're told what you watch at all (Settings, Who sees what I watch);
 * without it they can join you, and only aren't told.
 */
export function couchDoor(o: { couch: Couch | null; /** You're on more than one, so it goes by its name. */ many: boolean; me: string; told: boolean; just: boolean; kept?: boolean; turn: (on: boolean) => void }): CouchDoor | null {
  const who = (o.couch?.members ?? []).filter((m) => m.userId !== o.me).map((m) => ({ id: m.userId, name: m.name }));
  if (!who.length) return null;
  return { name: o.many ? o.couch!.name : "The couch", who, on: !o.just && !o.kept, line: o.just || o.kept ? ALONE : o.told ? JOIN : `${JOIN}, but aren’t told`, turn: o.turn };
}

/** Both states, in the words they have everywhere. */
export const JOIN = "Friends can join you";
export const ALONE = "Watching alone";
