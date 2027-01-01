"use client";

import { useEffect } from "react";
import { renewPushOnThisDevice } from "@/lib/push-client";

/** A phone that signed up for notifications before our keys changed signs up again as the app opens, once the page has settled: nothing
 *  is asked and nothing is shown. `id` null: an admin looking as somebody. */
export function PhoneSignUp({ id }: { id: string | null }) {
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => void renewPushOnThisDevice(id), 4000);
    return () => clearTimeout(t);
  }, [id]);
  return null;
}
