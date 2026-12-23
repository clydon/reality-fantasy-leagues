"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, CalendarClock, Gamepad2, MessageCircle, Moon, Smartphone, type LucideIcon } from "lucide-react";
import type { MomentId } from "@/lib/moments";
import { notesApi, useShowNotify, type ShowNotify } from "../data";
import { muteApi, muteEnd, type MuteFor } from "../settings/api";
import { ActionRow, BellMark, Rows, RowsHead, ToggleRow, ValueRow } from "../settings/rows";
import { useNow } from "../ui/bars";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { turnOn, useReach } from "./remind";

// A show's Notifications, from its ⋯ (settings/show-options.tsx) and from a push's Notification settings button: every season of the
// show. Drawn as rows since docs/design-round/settings-one-door.md (the cold walk called it a wall of words, with "Not muted" and "Off"
// both on it and the brightest button turning them on):
//   1. All of them, one switch: off is off, the reminders too.
//   2. Quiet for a while: until the next episode, a day or a week. Reminders before a pick locks still come through a quiet show, said on
//      the row while it's quiet, since that's the difference from off.
//   3. Each kind, for this show alone. One that's off everywhere says so and can't be turned on from here.
// While nothing of yours rings (this phone off), its own row says so first, with the button that fixes it, and the rest is asleep under
// words that say when it would count, as on your own page.

const FOR: { id: MuteFor; title: string }[] = [
  { id: "next", title: "Until the next episode" },
  { id: "day", title: "For a day" },
  { id: "week", title: "For a week" },
];

/** When a mute picked now would end, in Mute's words: "until Thu 8 PM". The day and the week end on the hour after, as the server does. */
function muteWhen(id: MuteFor, now: number, nextAt: string | null): string | null {
  if (id === "next") return nextAt && muteEnd(nextAt, now).replace(/^until /, "");
  return muteEnd(new Date(Math.ceil((now + (id === "day" ? 1 : 7) * 86_400_000) / 3_600_000) * 3_600_000).toISOString(), now).replace(/^until /, "");
}

const KIND: Partial<Record<MomentId, { title: string; icon: LucideIcon }>> = {
  lineup: { title: "Reminders to make a pick", icon: CalendarClock },
  results: { title: "Results are ready", icon: BarChart3 },
  couch: { title: "New games and watch alongs", icon: Gamepad2 },
  chat: { title: "Couch chat", icon: MessageCircle },
};

export function ShowNotifySheet({
  seasonId,
  open,
  onOpenChange,
  nextAt = null,
  finished = false,
}: {
  seasonId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When the season's next episode starts (Quiet's "Until the next episode"); null when none is coming up. */
  nextAt?: string | null;
  finished?: boolean;
}) {
  const q = useShowNotify(seasonId, open);
  const qc = useQueryClient();
  const now = useNow(false);
  const { phone, reaches } = useReach(open);
  const [choosing, setChoosing] = useState(false);
  const data = q.data;
  const show = data?.show ?? "This show";
  const muted = data?.muted ?? null;
  // Off: muted for good. A mute with an end is a while's quiet.
  const off = muted === "forever";
  const quiet = muted && !off ? muted : null;
  const asleep = reaches === false;
  const lineup = data?.moments.find((m) => m.id === "lineup")?.here ?? true;
  const after = (d: ShowNotify) => {
    qc.setQueryData(["new-design", "show-notify", seasonId], d);
    void qc.invalidateQueries({ queryKey: ["new-design", "profile"] });
  };
  const write = async (go: () => Promise<ShowNotify>, said: string, undo?: () => Promise<ShowNotify>) => {
    setChoosing(false);
    try {
      after(await go());
      toast(said, undo ? { undo: () => write(undo, said.replace(/:.*/, ": as it was")) } : {});
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  const all = (on: boolean) => write(() => muteApi.all(seasonId, on), `${show}: ${on ? "on" : "off"}`, () => muteApi.all(seasonId, !on, on || lineup));
  const mute = (m: MuteFor | null) => write(() => muteApi.mute(seasonId, m), m ? `${show}: quiet for a while` : `${show}: on`, () => muteApi.restore(seasonId, muted));

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Notifications" subtitle={data?.show ?? "…"}>
      <div data-show-notify data-muted={muted ? "yes" : "no"}>
        {asleep && phone === "off" && (
          <Rows flat data="phone" className="mb-3">
            <ActionRow data="phone-on" icon={Smartphone} title="Off on this phone" cta="Turn on" action={() => turnOn(() => qc.invalidateQueries({ queryKey: ["new-design", "profile"] }))} />
          </Rows>
        )}
        {asleep && <RowsHead flat>What you&rsquo;d get, once they&rsquo;re on</RowsHead>}
        <Rows flat data="show" asleep={asleep}>
          <ToggleRow data="show-all" mark={<BellMark off={!!muted} />} title={`From ${show}`} on={!off} disabled={!data} onChange={(on) => void all(on)} />
          {quiet && <ToggleRow data="quiet" icon={Moon} title={`Quiet ${muteEnd(quiet, now)}`} line="Reminders to make a pick still come" on onChange={() => void mute(null)} />}
          {!muted && <ValueRow data="quiet" icon={Moon} title="Quiet for a while" unfolds={choosing} onClick={() => setChoosing(!choosing)} />}
          {choosing &&
            !muted &&
            FOR.filter((m) => m.id !== "next" || (!!nextAt && !finished))
              // The next episode a day from now: one row for one time.
              .filter((m, _, all) => m.id !== "day" || all[0].id !== "next" || muteWhen("day", now, nextAt) !== muteWhen("next", now, nextAt))
              .map((m) => (
              <div key={m.id} className="nd-unfold pl-11">
                <ActionRow data={`quiet-${m.id}`} title={m.title} value={muteWhen(m.id, now, nextAt)} action={() => mute(m.id)} />
              </div>
            ))}
        </Rows>
        {!off && (
          <Rows flat data="kinds" asleep={asleep} className="mt-3">
            {data?.moments.map((m) => {
              const k = KIND[m.id];
              return (
                <ToggleRow
                  key={m.id}
                  data={`show-${m.id}`}
                  icon={k?.icon}
                  title={k?.title ?? m.title}
                  line={!m.on ? "Off for every show" : undefined}
                  on={m.on && m.here}
                  disabled={!m.on}
                  onChange={(on) => void write(() => notesApi.show(seasonId, m.id, on), `${k?.title ?? m.title}: ${on ? "on" : "off"}`, () => notesApi.show(seasonId, m.id, !on))}
                />
              );
            })}
          </Rows>
        )}
        {q.isError && <p className="py-6 text-center text-detail text-muted-foreground">Couldn&rsquo;t load them. Try again.</p>}
      </div>
    </Sheet>
  );
}
