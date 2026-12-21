"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AtSign, Download, KeyRound, LogOut, MonitorSmartphone, ShieldCheck, Smartphone } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useInstallPrompt } from "@/lib/use-install-prompt";
import { switchDesign, type Profile } from "../data";
import { paths } from "../routes";
import { useMe } from "../session";
import { ADD_TO_HOME_ART } from "../show/remind";
import { useNow } from "../ui/bars";
import { useHydrated } from "../welcome/hooks";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { phonesApi, PHONES_KEY, usePhones, type PhoneRow } from "./api";
import { Ask, Door, Group, Panel, PageSection, Segmented } from "./controls";

// Account on Your settings, Your phones and computers, and Install the app (piece 5, docs/design-round/settings-intent.md; settings
// Round 1 before it):
//   - Account: Change password (Google works too, said under it) or "You sign in with Google"; Add Google sign-in while it's on for
//     the site and not linked; Your phones and computers; Add to your Home Screen (Install the app on a computer), gone once it's
//     installed; Switch to the classic design, saying what isn't there (it still ships: BACKLOG 45 decides when it goes); Site admin
//     for site admins. Your name lives on the You row and its sheet. An email and deleting your account wait on BACKLOG 185.
//   - Your phones and computers (A3): where you're signed in, with Sign out everywhere else (asks first), then the ones that get your
//     notifications, each with Turn off (asks first: Undo can't reach another phone).
//   - Install the app (A5): the steps for this kind of phone first, the others a tap away; Chrome's own Install where it offers one.

