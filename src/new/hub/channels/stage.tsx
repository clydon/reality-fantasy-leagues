"use client";

// The picture a channel fills the phone with, and the light it throws down the page (docs/design-round/hub-channels.md). The name is at the
// top, in the same place on every channel: the picture is set to it, never it to the picture. (The person standing in front of the name is
// slice 6: until then every name is in front, whole.)
import { memo, useEffect, type CSSProperties, type ReactNode } from "react";
import { isShow, type Chan, type Watch } from "@/lib/hub/channels";
import { versusLines, type SportChannel } from "@/lib/hub/sports";
import { colourField } from "../../sports/team-field";
import { Fit, measureAhead, nameLines, phoneSize, sized } from "./parts";
import { Bands, Fields, SportLight } from "./team-picture";

/** The stage's height, under the phone's own bar. */
const H = 640;
/** Where every channel's name starts. */
const NAME = 88;
/** A short phone (its own bars showing, or a small one: channels.css has the same line): the name and the picture are smaller, so the words
 *  that stand on the row stay clear of both. */
export const isShort = () => phoneSize().h < 740;
/** How far down a 16:9 picture its faces start, near enough. */
const FACES = 0.14;

/** A show with no picture has a colour of its own, the same every time: its field, its poster, its light. */
const HUES = ["#a76bb0", "#5089c9", "#35a596", "#e0703f", "#d1567f", "#6f77d6"];
const hueOf = (id: string) => HUES[[...id].reduce((t, x) => t + x.charCodeAt(0), 0) % HUES.length];
export const plainField = (id: string) => `linear-gradient(155deg, ${colourField(hueOf(id), "lit")}, ${colourField(hueOf(id), "rest")} 78%)`;

/** What the channel throws on the room: its poster, a few pixels of it, grown until it's only light. */
export const Light = memo(function Light({ c, moved }: { c: Chan; moved: boolean }) {
  const w = isShow(c) ? c.w : null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-[340px] top-[240px] -z-20 block overflow-hidden bg-[#06080c] [mask-image:linear-gradient(180deg,#000_60%,transparent)]">
      <span key={c.id} className={`absolute inset-0 block ${moved ? "ch-fade" : ""}`}>
        {!w ? (
          !isShow(c) && <SportLight c={c} />
        ) : w.poster || w.art ? (
          // eslint-disable-next-line @next/next/no-img-element -- the season's own poster, its smallest file
          <img src={sized(w.poster ?? w.art!.src, 92)} alt="" className="absolute -inset-10 h-[calc(100%+80px)] w-[calc(100%+80px)] max-w-none object-cover opacity-75 blur-[34px] brightness-[1.15] saturate-[1.7]" />
        ) : (
          <span className="absolute inset-0 block opacity-70" style={{ background: plainField(w.id) }} />
        )}
      </span>
      {/* Under the page's end the room goes dark again, at the same depth the picture's shade leaves off. */}
      <span className="absolute inset-x-0 bottom-0 block h-[340px] bg-[linear-gradient(180deg,rgba(6,8,12,.46),rgba(6,8,12,.94)_78%)]" />
    </span>
  );
});

/** The channels either side stand ready, so the next one is there the moment it's asked for. */
export function Pictures({ row, i, dir }: { row: Chan[]; i: number; dir: number }) {
  return (
    <div className="absolute inset-x-0 top-0 -z-10 h-[calc(640px+env(safe-area-inset-top,0px))] overflow-hidden [mask-image:linear-gradient(180deg,#000_52%,transparent_92%)]">
      <div className="absolute inset-x-0 bottom-0 h-[640px]">
        {row.map((c, n) => (Math.abs(n - i) > 1 ? null : isShow(c) ? <Picture key={c.id} w={c.w} on={n === i} dir={dir} /> : <SportPicture key={c.id} c={c} on={n === i} dir={dir} />))}
      </div>
    </div>
  );
}

/** A channel's name as it's set: its lines, and the most each may stand. */
function nameOf(w: Watch, short: boolean) {
  if (w.old) return { the: null, lines: [w.full], max: short ? 52 : 64 };
  const { the, lines } = nameLines(w.name);
  return { the, lines, max: lines.length > 1 ? (short ? 58 : 84) : short ? 92 : 118 };
}

/** A sport's: a team's game as its name, both teams whole at any length (its own, while its game's on its way); a league by its own. */
const sportNameOf = (c: SportChannel, short: boolean) => (c.kind === "team" && c.match ? ((lines) => ({ lines, max: short ? (lines.length > 1 ? 44 : 52) : 64 }))(versusLines(c.match)) : { lines: nameLines(c.name).lines, max: short ? 92 : 118 });

// The next picture comes in over the last, which stays whole under it: a fade through black is a flicker under a thumb.
const over = (on: boolean) => ({ opacity: on ? 1 : 0, transition: on ? "opacity .24s ease" : "opacity 0s linear .26s", zIndex: on ? 2 : 1 }) as const;

const SportPicture = memo(function SportPicture({ c, on, dir }: { c: SportChannel; on: boolean; dir: number }) {
  const { lines, max } = sportNameOf(c, isShort());
  return (
    <span data-picture={on ? "on" : ""} className="ch-t absolute inset-0 block" style={over(on)}>
      <span className="absolute inset-x-0 bottom-0 -top-[env(safe-area-inset-top,0px)] block">{c.kind === "team" ? <Fields c={c} short={isShort()} /> : <Bands c={c} short={isShort()} />}</span>
      <span className={`block ${on && dir ? "ch-in" : ""}`} style={{ "--ch-dx": `${dir * 24}px` } as CSSProperties}>
        <Name the={null} lines={lines} max={max} />
      </span>
    </span>
  );
});

