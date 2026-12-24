"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { isBotSeat } from "./bot-seats";
import { colourOf, pictureUrl } from "@/lib/people";
import { BOT_FACE, faceSeed } from "@/lib/faces";
import { faceUri } from "./face-art";
import { useFacesRead, usePerson } from "../data";
import { useLookOrNull } from "../show/people-look";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";

// The new design's top bars: the hub's (the wordmark, notifications, you) and a pushed page's (back, a centred
// title, an action on the right). A show's own bar is show-bar.tsx.

/**
 * Someone's square (the mock's .av): their picture, else their initial on their colour (step 15 part 1: the colour and picture
 * they chose in their profile, which come with the home read for you and everyone on your couches; anyone else, and anyone
 * before the home is read, is on the colour their id picks). `colour` sets it outright (a computer player).
 */
/** Someone's colour as their face wears it (the page's seat colour, else theirs): for their name beside it (Chat). */
export function usePersonColour(id: string): string {
  const face = usePerson(id);
  const look = useLookOrNull();
  return look?.colour(id) ?? colourOf(id, face?.colour);
}

export function Avatar({ id, name, size = 34, colour, bot }: { id: string; name: string; size?: number; colour?: string; bot?: boolean }) {
  const face = usePerson(id);
  const read = useFacesRead();
  // Inside a page that gives each seat its colour (LookProvider: two whose ids land on one colour get two), that colour: a face
  // and its name plate agree (the e3-fast review: the Fan and the Forgetter one orange in the reveal's table).
  const look = useLookOrNull();
  const [broken, setBroken] = useState<number | null>(null);
  // Never seen on this phone, and no signal to fetch it with: their colour alone, not a browser's broken picture.
  const [missing, setMissing] = useState<string | null>(null);
  // A computer player (E1): Fluent's robot on a quiet tile, never an initial or an animal that reads as a person's (ui/bot-seats.ts).
  if (bot || isBotSeat(id))
    return (
      <span className="relative grid flex-none place-items-center overflow-hidden rounded-[3px] bg-secondary text-foreground outline-1 -outline-offset-1 outline-border" style={{ width: size, height: size }} data-face="bot" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- Fluent's robot (release 1.3), which no person wears */}
        <img src={faceUri(BOT_FACE)} alt="" draggable={false} data-bot-face className="size-[84%]" />
      </span>
    );
  // Their choice not in yet (a cold load, before the home read: release 1.3): a quiet tile, never the face their id makes or an
  // initial that reads as final; theirs takes its place in the same box when it's in.
  if (!face && !read)
    return <span className="relative flex-none rounded-[3px] bg-secondary" style={{ width: size, height: size }} data-face="pending" data-face-of={id} aria-hidden />;
  const picture = face?.picture != null && face.picture !== broken ? face.picture : null;
  // Their face (BACKLOG 600): the page's (one each there) else theirs; their initial only where they chose it.
  const seed = picture != null ? null : look ? look.face(id) : faceSeed(id, face?.face);
  // Two letters where two on the page share the first (the page's look: "Fa", "Fo"), set smaller to fit.
  const letter = look ? look.initial(id, face?.name ?? name) : (face?.name ?? name).slice(0, 1).toUpperCase();
  return (
    <span
      className="type-num relative grid flex-none place-items-center overflow-hidden rounded-[3px] text-[#121018]"
      style={{ width: size, height: size, fontSize: Math.round(size * (letter.length > 1 ? 0.38 : 0.46)), background: colour ?? look?.colour(id) ?? colourOf(id, face?.colour) }}
      data-face={picture != null ? "picture" : seed ? "art" : "initial"}
      data-face-of={id}
      aria-hidden
    >
      {/* Under a picture, its colour alone while it loads: never a letter that reads as the face. */}
      {picture != null || (seed && missing === seed) ? null : seed ? (
        // eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched
        <img src={faceUri(seed)} alt="" draggable={false} onError={() => setMissing(seed)} className="absolute inset-0 size-full" />
      ) : (
        letter
      )}
      {picture != null && (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny private picture the browser keeps for good (?v=)
        <img src={pictureUrl(id, picture)} alt="" draggable={false} onError={() => setBroken(picture)} className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}

/** Up to four faces, overlapping (three and a count past that, so any number fits one width; `max` slots in all); yours ringed.
 *  `ground`: what they sit on, for their edge (on the raised fill of your own row, the count's tile takes the panel's). Episodes'
 *  who's-here and the game table's holders. */
export function Faces({ marks, ground = "var(--background)", size = 22, max = 4 }: { marks: { userId: string; name: string; you?: boolean }[]; ground?: string; size?: number; max?: number }) {
  const shown = marks.slice(0, marks.length > max ? max - 1 : max);
  return (
    <span className="flex flex-none items-center" aria-hidden>
      {shown.map((m, i) => (
        // The face after yours steps clear of your ring, so its initial isn't hidden between two.
        <span key={m.userId} className={`rounded-[3px] ${!i ? "" : shown[i - 1].you ? "ml-0.5" : "-ml-1.5"} ${m.you ? "relative z-[1] outline-2 outline-offset-1 outline-foreground" : ""}`} style={{ boxShadow: `0 0 0 2px ${ground}` }}>
          <Avatar id={m.userId} name={m.name} size={size} />
        </span>
      ))}
      {marks.length > shown.length && (
        <span
          className={`type-num -ml-1.5 grid place-items-center rounded-[3px] px-1 text-badge ${ground === "var(--secondary)" ? "bg-card" : "bg-secondary"}`}
          style={{ height: size, minWidth: size, boxShadow: `0 0 0 2px ${ground}` }}
        >
          +{marks.length - shown.length}
        </span>
      )}
    </span>
  );
}

/** A face too small for a picture (the guide's and the rail's): their initial on their colour. `className` sizes it. */
export function TinyFace({ id, name, className }: { id: string; name: string; className: string }) {
  const face = usePerson(id);
  return (
    <span className={className} style={{ background: colourOf(id, face?.colour) }}>
      {(face?.name ?? name)[0]?.toUpperCase()}
    </span>
  );
}

/** GAME [YOUR] SHOW: outlined words either side of a bone plate, like a channel ident. */
export function Wordmark() {
  return (
    <div className="type-caption flex items-center text-[22px]" aria-label="Game Your Show" role="img">
      <span className="text-transparent [-webkit-text-stroke:1.3px_var(--foreground)]">Game</span>
      <span className="mx-[3px] bg-foreground py-[3px] pl-[9px] pr-[13px] text-[18px] text-background [clip-path:polygon(7px_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
        Your
      </span>
      <span className="text-transparent [-webkit-text-stroke:1.3px_var(--foreground)]">Show</span>
    </div>
  );
}

/** You, the one door to everything about you: your picture, top right on every Home (docs/design-round/settings-one-door.md). It opens
 *  your page, and grows into its head on the way (nav.tsx, new.css nd-me). */
export function YouDoor({ me, round }: { me: { id: string; name: string }; round?: boolean }) {
  return (
    <NavLink href={paths.settings} aria-label="You: your settings and your record" data-you-door data-tour="you" className="nd-press grid size-11 flex-none place-items-center rounded-[3px]">
      <span data-me-face className={`block ${round ? "overflow-hidden rounded-full" : ""}`}>
        <Avatar id={me.id} name={me.name} />
      </span>
    </NavLink>
  );
}

/** The hub's top: the wordmark, notifications (`bell`: the hub's NotesBell), and you. */
/** `couch`: the couch the hub shows, named under the wordmark (settings Round 2, C25): a tap opens Your couches. None solo. */
export function TopBar({ me, bell, couch, onStart }: { me: { id: string; name: string }; bell?: ReactNode; couch?: { name: string; onClick: () => void } | null; onStart?: () => void }) {
  return (
    <header className="flex items-center justify-between px-4 pb-1 pt-[calc(14px+env(safe-area-inset-top,0px))]">
      {couch ? (
        <div className="mr-2 min-w-0">
          {/* On a phone the wordmark steps down so the bar's Games never meets it (piece 3), and again on the narrowest (check-home-bar.js). */}
          <div className="origin-left max-[419px]:scale-[0.84] max-[339px]:scale-[0.7]">
            <Wordmark />
          </div>
          {/* A place, not a headline: muted, small, its tap target the full 44 px (the hub's Up next stays the first thing seen). */}
          <button
            type="button"
            data-hub-couch={couch.name}
            onClick={couch.onClick}
            aria-label={`${couch.name}: your couches`}
            className="relative -mb-1 flex h-7 max-w-[min(210px,100%)] items-center gap-0.5 text-detail font-semibold text-muted-foreground before:absolute before:inset-x-0 before:-inset-y-2 before:content-['']"
          >
            <span className="truncate">{couch.name}</span>
            <ChevronDown className="size-4 flex-none" aria-hidden />
          </button>
        </div>
      ) : (
        <div className="mr-2 min-w-0 origin-left max-[374px]:scale-[0.84] max-[339px]:scale-[0.7]">
          <Wordmark />
        </div>
      )}
      <div className="flex flex-none items-center">
        {/* Round e3y (BACKLOG 474: "you just randomly look up at the tv and want an easy way into a casual game"): one tap from opening
            the app, beside the bell. Piece 3 (docs/design-round/piece3-pfd.md R6): the word Games (the cold read: "Play" read as playing the episode), the sheet's own title, never a bare +
            (Home's "+ Add a show or team" teaches + as add); quiet, never yellow, no dot or count (joining is never due). */}
        {onStart && (
          <button type="button" data-top-start onClick={onStart} className="nd-press flex h-11 items-center rounded-[3px] pr-1">
            <span className="flex h-9 items-center rounded-[3px] px-2.5 text-row font-bold outline-1 -outline-offset-1 outline-edge">Games</span>
          </button>
        )}
        {bell}
        <YouDoor me={me} />
      </div>
    </header>
  );
}

/**
 * A pushed page's header: back on the left (to `parent`, the browser's back when that's where you came from), the
 * title in the middle, an action on the right. Sticky.
 */
export function PageHeader({
  title,
  back,
  right,
}: {
  title: ReactNode;
  back: { label: string; parent: string; accepts?: (prev: string) => boolean };
  right?: ReactNode;
}) {
  const nav = useNav();
  return (
    <header className="sticky top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-center border-b border-border bg-background/92 px-2.5 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
      <button
        type="button"
        onClick={() => nav.back(back.parent, back.accepts)}
        className="flex h-14 items-center gap-0.5 justify-self-start rounded-[3px] pl-1 pr-2.5 text-row font-semibold"
      >
        <ChevronLeft className="size-5" aria-hidden />
        {back.label}
      </button>
      <h1 className="type-bar-title">{title}</h1>
      <div className="justify-self-end">{right}</div>
    </header>
  );
}

/** The time now, ticking every second while `fast` (a clock inside its last day), else every minute. */
export function useNow(fast: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), fast ? 1000 : 60_000);
    return () => clearInterval(t);
  }, [fast]);
  return now;
}
