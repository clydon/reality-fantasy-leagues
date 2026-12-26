"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { colourOf, initialOf, inkOn, paletteColour, PALETTE, pictureUrl, SPREAD } from "@/lib/people";
import { groundOf } from "@/lib/face/draw";
import { BOT_FACE, faceSeed, resolveNear } from "@/lib/faces";
import { useFaces, useFacesRead } from "../data";
import { useMeMaybe } from "../session";
import { isBotSeat } from "../ui/bot-seats";
import { faceUri } from "../ui/face-art";

// How the couch's people look on the league page (docs/design-round/game-compare.md, "Noticed": people's colours collided across a
// couch, Jordan and Conor both orange; the mock gives each person one colour in every game): each person's own colour (the one they
// chose, else the one their id picks: people.ts colourOf), and where two on the same couch land on one colour, whoever didn't choose
// it takes the next one nobody here has. Their picture where they've uploaded one. Read from the home read's faces, as Avatar does.
//
// PersonTile is the mock's .pt (a square in their colour, their initial or picture, yours ringed); NamePlate is the stats table's
// player nameplate (stats-table.md: a lower third in miniature, their colour as an angled tag with their initial, then their first
// name; yours YOU in the You badge's bone; Free hueless; +N quiet); Spark is a castaway's last episodes as bars (game-glance.md's
// lineup sheet and My team).


export interface Look {
  colour: (id: string) => string;
  picture: (id: string) => string | null;
  /** The seed their face is drawn from (src/lib/faces.ts: one face each here, as colours), or null where their initial shows. */
  face: (id: string) => string | null;
  /** Their letter on a face: two where two here share the first ("Fa", "Fo": BACKLOG 471, 12), else the first. */
  initial: (id: string, name: string) => string;
  /** Whether their face is known yet (release 1.3): not before the home read is in (yours is, from the signed-in layout). Until it
   *  is, a tile is a quiet block, never the face their id makes. */
  known: (id: string) => boolean;
}

const firstLetter = initialOf;
const NOBODY: { userId: string; face: string | null; colour: string | null }[] = [];

/** One colour each for these people (user ids, else seat ids), distinct across them wherever the palette allows. `others`: the faces of anybody here that the
 *  home read hasn't, being on no couch with you (whoever's come by a watch along's letters: sports/letters.tsx). */
