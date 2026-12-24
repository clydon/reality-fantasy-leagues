"use client";

import { useEffect, useState } from "react";
import { CircleQuestionMark, Flag, ListChecks, PencilLine, Users } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import { backstage, useAfterResults, type Backstage, type Correction, type PreviewLine } from "../data";
import { NoteLook } from "../hub/note-look";
import { Choice, Choices } from "../manage/choice";
import { FactRow, RowBox, Rows, RowsHead, Under, UnderRows, ValueRow } from "../settings/rows";
import { GuardSheet } from "../ui/guards";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";

// Backstage › Results' part of results from everyone (docs/PLAN-new-design.md step 6b; the mock's community.js
// bsResults): who can fill in the full scores and how each recent episode's stand ("filled in by riley · 2 sources
// agree"), the corrections the shared check made to your games (Keep our old result: a house ruling, previewed first, tier
// 2; Drop the ruling), and the flags sent from this couch.

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;
// "Brady · Found an idol"; a fact about no one ("Nobody went home", step 6c) is its label alone.
const what = (name: string, label: string) => (name ? `${called(name)} · ${label}` : label);

/** "Removed: Brady · Found an idol", "Added: Devin · Found an idol", "Changed: Mike · Voted Out → Quit". */
export function correctionTitle(c: Pick<Correction, "name" | "label" | "change" | "to">): string {
  if (c.change === "removed") return `Removed: ${what(c.name, c.label)}`;
  if (c.change === "added") return `Added: ${what(c.name, c.label)}`;
  return `Changed: ${what(c.name, c.label)} → ${c.to?.split(" · ").pop() ?? ""}`;
}

type Fold = { open: boolean; onToggle: () => void };