/** "2 days ago", "Nov 18" (the bell's words, said in full). */
function when(iso: string | null, now: number) {
  if (!iso) return "";
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} minutes ago`;
  if (m < 24 * 60) return `${Math.round(m / 60)} ${Math.round(m / 60) === 1 ? "hour" : "hours"} ago`;
  if (m < 7 * 24 * 60) return `${Math.round(m / (24 * 60))} ${Math.round(m / (24 * 60)) === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

export function AccountGroup({ p, onPassword, onPhones, onInstall }: { p: Profile | undefined; onPassword: () => void; onPhones: () => void; onInstall: () => void }) {
  const me = useMe();
  const [linking, setLinking] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [asking, setAsking] = useState(false);
  const { standalone } = useInstallPrompt();
  const phones = usePhones(!!p);
  const googleOnly = !!p && !p.account.password && p.account.google.linked;
  const notifyCount = phones.data?.notify.length ?? 0;
  const signedIn = phones.data?.signedIn.length ?? 0;
  // A phone's words until the page has hydrated: the server can't tell a phone from a computer (Node has a navigator of its own), and
  // reading it in the render said "Install the app" on the server and "Add to your Home Screen" on an iPhone, a hydration mismatch
  // (release 1's final cut, check-new-notify.js). Phones first, so only a computer's words change after.
  const computer = useHydrated() && kindHere() === "computer";
  return (
    <Group id="account" title="Account">
      <Panel data="settings-account">
        {p?.account.password && <Door data="password" icon={KeyRound} title="Change password" value={p.account.google.linked ? "Google works too" : undefined} onClick={onPassword} />}
        {googleOnly && <Door data="google" icon={AtSign} title="You sign in with Google" />}
        {p?.account.google.available && !p.account.google.linked && (
          <Door
            data="google"
            icon={AtSign}
            title={linking ? "Opening Google…" : "Add Google sign-in"}
            onClick={async () => {
              setLinking(true);
              const r = await authClient.linkSocial({ provider: "google", callbackURL: `${paths.settings}?page=account` }).catch(() => null);
              if (!r || r.error) {
                setLinking(false);
                toast.quiet("Couldn't open Google. Try again.");
              }
            }}
          />
        )}
        <Door
          data="phones"
          icon={Smartphone}
          title="Your phones and computers"
          // Held to its height while the read comes (PFD R4): the line never arrives and pushes the rows below down.
          value={phones.data ? `Signed in on ${signedIn}${notifyCount ? ` · ${notifyCount} ${notifyCount === 1 ? "gets" : "get"} notifications` : ""}` : " "}
          onClick={onPhones}
        />
        {!standalone && <Door data="install" icon={Download} title={computer ? "Install the app" : "Add to your Home Screen"} onClick={onInstall} />}
        {/* The whole app changes on it: it asks first (the check: a thumb slip did it). */}
        <Door data="classic" icon={MonitorSmartphone} title={switching ? "Switching…" : "Switch to the older design"} onClick={() => setAsking(true)} />
        {asking && (
          <Ask
            data="classic"
            title="Switch to the older design?"
            line="Bingo and Weekly Calls aren't in it."
            keep="Stay here"
            go="Switch"
            busy={switching}
            onKeep={() => setAsking(false)}
            onGo={async () => {
              if (switching) return;
              setSwitching(true);
              try {
                await switchDesign("classic");
              } catch {
                setSwitching(false);
                toast.quiet("Couldn't switch. Try again.");
              }
            }}
          />
        )}
        {me.isSuperAdmin && <Door data="desk" icon={ShieldCheck} title="Site admin" href={paths.desk()} />}
      </Panel>
    </Group>
  );
}

function PhoneLine({ r, now, action, used }: { r: PhoneRow; now: number; action?: ReactNode; used?: boolean }) {
  return (
    <div data-phone-row={r.here ? "here" : r.id} className="flex min-h-[60px] items-center gap-3 border-t border-border py-2 first:border-t-0">
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold">
          {r.name}
          {r.here && <span className="ml-2 rounded-[2px] bg-quiet-tag px-1.5 py-px align-[2px] text-badge font-bold text-quiet-tag-foreground">This one</span>}
        </b>
        <small className="block text-detail text-muted-foreground">
          {r.at ? (used ? `Last used ${when(r.at, now)}` : r.fresh ? `Turned on ${when(r.at, now)}, nothing sent yet` : `Last notification ${when(r.at, now)}`) : ""}
        </small>
      </span>
      {action}
    </div>
  );
}

export function PhonesPage({ open }: { open: boolean }) {
  const phones = usePhones(open);
  const qc = useQueryClient();
  const now = useNow(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const data = phones.data;
  const after = () => {
    void qc.invalidateQueries({ queryKey: PHONES_KEY });
    void qc.invalidateQueries({ queryKey: ["new-design", "profile"] });
  };
  const turnOff = async (r: PhoneRow) => {
    setBusy(r.id);
    try {
      await phonesApi.turnOff(r.id);
      setAsking(null);
      toast(`${r.name}: notifications off`);
      after();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const signOut = async () => {
    setBusy("others");
    try {
      const { signedOut } = await phonesApi.signOutOthers();
      setAsking(null);
      toast(signedOut ? `Signed out of ${signedOut} ${signedOut === 1 ? "other place" : "other places"}` : "Nowhere else to sign out of");
      after();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  if (!data) return <div aria-busy className="mx-4 mt-4 h-40 animate-pulse rounded-[4px] bg-card" />;
  const others = data.signedIn.filter((r) => !r.here).length;
  return (
    <div data-settings-phones className="pb-10">
      <PageSection title="Signed in">
        <Panel>
          {data.signedIn.map((r) => (
            <PhoneLine key={r.id} r={r} now={now} used />
          ))}
          {others > 0 &&
            (asking === "others" ? (
              <Ask
                data="sign-out-others"
                title={`Sign out of ${others === 1 ? "the other one" : `the other ${others}`}?`}
                line="They'll need your name and password again, and stop getting notifications."
                keep="Keep them"
                go="Sign them out"
                busy={busy === "others"}
                onKeep={() => setAsking(null)}
                onGo={signOut}
              />
            ) : (
              <Door data="sign-out-others" icon={LogOut} title="Sign out everywhere else" chevron={false} onClick={() => setAsking("others")} />
            ))}
        </Panel>
      </PageSection>
      {data.notify.length > 0 && (
        <PageSection title="Get notifications">
          <Panel>
            {data.notify.map((r) => (
              <div key={r.id}>
                <PhoneLine
                  r={r}
                  now={now}
                  action={
                    <button
                      type="button"
                      data-phone-off={r.id}
                      disabled={busy === r.id || asking === r.id}
                      onClick={() => setAsking(r.id)}
                      className="nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-sm font-semibold outline-1 -outline-offset-1 outline-edge disabled:opacity-60"
                    >
                      Turn off
                    </button>
                  }
                />
                {asking === r.id && (
                  <Ask
                    data="phone-off"
                    title={`Stop notifications on ${r.here ? "this one" : r.name}?`}
                    line={r.here ? undefined : "Turn them back on from that phone."}
                    keep="Keep them"
                    go="Turn off"
                    busy={busy === r.id}
                    onKeep={() => setAsking(null)}
                    onGo={() => void turnOff(r)}
                  />
                )}
              </div>
            ))}
          </Panel>
        </PageSection>
      )}
    </div>
  );
}

type Kind = "iphone" | "android" | "computer";

const ALLOW: Record<Kind, string[]> = {
  iphone: ["Open your iPhone's Settings app", "Tap Notifications, then Game Your Show", "Turn on Allow Notifications, then come back here and tap Turn on"],
  android: ["In Chrome, tap the icon left of the address", "Tap Permissions (or Site settings), then Notifications", "Choose Allow, then come back here and tap Turn on"],
  computer: ["Click the icon left of the address bar", "Find Notifications and choose Allow", "Reload this page, then tap Turn on"],
};

/** Notifications blocked: how to allow them in this browser (settings Round 1's check: blocked was a dead end), laid out as
 *  Install the app is. */
export function AllowSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [picked, setKind] = useState<Kind | null>(null);
  const kind = picked ?? kindHere();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Allow notifications" subtitle="Your browser blocks them for this site">
      <div data-allow-sheet={kind}>
        <Segmented
          label="Your kind of phone"
          options={[
            { id: "iphone" as Kind, title: "iPhone" },
            { id: "android" as Kind, title: "Android" },
            { id: "computer" as Kind, title: "Computer" },
          ]}
          value={kind}
          onPick={setKind}
          attrs={(id) => ({ "data-allow-kind": id })}
        />
        <ol className="mt-4 flex flex-col gap-3">
          {ALLOW[kind].map((s, i) => (
            <li key={s} className="flex items-start gap-3 text-row leading-snug">
              <i className="type-caption grid size-7 flex-none place-items-center rounded-full bg-foreground text-row not-italic text-background">{i + 1}</i>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-detail leading-snug text-muted-foreground">Until then, everything still lands in the bell on the hub.</p>
      </div>
    </Sheet>
  );
}

const STEPS: Record<Kind, string[]> = {
  iphone: ["In Safari, tap Share: the square with an arrow pointing up", "Tap Add to Home Screen", "Open Game Your Show from your Home Screen, then turn on notifications"],
  android: ["In Chrome, tap the ⋮ menu at the top right", "Tap Add to Home screen, or Install app", "Open Game Your Show from your Home Screen"],
  computer: ["In Chrome or Edge, find the install button at the right of the address bar", "Click Install", "It opens in its own window, like any app"],
};

function kindHere(): Kind {
  if (typeof navigator === "undefined") return "iphone";
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return "iphone";
  if (/Android/.test(navigator.userAgent)) return "android";
  return "computer";
}

/** Install the app: the steps for this kind of phone first, the others a tap away. */
export function InstallSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { standalone, canPrompt, promptInstall } = useInstallPrompt();
  // This kind of phone, read when it's open (never during the page's first render, which the server shares).
  const [picked, setKind] = useState<Kind | null>(null);
  const kind = picked ?? kindHere();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Install the app" subtitle="Game Your Show on your Home Screen">
      <div data-install-sheet={kind}>
        {standalone && <p className="mb-3 rounded-[3px] bg-secondary p-3 text-body-small font-semibold">Installed on this phone.</p>}
        <Segmented
          label="Your kind of phone"
          options={[
            { id: "iphone" as Kind, title: "iPhone" },
            { id: "android" as Kind, title: "Android" },
            { id: "computer" as Kind, title: "Computer" },
          ]}
          value={kind}
          onPick={setKind}
          attrs={(id) => ({ "data-install-kind": id })}
        />
        {kind === "iphone" && (
          // eslint-disable-next-line @next/next/no-img-element -- a static picture from public/, at its own size (the reminder ask's)
          <img src={ADD_TO_HOME_ART} alt="" className="mt-4 block aspect-[372/120] w-full rounded-[4px]" />
        )}
        <ol className="mt-4 flex flex-col gap-3">
          {STEPS[kind].map((s, i) => (
            <li key={s} className="flex items-start gap-3 text-row leading-snug">
              <i className="type-caption grid size-7 flex-none place-items-center rounded-full bg-foreground text-row not-italic text-background">{i + 1}</i>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
        {kind !== "iphone" && canPrompt && (
          <Btn tone="ink" wide className="mt-5" data-install-now onClick={() => void promptInstall()}>
            Install it now
          </Btn>
        )}
        <p className="mt-4 text-detail leading-snug text-muted-foreground">
          {kind === "iphone" ? "On iPhone, notifications only work once it's on your Home Screen." : "Installing is optional: notifications work in the browser too."}
        </p>
      </div>
    </Sheet>
  );
}