export function usePeopleLook(seats: (string | { id: string; name: string })[], others: { userId: string; face: string | null; colour: string | null }[] = NOBODY): Look {
  const known = useFaces();
  const faces = useMemo(() => (others.length ? new Map([...others.map((x) => [x.userId, { face: x.face, colour: x.colour, picture: null }] as const), ...known]) : known), [known, others]);
  // They come after your own in everything: a stranger never makes somebody of yours another face, or another colour.
  const me = useMeMaybe()?.id;
  const passing = useMemo(() => new Set(others.map((x) => x.userId).filter((id) => id !== me)), [me, others]);
  const read = useFacesRead();
  const ids = seats.map((x) => (typeof x === "string" ? x : x.id));
  // Sorted, so a reveal that reorders the standings never repaints anyone.
  const key = [...new Set(ids)].sort().join(",");
  // Each one's name, for the letters two share (a seat named once is enough).
  const names = [...new Map(seats.filter((x): x is { id: string; name: string } => typeof x !== "string").map((x) => [x.id, x.name])).entries()].sort().map(([id, n]) => `${id}=${n}`).join("|");
  return useMemo(() => {
    const people = key ? key.split(",").sort((a, b) => Number(passing.has(a)) - Number(passing.has(b))) : [];
    const colours = new Map<string, string>();
    // A chosen colour is its chooser's, unless someone here chose it first (BACKLOG 471, 12: two test seats who both chose blue were
    // one blue in one table): the second takes the next one nobody here has, as someone who didn't choose does.
    const chosen = new Set<string>();
    for (const id of people) {
      const c = paletteColour(faces.get(id)?.colour);
      if (c && !chosen.has(c)) {
        colours.set(id, c);
        chosen.add(c);
      }
    }
    // Those who didn't choose keep their id's colour while it's theirs alone here, else take the first one nobody here has.
    const taken = new Set(colours.values());
    // More people than colours: two share one whatever's done, so everyone keeps their own (part 20's check: Riley was blue on Tonight and
    // orange in the auction, moved by somebody else's blue). The face and the name tell them apart.
    if (people.length > PALETTE.length) for (const id of people) colours.set(id, paletteColour(faces.get(id)?.colour) ?? colourOf(id));
    for (const id of people) {
      if (colours.has(id)) continue;
      const own = colourOf(id);
      const pick = taken.has(own) ? (SPREAD.find((h) => !taken.has(h)) ?? own) : own;
      colours.set(id, pick);
      taken.add(pick);
    }
    // One face each here (BACKLOG 600): everyone on your couches as the home read draws them (data.ts facesOf); anyone else here
    // gives way. Computer players are the robot, which nobody else is.
    const seen = people.filter((id) => !isBotSeat(id)).map((id) => ({ id, face: faces.get(id)?.face }));
    const faceOf = resolveNear(seen.filter((x) => !passing.has(x.id)), seen.filter((x) => passing.has(x.id)));
    // Two letters where two share the first, while those two letters tell them apart.
    const nameOf = new Map(names ? names.split("|").map((x) => [x.slice(0, x.indexOf("=")), x.slice(x.indexOf("=") + 1)] as [string, string]) : []);
    const byLetter = new Map<string, string[]>();
    for (const [id, n] of nameOf) byLetter.set(firstLetter(n), [...(byLetter.get(firstLetter(n)) ?? []), id]);
    const letters = new Map<string, string>();
    for (const group of byLetter.values()) {
      if (group.length < 2) continue;
      const two = group.map((id) => {
        const n = nameOf.get(id)!.trim();
        return `${n.slice(0, 1).toUpperCase()}${n.slice(1, 2).toLowerCase()}`;
      });
      if (new Set(two).size === two.length) group.forEach((id, i) => letters.set(id, two[i]));
    }
    return {
      known: (id: string) => read || faces.has(id),
      initial: (id: string, name: string) => letters.get(id) ?? firstLetter(name),
      colour: (id: string) => colours.get(id) ?? colourOf(id, faces.get(id)?.colour),
      face: (id: string) => faceSeed(id, faceOf.has(id) ? faceOf.get(id) : faces.get(id)?.face),
      picture: (id: string) => {
        const p = faces.get(id)?.picture;
        return p != null ? pictureUrl(id, p) : null;
      },
    };
  }, [key, names, faces, read, passing]);
}

const LookContext = createContext<Look | null>(null);
/** The page's look for its people, so every tile and plate on it agrees. */
export function LookProvider({ look, children }: { look: Look; children: ReactNode }) {
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}
export function useLook(): Look {
  const ctx = useContext(LookContext);
  const faces = useFaces();
  const read = useFacesRead();
  // Outside a page's look: each one's own colour, picture and face as the home read has them (a stranger: their id's).
  return useMemo(
    () =>
      ctx ?? {
        ...FALLBACK,
        known: (id: string) => read || faces.has(id),
        colour: (id: string) => colourOf(id, faces.get(id)?.colour),
        picture: (id: string) => {
          const p = faces.get(id)?.picture;
          return p != null ? pictureUrl(id, p) : null;
        },
        face: (id: string) => faceSeed(id, faces.get(id)?.face),
      },
    [ctx, faces, read]
  );
}
/** The page's look when there is one (the league page), else null: a part today's page shares keeps its own colours there. */
export function useLookOrNull(): Look | null {
  return useContext(LookContext);
}
const FALLBACK: Look = { colour: (id) => colourOf(id), picture: () => null, face: (id) => faceSeed(id, null), initial: (_id, name) => firstLetter(name), known: () => true };

/** A person on the couch as the mock's square tile: their face (BACKLOG 600) on their colour, their picture, or their initial where they
 *  chose it; yours ringed in the ink (Prime Time: you are white, as on the matchup; the page's
 *  "you"); out, quiet. Always beside their name (a face never stands alone): the tile itself is hidden from screen readers. */
