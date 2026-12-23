"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { disablePushOnThisDevice, enablePushOnThisDevice, isIOS, isPushSupported, isStandalone, isThisDeviceSubscribed, notificationPermission } from "@/lib/push-client";
import { canBuzz } from "../show/buzz";
import { toast } from "../ui/toast";

// This phone: whether it can show notifications and whether it's on, turning it on or off, and whether it can vibrate. Notifications'
// page (you-notify.tsx), the reminder ask (show/remind.tsx) and the tour use it.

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

/** Turning this phone on or off, from a tap (the browser's permission prompt needs one). */
export function usePhoneToggle(state: PhoneState, setState: (s: PhoneState) => void) {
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

const never = () => () => {};
/** Whether this phone can vibrate in a watch along (Android's browsers, not an iPhone's): its switch shows only then, since a switch that
 *  does nothing would be a lie. */
export const useCanBuzz = () => useSyncExternalStore(never, canBuzz, () => false);
