"use client";

// The night an episode aired, for someone on their own with a show (docs/design-round/hub-channels.md: the fifth line's last word): that Reddit
// talked about it, and a tap reads what it liked most, up to that episode. Whether there was a thread is asked once an episode and kept on the
// phone, so the line is simply there the next time (nothing in the first view moves for it).
import { memo, useEffect, useState } from "react";
import type { Watch } from "@/lib/hub/channels";
import { hourOf } from "../../clock";
import { useNightSaid, useNightThere } from "../../data";
import { useNameCover, useRedditText } from "../../sports/live-view";
import { RedditChatLine } from "../../ui/live-chat";
import { Sheet } from "../../ui/sheet";

export interface Night {
  w: Watch;
  n: number;
}

const DAY = 86_400_000;
const keyOf = (season: string, n: number) => `gys.night:${season}:${n}`;
/** As this phone last heard: a thread, or none (asked again a day on); null not known. */
function known(season: string, n: number): boolean | null {
  try {
    const [there, at] = (localStorage.getItem(keyOf(season, n)) ?? "").split("|");
    return there === "1" ? true : there === "0" && Date.now() - Number(at) < DAY ? false : null;
  } catch {
    return null;
  }
}

/** Whether Reddit talked about it that night; null while that isn't known. Asked for a moment after the channel's up, never in its way. */
export function useNight(season: string | null, n: number | null, on: boolean): boolean | null {
  const [was] = useState(() => (season && n && typeof window !== "undefined" ? known(season, n) : null));
  const [asked, setAsked] = useState(false);
  const want = on && !!season && !!n && was == null;
  useEffect(() => {
    if (!want) return;
    const t = setTimeout(() => setAsked(true), 1200);
    return () => clearTimeout(t);
  }, [want]);
  const there = useNightThere(season, n, want && asked).data?.there;
  useEffect(() => {
    if (there == null || !season || !n) return;
    try {
      localStorage.setItem(keyOf(season, n), `${there ? 1 : 0}|${Date.now()}`);
    } catch {
      // storage off: asked again next time
    }
  }, [there, season, n]);
  return was ?? there ?? null;
}

export const NightSheet = memo(function NightSheet({ x, onClose }: { x: Night | null; onClose: () => void }) {
  // The one it was opened on stays in it as it goes.
  const [last, setLast] = useState(x);
  if (x && x !== last) setLast(x);
  const s = x ?? last;
  return (
    <Sheet open={!!x} onOpenChange={(o) => !o && onClose()} title="What Reddit said" subtitle={s ? `${s.w.full}, ${s.w.word} ${s.n}, the night it aired` : ""}>
      {s && <Said key={`${s.w.id}|${s.n}`} x={s} />}
    </Sheet>
  );
});

function Said({ x }: { x: Night }) {
  const q = useNightSaid(x.w.id, x.n);
  const masked = useRedditText();
  // (Reddit keeps the slash that kept a mark from being one.)
  const text = (t: string) => masked(t.replace(/\\([*_~^#>\\])/g, "$1"));
  const cover = useNameCover(q.data?.names ?? []);
  const said = q.data?.said ?? [];
  if (q.isPending)
    return (
      <div aria-busy className="animate-pulse motion-reduce:animate-none">
        <p role="status" className="sr-only">Loading what Reddit said</p>
        {[0, 1, 2, 3, 4].map((k) => (
          <div key={k} className="mt-4 h-10 rounded-[3px] bg-foreground/10" />
        ))}
      </div>
    );
  if (!said.length) return <p className="pb-4 text-row text-muted-foreground">{q.isError ? "Reddit didn’t answer. Try again in a minute." : "Nothing much was said that night."}</p>;
  return (
    <ul data-night-said={said.length} className="flex flex-col gap-4 pb-4">
      {said.map((c, i) => (
        <RedditChatLine key={c.id} c={c} when={hourOf(c.at).replace(/ (AM|PM)$/, "")} text={text} fresh={false} run={said[i - 1]?.sub === c.sub} cover={cover} />
      ))}
    </ul>
  );
}
