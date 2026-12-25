import { useMemo, useSyncExternalStore } from "react";
import { HERE, nightKey, onParty, readHere, readNight, type Here, type OnPhone } from "../lib/party";

const textAt = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
/** What's written there, as it changes in this tab or another. */
const useText = (key: string) => useSyncExternalStore(onParty, () => textAt(key), () => null);

/** Who's signed in, as the app left word on this phone (src/lib/party.ts); null: nobody, or not known yet. Nothing's asked of anybody. */
export function useHere(): Here | null {
  const text = useText(HERE);
  return useMemo(() => (text ? readHere() : null), [text]);
}
/** Tonight, on this phone. */
export function useNight(letters: string): OnPhone | null {
  const text = useText(nightKey(letters));
  return useMemo(() => (text ? readNight(letters) : null), [text, letters]);
}
