"use client";

// The lab as a page of its own to tap through (scripts/dev-test/levers-lab-static.js --try): a bar over it that says whose phone this is and where, and every
// button on the screens under it goes where it would.
import { useCallback, useMemo, useState } from "react";
import { toast, ToastHost } from "../../ui/toast";
import type { World } from "./couch";
import { Go, type Going, type Q } from "./go";
import { LeversLab } from "./lab";

const PLACES: { id: string; name: string; q: Q }[] = [
  { id: "rose", name: "Rose: Brady’s out", q: { v: "reveal", case: "shared", me: "rose" } },
  { id: "games", name: "Rose, the next day", q: { v: "games", case: "due", me: "rose" } },
  { id: "mo", name: "Mo: Rose needs somebody too", q: { v: "pick", case: "first", me: "mo" } },
  { id: "kim", name: "Kim: at your own pace", q: { v: "reveal", case: "own", me: "kim" } },
  { id: "merge", name: "Kim: the merge", q: { v: "pick", case: "merge", me: "kim" } },
  { id: "runs", name: "Sam, who runs it: replacements", q: { v: "came", stage: "waiting", me: "sam" } },
  { id: "later", name: "Sam, two weeks later", q: { v: "came", stage: "later", me: "sam" } },
  { id: "mid", name: "A game’s settings, halfway", q: { v: "rules", g: "league", at: "mid", me: "sam" } },
  { id: "start", name: "A game’s settings, not started", q: { v: "rules", g: "league", at: "start", me: "sam" } },
  { id: "over", name: "A game’s settings, over", q: { v: "rules", g: "league", at: "text", me: "sam" } },
  { id: "cup", name: "Every setting, one of a kind", q: { v: "every", g: "cup", at: "mid", me: "sam" } },
  { id: "nfl", name: "An NFL league’s settings", q: { v: "nfl", me: "sam" } },
  { id: "week", name: "An NFL league’s waivers", q: { v: "nfl", page: "week", me: "sam" } },
];

export function TryLevers({ world }: { world: World }) {
  const [at, setAt] = useState(PLACES[0].id);
  const [path, setPath] = useState<Q[]>([PLACES[0].q]);
  const [n, setN] = useState(0);
  const q = path[path.length - 1];
  const go = useCallback((to: Q) => (setPath((p) => [...p, { ...p[p.length - 1], ...Object.fromEntries(["open", "only", "got", "compare", "page", "stage", "case"].map((k) => [k, undefined])), ...to }]), setN((x) => x + 1)), []);
  const back = useCallback(() => (setPath((p) => (p.length > 1 ? p.slice(0, -1) : p)), setN((x) => x + 1)), []);
  const going = useMemo<Going>(() => ({ go, back, live: true }), [go, back]);
  const clean = Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined));
  return (
    <Go.Provider value={going}>
      <div className="lv-bar">
        <label htmlFor="lv-where">Whose phone</label>
        <select
          id="lv-where"
          value={at}
          onChange={(e) => {
            const p = PLACES.find((x) => x.id === e.target.value)!;
            toast.dismiss();
            setAt(p.id);
            setPath([p.q]);
            setN((x) => x + 1);
          }}
        >
          {PLACES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <LeversLab key={n} world={world} q={clean} />
      <ToastHost />
    </Go.Provider>
  );
}
