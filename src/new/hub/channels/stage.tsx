"use client";

// The picture a channel fills the phone with, and the light it throws down the page (docs/design-round/hub-channels.md). The name is at the
// top, in the same place on every channel: the picture is set to it, never it to the picture. Where our machine has cut the person in it out
// (scripts/show-cuts.js), they stand nearer than what's behind them, and in front of the name wherever it can still be read.
import { memo, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { isShow, type Chan, type Watch } from "@/lib/hub/channels";
import type { SportChannel } from "@/lib/hub/sports";
import { colourField } from "../../sports/team-field";
import { GoTo } from "./enter";
import { Fit, measureAhead, phoneSize, sized } from "./parts";
import { DOOR, named, nameLines, nameOf, shares, shortOf, sportNameOf, stopsShort, tallOf, type Named } from "./shares";
import { Bands, Fields, SportLight } from "./team-picture";

/** The picture's height, under the phone's own bar. */
const H = 640;
export const isShort = () => shortOf(phoneSize());
/** How far down a 16:9 picture its faces start, near enough, where nobody's been cut out of it. */
const FACES = 0.14;
/** How far down a name's letters a head comes to: they're read by their tops. */
const HEAD = 0.3;
/** How much of a name may stand behind someone, and how far down their picture a head has to be: one its own top edge cuts off fades out there. */
const COVER = 0.25;
const CLEAR = 0.08;
/** Why nobody stands in front of a show's name, or null where they do: one person, their head whole, a name on one line and most of it in sight. */
export const behindIt = (cut: Watch["cut"], name: string): "none" | "crowd" | "lines" | "edge" | "cover" | null =>
  !cut ? "none" : !cut.near ? "crowd" : nameLines(name).lines.length > 1 ? "lines" : cut.top < CLEAR ? "edge" : cut.cover > COVER ? "cover" : null;

/** A show with no picture has a colour of its own, the same every time: its field, its poster, its light. */
const HUES = ["#a76bb0", "#5089c9", "#35a596", "#e0703f", "#d1567f", "#6f77d6"];
const hueOf = (id: string) => HUES[[...id].reduce((t, x) => t + x.charCodeAt(0), 0) % HUES.length];
export const plainField = (id: string) => `linear-gradient(155deg, ${colourField(hueOf(id), "lit")}, ${colourField(hueOf(id), "rest")} 78%)`;

/** What each channel drawn throws on the room; the one on screen's is what's seen, and one gives way to the next as the page turns (turn.ts). */
export const Lights = memo(function Lights({ chans }: { chans: Chan[] }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-[340px] top-[240px] -z-20 block overflow-hidden bg-[#06080c] [mask-image:linear-gradient(180deg,#000_60%,transparent)]">
      {chans.map((c) => (
        <Light key={c.id} c={c} />
      ))}
      {/* Under the page's end the room goes dark again, at the same depth the picture's shade leaves off. */}
      <span className="absolute inset-x-0 bottom-0 block h-[340px] bg-[linear-gradient(180deg,rgba(6,8,12,.46),rgba(6,8,12,.94)_78%)]" />
    </span>
  );
});

/** Its poster, a few pixels of it, grown until it's only light. */
const Light = memo(function Light({ c }: { c: Chan }) {
  const w = isShow(c) ? c.w : null;
  return (
      <span data-part="light" data-of={c.id} className="absolute inset-0 block will-change-[opacity]">
        {!w ? (
          !isShow(c) && <SportLight c={c} />
        ) : w.poster || w.art ? (
          // eslint-disable-next-line @next/next/no-img-element -- the season's own poster, its smallest file
          <img src={sized(w.poster ?? w.art!.src, 92)} alt="" className="absolute -inset-10 h-[calc(100%+80px)] w-[calc(100%+80px)] max-w-none object-cover opacity-75 blur-[34px] brightness-[1.15] saturate-[1.7]" />
        ) : (
          <span className="absolute inset-0 block opacity-70" style={{ background: plainField(w.id) }} />
        )}
      </span>
  );
});

/** The channels either side stand ready, so the next one is there under the thumb. What's here says which part of it is which (`data-part`), and turn.ts
 *  puts each where it goes: nothing here is drawn as the page turns. */
export function Pictures({ chans, on }: { chans: Chan[]; on: string }) {
  return (
    <div className="absolute inset-x-0 top-0 -z-10 h-[calc(640px+env(safe-area-inset-top,0px))] overflow-hidden [mask-image:linear-gradient(180deg,#000_52%,transparent_92%)]">
      <div className="absolute inset-x-0 bottom-0 h-[640px]">
        {chans.map((c) => (isShow(c) ? <Picture key={c.id} w={c.w} most={shares(c, phoneSize()).most} on={c.id === on} /> : <SportPicture key={c.id} c={c} on={c.id === on} />))}
      </div>
    </div>
  );
}

/** A part that moves as the page turns is on a layer of its own from the start: making one is what costs a frame. */
const OWN = "will-change-[transform,opacity]";

const SportPicture = memo(function SportPicture({ c, on }: { c: SportChannel; on: boolean }) {
  return (
    <span data-picture={on ? "on" : ""} className="absolute inset-0 block">
      <span data-part="flat" data-of={c.id} className={`block ${OWN} absolute inset-x-0 bottom-0 -top-[env(safe-area-inset-top,0px)] block`}>{c.kind === "team" ? <Fields c={c} /> : <Bands c={c} />}</span>
      <span data-part="name" data-of={c.id} className={`absolute inset-0 block ${OWN}`}>
        <Name {...sportNameOf(c, phoneSize())} />
      </span>
    </span>
  );
});

/** Pictures that are here, decoded: a person is never put up without what's behind them, or there'd be two of them. */
const here = new Set<string>();
const bring = (src: string) => {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => here.add(src));
};
/** Both of a cut-out's pictures, once they're here; null before that, and where they don't come: the picture's whole without them. */
function useCut(cut: Watch["cut"]) {
  const [near, far] = [cut?.near, cut?.far];
  const [, came] = useState(0);
  const ready = !!near && !!far && here.has(near) && here.has(far);
  // (Here as the channel was put up, they're simply there; later, they come up over the picture.)
  const [late] = useState(!ready);
  useEffect(() => {
    if (!near || !far || (here.has(near) && here.has(far))) return;
    let off = false;
    void Promise.all([bring(near), bring(far)]).then(() => !off && came((n) => n + 1), () => {});
    return () => {
      off = true;
    };
  }, [near, far]);
  return ready ? { near, far, late } : null;
}

