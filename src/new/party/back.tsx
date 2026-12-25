"use client";

import { useEffect } from "react";
import { readNight, sendNight } from "@/lib/party";
import { useMe } from "../session";
import { PartyWord } from "./left-word";

/** How long after "I have an account" was tapped signing in is still for that. */
const ASKED_MS = 30 * 60_000;

/** Signed in for a night's sake: it's theirs now, since they said so with a tap and just then, and they're back on its page. Whatever went wrong, that page says
 *  so and has the way to try again. */
export function BackToIt({ room }: { room: string | null }) {
  const { id, impersonating } = useMe();
  useEffect(() => {
    // (Its address is the party's: a whole page, never one of ours.)
    const go = () => window.location.replace(room ? `/${room}` : "/parties");
    const x = room && !impersonating ? readNight(room) : null;
    if (!x || (x.for && x.for !== id)) return go();
    if (!x.for && Date.now() - (x.asked ?? 0) > ASKED_MS) return go();
    void sendNight(room!, x.for ? undefined : {}).then(go, go);
  }, [room, id, impersonating]);
  return (
    <p role="status" className="type-body px-4 pt-24 text-center text-muted-foreground">
      <PartyWord />
      Back to your party
    </p>
  );
}
