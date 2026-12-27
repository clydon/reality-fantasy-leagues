"use client";

import { Fragment, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, CalendarClock, DoorOpen, Gamepad2, MessageCircle, Moon, Smartphone, Vibrate, type LucideIcon } from "lucide-react";
import { CHAT_CHOICES, type ChatMode, type MomentId } from "@/lib/moments";
import type { Home, Profile } from "../data";
import { useMe } from "../session";
import { setBuzzOn, useBuzzOn } from "../show/buzz";
import { useNow } from "../ui/bars";
import { toast } from "../ui/toast";
import { muteApi, muteEnd, phonesApi, PHONES_KEY, usePhones } from "./api";
import { Ask, Segmented } from "./controls";
import { plain } from "./keep-up";
import { useCanBuzz, usePhoneToggle, type PhoneState } from "./notify";
import { ActionRow, BellMark, FactRow, Rows, RowsHead, ToggleRow, Under, ValueRow } from "./rows";
import { AllowSheet, InstallSheet } from "./account";
import { useMine, YouPage, type Page, type Save } from "./you-page";

// Notifications, one row into your page (docs/design-round/settings-one-door.md): this phone, everything off until morning, each kind,
// and each show, every one its own switch. A show's switch is every one from it (off is off: both cold walkers took "muted" for that, and
// its reminders still came); its own ⋯ has the finer ones, Mute for a while and each kind.
// The kinds stay in sight while nothing reaches you, their switches grey and under words that say when they'd count, so nobody has to turn everything on
// to see what there is, and nobody reads a tick as something on its way. Every change saves as it's tapped, with Undo.

/** A row's words for how your notifications stand: On, Paused, Blocked, Off, or on another phone only. */
export function notifyValue(p: Profile, phone: PhoneState, now: number): string {
  if (p.notify.paused && Date.parse(p.notify.paused) > now) return "Paused";
  if (phone === "on") return "On";
  if (phone === "blocked") return "Blocked";
  if (phone === "loading") return "…";
  return p.notify.devices > 0 ? "Not on this phone" : "Off";
}

/** The kinds, in a few words each (moments.js has them whole, for a show's own sheet). */
const KINDS: { id: Exclude<MomentId, "chat" | "invites">; title: string; line?: string; icon: LucideIcon; couch?: boolean; admin?: boolean }[] = [
  { id: "lineup", title: "Reminders to make a pick", icon: CalendarClock },
  { id: "results", title: "Results are ready", icon: BarChart3 },
  { id: "couch", title: "New games and watch alongs", icon: Gamepad2, couch: true },
  // A site admin's alone (server/visits.ts).
  { id: "arrivals", title: "Somebody's here", line: "On the site, new, or in the party game. Only site admins get this", icon: DoorOpen, admin: true },
];
const CHAT_WORDS: Record<ChatMode, string> = { all: "Every one", quiet: "No spoilers", off: "Off" };

