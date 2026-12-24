"use client";

import { epName } from "@/lib/game/show-words";
import { useOnNow } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { useShow, whereTarget } from "../screens/show-space";
import { useMe } from "../session";
import { Sheet } from "../ui/sheet";
import type { At } from "../watching/ladder";
import { useSaveWhere } from "../watching/where-save";
import { outWords } from "../watching/where-words";
import { WhereYouAre } from "../watching/where-you-are";
import { closeCouchSheet, openCouchSheet } from "./couch-sheets";
import { marksOf, namesLine, seasonLabel } from "./where";

// Where everyone is on a show (the user's pick B of the 2026-11-01 mocks; one look with Where you are since the looks pass,
// docs/design-round/looks-show.md, 4): the season's episodes with everybody's face on the one they're up to (watching/ladder.tsx). Tonight's line
// about the couch opens it. The faces on a row open who they are, each with what they're watching now or the games they play here, and the way to
// that person's own sheet (person-sheet.tsx), with a way back here. Your own face moves as it does there. From the space read, as the guard lets it
// out (guard.ts visibleFollows): whoever plays here without their place shown is said at the foot, never where they are.

type OpenReveal = (n: number, o?: { through?: number }) => void;

export function WhereSheet({ couchId, seasonId, openReveal, onOpenChange }: { couchId: string | null; seasonId: string | null; openReveal?: OpenReveal; onOpenChange: (o: boolean) => void }) {
  const open = !!couchId && !!seasonId;
  return open ? <Open key={`${couchId}:${seasonId}`} couchId={couchId} seasonId={seasonId} openReveal={openReveal} onOpenChange={onOpenChange} /> : null;
}

function Open({ couchId, seasonId, openReveal, onOpenChange }: { couchId: string; seasonId: string; openReveal?: OpenReveal; onOpenChange: (o: boolean) => void }) {
  const me = useMe();
  const nav = useNav();
  const save = useSaveWhere();
  const show = useShow(seasonId);
  const { data: on } = useOnNow(couchId);
  const t = whereTarget(show, me.id);
  const quiet = marksOf(show.people ?? null, null).quiet.filter((p) => p.userId !== me.id);
  const line = (p: At): At => {
    const now = on?.now.find((x) => x.userId === p.userId && x.seasonId === seasonId);
    return now ? { ...p, line: `Watching ${epName(show.words, now.episode)} now`, now: true } : p;
  };
  const failed = show.error && !show.people;
  return (
    <Sheet open onOpenChange={onOpenChange} title="Where everyone is" subtitle={show.header && t ? [seasonLabel({ show: show.header.show, seasonNumber: show.header.seasonNumber }), outWords(t)].filter(Boolean).join(" · ") : undefined}>
      {failed ? (
        // Tapped while the show's read is still on its way (or it failed): say so, never an empty sheet.
        <p data-where-sheet="error" className="type-row py-4 font-normal text-muted-foreground">
          Couldn&rsquo;t load this. Close it and try again.
        </p>
      ) : !t || !show.people ? (
        <div data-where-sheet="loading" aria-busy className="h-60 animate-pulse rounded-[4px] bg-secondary" />
      ) : (
        <div data-where-sheet>
          <WhereYouAre
            t={t}
            people={(t.people ?? []).map(line)}
            onPerson={(userId) => openCouchSheet({ kind: "person", couchId, userId, back: { kind: "where", couchId, seasonId } })}
            onReveal={(from, to) => {
              closeCouchSheet();
              if (openReveal) openReveal(from, { through: to });
              else nav.push(paths.reveal(seasonId, from, true));
            }}
            onSave={async (seen) => (await save(t, seen)) && closeCouchSheet()}
          />
          {quiet.length > 0 && (
            <p data-where-group="quiet" className="type-small mt-3 text-muted-foreground">
              {namesLine(quiet.map((p) => p.name.split(" ")[0]))} {quiet.length === 1 ? "plays" : "play"} here too, without saying where they are.
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
