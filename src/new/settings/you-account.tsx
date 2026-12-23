"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AtSign, Download, KeyRound, LogOut, Monitor, MonitorSmartphone, Smartphone, User } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useInstallPrompt } from "@/lib/use-install-prompt";
import { switchDesign, type Profile } from "../data";
import { paths } from "../routes";
import { useNow } from "../ui/bars";
import { toast } from "../ui/toast";
import { useHydrated } from "../welcome/hooks";
import { InstallSheet, kindHere, when } from "./account";
import { phonesApi, PHONES_KEY, usePhones } from "./api";
import { Ask } from "./controls";
import { ActionRow, FactRow, Rows, RowsHead, Under, ValueRow } from "./rows";
import { PasswordSheet } from "./sheets";
import { YouPage, type Page } from "./you-page";

// Account, one row into your page (docs/design-round/settings-one-door.md): how you sign in, where you're signed in (on this page since
// the round: it was a page under a page), and the app itself. Your notifications' phones are on Notifications.

export function AccountPage({ page, p, onEdit }: { page: Page; p: Profile | undefined; onEdit: () => void }) {
  const qc = useQueryClient();
  const now = useNow(false);
  const { standalone } = useInstallPrompt();
  const phones = usePhones(page.open);
  const [sheet, setSheet] = useState<"password" | "install" | null>(null);
  const [asking, setAsking] = useState<"others" | "classic" | null>(null);
  // A phone's words until the page has hydrated: the server can't tell a phone from a computer.
  const computer = useHydrated() && kindHere() === "computer";
  const google = p?.account.google;
  const list = phones.data?.signedIn ?? [];
  const others = list.filter((r) => !r.here).length;

  const link = async () => {
    const r = await authClient.linkSocial({ provider: "google", callbackURL: `${paths.settings}?page=account` }).catch(() => null);
    if (!r || r.error) throw new Error("Couldn't open Google. Try again.");
  };
  const signOutOthers = async () => {
    const { signedOut } = await phonesApi.signOutOthers();
    setAsking(null);
    toast(signedOut ? `Signed out of ${signedOut} ${signedOut === 1 ? "other place" : "other places"}` : "Nowhere else to sign out of");
    void qc.invalidateQueries({ queryKey: PHONES_KEY });
    void qc.invalidateQueries({ queryKey: ["new-design", "profile"] });
  };

  return (
    <YouPage page={page} title="Account">
      <Rows data="sign-in">
        {p?.account.username && <ValueRow data="name" icon={User} title="You sign in as" value={p.account.username} onClick={onEdit} />}
        {p?.account.password && <ValueRow data="password" icon={KeyRound} title="Change password" onClick={() => setSheet("password")} />}
        {google?.linked && <FactRow data="google" icon={AtSign} title="Google" value="Linked" />}
        {google?.available && !google.linked && <ActionRow data="google" icon={AtSign} title="Sign in with Google too" action={link} />}
      </Rows>

      <section>
        <RowsHead>Signed in on</RowsHead>
        <Rows data="phones">
          {phones.data ? (
            <>
              {list.map((r) => (
                <FactRow key={r.id} data={r.here ? "here" : `on-${r.id}`} icon={/mac|windows|linux|computer|chromebook/i.test(r.name) || (r.here && computer) ? Monitor : Smartphone} title={r.name !== "A device" ? r.name : r.here ? (computer ? "This computer" : "This phone") : "Another phone or computer"} value={r.here ? (r.name === "A device" ? null : computer ? "This computer" : "This phone") : r.at ? when(r.at, now) : null} />
              ))}
              {others > 0 && <ValueRow leave data="sign-out-others" icon={LogOut} title="Sign out everywhere else" onClick={() => setAsking("others")} />}
              {asking === "others" && (
                <Under data="others">
                  <Ask
                    data="sign-out-others"
                    title={`Sign out of ${others === 1 ? "the other one" : `the other ${others}`}?`}
                    line="They'll need your name and password again."
                    keep="Keep them"
                    go="Sign them out"
                    danger
                    onKeep={() => setAsking(null)}
                    action={signOutOthers}
                  />
                </Under>
              )}
            </>
          ) : (
            <div aria-busy className="h-[54px] animate-pulse bg-card motion-reduce:animate-none" />
          )}
        </Rows>
      </section>

      <Rows data="the-app">
        {!standalone && <ValueRow data="install" icon={Download} title={computer ? "Install the app" : "Add to your Home Screen"} onClick={() => setSheet("install")} />}
        {/* The whole app changes on it: it asks first (a thumb slip did it once). */}
        <ValueRow data="classic" icon={MonitorSmartphone} title="Switch to the older design" onClick={() => setAsking("classic")} />
        {asking === "classic" && (
          <Under data="classic">
            <Ask
              data="classic"
              title="Switch to the older design?"
              line="Bingo and Weekly Calls aren't in it."
              keep="Stay here"
              go="Switch"
              onKeep={() => setAsking(null)}
              action={() => switchDesign("classic")}
            />
          </Under>
        )}
      </Rows>

      <PasswordSheet open={sheet === "password"} onOpenChange={(o) => !o && setSheet(null)} />
      <InstallSheet open={sheet === "install"} onOpenChange={(o) => !o && setSheet(null)} />
    </YouPage>
  );
}
