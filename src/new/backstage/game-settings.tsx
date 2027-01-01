"use client";

import { epTitle, isOneNight } from "@/lib/game/show-words";
import { useState } from "react";
import { backstage, gamesApi, type GameSettings } from "../data";
import { lockTime } from "../clock";
import type { ShowData } from "../screens/show-space";
import { RowBox, Rows, UnderRows, ValueRow } from "../settings/rows";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";
import { useAfter } from "./settings";

// Games you run: every game somebody runs on a show, a row each with what it's waiting on; a tap opens its settings (../manage/settings-page.tsx).

const oneEpisode = (g: GameSettings) => g.span.from !== null && g.span.to !== null && g.span.from === g.span.to;

/** What a game's next waiting on, who still has to, and when: the episode's own moves, else that it's in, or how far it runs. (Who hasn't picked somebody new
 *  isn't asked about: the pick's made for them.) */
function waitsOn(g: GameSettings, word: string): { value: string; what?: string } {
  if (g.span.over) return { value: "Over" };
  if (g.span.from === null) return { value: `Starts with ${g.span.phase ?? "a later stage"}` };
  const airs = g.lock && !g.lock.closed && g.lock.airsAt ? g.lock.airsAt : null;
  if (g.lock?.closed) return { value: `${epTitle({ episode: word, ep: word }, g.lock.episode, "short")} is in` };
  // Whoever runs it is asked on their own pages, so it's the others: "The other 3 still to pick", "2 of the other 3 still to set a lineup".
  const n = g.missing?.n ?? 0;
  const who = g.missing && (n >= g.missing.of ? (n === 1 ? "The other one" : `The other ${n}`) : `${n} of the other ${g.missing.of}`);
  if (airs) return { value: `by ${lockTime(Date.parse(airs))}`, what: n ? `${who} still to ${g.missing!.kind === "lineup" ? "set a lineup" : "pick"}` : `${g.lock!.what === "picks" ? "Picks" : "Lineups"} due` };
  return { value: g.lock ? "Open" : g.toDraft ? "Not drafted yet" : "Nothing due" };
}

// ---------- the list ----------

function ListRow({ g, word, onOpen }: { g: GameSettings; word: string; onOpen: (id: string) => void }) {
  const waits = waitsOn(g, word);
  return (
    <RowBox data-settings-row={g.leagueId}>
      <ValueRow data={`game-${g.leagueId}`} title={g.name} line={waits.what} value={waits.value} onClick={() => onOpen(g.leagueId)} />
    </RowBox>
  );
}

/** Games you run: the ones running, a row each (what needs you is over the list, said once); a night's games by episode and the finished ones shut, each
 *  with how many are in it. */
export function SettingsList({ seasonId, couchId, games, show, needs, onOpen }: { seasonId: string; couchId: string; games: GameSettings[]; show: ShowData; /** The games something's waiting on you in. */ needs: Set<string>; onOpen: (id: string) => void }) {
  const E = show.words.episode;
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const after = useAfter();
  // (An award show is one night: every game on it is, so none of them is shut away under which.)
  const one = isOneNight(show.words);
  const running = games.filter((g) => !g.span.over && (one || !oneEpisode(g)));
  const nights = games.filter((g) => !g.span.over && !one && oneEpisode(g));
  // Finished: newest first (by where each ended).
  const done = games.filter((g) => g.span.over).sort((a, b) => (b.span.to ?? Infinity) - (a.span.to ?? Infinity) || a.name.localeCompare(b.name));
  // The finished ones put away at once, one Undo for them all (the user's call on Round 4's story).
  const toArchive = done.filter((g) => g.commissioner);
  const archiveAll = async () => {
    const r = await gamesApi.archiveAll(seasonId, couchId, toArchive.map((g) => g.leagueId));
    await after();
    toast(`Put away ${r.archived} finished ${r.archived === 1 ? "game" : "games"}. They stay in Who’s won`, {
      undo: async () => {
        try {
          await backstage.undo(seasonId, couchId, r.batch);
          await after();
          toast("Undone");
        } catch (e) {
          toast.quiet((e as Error).message);
        }
      },
    });
  };
  const eps = [...new Set(nights.map((g) => g.span.from as number))].sort((a, b) => a - b);
  const fold = (key: string, title: string, list: GameSettings[]) => {
    const on = opened.has(key);
    return (
      <RowBox key={key} data-settings-fold={key}>
        <ValueRow data={`fold-${key}`} title={title} value={`${list.length} ${list.length === 1 ? "game" : "games"}`} due={!on && list.some((g) => needs.has(g.leagueId))} unfolds={on} onClick={() => setOpened(new Set(on ? [...opened].filter((k) => k !== key) : [...opened, key]))} />
        {on && (
          <UnderRows>
            {list.map((g) => (
              <ListRow key={g.leagueId} g={g} word={one ? E : show.words.ep} onOpen={onOpen} />
            ))}
            {key === "done" && toArchive.length > 1 && (
              <div className="p-3.5">
                <Btn wide small data-archive-all action={archiveAll}>
                  Put all {toArchive.length} away
                </Btn>
              </div>
            )}
          </UnderRows>
        )}
      </RowBox>
    );
  };
  return (
    <div data-settings-list className="flex flex-col gap-3.5">
      {running.length > 0 && (
        <Rows data="running">
          {running.map((g) => (
            <ListRow key={g.leagueId} g={g} word={one ? E : show.words.ep} onOpen={onOpen} />
          ))}
        </Rows>
      )}
      {eps.length > 0 && <Rows data="nights">{eps.map((n) => fold(`ep-${n}`, `${E} ${n} only`, nights.filter((g) => g.span.from === n)))}</Rows>}
      {done.length > 0 && <Rows data="done">{fold("done", "Finished", done)}</Rows>}
    </div>
  );
}
