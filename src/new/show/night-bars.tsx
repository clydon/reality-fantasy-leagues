"use client";

import type { Night } from "@/lib/game/alone";
import { epName } from "@/lib/game/show-words";
import type { ShowData } from "../screens/show-space";
import { useSay } from "./say";

const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });

// One person's nights as bars (docs/design-round/l7-p19-alone-shape.md): on their season and on the reveal's slide.

/**
 * A bar a night, the best in green under its number; `best`: a lineup's best possible beside what it got, as an outline. `lit`: the last
 * night is the news (the slide), so it keeps its number too. `onNight`: a night opens.
 */
export function NightBars({ words, nights, height = 72, most = null, $ = "", lit = false, onNight }: { words?: ShowData["words"]; nights: Night[]; height?: number; most?: Map<number, number> | null; $?: string; lit?: boolean; onNight?: (n: number) => void }) {
  const say = useSay();
  const name = (n: number) => (words ? epName(words, n, "short") : `${say.Ep(n, "short")}`);
  // The best night in green, and a few level on it (up to a third of them: more is no best); nothing over nothing.
  const hiest = Math.max(0, ...nights.map((x) => x.points));
  const level = nights.filter((x) => hiest > 0 && x.points === hiest).length;
  const isBest = (x: Night) => nights.length > 1 && hiest > 0 && x.points === hiest && (level === 1 || level <= nights.length / 3);
  const hi = Math.max(1, ...nights.map((x) => Math.max(x.points, most?.get(x.episode) ?? 0)));
  const lo = Math.min(0, ...nights.map((x) => x.points));
  const px = (v: number) => (Math.abs(v) / (hi - lo)) * height;
  const below = px(lo);
  const last = nights.at(-1)?.episode;
  // A number on every bar while they fit; else on the best and the last.
  const all = nights.length <= 8;
  return (
    <div data-nights role={onNight ? undefined : "img"} aria-label={onNight ? undefined : `Your nights: ${nights.map((x) => `${name(x.episode)} ${x.points < 0 ? "−" : "+"}${$}${num(Math.abs(x.points))}`).join(", ")}`} className="flex items-end gap-[3px]">
      {nights.map((x, i) => {
        const top = isBest(x);
        const said = all || top || (lit && x.episode === last);
        const cap = most?.get(x.episode) ?? null;
        const body = (
          <>
            <span className={`type-num block text-center text-badge leading-none ${top ? "text-good" : "text-muted-foreground"} ${said ? "" : "invisible"}`}>
              {x.points < 0 ? "−" : ""}
              {$}
              {num(Math.abs(x.points))}
            </span>
            <span className="relative mx-auto mt-1 block w-full max-w-[34px]" style={{ height: height + 2 }}>
              {cap != null && cap > x.points && <i className="absolute inset-x-0 rounded-t-[2px] shadow-[inset_0_0_0_1.5px_var(--edge)]" style={{ bottom: below, height: px(cap) + 2 }} />}
              <i
                className={`absolute inset-x-0 ${x.points < 0 ? "rounded-b-[2px] bg-muted-foreground" : `rounded-t-[2px] ${top ? "bg-good" : lit && x.episode === last ? "bg-foreground" : lit ? "bg-muted-foreground" : "bg-foreground"}`}`}
                style={x.points < 0 ? { top: height + 2 - below, height: px(x.points) } : { bottom: below, height: px(x.points) + 2 }}
              />
            </span>
            <small className={`mt-1 block text-center text-badge leading-none text-muted-foreground ${nights.length > 14 && i % 5 && x.episode !== last ? "invisible" : ""}`}>{x.episode}</small>
          </>
        );
        return onNight ? (
          <button key={x.episode} type="button" data-night={x.episode} aria-label={`${name(x.episode)}: ${x.points < 0 ? "minus " : ""}${$}${num(Math.abs(x.points))}${top ? ", your best night" : ""}. Opens it.`} onClick={() => onNight(x.episode)} className="nd-press min-w-0 flex-1">
            {body}
          </button>
        ) : (
          <span key={x.episode} aria-hidden className="min-w-0 flex-1">
            {body}
          </span>
        );
      })}
    </div>
  );
}
