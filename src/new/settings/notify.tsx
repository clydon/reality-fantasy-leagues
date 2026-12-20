"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FaceStack } from "../couch/couch-sheets";
import { ShowArt } from "../ui/show-bar";
import type { Home } from "../data";
import { CHAT_CHOICES, MOMENTS, type ChatMode, type MomentId } from "@/lib/moments";
import { disablePushOnThisDevice, enablePushOnThisDevice, isIOS, isPushSupported, isStandalone, isThisDeviceSubscribed, notificationPermission } from "@/lib/push-client";
import type { Profile, profileApi } from "../data";
import { paths } from "../routes";
import { useMe } from "../session";
import { useNow } from "../ui/bars";
import { toast } from "../ui/toast";
import { muteEnd, usePhones } from "./api";
import { ChoiceRow, Group, Override, Panel, SwitchRow } from "./controls";
import { canBuzz, setBuzzOn, useBuzzOn } from "../show/buzz";

// Notifications on Your settings (piece 5, docs/design-round/settings-intent.md and -pfd.md; settings Round 1 before it): one group.
//   - The plate, the page's one yellow, only while nothing reaches you (this phone's off and no other phone of yours gets them) and
//     you haven't said No thanks here: the state ("This phone gets nothing"), the step on an iPhone, and the button that works on
//     this phone (Turn on notifications, or Show me how). Turned on, it becomes On this phone, on, in its place (R17).
//   - Otherwise On this phone, a switch (or, where a switch can't work, the step).
//   - Once a phone of yours gets them: the kinds in their own panel (never drawn off while chosen: nothing reads as on and off at
//     once), a show set its own way under them; while this phone is off, the panel says which phone gets them, set apart, so an off
//     switch over on switches reads as this phone's alone (the check's first finding). Then Couch chat, three across (Skip spoilers
//     short for Skip possible spoilers, so it fits), a couch's own under it. Invites always come, unsaid: not a setting.
// Each change applies at once, with Undo in the toast.

type Save = (body: Parameters<typeof profileApi.save>[0], said: string, undo?: Parameters<typeof profileApi.save>[0]) => Promise<void>;

export type PhoneState = "loading" | "unsupported" | "install" | "blocked" | "off" | "on";

/** This phone: whether it can show notifications, and whether it's turned on (the browser's own state, not the account's).
 *  The reminder ask reads it too (show/remind.tsx). */
export function usePhone(): [PhoneState, (s: PhoneState) => void] {
  const [state, setState] = useState<PhoneState>("loading");
  useEffect(() => {
    let live = true;
    // The browser's push state is only there in the browser, read once the page is up.
    (async () => {
      const next: PhoneState = !isPushSupported()
        ? isIOS() && !isStandalone()
          ? "install"
          : "unsupported"
        : notificationPermission() === "denied"
          ? "blocked"
          : (await isThisDeviceSubscribed().catch(() => false))
            ? "on"
            : "off";
      if (live) setState(next);
    })();
    return () => {
      live = false;
    };
  }, []);
  return [state, setState];
}

/** Not now on the plate: this device stops asking (it's the person's own choice; On this phone still says off). */
export function useNotNow(): [boolean, () => void] {
  const me = useMe();
  const key = `gys-notify-not-now:${me.id}`;
  // Read as it mounts: the first render (server and browser alike) is still asking the browser, so it never shows the plate.
  const [said, setSaid] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  return [
    said,
    () => {
      try {
        localStorage.setItem(key, "1");
      } catch {}
      setSaid(true);
    },
  ];
}

/** Nothing reaches you: this phone isn't getting them and no other phone of yours is. */
export const unreached = (p: Profile | undefined, phone: PhoneState) => !!p && !p.notify.devices && phone !== "on" && phone !== "loading";

/** Whether Your settings shows the plate: nothing reaches you, a state it can do something about, and no Not now here. */
export const plateShows = (p: Profile | undefined, phone: PhoneState, notNow: boolean) =>
  unreached(p, phone) && !notNow && (phone === "off" || phone === "install" || phone === "blocked");

