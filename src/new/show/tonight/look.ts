// What Tonight A 2.0 plays when it opens (motion.tsx LookProvider keeps your last look and draws it), pure: tests/tonight-look.test.js.

/** How Tonight paints this time: "news" (the choreography), "settled" (no motion: nothing changed), "reduced" (a fade only). */
export type Look = "news" | "settled" | "reduced";

/** What you saw the last time you looked: your mark, where the season was for you, and where each of the couch was. */
export interface LastLook {
  mark: number;
  stage: string;
  people: Record<string, number | null>;
}

/**
 * News since your last look: your own mark or the stage moved (a first look on this device: all of it). Only the couch moved: `ride`,
 * their faces alone. A kept look that can't be read (another version's, a broken one) counts as none. `replay`: as if you'd last
 * looked one episode ago (the recordings); `settled`: painted as it ends.
 */
export function decideLook(now: LastLook, kept: unknown, o: { reduced: boolean; settled?: boolean; replay?: boolean }): { look: Look; ride: boolean; priorMark: number | null; priorPeople: Record<string, number | null> } {
  const back = (n: number | null) => (n == null ? null : Math.max(0, n - 1));
  const k = kept as Partial<LastLook> | null;
  const last: LastLook | null = o.replay
    ? { mark: now.stage === "pre" ? now.mark : back(now.mark)!, stage: "", people: Object.fromEntries(Object.entries(now.people).map(([id, v]) => [id, back(v)])) }
    : k && typeof k === "object" && typeof k.mark === "number"
      ? { mark: k.mark, stage: String(k.stage ?? ""), people: k.people && typeof k.people === "object" ? k.people : {} }
      : null;
  const moved = !last || last.mark !== now.mark || last.stage !== now.stage;
  const couch = !!last && Object.entries(now.people).some(([id, v]) => last.people[id] !== v);
  const look: Look = o.settled || !moved ? "settled" : o.reduced ? "reduced" : "news";
  return { look, ride: !o.settled && !moved && couch && !o.reduced, priorMark: last?.mark ?? null, priorPeople: last?.people ?? {} };
}
