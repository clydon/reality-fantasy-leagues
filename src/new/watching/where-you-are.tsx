"use client";

// Where you are on a season among everybody else (docs/design-round/looks-show.md, 4): the ladder, and under it what moving does before it's saved.
// Both of a show's sheets are this: Where you are (sheets.tsx) and Where everyone is (couch/where-sheet.tsx). Moving on shows you things and moving
// back hides them again, so the foot says which, and the one button says where you'll be. On a season you play, moving on is its reveal, and there's
// no going back.
import { useState } from "react";
import { epName } from "@/lib/game/show-words";
import { useAiredEpisodes } from "../data";
import { useMe } from "../session";
import { Btn } from "../ui/parts";
import { whereCap } from "../way-in";
import { Ladder, type At } from "./ladder";
import type { WhereTarget } from "./sheets";
import { runName, whereChange } from "./where-words";
import type { WhereSeason } from "./where";

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export function WhereYouAre({ t, people = [], onPerson, onSave, onReveal }: { t: WhereTarget; people?: At[]; onPerson?: (userId: string) => void; /** Resolves once it's saved, or not. */ onSave: (seen: number) => Promise<unknown>; /** Plays the results from the next episode of yours through `to`. */ onReveal: (from: number, to: number) => void }) {
  const me = useMe();
  const s: WhereSeason = t;
  const start = Math.min(t.seen, whereCap(s.aired));
  const [seen, setSeen] = useState(start);
  const read = useAiredEpisodes(!s.episodes && isUuid(s.seasonId) && s.aired !== 0 ? s.seasonId : null);
  const word = { episode: s.episodeWord ?? "Episode", ep: s.epWord ?? "Ep", names: s.names };
  const one = (n: number) => epName(word, n, "long");
  const words = { one, many: `${word.episode}s`, named: !!s.names, plays: t.plays };
  // As far as a tap may go: on a season you play, the last episode whose results are in.
  const last = t.plays ? (s.reveal != null ? (s.revealTo ?? s.reveal) : start) : whereCap(s.aired);
  const moved = seen !== start;
  const adding = !t.following && !t.plays;
  const behind = last - start;
  return (
    <div data-where-ask data-where-plays={t.plays || undefined} data-where-ledger>
      <Ladder s={{ ...s, reveal: s.reveal ?? null }} seen={seen} named={start} open={adding} episodes={s.episodes ?? read.data?.episodes} people={people} you={t.following || t.plays || moved ? { id: me.id, name: me.name } : null} fixed={t.plays} upTo={last} onChange={setSeen} onPerson={onPerson} />
      {moved || adding ? (
        <div data-where-foot className="pt-3">
          <p data-where-change aria-live="polite" className="type-row font-normal text-foreground/90">
            {moved ? whereChange(start, seen, words) : "Tap the last one you’ve seen."}
          </p>
          <div className="mt-3 flex gap-2">
            {moved && (
              <Btn className="flex-none" data-where-back onClick={() => setSeen(start)}>
                Cancel
              </Btn>
            )}
            {t.plays ? (
              <Btn tone="ink" className="min-w-0 flex-1" data-where-reveal={seen} onClick={() => onReveal(start + 1, seen)}>
                {`I’ve seen ${runName(start + 1, seen, words)}`}
              </Btn>
            ) : (
              <Btn tone="must" className="min-w-0 flex-1" data-where-save action={() => onSave(seen)} busyLabel="Saving…">
                {adding ? "Add to my shows" : seen ? `I’m on ${one(seen)}` : "I haven’t started"}
              </Btn>
            )}
          </div>
        </div>
      ) : (
        <>
          {behind > 0 && (
            <Btn wide className="mt-3" data-where-up-to-date onClick={() => setSeen(last)}>
              {behind === 1 ? `I’ve seen ${one(last)}` : t.plays && last < (s.aired ?? 0) ? `I’ve seen up to ${one(last)}` : "I’ve seen them all"}
            </Btn>
          )}
          {/* A tap on any row moves you, which nothing on a row says. (On a season you play, only its results do.) */}
          {!t.plays && (
            <p data-where-hint className="type-small pt-3 text-muted-foreground">
              Somewhere else? Tap the last one you&rsquo;ve seen.
            </p>
          )}
        </>
      )}
    </div>
  );
}