const Picture = memo(function Picture({ w, on, dir }: { w: Watch; on: boolean; dir: number }) {
  const short = isShort();
  const { the, lines, max } = nameOf(w, short);
  // How far down the name reaches, near enough: the picture starts its faces under it.
  const foot = NAME + (the ? 24 : 0) + lines.reduce((t, l) => t + Math.min(max, 358 / (l.length * 0.47)) * 0.84, 0);
  const zoom = short ? 0.92 : 1.2;
  const y = Math.min(170, foot - 8 - FACES * H * zoom);
  const name = <Name the={the} lines={lines} max={max} />;
  const wide = !w.old && !!w.art;
  return (
    <span data-picture={on ? "on" : ""} data-art-scope={on || undefined} className="ch-t absolute inset-0 block" style={over(on)}>
      {/* Its own colours above a picture that starts lower down, so there's no edge. */}
      {(wide || w.poster) && (
        // eslint-disable-next-line @next/next/no-img-element -- the picture's smallest file
        <img src={sized(wide ? w.art!.src : w.poster!, 300)} alt="" aria-hidden decoding="async" className="absolute -inset-x-6 -top-[calc(24px+env(safe-area-inset-top,0px))] h-[calc(340px+env(safe-area-inset-top,0px))] w-[calc(100%+48px)] max-w-none object-cover object-top blur-[22px]" />
      )}
      {wide ? (
        <span className={`absolute inset-0 block ${on ? "ch-slide" : ""}`} style={{ "--ch-dx": `${dir * 54}px` } as CSSProperties}>
          <span className="ch-far absolute inset-0 block" style={y > 0 ? { maskImage: `linear-gradient(180deg, transparent ${y}px, #000 ${y + 64}px)` } : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the show's own art, any host; the tune in carries it into the show */}
            <img src={w.art!.src} alt="" draggable={false} decoding="async" data-art={w.id} style={placed(w.art!.x, zoom, y)} />
          </span>
          <Shade />
        </span>
      ) : w.poster ? (
        <>
          {/* A season long over (the show's banner is this year's), or a show with no banner: its poster is its picture. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster, any host */}
          <img src={w.poster} alt="" draggable={false} decoding="async" data-art={w.id} className="absolute inset-x-0 top-[94px] h-[540px] w-full object-cover object-[50%_10%] [mask-image:linear-gradient(180deg,transparent,#000_70px,#000_38%,transparent_60%)]" />
          <span aria-hidden className="absolute inset-x-0 top-0 h-[230px] bg-[linear-gradient(180deg,rgba(6,8,12,.5)_50%,transparent)]" />
        </>
      ) : (
        <span data-art={w.id} className="absolute inset-0" style={{ background: plainField(w.id) }} />
      )}
      {/* The name slides a little as the channel comes in. */}
      <span className={`block ${on && dir ? "ch-in" : ""}`} style={{ "--ch-dx": `${dir * 24}px` } as CSSProperties}>
        {name}
      </span>
    </span>
  );
});

const Shade = () => <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,8,12,.5),rgba(6,8,12,.36)_30%,transparent_48%)]" />;

/** Where a 16:9 picture sits so its middle (or what the desk framed) stands in the middle of the phone, whatever the phone's width. */
function placed(x: number, zoom: number, y: number): CSSProperties {
  const h = H * zoom;
  const w = (h * 16) / 9;
  return { position: "absolute", height: h, width: w, maxWidth: "none", objectFit: "cover", top: y, left: `min(0px, max(calc(100% - ${w}px), calc(52% - ${x * w}px)))` };
}

function Name({ the, lines, max }: { the: string | null; lines: string[]; max: number }): ReactNode {
  return (
    <span aria-hidden className="absolute inset-x-4 block" style={{ top: NAME }}>
      {the && <span className="type-title ch-the block">{the}</span>}
      {lines.map((l) => (
        <span key={l} className="type-title ch-name block">
          <Fit max={max}>{l}</Fit>
        </span>
      ))}
    </span>
  );
}

/** The row's names measured once the page has gone quiet, so tuning to one lays nothing out. */
export function useNamesAhead(row: Chan[], stage: { current: HTMLElement | null }) {
  const names = row.map((c) => (isShow(c) ? c.w.name + c.w.full : c.full)).join();
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => {
      void document.fonts?.ready.then(() => {
        const like = off ? null : stage.current?.querySelector<HTMLElement>("[data-picture] [data-fit]");
        if (like) measureAhead(like, row.flatMap((c) => ((n) => n.lines.map((words) => ({ words, max: n.max })))(isShow(c) ? nameOf(c.w, isShort()) : sportNameOf(c, isShort()))));
      });
    }, 900);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- by the names alone
  }, [names]);
}

const asked = new Set<string>();
/** The rest of the row's pictures, brought in while a thumb is on it (nearest first), so the one it stops on is there. Nothing's asked for
 *  before then: most visits never leave the first channel. */
export function usePicturesAhead(row: Chan[], i: number, on: boolean) {
  useEffect(() => {
    if (!on) return;
    let off = false;
    const near = row.map((c, n) => ({ c, d: Math.abs(n - i) })).sort((a, b) => a.d - b.d);
    void (async () => {
      for (const { c } of near) {
        const src = !isShow(c) ? null : c.w.old ? c.w.poster : (c.w.art?.src ?? c.w.poster);
        if (off) return;
        if (!src || asked.has(src)) continue;
        asked.add(src);
        const img = new Image();
        img.src = src;
        await img.decode().catch(() => {});
      }
    })();
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- from where the thumb came down; the rest follow in turn
  }, [on]);
}