export function NotifyPage({ page, p, home, save, solo, phone, setPhone }: { page: Page; p: Profile | undefined; home: Home | undefined; save: Save; solo: boolean; phone: PhoneState; setPhone: (s: PhoneState) => void }) {
  const me = useMe();
  const now = useNow(false);
  const qc = useQueryClient();
  const { busy, toggle } = usePhoneToggle(phone, setPhone);
  const [sheet, setSheet] = useState<"install" | "allow" | null>(null);
  const [off, setOff] = useState<string | null>(null);
  const canBuzz = useCanBuzz();
  const buzz = useBuzzOn();
  const phones = usePhones(page.open && (p?.notify.devices ?? 0) > 0);
  const others = (phones.data?.notify ?? []).filter((r) => !r.here);
  const n = p?.notify;
  const paused = !!n?.paused && Date.parse(n.paused) > now ? n.paused : null;
  const chat = (n?.chat ?? "quiet") as ChatMode;
  const muted = new Map((n?.elsewhere.shows ?? []).map((x) => [x.showId, x]));
  // One row a show, whatever season of it you're on: a show's switch covers them all, and a league's every team's season in it.
  const mine = useMine(home);
  const shows = [
    ...mine.shows.filter((s, i, all) => all.findIndex((x) => x.show.id === s.show.id) === i).map((s) => ({ id: s.show.id, seasonId: s.seasonId, title: plain(s), name: s.show.name.replace(/^The /, "") })),
    ...mine.leagues.map((l) => ({ id: l.all[0].show.id, seasonId: l.all[0].seasonId, title: l.name, name: l.name })),
  ];
  const reached = phone === "on" || (n?.devices ?? 0) > 0;

  // Nothing here is on its way: nothing reaches you, or it's all off until morning.
  const asleep = !!p && (!reached || !!paused);

  const showAll = async (s: (typeof shows)[number], on: boolean, undo = true, lineup = true) => {
    const had = !muted.get(s.id)?.off.includes("lineup");
    try {
      await muteApi.all(s.seasonId, on, lineup);
      await qc.invalidateQueries({ queryKey: ["new-design", "profile"] });
      void qc.invalidateQueries({ queryKey: ["new-design", "show-notify"] });
      toast(`${s.name}: ${on ? "on" : "off"}`, undo ? { undo: () => showAll(s, !on, false, on || had) } : {});
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };

  return (
    <YouPage page={page} title="Notifications">
      <Rows data="phone">
        {phone === "install" || phone === "blocked" ? (
          <ValueRow data="this-phone" icon={Smartphone} title="On this phone" value={phone === "blocked" ? "Blocked" : "Show me how"} onClick={() => setSheet(phone === "blocked" ? "allow" : "install")} />
        ) : phone === "unsupported" ? (
          <FactRow data="this-phone" icon={Smartphone} title="On this phone" value="This browser can't" />
        ) : (
          <ToggleRow data="this-phone" icon={Smartphone} title="On this phone" line={p && phone === "off" && !reached ? "Off: you won't get any" : undefined} on={phone === "on"} disabled={busy || phone === "loading"} onChange={() => void toggle()} />
        )}
        {others.map((r) => (
          <Fragment key={r.id}>
            <ToggleRow data={`phone-${r.id}`} icon={Smartphone} title={r.name} on onChange={() => setOff(r.id)} />
            {/* Undo can't reach another phone, so it asks. */}
            {off === r.id && (
              <Under data="phone-off">
                <Ask
                  data="phone-off"
                  title={`Stop notifications on ${r.name}?`}
                  line="Turn them back on from that phone."
                  keep="Keep them"
                  go="Turn off"
                  onKeep={() => setOff(null)}
                  onGo={async () => {
                    setOff(null);
                    try {
                      await phonesApi.turnOff(r.id);
                      toast(`${r.name}: notifications off`);
                    } catch (e) {
                      toast.quiet((e as Error).message);
                    }
                    void qc.invalidateQueries({ queryKey: PHONES_KEY });
                    void qc.invalidateQueries({ queryKey: ["new-design", "profile"] });
                  }}
                />
              </Under>
            )}
          </Fragment>
        ))}
      </Rows>
      {/* Nothing to quiet while nothing reaches you: beside an off switch it read as a second one to press. Once it's on it isn't a switch,
          a green tick for "off", but what's so and the button that ends it. */}
      {(reached || paused) && (
        <Rows data="pause">
          {paused ? (
            <ActionRow data="pause" icon={Moon} title={`Off ${muteEnd(paused, now)}`} line="It all waits in the bell" cta="Turn on" action={() => save({ notify: { pause: false } }, "Notifications are back", { notify: { pause: true } })} />
          ) : (
            <ToggleRow data="pause" icon={Moon} title="All off until morning" on={false} disabled={!p} onChange={() => void save({ notify: { pause: true } }, "Nothing buzzes until morning. It all waits in the bell", { notify: { pause: false } })} />
          )}
        </Rows>
      )}

      <section>
        <RowsHead>{!asleep ? "What you get" : "What you'd get, once they're on"}</RowsHead>
        <Rows data="kinds" asleep={asleep}>
          {KINDS.filter((k) => (!k.couch || !solo) && (!k.admin || me.isSuperAdmin)).map((k) => (
            <ToggleRow
              key={k.id}
              data={`moment-${k.id}`}
              icon={k.icon}
              title={k.title}
              line={k.line}
              on={n?.moments[k.id] ?? true}
              disabled={!n}
              onChange={(on) => void save({ notify: { moment: k.id, on } }, `${k.title}: ${on ? "on" : "off"}`, { notify: { moment: k.id, on: !on } })}
            />
          ))}
          {!solo && (
            <>
              <FactRow data="chat" icon={MessageCircle} title="Couch chat" />
              <Under data="chat">
                <Segmented<ChatMode>
                  label="Couch chat"
                  options={CHAT_CHOICES.map((c) => ({ id: c.id as ChatMode, title: CHAT_WORDS[c.id as ChatMode] }))}
                  value={chat}
                  attrs={(id) => ({ "data-choice": `chat-${id}` })}
                  onPick={(id) => p && void save({ notify: { chat: id } }, `Couch chat: ${CHAT_WORDS[id].toLowerCase()}`, { notify: { chat } })}
                />
              </Under>
            </>
          )}
        </Rows>
      </section>

      {shows.length > 0 && (
        <section>
          <RowsHead>From each show</RowsHead>
          <Rows data="shows" asleep={asleep}>
            {shows.map((s) => {
              const x = muted.get(s.id);
              const until = x?.muted && x.muted !== "forever" ? muteEnd(x.muted, now) : null;
              return (
                <ToggleRow
                  key={s.id}
                  data={`show-${s.id}`}
                  mark={<BellMark off={!!x?.muted} />}
                  title={s.title}
                  // Muted from its own options, its reminders still come; off here, nothing does.
                  line={x?.muted ? [until ? `Off ${until}` : null, x.off.includes("lineup") ? null : "Reminders to make a pick still come"].filter(Boolean).join(" · ") || undefined : x?.off.length ? "Some kinds off" : undefined}
                  on={!x?.muted}
                  disabled={!n}
                  onChange={(on) => void showAll(s, on)}
                />
              );
            })}
          </Rows>
        </section>
      )}

      {/* This phone's buzz while a watch along is open: only where a phone can. */}
      {canBuzz && (
        <Rows data="buzz">
          <ToggleRow data="watch-buzz" icon={Vibrate} title="Vibrate in a watch along" on={buzz} onChange={setBuzzOn} />
        </Rows>
      )}

      <InstallSheet open={sheet === "install"} onOpenChange={(o) => !o && setSheet(null)} />
      <AllowSheet open={sheet === "allow"} onOpenChange={(o) => !o && setSheet(null)} />
    </YouPage>
  );
}
