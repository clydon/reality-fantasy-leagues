"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AtSign, Download, KeyRound, LogOut, Mail, Monitor, Send, Smartphone, Trash2, User } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { asTyped } from "@/lib/usernames";
import { useInstallPrompt } from "@/lib/use-install-prompt";
import type { Profile } from "../data";
import { paths } from "../routes";
import { useNow } from "../ui/bars";
import { toast } from "../ui/toast";
import { useHydrated } from "../welcome/hooks";
import { useMe } from "../session";
import { InstallSheet, kindHere, when } from "./account";
import { phonesApi, PHONES_KEY, usePhones } from "./api";
import { Ask } from "./controls";
import { DeleteAccountSheet } from "./delete-account";
import { ActionRow, FactRow, Rows, RowsHead, Under, ValueRow } from "./rows";
import { EmailSheet, FirstPasswordSheet, PasswordSheet } from "./sheets";
import { YouPage, type Page } from "./you-page";

// Account, one row into your page (docs/design-round/settings-one-door.md): how you sign in, where you're signed in (on this page since
// the round: it was a page under a page), and the app itself. Your notifications' phones are on Notifications.

const PROFILE = ["new-design", "profile"];

export function AccountPage({ page, p, onEdit }: { page: Page; p: Profile | undefined; onEdit: () => void }) {
  const qc = useQueryClient();
  const me = useMe();
  const now = useNow(false);
  const { standalone } = useInstallPrompt();
  const phones = usePhones(page.open);
  const [sheet, setSheet] = useState<"password" | "first" | "email" | "install" | "delete" | null>(null);
  const [asking, setAsking] = useState<"others" | null>(null);
  // A phone's words until the page has hydrated: the server can't tell a phone from a computer.
  const computer = useHydrated() && kindHere() === "computer";
  const google = p?.account.google;
  const list = phones.data?.signedIn ?? [];
  const others = list.filter((r) => !r.here).length;

  const link = async () => {
    const r = await authClient.linkSocial({ provider: "google", callbackURL: `${paths.settings}?page=account` }).catch(() => null);
    if (!r || r.error) throw new Error("Couldn't open Google. Try again.");
  };
  const sendAgain = async () => {
    const res = await fetch("/api/me/email", { method: "POST" });
    const out = (await res.json().catch(() => ({}))) as { error?: string };
    // Confirmed on another phone since: the row says so.
    if (res.status === 409) return void qc.invalidateQueries({ queryKey: PROFILE });
    if (!res.ok) throw new Error(out.error ?? "Couldn’t send it. Try again.");
    toast("Sent · open it, and tap Confirm my email");
  };
  const signOutOthers = async () => {
    const { signedOut } = await phonesApi.signOutOthers();
    setAsking(null);
    toast(signedOut ? `Signed out of ${signedOut} ${signedOut === 1 ? "other place" : "other places"}` : "Nowhere else to sign out of");
    void qc.invalidateQueries({ queryKey: PHONES_KEY });
    void qc.invalidateQueries({ queryKey: PROFILE });
  };

  return (
    <YouPage page={page} title="Account">
      <Rows data="sign-in">
        {p?.account.username && <ValueRow data="name" icon={User} title="You sign in as" value={asTyped(p.account.username, p.name)} onClick={onEdit} />}
        {/* Where a new password's sent, so one that was never confirmed says so: it may have a slip in it. (What a phone kept from before this was known says neither, and nor does the row.) */}
        {p && (
          <ValueRow
            data="email"
            icon={Mail}
            title={p.account.email ? "Your email" : "Add your email"}
            line={p.account.email ? <span className="[overflow-wrap:anywhere]">{p.account.email}</span> : "So you can get a new password"}
            value={p.account.email && p.account.emailConfirmed === false ? "Not confirmed" : null}
            onClick={() => setSheet("email")}
          />
        )}
        {p?.account.email && p.account.emailConfirmed === false && <ActionRow data="email-again" icon={Send} title="Send the email again" action={sendAgain} />}
        {p?.account.password && <ValueRow data="password" icon={KeyRound} title="Change password" onClick={() => setSheet("password")} />}
        {p && !p.account.password && <ValueRow data="first-password" icon={KeyRound} title="Choose a password" onClick={() => setSheet("first")} />}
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
                    line="They'll need your username and password again."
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

      {!standalone && (
        <Rows data="the-app">
          <ValueRow data="install" icon={Download} title={computer ? "Install the app" : "Add to your Home Screen"} onClick={() => setSheet("install")} />
        </Rows>
      )}

      {/* Last, red, and it opens a page of what it does before it does anything. Nobody's while an admin's acting as them; a site admin's isn't here at all. */}
      {!me.isSuperAdmin && !me.viewingAs && (
        <Rows data="delete">
          <ValueRow leave data="delete-account" icon={Trash2} title="Delete my account" onClick={() => setSheet("delete")} />
        </Rows>
      )}

      <PasswordSheet open={sheet === "password"} onOpenChange={(o) => !o && setSheet(null)} />
      <FirstPasswordSheet open={sheet === "first"} onOpenChange={(o) => !o && setSheet(null)} username={p?.account.username ? asTyped(p.account.username, p.name) : null} onSaved={() => void qc.invalidateQueries({ queryKey: PROFILE })} />
      <EmailSheet open={sheet === "email"} onOpenChange={(o) => !o && setSheet(null)} email={p?.account.email ?? null} confirmed={p?.account.emailConfirmed !== false} password={!!p?.account.password} onSaved={() => void qc.invalidateQueries({ queryKey: PROFILE })} />
      <DeleteAccountSheet open={sheet === "delete"} onOpenChange={(o) => !o && setSheet(null)} />
      <InstallSheet open={sheet === "install"} onOpenChange={(o) => !o && setSheet(null)} />
    </YouPage>
  );
}