/** Turning this phone on or off, from a tap (the browser's permission prompt needs one). */
function usePhoneToggle(state: PhoneState, setState: (s: PhoneState) => void) {
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const toggle = async () => {
    setBusy(true);
    try {
      if (state === "on") {
        await disablePushOnThisDevice();
        setState("off");
        toast("Off on this phone. Everything still lands in the bell");
      } else {
        await enablePushOnThisDevice();
        setState("on");
        toast("Notifications on for this phone");
      }
      void qc.invalidateQueries({ queryKey: ["new-design", "profile"] });
      void qc.invalidateQueries({ queryKey: ["new-design", "phones"] });
    } catch (e) {
      if (notificationPermission() === "denied") setState("blocked");
      // Our own refusals are in plain words; the browser's (its push service unreachable, say) aren't.
      toast.quiet(e instanceof DOMException || !(e as Error).message ? "Couldn't do that on this phone. Try again." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, toggle };
}

/** The plate's words: the state in three, and on an iPhone or a blocking browser the step (PFD R10, R12). */
const PLATE: Partial<Record<PhoneState, { title: string; step?: string; button: string }>> = {
  off: { title: "This phone gets nothing", button: "Turn on notifications" },
  install: { title: "This phone gets nothing", step: "Needs the app on your Home Screen", button: "Show me how" },
  blocked: { title: "Blocked on this phone", step: "Allow them in your browser's settings", button: "Show me how" },
};

/** The plate: Your settings' one yellow, only while nothing reaches you (and you haven't said Not now on this phone). */
function PhonePlate({
  state,
  setState,
  onInstall,
  onAllow,
  quiet,
}: {
  state: PhoneState;
  setState: (s: PhoneState) => void;
  onInstall: () => void;
  onAllow: () => void;
  quiet: () => void;
}) {
  const { busy, toggle } = usePhoneToggle(state, setState);
  const w = PLATE[state] ?? PLATE.off!;
  return (
    <div data-phone={state} data-phone-plate className="rounded-[4px] bg-plate px-3.5 pb-2.5 pt-3 text-plate-foreground shadow-plate">
      <b className="block text-[17px] font-bold leading-tight">{w.title}</b>
      {w.step && <p className="mt-1.5 text-body-small leading-snug text-plate-muted">{w.step}</p>}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          data-phone-toggle={state === "off" ? "" : undefined}
          data-phone-install={state === "install" ? "" : undefined}
          data-phone-allow={state === "blocked" ? "" : undefined}
          disabled={busy}
          onClick={state === "install" ? onInstall : state === "blocked" ? onAllow : toggle}
          className="nd-press h-11 flex-1 rounded-[3px] bg-chyron px-4 text-row font-bold text-chyron-foreground disabled:opacity-60"
        >
          {busy ? "…" : w.button}
        </button>
        {/* It stops asking on this phone for good (the cold read: "Not now" read as "later"); On this phone stays the way back. */}
        <button type="button" data-phone-not-now onClick={quiet} className="h-11 px-3.5 text-body-small font-semibold text-plate-foreground underline underline-offset-[3px]">
          No thanks
        </button>
      </div>
    </div>
  );
}

/** On this phone: a switch where one can work, else the step (Add it to your Home Screen, allow them) or the fact. */
function ThisPhone({ state, setState, onInstall, onAllow }: { state: PhoneState; setState: (s: PhoneState) => void; onInstall: () => void; onAllow: () => void }) {
  const { busy, toggle } = usePhoneToggle(state, setState);
  if (state === "on" || state === "off") {
    return (
      <div data-phone={state}>
        <SwitchRow
          data="this-phone"
          on={state === "on"}
          disabled={busy}
          title="On this phone"
          onChange={() => void toggle()}
        />
      </div>
    );
  }
  const step = state === "install" ? "Add it to your Home Screen first" : state === "blocked" ? "Blocked in this browser" : state === "unsupported" ? "This browser can't show notifications" : "On this phone";
  return (
    <div data-phone={state} aria-busy={state === "loading" || undefined} className="flex min-h-[56px] items-center gap-3 py-1.5">
      <b className="min-w-0 flex-1 text-row font-semibold">{step}</b>
      {(state === "install" || state === "blocked") && (
        <button
          type="button"
          data-phone-install={state === "install" ? "" : undefined}
          data-phone-allow={state === "blocked" ? "" : undefined}
          onClick={state === "install" ? onInstall : onAllow}
          className="nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-sm font-semibold outline-1 -outline-offset-1 outline-edge"
        >
          Show me how
        </button>
      )}
    </div>
  );
}

/** The kinds a switch covers (Couch chat is its own choice; invites always come). Solo: no couch, so no couch kinds. */
const kindsOf = (solo: boolean) => MOMENTS.filter((m) => m.id !== "chat" && !m.fixed && (!solo || m.id !== "couch"));
/** A kind's line, only where it could be misread (none since "Results are ready" said itself apart from Spoilers' Episode results). */
const KIND_LINE: Partial<Record<MomentId, string>> = {};
const CHAT_TITLE = (c: ChatMode) => CHAT_CHOICES.find((x) => x.id === c)!.title;
/** Couch chat's choices side by side, said short so three fit at 390 (All, as a phone's own settings say it; the toast says each whole). */
const CHAT_SHORT: Partial<Record<ChatMode, string>> = { all: "All", quiet: "Skip spoilers" };

/** One line for what a show's own setting leaves you with: "Muted until Thu, Nov 27", "Results off here". */
function showState(muted: string | null, off: MomentId[], now: number) {
  const offWords = off.map((m) => (m === "lineup" ? "Reminders" : m === "results" ? "Results" : m === "couch" ? "Couch news" : "Chat")).join(", ");
  if (muted) return `Muted ${muteEnd(muted, now)}`;
  return `${offWords} off here`;
}

/** Your settings' Notifications group. */
export function NotificationsGroup({
  p,
  home,
  save,
  solo,
  phone,
  setPhone,
  onInstall,
  onAllow,
  notNow,
  quiet,
  onCouch,
}: {
  p: Profile | undefined;
  home: Home | undefined;
  save: Save;
  solo: boolean;
  phone: PhoneState;
  setPhone: (s: PhoneState) => void;
  onInstall: () => void;
  onAllow: () => void;
  notNow: boolean;
  quiet: () => void;
  onCouch: (couchId: string) => void;
}) {
  const now = useNow(false);
  const notify = p?.notify;
  const plate = plateShows(p, phone, notNow);
  // A phone of yours gets them: only then do the kinds mean anything.
  const reached = !!p && (phone === "on" || p.notify.devices > 0);
  const chat = (notify?.chat ?? "quiet") as ChatMode;
  const shows = notify?.elsewhere.shows ?? [];
  const couches = notify?.elsewhere.couches ?? [];
  // Off here while another phone gets them: which one, said at the kinds' head (PFD R13).
  const others = phone === "on" ? (notify?.devices ?? 0) - 1 : (notify?.devices ?? 0);
  const elsewhere = reached && phone !== "on";
  const phones = usePhones(elsewhere && others > 0);
  const named = phones.data?.notify.find((r) => !r.here)?.name;
  const gets = others > 1 ? `Your other ${others} phones get these` : `${named && named !== "A device" ? named : "Your other phone"} gets these`;
  return (
    <Group id="notifications" title="Notifications">
      {plate ? (
        <PhonePlate state={phone} setState={setPhone} onInstall={onInstall} onAllow={onAllow} quiet={quiet} />
      ) : (
        <Panel data="this-phone-panel">
          <ThisPhone state={phone} setState={setPhone} onInstall={onInstall} onAllow={onAllow} />
        </Panel>
      )}
      {reached && (
        <Panel data="settings-kinds" className={elsewhere ? "mt-4" : ""}>
          {elsewhere && (
            <b data-kinds-to className="flex min-h-10 items-end pb-1 text-detail font-semibold text-muted-foreground">
              {phones.data || others < 1 ? gets : "\u00a0"}
            </b>
          )}
          {kindsOf(solo).map((m) => {
            const on = notify?.moments[m.id as Exclude<MomentId, "chat">] ?? true;
            return (
              <SwitchRow
                key={m.id}
                data={`moment-${m.id}`}
                on={on}
                disabled={!notify}
                title={m.title}
                line={KIND_LINE[m.id]}
                onChange={(next) => save({ notify: { moment: m.id, on: next } }, `${m.title}: ${next ? "on" : "off. They still land in the bell"}`, { notify: { moment: m.id, on: !next } })}
              />
            );
          })}
          {shows.map((s) => {
            const season = home?.shows.find((x) => x.seasonId === s.seasonId);
            return (
              <Override
                key={s.showId}
                data={{ "data-exception-show": s.show }}
                lead={<ShowArt seasonId={s.seasonId ?? s.showId} artUrl={season?.show.artUrl ?? null} name={s.show} bare className="size-6 rounded-[3px]" />}
                name={s.show}
                state={showState(s.muted, s.off, now)}
                href={s.seasonId ? `${paths.show(s.seasonId)}?notify=1` : undefined}
              />
            );
          })}
        </Panel>
      )}
      {reached && !solo && (
        <Panel data="settings-chat">
          <ChoiceRow<ChatMode>
            data="couch-chat"
            title="Couch chat"
            label="Couch chat"
            options={CHAT_CHOICES.map((c) => ({ id: c.id as ChatMode, title: CHAT_SHORT[c.id as ChatMode] ?? c.title }))}
            value={chat}
            attrs={(id) => ({ "data-choice": `chat-${id}` })}
            onPick={(id) => p && void save({ notify: { chat: id } }, `Couch chat: ${CHAT_TITLE(id)}`, { notify: { chat } })}
          />
          {couches.map((c) => (
            <Override
              key={c.couchId}
              data={{ "data-exception-couch": c.name }}
              lead={<FaceStack people={(home?.couches.find((x) => x.id === c.couchId)?.members ?? []).slice(0, 1)} size={22} />}
              name={c.name}
              state={CHAT_TITLE(c.chat)}
              onClick={() => onCouch(c.couchId)}
            />
          ))}
        </Panel>
      )}
    </Group>
  );
}

const never = () => () => {};
/** Whether this phone can buzz in a watch along (Android's browsers, not an iPhone's): the Watch along group shows its switch only
 *  then, since a switch that does nothing would be a lie. */
export const useCanBuzz = () => useSyncExternalStore(never, canBuzz, () => false);

/** This phone's buzz in a watch along (show/buzz.ts): on by default. */
export function BuzzRow() {
  const able = useCanBuzz();
  const on = useBuzzOn();
  if (!able) return null;
  return <SwitchRow data="watch-buzz" on={on} title="Vibrate during a watch along" onChange={setBuzzOn} />;
}
