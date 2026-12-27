"use client";

// Making your own face: one page, wherever it opens (the user, 2026-12-25: "just a simple arrow left or right to choose base top eyes mouth then a color picker"; "also have a
// shuffle button"). Your face is the square everybody sees, with an arrow each side of what it changes: by the hair, by the eyes, by the mouth, and who you are at
// the foot. Nothing on it to read. Whatever holds it (page.tsx in the app, src/play/face-page.tsx at /play) opens it, shuts it and keeps what comes back.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Camera, ChevronLeft, ChevronRight, Shuffle, Undo2, X } from "lucide-react";
import { BASES, boxOf, EYES, faceSvg, MOUTH, topsOf } from "../../lib/face/draw";
import { anyFace, codeOf, onto, partsOf, type FaceParts } from "../../lib/faces";
import { PALETTE } from "../../lib/people";

/** What somebody's wearing: their face by its code, their color, and a photo over it. */
export interface Worn {
  code: string;
  colour: string;
  /** `blob`: one that's just been taken, still to be kept. */
  photo?: { url: string; blob?: Blob } | null;
}

/** Each part, how far down the drawing it is (of 92), and how far down its arrows are where the square's a small one: there they stand further apart, so no two touch. */
const PARTS = [["hair", "Top", 21, 11], ["eyes", "Eyes", 50, 37], ["mouth", "Mouth", 68, 61], ["base", "Base", 86, 85]] as const;
type Part = (typeof PARTS)[number][0];
const rowOf = (f: FaceParts, part: Part): readonly string[] => (part === "base" ? BASES : part === "hair" ? topsOf(f.base) : part === "eyes" ? EYES : MOUTH);

/** Its own few rules, kept with it: two builds draw this page, and neither has the other's stylesheet. */
const CSS = `
.face-stage { --way: 1; container-type: inline-size; }
.face-stage[data-way="-1"] { --way: -1; }
.face-turn { top: calc(var(--at) * 100% / 92); height: 52px; }
@container (max-width: 266px) { .face-turn { top: calc(var(--near) * 100% / 92); height: calc(24cqw * 100 / 92); max-height: 46px; } }
/* (Sixteen before the first, seven between: as many as fit at 44 or more, and a half.) */
.face-colours { --fit: 7; grid-auto-columns: calc((100% + 16px - 7px * var(--fit)) / (var(--fit) + 0.5)); scrollbar-width: none; }
.face-colours::-webkit-scrollbar { display: none; }
@media (max-width: 399px) { .face-colours { --fit: 6; } }
@media (max-width: 359px) { .face-colours { --fit: 5; } }
@keyframes face-in { from { transform: translateX(calc(var(--way) * 26px)); opacity: 0; } }
@keyframes face-land { from { transform: scale(1.13); } 60% { transform: scale(0.97); } }
@media (prefers-reduced-motion: no-preference) {
  ${PARTS.map(([p]) => `.face-stage[data-moved="${p}"] .fp-${p}`).join(", ")} { animation: face-in 170ms cubic-bezier(0.2, 0.9, 0.2, 1) backwards; }
  .face-stage[data-moved="landed"] .fp-base { transform-origin: 50px 60px; animation: face-land 260ms cubic-bezier(0.2, 0.9, 0.2, 1) backwards; }
}`;

/** A shuffle going by (there's only ever one of these pages up); any tap stops it. */
let going: ReturnType<typeof setTimeout>[] = [];
const still = () => {
  going.forEach(clearTimeout);
  going = [];
};

const RING = "outline-2 outline-offset-2 outline-foreground";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const BUTTON = `nd-press flex h-[54px] items-center justify-center gap-2.5 rounded-[4px] bg-card text-row font-bold ${FOCUS}`;

/** A face as large as what holds it. */
const Drawn = ({ code, colour, size }: { code: string; colour: string; size: number }) => {
  const f = { ...(partsOf(code) ?? { base: "cat", hair: "none", eyes: "open", mouth: "smile" }), colour };
  return <svg aria-hidden viewBox={boxOf(f, size)} className="block size-full" dangerouslySetInnerHTML={{ __html: faceSvg(f) }} />;
};