/** All a picture is made of. */
type Pictured = Pick<Watch, "id" | "name" | "full" | "old" | "art" | "poster" | "cut">;

export const Picture = memo(function Picture({ w, most, on }: { w: Pictured; /** How tall its name may stand. */ most?: number; on: boolean }) {
  const phone = phoneSize();
  const { name: starts, gap, clear, most: usual } = shares("show", phone);
  const [short, room] = [shortOf(phone), most ?? usual];
  const set = nameOf(w, room, phone);
  const wide = !w.old && !!w.art;
  // A crowd: set smaller, for more of them, their heads just under the name, and clear of what's said below.
  const crowd = wide && !!w.cut && !w.cut.near;
  const zoom = (short ? 0.92 : 1.2) * (crowd ? 1 / 1.2 : 1);
  const top = starts + (set.the ? 24 : 0);
  const tall = tallOf({ ...set, the: null }, phone);
  /** Down to the button's foot, and to the words. */
  const [door, words] = [top + tall + gap + DOOR, starts + room + gap + DOOR + clear];
  const cut = useCut(wide ? w.cut : null);
  // One person, a name on one line, most of it still in sight: their head comes up over the lower part of its letters. Anyone else's faces start
  // under it. The place is the same before their pictures are here: nothing moves when they come.
  const front = wide && !behindIt(w.cut, w.name) && !stopsShort(set, phone);
  // (A crowd's start under the button too, so it's on nobody's face, where that leaves them clear of the words.)
  const y = (front ? top + HEAD * tall : crowd ? Math.max(top + tall + 4, Math.min(door + 4, words - 90)) : Math.min(170 + (w.cut?.top ?? FACES) * H * zoom, top + tall - 8)) - (w.cut?.top ?? FACES) * H * zoom;
  const name = <Name {...set} />;
  // (Above a crowd its own picture goes on, turned over: it starts lower than anyone's, and a fade there was an empty band.)
  const edge = y > 0 && !crowd ? { maskImage: `linear-gradient(180deg, transparent ${y}px, #000 ${y + 64}px)` } : undefined;
  return (
    <span data-picture={on ? "on" : ""} data-art-scope={on || undefined} className="absolute inset-0 block">
      {/* What's behind: a wide picture has more of it past the screen's sides, so it goes a little way with the thumb; anything else only gives way. */}
      <span data-part={wide ? "far" : "flat"} data-of={w.id} className={`absolute inset-0 block ${OWN}`}>
      {/* Its own colours above a picture that starts lower down, so there's no edge. */}
      {(wide || w.poster) && (
        // eslint-disable-next-line @next/next/no-img-element -- the picture's smallest file
        <img src={sized(wide ? w.art!.src : w.poster!, 300)} alt="" aria-hidden decoding="async" className="absolute -inset-x-28 -top-[calc(24px+env(safe-area-inset-top,0px))] h-[calc(340px+env(safe-area-inset-top,0px))] w-[calc(100%+224px)] max-w-none object-cover object-top blur-[22px]" />
      )}
      {wide ? (
        <span className="absolute inset-0 block">
          <span className={`ch-far ${WIDE}`} style={edge}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the show's own art, any host; the tune in carries it into the show */}
            <img src={w.art!.src} alt="" draggable={false} decoding="async" data-art={w.id} style={placed(w.art!.x, zoom, y)} />
            {/* eslint-disable-next-line @next/next/no-img-element -- the same picture again */}
            {crowd && y > 0 && <img src={w.art!.src} alt="" aria-hidden draggable={false} decoding="async" className="-scale-y-100" style={placed(w.art!.x, zoom, y - H * zoom + 1)} />}
            {/* eslint-disable-next-line @next/next/no-img-element -- what's behind the person, over them */}
            {cut && <img src={cut.far} alt="" aria-hidden draggable={false} className={cut.late ? "ch-come" : ""} style={placed(w.art!.x, zoom, y)} />}
          </span>
          <Shade />
        </span>
      ) : w.poster ? (
        <>
          {/* A season long over (the show's banner is this year's), or a show with no banner: its poster is its picture, its faces (a little way down it) under the button. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster, any host */}
          <img src={w.poster} alt="" draggable={false} decoding="async" data-art={w.id} className="absolute inset-x-0 h-[540px] w-full object-cover object-[50%_10%] [mask-image:linear-gradient(180deg,transparent,#000_70px,#000_38%,transparent_60%)]" style={{ top: Math.min(156, door - 40) }} />
          <span aria-hidden className="absolute inset-x-0 top-0 h-[230px] bg-[linear-gradient(180deg,rgba(6,8,12,.5)_50%,transparent)]" />
        </>
      ) : (
        <span data-art={w.id} className="absolute inset-0" style={{ background: plainField(w.id) }} />
      )}
      </span>
      {!front && cut && <Near id={w.id} cut={cut} x={w.art!.x} zoom={zoom} y={y} edge={edge} />}
      <span data-part="name" data-of={w.id} className={`absolute inset-0 block ${OWN}`}>
        {name}
      </span>
      {front && cut && <Near id={w.id} cut={cut} x={w.art!.x} zoom={zoom} y={y} edge={edge} />}
    </span>
  );
});

