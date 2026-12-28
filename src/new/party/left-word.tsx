"use client";

import { useEffect } from "react";
import { sayFills } from "@/lib/apart";
import { asHere, sendWaiting, writeHere } from "@/lib/party";
import { useMe } from "../session";

// What the app leaves on the phone for the party (src/lib/party.ts; docs/PLAN-guests.md, "A night kept"): who's signed in, as it opens, so /play has their name
// and face without asking anybody; and any night of theirs that's still on the phone, sent. An admin acting as somebody leaves what was there: the phone's
// their own, and so are its nights. And whether what they do there may fill a seat another night, where Settings says not.

/** Mounted by the signed-in layout. */
export function PartyWord() {
  const me = useMe();
  const { id, name, impersonating } = me;
  const [face, colour, fills] = [me.face?.face ?? null, me.face?.colour ?? null, me.face?.fills];
  useEffect(() => {
    if (impersonating) return;
    writeHere(asHere({ id, name, face, colour }));
    void sendWaiting(id);
  }, [id, name, face, colour, impersonating]);
  useEffect(() => {
    if (!impersonating) sayFills(fills);
  }, [id, fills, impersonating]);
  return null;
}
/** Nobody is, said by the way in: a session that ran out took no word away with it. */
export function NobodyHere() {
  useEffect(() => writeHere(null), []);
  return null;
}