export function PersonTile({ id, name, size = 30, you = false, out = false, bot = false }: { id: string; name: string; size?: number; you?: boolean; out?: boolean; bot?: boolean }) {
  const look = useLook();
  const robot = bot || isBotSeat(id);
  // Their choice not in yet (release 1.3): a quiet block in the tile's place, nothing that guesses.
  const pending = !robot && !look.known(id);
  const pic = robot || pending ? null : look.picture(id);
  const seed = robot || pic || pending ? null : look.face(id);
  const letter = look.initial(id, name);
  const colour = look.colour(id);
  return (
    <span
      aria-hidden
      data-person-tile={you ? "you" : ""}
      data-face-of={robot ? undefined : id}
      data-face={pending ? "pending" : undefined}
      data-seed={seed ?? undefined}
      className={`type-num relative grid flex-none place-items-center overflow-hidden rounded-[7px] ${out || pending ? "bg-secondary text-muted-foreground" : ""} ${you ? "shadow-[0_0_0_2px_var(--background),0_0_0_4.5px_var(--foreground)]" : ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * (letter.length > 1 ? 0.42 : 0.55)), ...(!out && !pending && { background: seed ? groundOf(colour) : robot ? undefined : colour, color: inkOn(colour) }) }}
    >
      {/* A computer player (slice 5; the user: "a robot nameplate profile picture"): the robot, never an initial.
          Under a picture, its colour alone while it loads (a picture out shows their initial, quiet). */}
      {robot ? (
        // eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), nothing fetched
        <img src={faceUri(BOT_FACE, null, size)} alt="" draggable={false} data-bot-face className="absolute inset-0 size-full" />
      ) : seed || pending || (pic && !out) ? null : letter}
      {seed && (
        // eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched
        <img src={faceUri(seed, colour, size)} alt="" draggable={false} data-face-art className={`absolute inset-0 size-full ${out ? "opacity-45 grayscale" : ""}`} />
      )}
      {pic && !out && (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny private picture the browser keeps for good (?v=)
        <img src={pic} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}

/** A person's face filling the box it's in (a Squares square: its size is the board's, not a tile's): their face, picture or initial
 *  on their colour, a robot for a computer player. Hidden from screen readers: the box says whose it is. */
export function PersonFill({ id, name }: { id: string; name: string }) {
  const look = useLook();
  const robot = isBotSeat(id);
  // Their choice not in yet (release 1.3): the square's quiet ground alone.
  const pending = !robot && !look.known(id);
  const pic = robot || pending ? null : look.picture(id);
  const seed = robot || pic || pending ? null : look.face(id);
  const colour = look.colour(id);
  return (
    <span
      aria-hidden
      data-person-fill
      data-face-of={robot ? undefined : id}
      data-face={pending ? "pending" : undefined}
      data-seed={seed ?? undefined}
      className={`type-num absolute inset-0 grid place-items-center overflow-hidden ${pending || robot ? "bg-secondary" : ""}`}
      style={pending || robot ? undefined : { background: seed ? groundOf(colour) : colour, color: inkOn(colour) }}
    >
      {pending ? null : robot ? (
        // eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), nothing fetched
        <img src={faceUri(BOT_FACE, null, 32)} alt="" draggable={false} data-bot-face className="size-full" />
      ) : seed ? (
        // eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched
        <img src={faceUri(seed, colour, 32)} alt="" draggable={false} className="size-full" />
      ) : pic ? (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny private picture the browser keeps for good (?v=)
        <img src={pic} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        look.initial(id, name)
      )}
    </span>
  );
}

/** A player nameplate: their colour as an angled tag with their initial, then their first name in condensed caps; yours YOU, the plate
 *  everyone's is with the ink's rule along its top (Yours Is White; never a white block: piece 6). */
export function NamePlate({ id, name, you = false }: { id: string; name: string; you?: boolean }) {
  const look = useLook();
  if (you)
    return (
      <span data-plate="you" className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] bg-secondary px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-foreground shadow-[inset_0_2px_0_var(--foreground)]">
        You
      </span>
    );
  return (
    <span data-plate={name} className="type-caption inline-flex h-[18px] flex-none items-stretch overflow-hidden rounded-[2px] bg-secondary text-[11.5px] leading-[18px] tracking-[0.04em]">
      <i aria-hidden className="grid w-4 place-items-center pr-[3px] not-italic [clip-path:polygon(0_0,100%_0,calc(100%-4px)_100%,0_100%)]" style={{ background: look.colour(id), color: inkOn(look.colour(id)) }}>
        {initialOf(name)}
      </i>
      <b className="pl-[3px] pr-1.5 font-[inherit] text-foreground">{name.split(" ")[0]}</b>
    </span>
  );
}

/** Free (an exclusive draft's castaway on nobody's team): a hueless outlined plate. +N: the rest, quiet. */
export function FreePlate() {
  return <span data-plate="free" className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-foreground shadow-[inset_0_0_0_1px_var(--foreground)]">Free</span>;
}
export function MorePlate({ n }: { n: number }) {
  // "+3 more", never a bare "+3" (on a page of points it read as three points: piece 6's cold read).
  return (
    <span aria-label={`and ${n} more`} className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] bg-secondary px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-muted-foreground">
      +{n} more
    </span>
  );
}

/** A plate's width at the badge scale (condensed caps), for "two when they fit, else the first and +N". */
export const plateWidth = (name: string, you: boolean) => (you ? 32 : 27 + 6.3 * name.split(" ")[0].length);

/** Who has a castaway, as plates: yours first; two when they fit `room`, else the first and +N more; `max` at most. Everyone of `of`
 *  (a game's players) holding it is one plate, "Everyone". */
export function Plates({ owners, room = 999, max = 2, of }: { owners: { id: string; name: string; you: boolean }[]; room?: number; max?: number; of?: number }) {
  if (!owners.length) return null;
  if (of != null && of > 1 && owners.length >= of)
    return (
      <span data-plates data-plates-all className="flex min-w-0 gap-1 overflow-hidden">
        <span className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] bg-secondary px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-foreground">Everyone</span>
      </span>
    );
  const list = [...owners.filter((p) => p.you), ...owners.filter((p) => !p.you)];
  let show = list.slice(0, list.length > max ? max - 1 : max);
  const width = (xs: typeof list) => xs.reduce((s, p) => s + plateWidth(p.name, p.you) + 4, 0) + (list.length > xs.length ? 54 : 0);
  while (show.length > 1 && width(show) > room) show = show.slice(0, -1);
  // One name and "+2 more" too wide for the room: the count alone ("3 players"), never a plate cut mid-word.
  if (show.length === 1 && list.length > 1 && !show[0].you && width(show) > room)
    return (
      <span data-plates className="flex min-w-0 gap-1 overflow-hidden">
        <span className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] bg-secondary px-1.5 text-[11.5px] leading-[18px] tracking-[0.04em] text-foreground">{list.length} players</span>
      </span>
    );
  const more = list.length - show.length;
  return (
    <span data-plates className="flex min-w-0 gap-1 overflow-hidden">
      {show.map((p) => (
        <NamePlate key={p.id} id={p.id} name={p.name} you={p.you} />
      ))}
      {more > 0 && <MorePlate n={more} />}
    </span>
  );
}

/** A castaway's last episodes as bars (good up, a loss in muted: red is for leaving), heights by size. */
export function Spark({ points }: { points: (number | null)[] }) {
  return <ScoreSpark weeks={points.map((p) => (p == null ? null : { plus: Math.max(0, p), minus: Math.min(0, p) }))} />;
}

/** A player's last few episodes as a signed chart (lane 2, l2-shape.md §C; the catalog's `player-scoring` C): a bar an episode, what
 *  scored for above a hairline baseline (Win Green), what scored against below it (Ember: losing points isn't leaving, so never red),
 *  0 a dot on the line, an episode before he could score blank. One scale for every row (a point is 1.6px), so rows compare. */
export function ScoreSpark({ weeks, label }: { weeks: ({ plus: number; minus: number } | null)[]; label?: string }) {
  const up = (v: number) => Math.min(15, 2 + v * 1.6);
  const down = (v: number) => Math.min(9, 2 + -v * 1.6);
  return (
    <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-spark className="relative grid h-[26px] grid-flow-col items-stretch gap-0.5" style={{ gridAutoColumns: "6px" }}>
      <i aria-hidden className="absolute inset-x-0 top-[16px] h-px bg-border" />
      {weeks.map((w, i) => (
        <span key={i} className="relative">
          {w && w.plus > 0 && <i className="absolute bottom-[10px] left-0 w-[6px] -skew-x-[14deg] bg-good" style={{ height: up(w.plus) }} />}
          {w && w.minus < 0 && <i data-spark-minus className="absolute left-0 top-[17px] w-[6px] -skew-x-[14deg] bg-chart-1" style={{ height: down(w.minus) }} />}
          {w && w.plus <= 0 && w.minus >= 0 && <i className="absolute left-[1.5px] top-[15px] size-[3px] rounded-full bg-muted-foreground" />}
        </span>
      ))}
    </span>
  );
}