/** The person alone, nearer than their picture: as the page turns they go further than what's behind them. */
const Near = ({ id, cut, x, zoom, y, edge }: { id: string; cut: { near: string; late: boolean }; x: number; zoom: number; y: number; edge: CSSProperties | undefined }) => (
  <span data-near data-part="near" data-of={id} aria-hidden className={`pointer-events-none absolute inset-0 block ${OWN}`}>
    <span className={`${WIDE} ${cut.late ? "ch-come" : ""}`} style={edge}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the same art, the person alone */}
      <img src={cut.near} alt="" draggable={false} style={placed(x, zoom, y)} />
    </span>
  </span>
);

const Shade = () => <span aria-hidden className="absolute inset-y-0 -inset-x-28 bg-[linear-gradient(180deg,rgba(6,8,12,.5),rgba(6,8,12,.36)_30%,transparent_48%)]" />;

/** A picture that goes a little way with the thumb is drawn this much past the screen's sides, and never ends within `ROOM` of them. */
const BLEED = 112;
const ROOM = 84;
const WIDE = "absolute inset-y-0 -inset-x-28 block";

/** (In a box `WIDE`.) Where a 16:9 picture sits so its middle (or what the desk framed) stands in the middle of the phone, whatever the phone's width. */
function placed(x: number, zoom: number, y: number): CSSProperties {
  const h = H * zoom;
  const w = (h * 16) / 9;
  return { position: "absolute", height: h, width: w, maxWidth: "none", objectFit: "cover", top: y, left: `min(${BLEED - ROOM}px, max(calc(100% - ${BLEED - ROOM + w}px), calc(${BLEED}px + (100% - ${2 * BLEED}px) * .52 - ${x * w}px)))` };
}

