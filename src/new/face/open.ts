// Opening somebody's card from anywhere on a show (face-host.tsx draws it, over whatever's there). A game's own sheets open it as one of their levels
// (show/game-sheets.tsx), and a list a tap picks from beside itself, with the button that picks in its foot: the card is the same.
import { useSyncExternalStore } from "react";
import type { From } from "./model";

export interface OpenedFace {
  seasonId: string;
  name: string;
  from: From;
}
let store: { face: OpenedFace | null; open: boolean; k: number } = { face: null, open: false, k: 0 };
const SERVER = store;
const listeners = new Set<() => void>();
const set = (next: typeof store) => {
  store = next;
  listeners.forEach((l) => l());
};

/** `from`: what was tapped, open on the card and marked where it always is. */
export const openFace = (seasonId: string, name: string, from: From = {}) => set({ face: { seasonId, name, from }, open: true, k: store.k + 1 });
/** Kept while it slides away. */
export const closeFace = () => store.open && set({ ...store, open: false });

export const useOpenedFace = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