export function FaceMaker({ start, onDone, onClose, photoOf, busy = false, problem = null, head }: { /** Along its top, beside the way out. */ head?: ReactNode; start: Worn; onDone: (w: Worn) => void; onClose: () => void; /** A picture made small enough to keep: given, there's a camera. */ photoOf?: (file: File) => Promise<Blob>; /** It's being kept. */ busy?: boolean; problem?: ReactNode }) {
  const [w, setW] = useState<Worn>(start);
  // (Everything you've been, so nothing's lost to one tap too many.)
  const [was, setWas] = useState<Worn[]>([]);
  // (Which part moved last, and which way: it slides in from the arrow you tapped.)
  const [moved, setMoved] = useState<{ part: Part | "all" | "landed"; way: 1 | -1 } | null>(null);
  const [said, setSaid] = useState("");
  const [unread, setUnread] = useState(false);
  useEffect(() => still, []);
  const file = useRef<HTMLInputElement>(null);
  // Your color's in sight as the page opens, and wherever Shuffle or Undo has gone to it.
  const row = useRef<HTMLDivElement>(null), opened = useRef(false), passing = moved?.part === "all";
  useLayoutEffect(() => {
    const box = row.current, on = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !on || passing) return;
    const at = on.offsetLeft - box.offsetLeft - box.scrollLeft;
    if (at < 16 || at + on.offsetWidth > box.clientWidth - 16) box.scrollTo({ left: on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: opened.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
    opened.current = true;
  }, [w.colour, passing]);
  const f = partsOf(w.code) ?? anyFace(() => 0);

  const wear = (next: Partial<Worn>) => {
    still();
    setUnread(false);
    setWas([...was.slice(-200), w]);
    setW({ ...w, ...next });
  };
  const turn = (part: Part, way: 1 | -1) => {
    const row = rowOf(f, part), next = row[(row.indexOf(f[part]) + way + row.length) % row.length];
    setMoved({ part, way });
    setSaid(next);
    wear({ code: codeOf(part === "base" ? onto(f, next) : { ...f, [part]: next }) });
  };
  const anybody = (): Partial<Worn> => ((x) => ({ code: codeOf(x), colour: x.colour }))(anyFace());
  /** Shuffled like a deck: a handful go by, slower and slower, and the last one's yours. */
  const shuffle = () => {
    const last = { ...w, ...anybody() };
    wear(last);
    setSaid("");
    setMoved({ part: "landed", way: 1 });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let at = 0;
    [0, 55, 60, 70, 90, 120, 160].forEach((wait, i, all) => {
      at += wait;
      const end = i === all.length - 1;
      going.push(setTimeout(() => (setMoved({ part: end ? "landed" : "all", way: 1 }), setW(end ? last : { ...last, ...anybody() })), at));
    });
  };
  const undo = () => {
    still();
    setMoved(null);
    setUnread(false);
    setSaid("");
    setW(was[was.length - 1]);
    setWas(was.slice(0, -1));
  };
  const take = async (x: File | undefined) => {
    if (!x || !photoOf) return;
    try {
      const blob = await photoOf(x);
      setMoved(null);
      wear({ photo: { url: URL.createObjectURL(blob), blob } });
    } catch {
      setUnread(true);
    }
    if (file.current) file.current.value = "";
  };

  return (
    <div data-face-maker={w.code} data-face-with={w.photo ? "photo" : "drawn"} className="flex h-full flex-col px-4 pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)] text-foreground">
      <style>{CSS}</style>
      <div className="flex flex-none items-center justify-end gap-2.5 pt-3">
        {head}
        <button type="button" data-face-close aria-label="Close" onClick={onClose} className={`nd-press grid size-11 flex-none place-items-center rounded-full bg-card ${FOCUS}`}>
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="relative grid min-h-0 flex-1 place-items-center">
        <div data-moved={moved?.part} data-way={moved?.way} className="face-stage relative aspect-square w-[calc(100%-108px)] max-[359px]:w-[calc(100%-88px)]" style={{ maxWidth: "min(300px, 42dvh, max(150px, calc(100dvh - 316px)))" }}>
          <span className="absolute inset-0 overflow-hidden rounded-[6px]">
            {w.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- their own small picture
              <img data-face-photo src={w.photo.url} alt="Your photo" draggable={false} className="size-full object-cover" />
            ) : (
              <Drawn code={w.code} colour={w.colour} size={300} />
            )}
          </span>
          {!w.photo &&
            PARTS.map(([part, name, y, near]) =>
              ([-1, 1] as const).map((way) => (
                <button
                  key={part + way}
                  type="button"
                  data-turn={`${part}${way}`}
                  aria-label={`${name}, ${way > 0 ? "next" : "back"}`}
                  onClick={() => turn(part, way)}
                  style={{ "--at": y, "--near": near } as CSSProperties}
                  className={`face-turn nd-press absolute grid w-[54px] max-[359px]:w-11 -translate-y-1/2 place-items-center rounded-[4px] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${way > 0 ? "left-full" : "right-full"}`}
                >
                  {way > 0 ? <ChevronRight className="size-10" strokeWidth={2.75} aria-hidden /> : <ChevronLeft className="size-10" strokeWidth={2.75} aria-hidden />}
                </button>
              ))
            )}
        </div>
        <p role="alert" data-face-problem className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-detail font-semibold text-live [text-shadow:0_1px_3px_#000]">
          {unread ? "Couldn’t read that picture. Try another." : problem}
        </p>
        <p role="status" className="sr-only">
          {said}
        </p>
      </div>
      <div className="mb-4 flex flex-none gap-2">
        {/* (A photo has nothing to shuffle; the row keeps its place.) */}
        <button type="button" data-shuffle onClick={shuffle} className={`${BUTTON} flex-1 ${w.photo ? "invisible" : ""}`}>
          <Shuffle className="size-[21px]" strokeWidth={2.5} aria-hidden />
          Shuffle
        </button>
        <button type="button" data-undo aria-label="Undo" disabled={!was.length} onClick={undo} className={`${BUTTON} w-[58px] flex-none disabled:text-muted-foreground/40`}>
          <Undo2 className="size-[22px]" strokeWidth={2.5} aria-hidden />
        </button>
      </div>
      {/* Two rows that go on past the edge, the next one cut in half there, so it's plain there are more. */}
      <div ref={row} role="group" aria-label="Color" data-colours className="face-colours -mx-4 mb-3 grid flex-none grid-flow-col grid-rows-2 gap-[7px] overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 py-1">
        {PALETTE.map((c) => (
          <button key={c.hex} type="button" data-colour={c.hex} aria-label={c.name} aria-pressed={w.colour === c.hex} onClick={() => (setMoved(null), wear({ colour: c.hex }))} className={`nd-press h-11 rounded-[3px] ${FOCUS} ${w.colour === c.hex ? RING : ""}`} style={{ background: c.hex }} />
        ))}
      </div>
      <div className="flex flex-none items-center gap-2 pb-4">
        {photoOf && (
          <>
            <input ref={file} type="file" accept="image/*" className="sr-only" data-picture-input onChange={(e) => void take(e.target.files?.[0])} tabIndex={-1} aria-hidden />
            <button type="button" data-picture-choose aria-label={w.photo ? "Use another photo" : "Use a photo"} onClick={() => file.current?.click()} className={`nd-press grid size-[58px] flex-none place-items-center rounded-[4px] bg-card ${FOCUS}`}>
              <Camera className="size-6" strokeWidth={2.25} aria-hidden />
            </button>
          </>
        )}
        {w.photo && (
          <button type="button" data-face-drawn aria-label="Use your drawn face" onClick={() => (setMoved(null), wear({ photo: null }))} className={`nd-press size-[58px] flex-none overflow-hidden rounded-[4px] ${FOCUS}`}>
            <Drawn code={w.code} colour={w.colour} size={58} />
          </button>
        )}
        <button type="button" data-face-done data-toast-floor disabled={busy} aria-busy={busy || undefined} onClick={() => (still(), onDone(w))} className="nd-press relative isolate flex min-h-[58px] min-w-0 flex-1 items-center px-4 text-left text-chyron-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
          <span aria-hidden className="absolute inset-0 -z-10 bg-chyron [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />
          <b className="type-caption block whitespace-nowrap text-num-lead leading-none">{busy ? "Saving" : "That’s me"}</b>
        </button>
      </div>
    </div>
  );
}
