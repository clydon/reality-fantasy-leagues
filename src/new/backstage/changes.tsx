"use client";

import { RotateCcw, Zap } from "lucide-react";
import { airTime, dayDiff, dayOf, hourOf } from "../clock";
import { DidntLoad, Said } from "../couch/people-table";
import { backstage, useAfterResults, useChanges, useHome, type ChangeLine } from "../data";
import { NoteLook } from "../hub/note-look";
import type { ShowData } from "../screens/show-space";
import { Rows, RowsHead } from "../settings/rows";
import { Avatar } from "../ui/bars";
import { Btn, EmptyState } from "../ui/parts";
import { toast } from "../ui/toast";

// Recent changes (docs/design-round/look-couch-spec.md; docs/PLAN-new-design.md step 5 before it): every change made to the couch's games here, a day at a
// time, newest first, for everyone on the couch to see. A row is the bell's: whose it was, what changed (never who went home), who, which game and
// when. Whoever runs every game a change touched can undo it until the next episode airs (and, for results, only the newest change to that episode);
// then it reads "Undone by …".

/** "Today", "Yesterday", "Monday", then its date. */
export function dayWord(at: number): string {
  const d = -dayDiff(at);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : d < 7 ? dayOf(at, true) : new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

export function ChangesPage({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const couchId = show.couch?.id ?? null;
  const changes = useChanges(seasonId, couchId);
  const refresh = useAfterResults();
  const me = useHome().data?.user.id;

  if (changes.error && !changes.data) return <DidntLoad again={() => changes.refetch()} />;
  if (!changes.data) return <div aria-busy className="mx-4 mt-6 h-48 animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />;
  const lines = changes.data.lines;
  if (!lines.length) return <EmptyState icon={RotateCcw} title="Nothing’s changed yet" line="Whenever somebody changes a game here, or results go in, it’s on this page with who did it." />;

  const undo = async (l: ChangeLine) => {
    await backstage.undo(seasonId, couchId!, l.batch);
    await refresh();
    toast(`Undone: ${l.text.charAt(0).toLowerCase()}${l.text.slice(1)}`);
  };
  const days: { day: string; list: ChangeLine[] }[] = [];
  for (const l of lines) {
    const day = dayWord(Date.parse(l.at));
    if (days[days.length - 1]?.day !== day) days.push({ day, list: [] });
    days[days.length - 1].list.push(l);
  }

  // How much has changed today, else when last; of what, and who can see it.
  const today = days[0].day === "Today" ? days[0].list.length : 0;
  const what = show.games.length === 1 ? show.games[0].name : `your ${(show.header?.show.name ?? "").replace(/^The /, "")} games`;
  return (
    <>
      <Said data="changes" line={`To ${what}. Everybody here can see this list.`}>
        {today ? `${today} ${today === 1 ? "change" : "changes"} today` : `Last changed ${days[0].day.replace("Yesterday", "yesterday")}`}
      </Said>
      <div data-changes={lines.length} className="flex flex-col gap-5 px-4 pb-12">
        {days.map(({ day, list }) => (
          <section key={day} data-changes-day={day}>
            <RowsHead>{day}</RowsHead>
            <Rows>
              {list.map((l) => (
                <Line key={l.batch} l={l} me={me} games={show.games.length} onUndo={() => undo(l)} />
              ))}
            </Rows>
          </section>
        ))}
      </div>
    </>
  );
}

function Line({ l, me, games, onUndo }: { l: ChangeLine; me?: string; games: number; onUndo: () => Promise<void> }) {
  // Nobody's: its own words say it came in by itself.
  const you = !!l.who && l.who.userId === me;
  const who = you ? "You" : (l.who?.name ?? (l.kind === "results.correction" ? "Checked and put right" : null));
  const at = hourOf(Date.parse(l.at));
  const where = games > 1 && l.games.length ? (l.games.length > 2 ? `${l.games.length} games` : l.games.join(" and ")) : null;
  const till = l.tier === 3 && l.undoUntil && !l.undone ? `Can come back till ${new Date(l.undoUntil).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : null;
  return (
    <div data-change={l.kind} data-undone={l.undone ? "" : undefined} className="border-t border-border px-3.5 first:border-t-0">
      <NoteLook
        mark={
          l.who ? (
            <span className={`block rounded-[3px] ${you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
              <Avatar id={l.who.userId} name={l.who.name} size={36} />
            </span>
          ) : (
            <span className="grid size-9 place-items-center rounded-[3px] bg-secondary" aria-hidden>
              <Zap className="size-[18px]" />
            </span>
          )
        }
        title={<span className={l.undone ? "text-muted-foreground line-through decoration-1" : ""}>{l.text}</span>}
        line={[[who, where, at].filter(Boolean).join(", "), l.tier === 2 && !l.undone ? "The scores changed" : null, till, l.undone ? `Undone by ${l.undone.by ?? "somebody"}, ${airTime(Date.parse(l.undone.at))}` : null].filter(Boolean).join(". ")}
        end={
          l.undoable ? (
            <Btn small data-undo={l.batch} action={onUndo}>
              Undo
            </Btn>
          ) : undefined
        }
      />
    </div>
  );
}