/** Who can put them in, shut to its answer. */
export function WhoFills({ seasonId, couchId, data, open, onToggle }: { seasonId: string; couchId: string; data: Backstage } & Fold) {
  const refresh = useAfterResults();
  const set = async (anyone: boolean) => {
    if (anyone === data.fill.anyone) return;
    try {
      await backstage.setFill(seasonId, couchId, anyone);
      await refresh();
      toast(anyone ? "Anyone on the couch can fill in results" : "Only people who run games fill in results", {
        undo: async () => {
          await backstage.setFill(seasonId, couchId, !anyone);
          await refresh();
        },
      });
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  return (
    <RowBox data-fill-state="" data-who-fills={data.fill.anyone ? "anyone" : "runners"}>
      <ValueRow data="who-fills" icon={Users} title="Who can put them in" value={data.fill.anyone ? "Anyone here" : "Who runs a game"} unfolds={open} onClick={onToggle} />
      {open && (
        <Under>
          <Choices label="Who can put them in">
            <Choice data="fill-anyone" dataset={{ "data-anyone": "true" }} title="Anyone on the couch" recommended line="Whoever’s up first. Once covers every game here." chosen={data.fill.anyone} onPick={() => void set(true)} />
            <Choice data="fill-runners" dataset={{ "data-anyone": "false" }} title="Only who runs a game" line="You, and anybody who helps you run one." chosen={!data.fill.anyone} onPick={() => void set(false)} />
          </Choices>
        </Under>
      )}
    </RowBox>
  );
}

/** Each recent episode, whose answer it was and how many agree: shut to how many there are. */
export function CameFrom({ data, open, onToggle }: { data: Backstage } & Fold) {
  const eps = data.fill.episodes.filter((e) => e.sources > 0);
  if (!eps.length) return null;
  return (
    <RowBox data-came-from={eps.length}>
      <ValueRow data="came-from" icon={ListChecks} title="Where they came from" value={`${eps.length} ${eps.length === 1 ? "episode" : "episodes"}`} unfolds={open} onClick={onToggle} />
      {open && (
        <UnderRows>
          {eps.map((e) => (
            <RowBox key={e.episode} data-filled={String(e.episode)}>
              <FactRow title={`Episode ${e.episode}`} line={e.here && e.by ? `From ${e.by}` : e.bot ? "From our bot" : "From another couch"} value={e.sources >= 2 ? `${e.sources} agree` : "1 so far"} />
            </RowBox>
          ))}
        </UnderRows>
      )}
    </RowBox>
  );
}

/**
 * An episode with results being settled (docs/PLAN-results-settle.md): answers disagree, or someone flagged one. Nothing for the
 * couch to do: our bot looks again while its tie-break is still to come (`tiebreakAt`), else the desk decides. Scores stay as
 * they are until then. No time on it: a time already passed would read wrong, and it's the bot's to keep.
 */
export function QuestionCard({ episode, count, tiebreakAt }: { episode: number; count: number; tiebreakAt?: string | null }) {
  const bot = !!tiebreakAt;
  const some = count === 1 ? "one thing" : `${count} things`;
  return (
    <RowBox data-question={String(episode)} data-settling={bot ? "bot" : "desk"}>
      <FactRow icon={CircleQuestionMark} title={bot ? `Our bot is checking ${some} again` : `${some.charAt(0).toUpperCase()}${some.slice(1)} still being checked`} line="The answers disagree. Points stay as they are till it’s settled" />
    </RowBox>
  );
}

/** What a correction did to each game: "Weekly Lineup: alex −4, jordan −4". */
function deltaLine(c: Correction): string {
  const parts = c.games.filter((g) => g.deltas.length).map((g) => `${g.name}: ${g.deltas.map((d) => `${d.name} ${signed(d.delta)}`).join(", ")}`);
  return parts.length ? `${parts.join(". ")}.` : "Nobody's points moved.";
}

/** What's been put right in your games since, each with Keep our old result or Drop the ruling. */
export function Corrections({ seasonId, couchId, corrections }: { seasonId: string; couchId: string; corrections: Correction[] }) {
  const [keeping, setKeeping] = useState<Correction | null>(null);
  const refresh = useAfterResults();
  if (!corrections.length) return null;
  const drop = async (c: Correction) => {
    await backstage.drop(seasonId, couchId, c.decisionId);
    await refresh();
    toast("Ruling dropped · the correction applies");
  };
  return (
    <section>
      <RowsHead>Put right since</RowsHead>
      <Rows data="corrections">
        {corrections.map((c) => (
          <div key={`${c.episode}-${c.decisionId}`} data-correction={c.decisionId} className="border-t border-border px-3.5 first:border-t-0">
            <NoteLook
              mark={
                <span className="grid size-8 place-items-center rounded-[5px] bg-secondary">
                  <PencilLine className="size-[18px]" aria-hidden />
                </span>
              }
              title={correctionTitle(c)}
              line={`Episode ${c.episode}. ${deltaLine(c)}`}
              under={
                c.ruling ? (
                  <>
                    <span data-ruling className="mt-2 block text-detail leading-snug">
                      <b>{c.ruling.by ? `${c.ruling.by} kept your old result.` : "You kept your old result."}</b> {c.change === "added" ? "It doesn’t count in your games." : "It still counts in your games."} Everybody sees that on Episode {c.episode}.
                    </span>
                    <Btn small data-drop-ruling className="mt-2.5" action={() => drop(c)}>
                      Drop the ruling
                    </Btn>
                  </>
                ) : c.keepable === false ? null : (
                  <Btn small data-keep-old className="mt-2.5" onClick={() => setKeeping(c)}>
                    {c.change === "added" ? "Don't count it in our games" : "Keep our old result"}
                  </Btn>
                )
              }
            />
          </div>
        ))}
      </Rows>
      {keeping && <KeepSheet seasonId={seasonId} couchId={couchId} correction={keeping} onClose={() => setKeeping(null)} onDone={refresh} />}
    </section>
  );
}

/** Tier 2: what keeping the old result does to each game, from the server's dry run, then the ruling. */
function KeepSheet({ seasonId, couchId, correction, onClose, onDone }: { seasonId: string; couchId: string; correction: Correction; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [lines, setLines] = useState<PreviewLine[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    backstage
      .keepPreview(seasonId, couchId, correction.decisionId)
      .then((r) => live && setLines([...r.lines, { face: { kind: "player", userId: null, name: "Your players" }, label: "Your players", change: `See the ruling on Episode ${correction.episode}`, dir: null }]))
      .catch((e: Error) => live && setFailed(e.message));
    return () => {
      live = false;
    };
  }, [seasonId, couchId, correction]);
  return (
    <GuardSheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={correction.change === "added" ? "Leave it out of your games?" : "Keep your old result?"}
      subtitle={failed ?? "A house ruling: your games only. Shared stats stay correct."}
      lines={failed ? [] : lines}
      cta="Keep it as a house ruling"
      undoNote="Drop the ruling any time and the correction applies."
      onConfirm={async () => {
        await backstage.keep(seasonId, couchId, correction.decisionId);
        await onDone();
        toast("House ruling saved · your players can see it", {
          undo: async () => {
            await backstage.drop(seasonId, couchId, correction.decisionId);
            await onDone();
          },
        });
      }}
    />
  );
}

const FLAG_STATUS: Record<string, string> = {
  open: "Being checked",
  kept: "Checked: it happened",
  upheld: "Checked: taken out for everybody",
  checked: "Looked at again",
  fixed: "Checked, and fixed for everybody",
  same: "Checked: nothing changed",
};

/** What this couch has flagged, and how each stands. */
export function CouchFlags({ flags }: { flags: Backstage["flags"] }) {
  if (!flags.length) return null;
  return (
    <section>
      <RowsHead>Flagged from here</RowsHead>
      <Rows data="flags">
        {flags.map((f) => (
          <RowBox key={f.id} data-couch-flag={f.status}>
            <FactRow icon={Flag} title={f.what ? f.what : "Something missing"} line={`Episode ${f.episode}, by ${f.who}. ${FLAG_STATUS[f.status] ?? f.status}`} />
          </RowBox>
        ))}
      </Rows>
    </section>
  );
}
