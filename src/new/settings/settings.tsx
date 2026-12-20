"use client";

import { useLayoutEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Compass, LibraryBig, LifeBuoy, LogOut, Tv } from "lucide-react";
import { logOutTo } from "@/lib/auth-client";
import { profileApi, useAfterProfile, useHome, useProfile, type Profile } from "../data";
import { openCouchSheet } from "../couch/couch-sheets";
import { useNav } from "../nav";
import { paths } from "../routes";
import { useMe } from "../session";
import { askTour } from "../tour/store";
import { Avatar, PageHeader } from "../ui/bars";
import { Loaded, useShown } from "../ui/loaded";
import { PushedPage, usePushedPage } from "../ui/page";
import { toast } from "../ui/toast";
import { CreditsSheet } from "./credits";
import { PasswordSheet, ProfileSheet, ReportSheet } from "./sheets";
import { Ask, Door, Group, Panel, SwitchRow } from "./controls";
import { BuzzRow, NotificationsGroup, useNotNow, usePhone } from "./notify";
import { CouchGroup } from "./sharing";
import { AppearanceGroup } from "./appearance";
import { SpoilersGroup } from "./results";
import { YoursPage, yoursValue } from "./yours";
import { AccountGroup, AllowSheet, InstallSheet, PhonesPage } from "./account";

// Your settings (/settings; piece 5, restructured against the grandma bar: docs/design-round/settings-intent.md, -pfd.md and
// -shape.md; settings Rounds 0 to 4 before it). One page of the controls themselves, grouped by what people come to do, each preset
// to the likely answer, so most visits end with a look or one tap:
//   1. You: your face, your name as you sign in with it (never upcased), Edit (Your profile).
//   2. Notifications (notify.tsx): the plate, the page's one yellow, while nothing reaches you; else On this phone; the kinds and
//      Couch chat once a phone gets them.
//   3. Spoilers (results.tsx): Episode results and Sports scores, After you've watched preset; sooner asks first.
//   4. Appearance (appearance.tsx): Dark · Light · Same as phone.
//   5. Your couch (sharing.tsx): what your couch sees of you, then each couch (its sheet holds Leave).
//   6. Your shows: the one door to a list (`?page=yours`), each show's own settings a tap on.
//   7. Watch along: vibrate (where a phone can), Reddit's swearing and names hidden in Reddit's comments.
//   8. Account (account.tsx), 9. Help, and Sign out last, quiet, asking first.
// Only lists (your shows, your phones) and typing (a name, a password, a report) open a page or a sheet. A link to a group
// (`?page=notifications|results|privacy|account`, `?open=appearance`) paints with that group under the bar; `?page=yours` and
// `?page=phones` push their pages, so the phone's back gesture closes them. Every change applies at once, with Undo in the toast;
// what Undo can't take back asks first, in place.

type Sheet = "profile" | "password" | "report" | "credits" | "install" | "allow" | null;

/** The groups a link can open at (the pages they were before piece 5 keep their words). */
const AT: Record<string, string> = { notifications: "notifications", results: "results", privacy: "privacy", account: "account", appearance: "appearance" };

