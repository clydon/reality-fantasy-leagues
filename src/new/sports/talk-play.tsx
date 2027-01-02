"use client";

// A play, as a line of the talk (lib/sports/talk-plays.ts): its yards or its points, whose it was, and what it was in a few words. Quieter than anything somebody says.
import { memo } from "react";
import type { ToldPlay } from "@/lib/sports/talk-plays";

export const TalkPlay = memo(
  function TalkPlay({ t, abbr }: { t: ToldPlay; abbr: string | null }) {
    if (t.team === null) return <li data-talk-play={t.play.id} className="pl-[42px] text-body-small font-bold text-muted-foreground">{t.words}</li>;
    return (
      <li data-talk-play={t.play.id} data-scored={t.score ? "" : undefined} className={`flex items-baseline gap-2 text-body-small ${t.score ? "text-foreground" : "text-muted-foreground"}`}>
        <span className={`type-num w-[34px] flex-none text-right text-num-row ${t.n && t.n > 0 ? "text-good" : t.n && t.n < 0 ? "text-live" : ""}`}>{t.n == null ? "" : t.n > 0 ? `+${t.n}` : t.n < 0 ? `−${-t.n}` : 0}</span>
        {abbr && <span className="min-w-8 flex-none font-bold">{abbr}</span>}
        <span className={`min-w-0 flex-1 leading-snug ${t.score ? "font-bold" : ""}`}>{t.words}</span>
        {t.score && <b className="type-num flex-none text-num-row">{t.score.join("–")}</b>}
      </li>
    );
  },
  (a, b) => a.abbr === b.abbr && a.t.words === b.t.words && a.t.n === b.t.n && String(a.t.score) === String(b.t.score)
);
