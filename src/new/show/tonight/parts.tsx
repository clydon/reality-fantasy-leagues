"use client";

// The Tonight lab's shared parts (the Impeccable-only Tonight pass, 2026-12-21): the pieces every direction draws the same way, on the
// app's own components (ShowArt, the show's colour field, Avatar, MovesStrip, the tribe edge of a castaway's photo). Dev only.
import type { CSSProperties, ReactNode } from "react";
import { ChevronLeft, ChevronRight, Ellipsis, Settings, Tv } from "lucide-react";
import { useNav, NavLink } from "../../nav";
import { paths } from "../../routes";
import { FitLine } from "../../ui/fit-line";
import { ShowArt } from "../../ui/show-bar";
import { useShowColour } from "../../tune-in";
import { colourField } from "../../sports/team-field";
import { MovesStrip } from "../../show/strip";
import { useOpenWatch } from "../../show/watch-along";
import { useOpenReveal } from "../../show/reveal";
import { openWhere, type ShowData } from "../../screens/show-space";
import { Avatar } from "../../ui/bars";
import { useMe } from "../../session";
import { first, nth, type Lab } from "./data";
import { EASE, Enter, Roll, Settle, T, useLook } from "./motion";
import { m } from "@/components/motion";

/** The show's colour, as its field (rest) and lit: the show owns its art as a team owns its half (DESIGN.md, Prime Time). */
export function useShowField(show: ShowData) {
  const h = show.header;
  const colour = useShowColour(h?.seasonId ?? "", h?.show.backdropUrl || h?.show.artUrl || null);
  return { rest: colourField(colour, "rest"), lit: colourField(colour, "lit") };
}

/** The show's art behind a block, washed toward the ground as DESIGN.md says (.28, .58, .88, solid), so the type over it holds. */
export function ArtField({ show, className = "", wash = "default", children, position }: { show: ShowData; className?: string; wash?: "default" | "low" | "side" | "title"; children?: ReactNode; position?: string }) {
  const h = show.header!;
  const field = useShowField(show);
  const art = h.show.backdropUrl || h.show.artUrl;
  const washes = {
    default: `linear-gradient(180deg, rgba(11,14,21,.28) 0%, rgba(11,14,21,.58) 45%, rgba(11,14,21,.88) 78%, var(--background) 100%)`,
    low: `linear-gradient(180deg, rgba(11,14,21,.1) 0%, rgba(11,14,21,.2) 40%, rgba(11,14,21,.82) 80%, var(--background) 100%)`,
    // (The top's own shade: the bar's title and your mark's line stay legible over a bright sky, past the side wash's end.)
    // Type at the top (the bar's title) and at the foot over any art, a white poster's included, the art itself plain between them.
    title: `linear-gradient(180deg, rgba(11,14,21,.62) 0%, rgba(11,14,21,.2) 34%, rgba(11,14,21,.45) 58%, rgba(11,14,21,.86) 86%, var(--background) 100%)`,
    side: `linear-gradient(180deg, rgba(11,14,21,.5) 0%, transparent 34%), linear-gradient(180deg, transparent 40%, var(--background) 100%), linear-gradient(90deg, ${field.rest} 0%, color-mix(in oklab, ${field.rest} 78%, transparent) 38%, transparent 80%)`,
  };
  return (
    <div className={`dark relative isolate overflow-hidden text-white ${className}`}>
      {/* The art settles in behind the type on a news look (motion.tsx: the ambient layer); otherwise it's simply there. */}
      <Settle className="absolute inset-0 -z-[2]">
        <ShowArt seasonId={h.seasonId} artUrl={art} name={h.show.name} bare position={position ?? "70% 30%"} className="size-full" />
      </Settle>
      <span aria-hidden className="absolute inset-0 -z-[1]" style={{ background: washes[wash] }} />
      {children}
    </div>
  );
}

/** Back to Home and the show's menu, on dark glass over the art (the show bar's own). `back` and `menu` are the real bar's (Tonight:
 *  the Tune in's way back and the show's gear and ⋯ menu, show-space.tsx); without them, the lab's stand-ins. */