export function SettingsScreen() {
  const me = useMe();
  const nav = useNav();
  const params = useSearchParams();
  const { data: home } = useHome();
  const { data: p } = useProfile();
  const after = useAfterProfile();
  const [phone, setPhone] = usePhone();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [signingOut, setSigningOut] = useState(false);
  const yours = usePushedPage("yours");
  // Your phones opens from Account (an old link may carry `from`; there's one door now).
  const phones = usePushedPage("phones", ["from"]);
  const [notNow, quiet] = useNotNow();
  const open = (s: Sheet) => () => setSheet(s);
  const close = (o: boolean) => !o && setSheet(null);
  const at = AT[params.get("page") ?? ""] ?? (params.get("open") === "appearance" ? "appearance" : null);

  const save = async (body: Parameters<typeof profileApi.save>[0], said: string, undo?: Parameters<typeof profileApi.save>[0]) => {
    try {
      await after(await profileApi.save(body));
      toast(said, undo ? { undo: async () => void (await after(await profileApi.save(undo))) } : {});
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };

  const solo = !!home && !home.couches.length;
  const sports = !!home?.shows.some((s) => s.show.kind === "sport" && (s.following || s.games.length));
  const name = p?.name ?? me.name;
  const swearing = p?.redditSwearing === true;
  const namesHidden = p?.redditNamesHidden === true;
  const googleOnly = !!p && !p.account.password && p.account.google.linked;

  return (
    <div className="pb-16" data-settings>
      <PageHeader title="Your settings" back={{ label: "Home", parent: paths.home }} />
      {/* Your profile, your couches and this phone, all at once once they're in (ui/loaded.tsx). */}
      <Loaded fallback={<SettingsSkeleton />}>
        {at && <OpenAt id={at} />}
        <button type="button" data-me-card onClick={open("profile")} className="nd-press mx-4 mt-4 flex w-[calc(100%-2rem)] items-center gap-3.5 text-left">
          <Avatar id={me.id} name={name} size={52} />
          <b className="min-w-0 flex-1 truncate text-[22px] font-bold leading-tight" data-me-name>
            {name}
          </b>
          <span data-edit-profile className="flex h-11 flex-none items-center px-1 text-row font-semibold underline underline-offset-[3px]">
            Edit
          </span>
        </button>

        <NotificationsGroup
          p={p}
          home={home}
          save={save}
          solo={solo}
          phone={phone}
          setPhone={setPhone}
          onInstall={open("install")}
          onAllow={open("allow")}
          notNow={notNow}
          quiet={quiet}
          onCouch={(couchId) => openCouchSheet({ kind: "details", couchId })}
        />
        <SpoilersGroup p={p} save={save} sports={sports} />
        <AppearanceGroup p={p} />
        <CouchGroup p={p} home={home} save={save} me={me.id} />

        {/* Its own heading, so it never reads as one of the couches (the check); the door says the shows, not the heading again. */}
        <Group id="shows" title="Your shows">
          <Panel>
            <Door data="yours" icon={Tv} title={yoursValue(home)} onClick={yours.show} />
          </Panel>
        </Group>

        <Group id="watch" title="Watch along">
          <Panel data="settings-watch">
            <BuzzRow />
            <SwitchRow
              data="reddit-swearing"
              on={swearing}
              disabled={!p}
              title="Show swearing in Reddit comments"
              onChange={(next) => void save({ redditSwearing: next }, next ? "Swearing shows in Reddit comments" : "Swearing hidden in Reddit comments", { redditSwearing: !next })}
            />
            <SwitchRow
              data="reddit-names"
              on={namesHidden}
              disabled={!p}
              title="Hide names in Reddit comments"
              line="Cast and players · tap one to see it"
              onChange={(next) => void save({ redditNamesHidden: next }, next ? "Names hidden in Reddit comments" : "Names shown in Reddit comments", { redditNamesHidden: !next })}
            />
          </Panel>
        </Group>

        <AccountGroup p={p} onPassword={open("password")} onPhones={() => phones.show()} onInstall={open("install")} />

        <Group id="help" title="Help">
          <Panel data="settings-help">
            <Door icon={LifeBuoy} title="Report a problem" value="Or send an idea" onClick={open("report")} />
            <Door
              icon={Compass}
              title="Take the tour"
              onClick={() => {
                // Home plays it (tour/store.ts), back where Your settings came from.
                askTour();
                nav.back(paths.home);
              }}
            />
            <Door icon={LibraryBig} title="Where art and data come from" onClick={open("credits")} />
          </Panel>
        </Group>

        {/* Sign out: last and quiet; it asks first, since signing back in needs the password people forget (and it turns this
            phone's notifications off too: BACKLOG 237). */}
        <div className="mt-7 px-4">
          <Panel data="settings-sign-out">
            <Door data="sign-out" icon={LogOut} title={<span data-sign-out>Sign out</span>} chevron={false} onClick={() => setSigningOut(true)} />
            {signingOut && (
              <Ask
                data="sign-out"
                title="Sign out of this phone?"
                line={googleOnly ? "You'll sign back in with Google, and notifications stop here." : "You'll need your name and password to get back in, and notifications stop here."}
                keep="Stay signed in"
                go="Sign out"
                danger
                onKeep={() => setSigningOut(false)}
                onGo={() => logOutTo(paths.welcome)}
              />
            )}
          </Panel>
        </div>
        {/* Room at the foot, so a link to Account lands it under the bar (PFD R11). */}
        {at === "account" && <div aria-hidden className="h-[220px]" />}
      </Loaded>

      <PushedPage open={yours.open} onClose={yours.close} title="Your shows" back="Your settings">
        <YoursPage home={home} p={p} />
      </PushedPage>
      <PushedPage open={phones.open} onClose={phones.close} title="Your phones and computers" back="Your settings">
        <PhonesPage open={phones.open} />
      </PushedPage>

      <ProfileSheet open={sheet === "profile"} onOpenChange={close} />
      <PasswordSheet open={sheet === "password"} onOpenChange={close} />
      <ReportSheet open={sheet === "report"} onOpenChange={close} />
      <CreditsSheet open={sheet === "credits"} onOpenChange={close} onReport={() => setSheet("report")} />
      <InstallSheet open={sheet === "install"} onOpenChange={close} />
      <AllowSheet open={sheet === "allow"} onOpenChange={close} />
    </div>
  );
}

/** A link to a group: the page paints with that group's heading under the bar, never scrolling after it shows (PFD R11). */
function OpenAt({ id }: { id: string }) {
  const shown = useShown();
  useLayoutEffect(() => {
    if (!shown) return;
    const el = document.querySelector(`[data-section="${id}"]`);
    if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 60), behavior: "instant" });
  }, [shown, id]);
  return null;
}

/** The page's heights while it loads: You, then a heading over a panel, twice. */
function SettingsSkeleton() {
  return (
    <div aria-busy className="animate-pulse px-4 pt-4">
      <div className="flex items-center gap-3.5">
        <div className="size-[52px] rounded-[4px] bg-card" />
        <div className="h-6 w-40 rounded-[3px] bg-card" />
      </div>
      <div className="mt-5 h-[19px] w-36 rounded-[3px] bg-card" />
      <div className="mt-2 h-[112px] rounded-[4px] bg-card" />
      <div className="mt-7 h-[19px] w-28 rounded-[3px] bg-card" />
      <div className="mt-2 h-[204px] rounded-[4px] bg-card" />
      <div className="mt-7 h-[19px] w-32 rounded-[3px] bg-card" />
      <div className="mt-2 h-[68px] rounded-[4px] bg-card" />
    </div>
  );
}

export type { Profile };
