"use client";

// The row of posters (docs/design-round/hub-channels.md): slide it to look, tap one to go (the user, 2026-12-24). A thumb on it moves the row and nothing
// else, by the browser's own scrolling: the show on the stage and the lit poster stay as they are. Mine first, by what they need; past a gap, what
// only the others watch, their faces on it; at the end, the shelf of finished ones, and Add: a card like the others there, and till then only its edge.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type TouchEvent, type UIEvent } from "react";
import { Plus } from "lucide-react";
import { isShow, type Chan, type Person, type Watch } from "@/lib/hub/channels";
import { names } from "@/lib/hub/words";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { secondTap } from "../../ui/busy";
import { openWatching } from "../../watching/sheets";
import { EASE, Face, sized, useSince } from "./parts";
import { plainField } from "./stage";
import { SportPoster } from "./team-picture";

/** Where the row stood when Home was last up: back from a show, its posters are where they were. */
let stood = 0;
/** It's still moving until this long after it last did. */
const STILL_MS = 100;
/** A glide of its own is over by now. */
const GLIDE_MS = 700;
/** The click that ends a touch comes within this of it. */
const CLICK_MS = 400;
/** How much of the next poster is in sight beside one that's been brought in, with the gap (the row's scroll padding, clear of Add's edge). */
const PIECE = 44;
/** How much of Add has to be in sight for it to be a card (its plus in the middle, its word under it), and how wide it is. */
const CARD = 52;
const WIDE = 70;

/** A mark on Add while it's a card, put on the page itself as its edge crosses there: the row's under a thumb then, and nothing's drawn for it. It's right as the
 *  row goes up; only after that does it change in sight. */
function markCard(row: HTMLElement | null, add: HTMLElement | null) {
  if (!row || !add) return;
  const card = (is: boolean) => add.toggleAttribute("data-card", is);
  card(row.getBoundingClientRect().right - add.getBoundingClientRect().left >= CARD);
  const io = new IntersectionObserver(
    (seen) => {
      // (The last of them: a flick there and back can be told in one go.)
      card(seen[seen.length - 1].intersectionRatio >= CARD / WIDE - 0.01);
      if (add.dataset.turns == null) add.dataset.turns = "";
    },
    { root: row, threshold: CARD / WIDE },
  );
  io.observe(add);
  return () => io.disconnect();
}

/** What the row does by itself: the show it's now on is brought whole into it, when that changes and at no other time. One for as long as the row's up,
 *  outside React: nothing's drawn, or styled, as it moves. */