export function GlassBar({ right, title, back, menu }: { right?: ReactNode; title?: string; back?: { label: string; onClick: () => void }; menu?: ReactNode }) {
  const nav = useNav();
  return (
    <div className="relative z-10 flex items-center gap-1.5 px-2 pt-[calc(8px+env(safe-area-inset-top,0px))]">
      <button type="button" data-back onClick={back?.onClick ?? (() => nav.back(paths.home))} className="nd-press flex h-11 max-w-[46%] flex-none items-center gap-0.5 rounded-[3px] bg-[rgba(16,14,21,.45)] pl-1 pr-2.5 text-row font-semibold text-white backdrop-blur-sm">
        <ChevronLeft className="size-5 flex-none" aria-hidden />
        <span className="min-w-0 text-left">
          <FitLine two sizes={[15, 14, 13, 12]}>
            {back?.label ?? "Home"}
          </FitLine>
        </span>
      </button>
      {/* A 2.0: the show's name as the bar's title, so the answer under it can lead (not a label over a heading). */}
      {/* A long one takes two smaller lines ("The Real Housewives of Salt Lake City 6"), never its season cut off. */}
      {title && <b className={`min-w-0 flex-1 text-center text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,.5)] ${title.length > 24 ? "line-clamp-2 text-detail leading-tight [text-wrap:balance]" : "truncate type-row"} font-semibold`}>{title}</b>}
      <span className={`${title ? "" : "ml-auto "}flex min-w-0 items-center gap-1`}>
        {right}
        {menu ? (
          // The real bar's gear and ⋯ (their sheets open in portals, so only the two buttons take the glass).
          <span className="flex items-center [&>span]:gap-1 [&>span>button]:bg-[rgba(16,14,21,.45)] [&>span>button]:backdrop-blur-sm [&>button]:bg-[rgba(16,14,21,.45)] [&>button]:backdrop-blur-sm">{menu}</span>
        ) : (
          <>
            {/* The show bar's settings and menu, drawn here (the lab opens neither: the real bar's ShowMenu would). */}
            <button type="button" aria-label="Show settings" className="nd-press grid size-11 place-items-center rounded-[3px] bg-[rgba(16,14,21,.45)] text-white backdrop-blur-sm">
              <Settings className="size-[18px]" aria-hidden />
            </button>
            <button type="button" aria-label="Show menu" className="nd-press grid size-11 place-items-center rounded-[3px] bg-[rgba(16,14,21,.45)] text-white backdrop-blur-sm">
              <Ellipsis className="size-5" aria-hidden />
            </button>
          </>
        )}
      </span>
    </div>
  );
}

/** What's yours to do now: the app's own strip (strip.tsx), unchanged. The quick actions stay on Tonight (the user, 2026-12-21). */
export function Due({ show }: { show: ShowData }) {
  // The move arriving with the first answer (motion.tsx): it drops the last few pixels into place, short and direct, but it's
  // never invisible: seen and tappable from the first frame (the critique: a reflex tap must land on something you can see). Once.
  const { look } = useLook();
  return (
    <m.div initial={look === "news" ? { y: -10 } : false} animate={{ y: 0 }} transition={{ duration: T.standard, delay: 0.12, ease: EASE }}>
      <MovesStrip show={show} tab="tonight" night />
    </m.div>
  );
}

/**
 * A castaway's photo: 2px corners, their tribe's colour as a 3px edge along its foot (DESIGN.md, Cast photos), greyed once they've
 * left. `mark` lays a tag over its top (the episode's news: "Out", "Immune").
 */
