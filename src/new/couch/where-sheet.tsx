"use client";

import { useShow, whereTarget } from "../show/use-show";
import { useMe } from "../session";
import { Sheet } from "../ui/sheet";
import { openWatching } from "../watching/sheets";
import { WhereEveryone } from "../watching/where-you-are";
import { closeCouchSheet, openCouchSheet } from "./couch-sheets";

// Where everyone is on a show (watching/where-you-are.tsx), by the couch's own door to it: Tonight's faces open it, and a person's sheet goes back to it.
// From the space read, as the guard lets it out (guard.ts visibleFollows): whoever plays here without their place shown is said at the foot, never where
// they are.

type OpenReveal = (n: number, o?: { through?: number }) => void;

export function WhereSheet({ couchId, seasonId, openReveal, onOpenChange }: { couchId: string | null; seasonId: string | null; openReveal?: OpenReveal; onOpenChange: (o: boolean) => void }) {
  const open = !!couchId && !!seasonId;
  return open ? <Open key={`${couchId}:${seasonId}`} couchId={couchId} seasonId={seasonId} openReveal={openReveal} onOpenChange={onOpenChange} /> : null;
}

function Open({ couchId, seasonId, openReveal, onOpenChange }: { couchId: string; seasonId: string; openReveal?: OpenReveal; onOpenChange: (o: boolean) => void }) {
  const me = useMe();
  const show = useShow(seasonId);
  const t = whereTarget(show, me.id);
  if (!t || !show.people) {
    const failed = show.error && !show.people;
    return (
      <Sheet open onOpenChange={onOpenChange} title="Where everyone is">
        {failed ? (
          // Tapped while the show's read is still on its way (or it failed): say so, never an empty sheet.
          <p data-where-sheet="error" className="type-row py-4 font-normal text-muted-foreground">
            Couldn&rsquo;t load this. Close it and try again.
          </p>
        ) : (
          <div data-where-sheet="loading" aria-busy className="h-60 animate-pulse rounded-[4px] bg-secondary" />
        )}
      </Sheet>
    );
  }
  return (
    <WhereEveryone
      t={{ ...t, couchId, openReveal }}
      onOpenChange={onOpenChange}
      onPerson={(userId) => openCouchSheet({ kind: "person", couchId, userId, back: { kind: "where", couchId, seasonId } })}
      onAdd={() => (closeCouchSheet(), openWatching({ kind: "where", target: { ...t, openReveal } }))}
    />
  );
}