function follower() {
  let row: HTMLElement | null = null;
  const l = { id: "", /** The one it was last brought to. */ to: "", thumb: false, moved: -Infinity, /** Its own glide's start. */ ours: -Infinity, wait: 0, /** Until when a click is the touch's that stopped it. */ stops: 0 };
  const since = (at: number) => performance.now() - at;
  /** By the shortest way, to where the row's scroll padding says: a piece of the next one is in sight beside it. Not at all when it's whole already. */
  const bring = (id: string, calm = true) => {
    window.clearTimeout(l.wait);
    // Under a thumb the row is the thumb's: it follows the next change.
    if (!row || l.thumb) return;
    // Sent along by a thumb, it's left to come to rest first: a glide over the browser's own run pulls it back and forth.
    if (since(l.moved) < STILL_MS && since(l.ours) > GLIDE_MS) return void (l.wait = window.setTimeout(() => bring(id, calm), STILL_MS));
    const tile = row.querySelector(`[data-tile="${CSS.escape(id)}"]`);
    if (!tile) return;
    const [r, t, s] = [row.getBoundingClientRect(), tile.getBoundingClientRect(), getComputedStyle(row)];
    const [left, right] = [t.left - r.left - parseFloat(s.scrollPaddingLeft), t.right - r.right + parseFloat(s.scrollPaddingRight)];
    // (Whole: PIECE less a little, for the face that hangs over its right side.)
    const by = left < 4 - PIECE ? left : right > PIECE - 6 ? right : 0;
    if (!by) return;
    l.ours = performance.now();
    row.scrollBy({ left: by, behavior: calm && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
  };
  const lifted = (e: TouchEvent) => {
    l.thumb = Array.from(e.touches).some((t) => row?.contains(t.target as Node));
    if (l.stops) l.stops = performance.now() + CLICK_MS;
  };
  return {
    /** As Home opens, or comes back: where it stood, and the show it's on whole in it. */
    opens: (el: HTMLElement | null, id: string) => {
      row = el;
      l.id = l.to = id;
      if (row) row.scrollLeft = stood;
      bring(id, false);
      return () => {
        window.clearTimeout(l.wait);
        row = null;
      };
    },
    /** The show it's on, and the one a swipe of the picture is on its way to. Once for each: it isn't fetched back as the swipe lands, when somebody has slid it
     *  away since. */
    goes: (id: string, heading: string | null) => {
      const to = id === l.id ? (heading ?? id) : id;
      l.id = id;
      if (to !== l.to) bring((l.to = to));
    },
    on: {
      onScroll(e: UIEvent<HTMLElement>) {
        l.moved = performance.now();
        stood = e.currentTarget.scrollLeft;
      },
      onTouchStart(e: TouchEvent<HTMLElement>) {
        window.clearTimeout(l.wait);
        l.thumb = true;
        l.stops = since(l.moved) < STILL_MS ? Infinity : 0;
        // (The browser stops its own run under a thumb, and not a glide.)
        if (l.stops && since(l.ours) < GLIDE_MS) e.currentTarget.scrollTo({ left: e.currentTarget.scrollLeft, behavior: "instant" });
        l.ours = -Infinity;
      },
      onTouchEnd: lifted,
      onTouchCancel: lifted,
      // A tap that stopped it only stopped it. (A key's press is never one: it has no count of taps.)
      onClickCapture(e: MouseEvent) {
        if (!e.detail || performance.now() > l.stops) return;
        l.stops = 0;
        e.preventDefault();
        e.stopPropagation();
      },
    },
  };
}

export function Row({ row, here, finished, i, heading, go, enter, onShelf }: { row: Chan[]; /** Who's in one of them now, by show. */ here: Map<string, Person[]>; finished: Watch[]; i: number; /** The one a swipe of the picture is on its way to. */ heading: string | null; go: (id: string) => void; /** The poster that's lit already: a second tap goes in. */ enter: () => void; onShelf: () => void }) {
  const id = row[i].id;
  const box = useRef<HTMLDivElement>(null);
  const [follows] = useState(follower);
  useLayoutEffect(
    () => follows.opens(box.current, id),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as it goes up; each change after that is the next one's
    [follows],
  );
  useEffect(() => follows.goes(id, heading), [follows, id, heading]);
  const add = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => markCard(box.current, add.current), []);
  const latest = useRef({ id, go, enter });
  useEffect(() => {
    latest.current = { id, go, enter };
  });
  const onTile = useCallback((id: string) => {
    // The second of a double tap isn't for the show's own page, nor for whichever poster has come in under it.
    if (secondTap()) return;
    if (latest.current.id === id) latest.current.enter();
    else latest.current.go(id);
  }, []);
  return (
    <div
      ref={box}
      data-row
      data-your-shows
      {...follows.on}
      // Come to by keyboard, a poster (a finished one) is brought whole into the row; Add is whole at the row's end.
      onFocus={(e) => {
        if (!e.target.matches(":focus-visible")) return;
        if ((e.target as HTMLElement) === add.current) e.currentTarget.scrollTo({ left: e.currentTarget.scrollWidth, behavior: "instant" });
        else e.target.scrollIntoView({ inline: "nearest", block: "nearest" });
      }}
      // The gaps are what's left when four posters and 32 px of a fifth (312) fill the row between its margin and Add's edge (28): that edge cuts one, so there's plainly
      // more, and half of what's in sight of it is its own to a thumb. On a phone under 360 wide it's three and six tenths (252). (Add's edge stands over the row, so the
      // scroll padding on its side is it and the 44.)
      className="mt-1 flex items-start touch-pan-x touch-pan-y touch-pinch-zoom scroll-pl-[44px] scroll-pr-[72px] gap-[max(4px,(100%_+_1rem_-_280px)/3)] overflow-x-auto overscroll-x-contain px-4 pb-3 pt-3 [scrollbar-width:none] min-[360px]:gap-[max(5px,(100%_+_1rem_-_340px)/4)]"
    >
      {row.map((c, k) => (
        <Tile key={c.id} c={c} here={here.get(c.id)} on={k === i} by={Math.abs(k - i) <= 1} gap={k > 0 && c.theirs && !row[k - 1].theirs} onTile={onTile} />
      ))}
      {/* One is that show, with the word for it, and its own page behind it. More are a pile, fanned out so no one of them is the poster its words are under. */}
      {finished.length === 1 && (
        <NavLink href={paths.show(finished[0].id)} data-tile="finished" data-finished="1" aria-label={`${finished[0].full}, finished`} className="nd-press ml-3 block w-[70px] flex-none text-center">
          <span className="relative block h-[98px] overflow-hidden rounded-[4px] bg-card">
            <Poster w={finished[0]} dim={0.4} />
          </span>
          <span className="ch-tag mt-1.5 block whitespace-nowrap font-semibold leading-tight text-white/80">Finished</span>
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
          <span className="ch-tag mt-1.5 block whitespace-nowrap font-semibold leading-tight text-white/80">{finished.length} finished shows</span>
        </button>
      )}
      {/* The row's last card. While there's more to slide to, 28 px of it stand at the row's edge over the posters going by: it may hang 42 px past that edge, and the
          browser does the rest, so nothing runs as a thumb moves. 44 to a thumb either way (its reach goes 16 over the poster beside it, while it's only its edge). Its
          fill is white at .13 on the page, and dark enough on the palest poster for the plus. */}
      <button ref={add} type="button" data-add data-add-show-poster aria-label="Add a show" onClick={() => openWatching({ kind: "add" })} className="nd-press sticky right-[calc(-1rem_-_42px)] z-[2] w-[70px] flex-none text-center before:absolute before:inset-y-0 before:-left-4 before:w-11 before:content-[''] data-card:before:hidden">
        <span className="grid h-[98px] place-items-center rounded-[4px] bg-[rgba(70,70,72,.72)] backdrop-blur-[14px]">
          <Plus className="ch-plus size-6" strokeWidth={2.5} aria-hidden />
        </span>
        <span className="ch-tag ch-word mt-1.5 block font-semibold leading-tight text-white/80">Add</span>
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

const Tile = memo(function Tile({ c, here, on, by, gap, onTile }: { c: Chan; here?: Person[]; on: boolean; /** On, or beside it: a swipe of the picture can light it, so it's on layers of its own (all of the row's were a third of the page's, sorted again each frame). */ by: boolean; gap: boolean; onTile: (id: string) => void }) {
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