export function Photo({ c, size, className = "", mark, gone, style }: { c: { name: string; photo: string | null; tribe?: { name: string; colour: string | null } | null }; size?: number; className?: string; mark?: ReactNode; gone?: boolean; style?: CSSProperties }) {
  return (
    <span className={`relative block overflow-hidden rounded-[2px] bg-secondary ${className}`} style={{ ...(size ? { width: size, height: size } : {}), ...style }}>
      {c.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
        <img src={c.photo} alt="" className={`size-full object-cover object-top ${gone ? "opacity-55 grayscale" : ""}`} />
      ) : (
        <span className="type-caption grid size-full place-items-center text-muted-foreground">{c.name.slice(0, 1)}</span>
      )}
      {!gone && c.tribe?.colour && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.tribe.colour }} />}
      {mark}
    </span>
  );
}

/** A tag cut on the forward slant (DESIGN.md, Plates and tags): live (out), good (won, safe), quiet. */
export function Tag({ tone = "quiet", children, className = "" }: { tone?: "live" | "good" | "quiet" | "ink"; children: ReactNode; className?: string }) {
  const tones = { live: "bg-live text-live-foreground", good: "bg-good text-good-foreground", quiet: "bg-quiet-tag text-quiet-tag-foreground", ink: "bg-foreground text-background" };
  return <span className={`type-kicker inline-flex items-center py-[3px] pl-1.5 pr-3 [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)] ${tones[tone]} ${className}`}>{children}</span>;
}

/** Who left in an episode: the show's own Out plate, larger (a lower third: photo, the red tag, their name and how). */
export function OutPlate({ c, onOpen, big, narrow }: { c: NonNullable<Lab["last"]>["out"] extends (infer T)[] | undefined ? T : never; onOpen?: () => void; big?: boolean; narrow?: boolean }) {
  return (
    <button type="button" onClick={onOpen} className={`nd-press flex w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground shadow-plate ${big ? "min-h-[84px]" : "min-h-[64px]"}`}>
      <Photo c={c} className={`flex-none ${big ? "w-[84px]" : "w-16"}`} gone={false} />
      <span className="type-caption -mr-[13px] flex items-center bg-live py-0 pl-3 pr-[22px] text-sm tracking-[0.04em] text-live-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">Out</span>
      <span className="flex min-w-0 flex-1 flex-col justify-center py-2 pl-5 pr-1">
        <b className={`type-caption name-gap leading-none ${narrow ? "text-num" : "text-headline-card"}`}>{c.name}</b>
        <small className="mt-1 block text-detail text-plate-muted">{[c.method, c.place ? `finished ${nth(c.place)}` : null].filter(Boolean).join(" · ")}</small>
      </span>
      <ChevronRight className="mr-3 size-4 flex-none self-center text-plate-muted" aria-hidden />
    </button>
  );
}