const Lines = ({ the, lines, max }: Named) => (
  <>
    {the && <span className="type-title ch-the block">{the}</span>}
    {/* (flex: a line as tall as its letters; as text it's never less than type-title's own 48px has.) */}
    {lines.map((l) => (
      <span key={l} className="type-title ch-name flex">
        <Fit max={max}>{l}</Fit>
      </span>
    ))}
  </>
);
const Name = (n: Named): ReactNode => (
  <span aria-hidden className="absolute inset-x-4 block" style={{ top: shares("show", phoneSize()).name }}>
    <Lines {...n} />
  </span>
);

/** The way in, under its name and going with it as the page turns (turn.ts): the name again, unseen, so it stands in its place at any size from the first paint. */
export const Door = memo(function Door({ c, on, enter }: { c: Chan; on: boolean; enter: () => void }) {
  const { name, gap, clear } = shares("show", phoneSize());
  return (
    <span className="block px-4" style={{ paddingTop: `calc(${name}px + env(safe-area-inset-top, 0px))`, paddingBottom: clear }}>
      <span aria-hidden className="invisible block">
        <Lines {...named(c, phoneSize())} />
      </span>
      <span data-part="name" data-of={c.id} {...(on ? { "data-door": c.id } : { "data-beside": c.id, inert: true, "aria-hidden": true })} className="relative z-[1] block w-fit max-w-full will-change-transform" style={{ marginTop: gap }}>
        {c.kind === "league" && c.title ? null : <GoTo c={c} enter={enter} />}
      </span>
    </span>
  );
});

/** The row's names measured once the page has gone quiet, so tuning to one lays nothing out. */
export function useNamesAhead(row: Chan[], stage: { current: HTMLElement | null }) {
  const names = row.map((c) => (isShow(c) ? c.w.name + c.w.full : c.full)).join();
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => {
      void document.fonts?.ready.then(() => {
        const like = off ? null : stage.current?.querySelector<HTMLElement>("[data-picture] [data-fit]");
        if (like) measureAhead(like, row.flatMap((c) => ((n) => n.lines.map((words) => ({ words, max: n.max })))(named(c, phoneSize()))));
      });
    }, 900);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- by the names alone
  }, [names]);
}
