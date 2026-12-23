"use client";

// The row of posters (docs/design-round/hub-channels.md). A tap tunes to one; a thumb sliding the row tunes through them as it goes, the lit
// edge travelling with it. Mine first, by what they need; past a gap, what only the others watch, their faces on it; at the end, the shelf
// of finished ones. The row scrolls by itself (the browser's own scrolling): nothing here is drawn while it moves but the lit edge.
import { memo, useCallback, useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import { isShow, type Chan, type Person, type Watch } from "@/lib/hub/channels";
import { names } from "@/lib/hub/words";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { openWatching } from "../../watching/sheets";
import { EASE, Face, sized, useSince } from "./parts";
import { plainField } from "./stage";
import { SportPoster } from "./team-picture";

const TILE = 78;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Row({ row, here, finished, i, go, enter, onShelf, onThumb }: { row: Chan[]; /** Who's in one of them now, by show. */ here: Map<string, Person[]>; finished: Watch[]; i: number; go: (id: string, by: "tap" | "thumb") => void; /** The poster that's lit already: a second tap goes in. */ enter: () => void; onShelf: () => void; onThumb: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const thumb = useRef(false);
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const at = useRef(i);
  const latest = useRef({ row, go, enter });
  useEffect(() => {
    at.current = i;
    latest.current = { row, go, enter };
  });
  // Changed from outside the row (a tap, the fifth line, the hub opening on another): the row goes with it.
  const n = row.length;
  useEffect(() => {
    const el = box.current;
    if (!el || thumb.current) return;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollTo({ left: n > 1 ? (i / (n - 1)) * max : 0, behavior: still() ? "auto" : "smooth" });
  }, [i, n]);
  /** The slide's over once the row has stopped by itself and no finger's on it. */
  const settle = () => {
    if (rest.current) clearTimeout(rest.current);
    rest.current = setTimeout(() => (thumb.current = false), 180);
  };
  const onScroll = () => {
    const el = box.current;
    if (!thumb.current || !el) return;
    settle();
    const { row, go } = latest.current;
    const max = el.scrollWidth - el.clientWidth;
    if (max < TILE) return;
    const k = Math.round((Math.max(0, Math.min(max, el.scrollLeft)) / max) * (row.length - 1));
    if (k === at.current) return;
    at.current = k;
    go(row[k].id, "thumb");
  };
  const down = () => {
    if (rest.current) clearTimeout(rest.current);
    thumb.current = true;
    onThumb();
  };
  const onTile = useCallback((id: string) => {
    thumb.current = false;
    const { row, go, enter } = latest.current;
    if (row[at.current]?.id === id) enter();
    else go(id, "tap");
  }, []);
  return (
    <div ref={box} data-row data-your-shows onScroll={onScroll} onTouchStart={down} onTouchEnd={settle} onTouchCancel={settle} onWheel={(e) => Math.abs(e.deltaX) > Math.abs(e.deltaY) && down()} className="mt-1 flex touch-pan-x touch-pan-y touch-pinch-zoom gap-2 overflow-x-auto overscroll-x-contain px-4 pb-3 pt-3 [scrollbar-width:none]">
      {row.map((c, k) => (
        <Tile key={c.id} c={c} here={here.get(c.id)} on={k === i} by={Math.abs(k - i) <= 1} gap={k > 0 && c.theirs && !row[k - 1].theirs} onTile={onTile} />
      ))}
      {/* One is that show, with the word for it, and its own page behind it. More are a pile, fanned out so no one of them is the poster its words are under. */}
      {finished.length === 1 && (
        <NavLink href={paths.show(finished[0].id)} data-tile="finished" data-finished="1" aria-label={`${finished[0].full}, finished`} className="nd-press ml-3 block w-[70px] flex-none text-center">
          <span className="relative block h-[98px] overflow-hidden rounded-[4px] bg-card">
            <Poster w={finished[0]} dim={0.4} />
          </span>
          <span className="ch-tag mt-1.5 block whitespace-nowrap font-semibold text-white/80">Finished</span>
        </NavLink>
      )}
      {finished.length > 1 && (
        <button type="button" data-tile="finished" data-finished={finished.length} onClick={onShelf} aria-label={`${finished.length} finished shows: ${finished.map((w) => w.full).join(", ")}`} className="nd-press ml-3 block w-[112px] flex-none text-center">
          <span className="relative block h-[98px]">
            {finished.slice(0, 3).map((w, k, all) => (
              <span key={w.id} className="absolute left-1/2 top-3 block h-[78px] w-[54px] origin-[50%_130%] overflow-hidden rounded-[4px] bg-card shadow-[0_2px_8px_rgba(0,0,0,.65)]" style={{ marginLeft: -27, transform: `rotate(${(k - (all.length - 1) / 2) * 17}deg)` }}>
                <Poster w={w} dim={0.3} />
              </span>
            ))}
          </span>
          <span className="ch-tag mt-1.5 block whitespace-nowrap font-semibold text-white/80">{finished.length} finished shows</span>
        </button>
      )}
      {/* Always in sight, the posters going by behind it. */}
      <button type="button" data-add data-add-show-poster aria-label="Add a show" onClick={() => openWatching({ kind: "add" })} className="nd-press sticky -right-4 z-[2] -mr-4 ml-1 flex w-[58px] flex-none flex-col justify-start text-center">
        <span className="grid h-[98px] content-center justify-items-center gap-1 rounded-l-[4px] bg-[#2a303d] shadow-[-6px_0_16px_4px_rgba(6,8,12,.6)]">
          <Plus className="size-6" strokeWidth={2.5} aria-hidden />
          <span className="ch-tag font-bold leading-none">Add</span>
        </span>
      </button>
    </div>
  );
}

/** A season's poster, or its name on its own colour; `dim`: how far it stands back. */
export function Poster({ w, dim = 0 }: { w: Watch; dim?: number }) {
  return (
    <>
      {w.poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- the season's own poster, any host
        <img src={sized(w.poster, 342)} alt="" draggable={false} decoding="async" className="size-full object-cover" />
      ) : (
        <span className="type-caption grid size-full place-items-center px-1 text-detail leading-none text-white" style={{ background: plainField(w.id) }}>
          {w.name}
        </span>
      )}
      {w.place && (
        <span aria-hidden className="absolute inset-x-0 top-0 truncate bg-[rgba(6,8,12,.78)] px-1 pb-0.5 pt-1.5 text-center text-badge font-bold text-white">
          {w.place}
        </span>
      )}
      <span aria-hidden className="ch-t absolute inset-0 bg-[#0a0d13]" style={{ opacity: dim, transition: "opacity .3s ease" }} />
    </>
  );
}

const Tile = memo(function Tile({ c, here, on, by, gap, onTile }: { c: Chan; here?: Person[]; on: boolean; /** On, or beside it: a thumb can move it, so it's on layers of its own (all of the row's were a third of the page's, sorted again each frame). */ by: boolean; gap: boolean; onTile: (id: string) => void }) {
  const { step, arrived, from } = useSince();
  const w = isShow(c) ? c.w : null;
  const was = c.hot && w ? from(c.hot.p.id, w.id) : null;
  const landed = !!c.hot && was != null && was !== c.hot.n;
  const others = w && c.theirs ? w.who.slice(0, 2).map((x) => x.p) : [];
  const watching = here ?? (isShow(c) ? undefined : c.watchers);
  const faces = watching?.length ? watching.slice(0, 1) : c.hot ? [c.hot.p] : others;
  const due = !!c.act?.due && !c.live;
  return (
    <button
      type="button"
      data-tile={c.id}
      data-lit={c.lit || undefined}
      aria-current={on || undefined}
      aria-label={[isShow(c) ? c.w.full : c.kind === "team" ? c.full : c.name, c.tag, due && "your move", watching?.length ? (w ? `${names(watching)} in it` : `${names(watching)} watching`) : c.hot && w ? `${c.hot.p.name} ${c.hot.verb} ${w.ep} ${c.hot.n}` : others.length > 0 && `${names(others)} on it`, on && "open it"].filter(Boolean).join(", ")}
      // Come to by keyboard, it's brought whole into the row.
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && e.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" })}
      onClick={() => onTile(c.id)}
      className={`relative w-[70px] flex-none text-center ${gap ? "ml-3.5" : ""}`}
    >
      {/* On: it throws its light on the shelf. Standing by: dim. */}
      {c.lit && w?.poster && (
        // eslint-disable-next-line @next/next/no-img-element -- the poster's smallest file, as its light
        <img src={sized(w.poster, 92)} alt="" aria-hidden draggable={false} className="absolute inset-x-0 top-3 -z-10 h-[100px] w-full scale-x-110 object-cover opacity-90 blur-[13px] brightness-150 saturate-[1.9]" />
      )}
      {/* Up and lit as its channel comes to the middle, by as much as it has (turn.ts). */}
      <span data-part="body" data-of={c.id} className={`relative block h-[98px] overflow-hidden rounded-[4px] bg-card ${by ? "will-change-transform" : ""}`}>
        {isShow(c) ? <Poster w={c.w} /> : <SportPoster c={c} dim={0} />}
        <span aria-hidden data-part="dim" data-of={c.id} className={`absolute inset-0 bg-[#0a0d13] ${by ? "will-change-[opacity]" : ""}`} />
        <span aria-hidden data-part="edge" data-of={c.id} className={`absolute inset-x-0 top-0 h-[3px] bg-white ${by ? "will-change-[opacity]" : ""}`} />
        {w && arrived(w.id) && <span aria-hidden className="ch-t absolute inset-0 bg-white" style={{ opacity: step ? 0 : 0.4, transition: "opacity .45s ease" }} />}
      </span>
      {(due || c.live) && !(due && on) && (
        <span aria-hidden className="absolute -right-1 -top-1 size-3.5">
          {c.live && <i className="ch-breathe absolute -inset-1 rounded-full bg-live/70" />}
          <i className={`absolute inset-0 rounded-full border-[2.5px] border-[#0a0d13] ${c.live ? "bg-live" : "bg-chyron-line"}`} />
        </span>
      )}
      {faces.length > 0 && (
        <span className="ch-t absolute bottom-[21px] right-[-5px] flex" style={landed ? { transform: step ? "none" : "translate(-8px,-64px) scale(1.25)", opacity: step ? 1 : 0, transition: `transform .46s ${EASE}, opacity .2s ease` } : undefined}>
          {landed && step === 1 && <i aria-hidden className="ch-land absolute inset-0 rounded-full border-2 border-white" />}
          {faces.map((p, k) => (
            <Face key={p.id} p={p} size={faces === others ? 26 : 31} live={!!watching?.length} className={k ? "-ml-2" : ""} />
          ))}
        </span>
      )}
      <span className={`ch-tag mt-1.5 block whitespace-nowrap leading-tight ${on || c.lit ? "font-bold text-white" : "font-semibold text-white/85"}`}>{c.tag || "\u00a0"}</span>
    </button>
  );
});