/** Watch along before airtime: a quiet row (the yellow is the strip's; Watch along takes it only while the episode's on). */
export function WatchRow({ n, sub, onClick }: { n: number; sub: string; onClick?: () => void }) {
  const openWatch = useOpenWatch();
  return (
    <button type="button" data-watch-row={n} onClick={onClick ?? (() => openWatch(n))} className="nd-press flex min-h-[56px] w-full items-center gap-3 text-left">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
        <Tv className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block type-row">Watch along</b>
        <small className="block type-small text-muted-foreground">{sub}</small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** The season over: your games' finals in one slim line, every place, the whole line a door to Games (the user's structure). */
export function FinalsLine({ lab, seasonId }: { lab: Lab; seasonId: string }) {
  if (!lab.finals.length) return null;
  const won = lab.finals.filter((f) => f.won).length;
  // What you won first; six games said, the rest counted.
  const said = [...lab.finals].sort((a, b) => Number(b.won) - Number(a.won)).slice(0, 6).map((f) => f.words);
  const more = lab.finals.length - said.length;
  return (
    <NavLink href={paths.show(seasonId, "games")} className="nd-press flex min-h-[56px] items-center gap-3 rounded-[3px] bg-card px-3.5 py-2.5 outline-1 -outline-offset-1 outline-border">
      <span className="min-w-0 flex-1">
        <b className="block type-row">{won ? (lab.finals.length === 1 ? "You won your game" : `You won ${won} of your ${lab.finals.length} games`) : lab.finals.length === 1 ? "Your game is final" : `Your ${lab.finals.length} games are final`}</b>
        {/* Every game whole, never cut (the main session, 2026-12-21): the line wraps. */}
        <small className="block type-small text-muted-foreground">{[...said, ...(more > 0 ? [`and ${more} more`] : [])].join(" · ")}</small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

/** The first answer, "You've watched Episode 3", as the door to Where you are (where your mark is changed): today's mark is one, and
 *  a wrong mark is the costliest thing on the page (the critique, 2026-12-21 v2). */
export function MarkDoor({ show, className = "", children }: { show: ShowData; className?: string; children: ReactNode }) {
  const openReveal = useOpenReveal();
  return (
    <button type="button" data-mark-door onClick={() => openWhere(show, openReveal)} className={`nd-press -mx-1 flex min-h-11 items-center gap-1 px-1 text-left type-row ${className}`}>
      <span>{children}</span>
      <ChevronRight className="size-4 flex-none opacity-80" aria-hidden />
      <span className="sr-only">: change where you are</span>
    </button>
  );
}

/** The couch in one line: their faces where they are, and who's with you (C under its cover; B and D under the answer: the critique,
 *  2026-12-21 v2, "where the couch is" belongs right under "what you've watched"). */
export function CouchLine({ show, lab, className = "" }: { show: ShowData; lab: Lab; className?: string }) {
  const me = useMe();
  const mine = show.seenThrough ?? 0;
  const people = (show.people ?? []).filter((p) => p.userId !== me.id && (p.watching || p.playing.length));
  if (!people.length) return null;
  const level = people.filter((p) => (p.seen ?? 0) >= mine);
  const behind = people.filter((p) => (p.seen ?? 0) < mine);
  const done = lab.stage === "complete";
  return (
    <div className={`flex items-center gap-2.5 px-4 pb-1 pt-3 ${className}`}>
      <span className="flex flex-none">
        {/* The couch sliding in beside you, one face a beat (a micro cascade). */}
        {people.map((p, i) => (
          <Enter as="span" key={p.userId} delay={0.5 + i * 0.04} x={-8} className={`relative rounded-[3px] shadow-[0_0_0_2px_var(--background)] ${i ? "-ml-1.5" : ""}`} style={{ zIndex: people.length - i }}>
            <span className={`block ${(p.seen ?? 0) < mine ? "opacity-50" : ""}`}>
              <Avatar id={p.userId} name={p.name} size={24} />
            </span>
          </Enter>
        ))}
      </span>
      <Enter as="span" delay={0.62} className="min-w-0 type-small text-muted-foreground">
        {[level.length ? `${level.map((p) => first(p.name)).join(", ")} ${done ? "saw the finale" : `with you on ${mine}`}` : null, behind.length ? `${behind.map((p) => first(p.name)).join(", ")} behind` : null].filter(Boolean).join(" · ")}
      </Enter>
    </div>
  );
}

/** "You've watched Episode 8" with its number rolling up from your last look's (motion.tsx Roll): the answer says you moved. */
export function RollWords({ text, delay = 0, lh }: { text: string; delay?: number; lh?: number }) {
  const { priorMark } = useLook();
  const hit = /^(.*?)(\d+)$/.exec(text);
  if (!hit) return <>{text}</>;
  return (
    <>
      {hit[1]}
      <Roll from={priorMark} to={Number(hit[2])} delay={delay} lh={lh} />
    </>
  );
}

/** A section's head on the ground (DESIGN.md: 24px italic caps, never inside a panel), with an aside. */
export function Head({ children, aside, className = "" }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${className}`}>
      <h2 className="type-section">{children}</h2>
      {aside && <span className="type-small text-muted-foreground">{aside}</span>}
    </div>
  );
}

/** First names under faces, the way a name sits under a face (13px, 600). */
export const Name = ({ c, className = "" }: { c: { name: string }; className?: string }) => <span className={`block truncate text-detail font-semibold ${className}`}>{first(c.name)}</span>;
