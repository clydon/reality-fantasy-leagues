"use client";

import { useState } from "react";
import { useInstallPrompt } from "@/lib/use-install-prompt";
import { ADD_TO_HOME_ART } from "../show/remind";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { Segmented } from "./controls";

// The two sheets that show you how, step by step, for the phone in your hand first: Install the app (settings Round 1, A5) and Allow
// notifications where the browser blocks them. Account (you-account.tsx) and Notifications (you-notify.tsx) open them.

/** "2 days ago", "Nov 18" (the bell's words, said in full). */
export function when(iso: string | null, now: number) {
  if (!iso) return "";
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} minutes ago`;
  if (m < 24 * 60) return `${Math.round(m / 60)} ${Math.round(m / 60) === 1 ? "hour" : "hours"} ago`;
  if (m < 7 * 24 * 60) return `${Math.round(m / (24 * 60))} ${Math.round(m / (24 * 60)) === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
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

export function kindHere(): Kind {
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
