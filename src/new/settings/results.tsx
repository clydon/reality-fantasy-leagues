"use client";

import { useState } from "react";
import { useSetRecording, useSportsRecordings, type Profile, type profileApi } from "../data";
import { toast } from "../ui/toast";
import { Ask, ChoiceRow, Group, Panel } from "./controls";

// Spoilers on Your settings (piece 5, docs/design-round/settings-intent.md; settings Round 1's C1 before it): the word people bring
// for "when results show". Episode results and, with sports, Sports scores, each two choices side by side, After you've watched
// preset. The ways to see sooner ask first, in place, since Undo can't unsee a result (Live asks too now: a live score can't be
// unseen either). "Straight away" means every show, ones you only follow included (guard.ts progressFrom), and for sports every game,
// live or finished, seen or not (the user, 2026-12-20: "yes, show finished games too when holding is off"); a game's own-pace seat
// always goes by your reveals, said in the ask, the one moment it matters. Under Sports scores, the games you're holding (watching
// as if live), each with I've watched it: two, then the rest a tap away (the shield holds a whole NFL week: PFD R15).
// A show's "new episodes" setting lives on that show (Your shows says it).

type Save = (body: Parameters<typeof profileApi.save>[0], said: string, undo?: Parameters<typeof profileApi.save>[0]) => Promise<void>;
type When = "wait" | "now";

export function SpoilersGroup({ p, save, sports }: { p: Profile | undefined; save: Save; sports: boolean }) {
  const hide = p?.hideScores ?? true;
  const held = p?.hideSportsScores ?? true;
  const [asking, setAsking] = useState<"shows" | "sports" | null>(null);
  return (
    <Group id="results" title="Spoilers">
      <Panel data="settings-results">
        <ChoiceRow<When>
          data="episode-results"
          title="Episode results"
          label="Episode results"
          options={[
            { id: "wait", title: "After you've watched" },
            { id: "now", title: "Straight away" },
          ]}
          value={hide ? "wait" : "now"}
          attrs={(id) => ({ "data-choice": id === "wait" ? "hide-on" : "hide-off" })}
          disabled={!p}
          onPick={(id) => {
            if (id === "now") return setAsking("shows");
            setAsking(null);
            void save({ hideScores: true }, "Results wait until you've watched", { hideScores: false });
          }}
        />
        {asking === "shows" && hide && (
          <Ask
            data="hide-warn"
            title="Show results before you've watched?"
            line="Each episode's results show as soon as they're known."
            keep="Keep them hidden"
            go="Show them"
            onKeep={() => setAsking(null)}
            onGo={() => {
              setAsking(null);
              void save({ hideScores: false }, "Results show straight away", { hideScores: true });
            }}
          />
        )}
        {sports && (
          <ChoiceRow<When>
            data="sports-scores"
            title="Sports scores"
            label="Sports scores"
            options={[
              { id: "wait", title: "After you've watched" },
              { id: "now", title: "Straight away" },
            ]}
            value={held ? "wait" : "now"}
            attrs={(id) => ({ "data-choice": id === "wait" ? "sports-wait" : "sports-live" })}
            disabled={!p}
            onPick={(id) => {
              if (id === "now") return setAsking("sports");
              setAsking(null);
              void save({ hideSportsScores: true }, "Sports scores wait until you've watched", { hideSportsScores: false });
            }}
          />
        )}
        {sports && asking === "sports" && held && (
          <Ask
            data="sports-warn"
            title="Show sports scores straight away?"
            line="Live games and finished ones you haven't seen, on every phone of yours."
            keep="Keep them hidden"
            go="Show them"
            onKeep={() => setAsking(null)}
            onGo={() => {
              setAsking(null);
              void save({ hideSportsScores: false }, "Sports scores show straight away", { hideSportsScores: true });
            }}
          />
        )}
        {sports && <Held />}
      </Panel>
    </Group>
  );
}

const SHOWN = 2;

/** The sports games you're holding (watching as if live): each with I've watched it, as the hub's card has it. */
function Held() {
  const list = useSportsRecordings().data?.recordings ?? [];
  const set = useSetRecording();
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, SHOWN);
  return (
    <div data-settings-recordings>
      {shown.map((r) => (
        <div key={r.game} data-recording={r.game} className="flex min-h-[56px] items-center gap-3 border-t border-border py-1.5 pl-4">
          <span className="min-w-0 flex-1">
            <b className="block truncate text-body-small font-semibold">{r.name ?? "A game you're holding"}</b>
            {r.startsAt && (
              <small className="block text-detail text-muted-foreground">
                Started {new Date(r.startsAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}
              </small>
            )}
          </span>
          <button
            type="button"
            data-recording-done
            onClick={async () => {
              try {
                await set(r.game, r.league, false);
                toast(`${r.name ?? "That game"}: its score shows now`, { undo: () => void set(r.game, r.league, true) });
              } catch (e) {
                toast.quiet((e as Error).message);
              }
            }}
            className="nd-press h-11 flex-none rounded-[3px] bg-secondary px-3 text-body-small font-semibold outline-1 -outline-offset-1 outline-edge"
          >
            I&rsquo;ve watched it
          </button>
        </div>
      ))}
      {list.length > SHOWN && !all && (
        <button type="button" data-recordings-more onClick={() => setAll(true)} className="nd-press flex min-h-11 w-full items-center border-t border-border pl-4 text-left text-body-small font-semibold text-muted-foreground">
          {list.length - SHOWN} more held
        </button>
      )}
    </div>
  );
}
