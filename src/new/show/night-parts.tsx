"use client";

import { called } from "@/lib/game/cast-name.js";
import { Check, VenetianMask, X } from "lucide-react";
import type { RevealSlide } from "@/lib/game/episode-view";
import type { GoalRow, StageStep } from "@/lib/game/slide-rows";
import { signed } from "@/lib/game/glance";
import { Avatar } from "../ui/bars";
import { CaptainTag } from "../ui/captain";
import { Face } from "./parts";
import { usePeopleLook } from "./people-look";

// A game's night in rows (lane 8 part 1, l8-p1-slide-shape.md A1), drawn once for the reveal's slides and the watch along's door (part 3):
// the row, its tile, a tribe's tag and slot, points a rule moved, an episode's goals, a game in stages' track.

const first = called;

export type Person = { id: string; name: string };

/** A row's tile, 40 px: a face, else a word ("Yes"), else empty; `mark` a tick or a cross on its corner, landing in turn. */
export function Tile({ photo, name, word = null, out = false, mark = null, at = 0, colour = null, captain = null }: { /** Your captain: how many times over. */ captain?: number | null; photo?: string | null; name?: string | null; word?: React.ReactNode; out?: boolean; mark?: "right" | "wrong" | null; at?: number; colour?: string | null }) {
  return (
    <span className="relative size-10 flex-none">
      {name ? (
        <span className="relative block size-10 overflow-hidden rounded-[3px]">
          <Face src={photo ?? null} name={name} className={`size-10 ${out ? "grayscale" : ""}`} />
          {captain && <CaptainTag times={captain} />}
        </span>
      ) : (
        <b className="type-row grid size-10 place-items-center rounded-[3px] bg-secondary" style={colour ? { background: colour, color: "#0b0a10" } : undefined}>
          {word}
        </b>
      )}
      {mark && (
        <i
          aria-hidden
          className={`absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full motion-safe:animate-[chip-land_.3s_cubic-bezier(.16,1,.3,1)_both] ${mark === "right" ? "bg-good text-good-foreground" : "bg-edge text-foreground"}`}
          style={{ animationDelay: `${300 + at * 250}ms` }}
        >
          {mark === "right" ? <Check className="size-3" strokeWidth={4} /> : <X className="size-3" strokeWidth={4} />}
        </i>
      )}
    </span>
  );
}

/** A group's name in its own colour (a tribe): a square of it, then the word. */
export function GroupTag({ word, colour }: { word: string; colour?: string | null }) {
  return (
    <small className="type-small inline-flex items-center gap-1 whitespace-nowrap text-muted-foreground">
      {colour && <i aria-hidden className="size-2 flex-none rounded-[1px] outline-1 -outline-offset-1 outline-foreground/35" style={{ background: colour }} />}
      {word}
    </small>
  );
}

/**
 * The slide's one row (lane 8 part 1, l8-p1-slide-shape.md A1), for anything of yours that night: a starter, a pick, an answer, a goal, a
 * tribe slot, points a rule moved. A 40 px tile; what it asked, the name, why; who else chose it; what it paid, at the ladder's right
 * edge. Names and reasons wrap, never cut.
 */
export function NightRow({ tile, ask = null, name, tag = null, also = null, verb = "Also started by", amount = null, tone = "up", dim = false, sr = null, data, children }: { tile: React.ReactNode; ask?: string | null; name: React.ReactNode; tag?: { word: string; colour?: string | null } | null; also?: { people: Person[]; colour: (id: string) => string } | null; verb?: string; amount?: string | null; tone?: "up" | "flat"; dim?: boolean; sr?: string | null; data?: string; children?: React.ReactNode }) {
  return (
    <li data-reveal-row={data ?? ""} className="flex items-start gap-3">
      <span className={dim ? "opacity-55" : ""}>{tile}</span>
      <span className="min-w-0 flex-1">
        {ask && <small className="type-small block text-muted-foreground">{ask}</small>}
        <span className="flex items-baseline gap-2">
          <span className={`min-w-0 flex-1 ${dim ? "text-muted-foreground" : ""}`}>
            <b className="type-row">{name}</b>
            {tag && (
              <span className="ml-1.5">
                <GroupTag word={tag.word} colour={tag.colour} />
              </span>
            )}
          </span>
          {also && also.people.length > 0 && (
            <span className="flex flex-none self-center" role="img" aria-label={`${verb} ${also.people.map((y) => first(y.name)).join(" and ")}`}>
              {also.people.slice(0, also.people.length > 4 ? 3 : 4).map((y, i) => (
                <span key={y.id} className={i ? "-ml-1.5" : ""}>
                  <Avatar id={y.id} name={y.name} size={18} colour={also.colour(y.id)} />
                </span>
              ))}
              {/* Past four, how many more (l7-p18-twelve-shape.md T5). */}
              {also.people.length > 4 && <small className="type-num ml-1 text-detail text-muted-foreground">+{also.people.length - 3}</small>}
            </span>
          )}
          <b className={`type-num min-w-10 flex-none text-right text-num-row ${tone === "flat" || dim ? "text-muted-foreground" : "text-foreground"}`}>{amount}</b>
        </span>
        {children && <small className="type-small block text-muted-foreground">{children}</small>}
        {sr && <span className="sr-only">{sr}</span>}
      </span>
    </li>
  );
}

// Points lost are said by their minus, in the ink the pluses have: red is for leaving (DESIGN.md).
export const toneOf = (n: number) => (n === 0 ? ("flat" as const) : ("up" as const));

/** What the faces beside a row are, said once over their column (the check's cold read: every reader stopped on them). */
export function AlsoHead({ children }: { children: React.ReactNode }) {
  return (
    <li className="-mb-1.5 flex justify-end">
      <small className="text-badge font-bold uppercase text-muted-foreground" style={{ marginRight: 40 + 8 }}>
        {children}
      </small>
    </li>
  );
}

/** A tribe slot's night: the tribe in its colour, its people, its points; an empty one says so. */
export function SlotLine({ x }: { x: NonNullable<NonNullable<RevealSlide["lineup"]>["slots"]>[number] }) {
  return (
    <NightRow data="slot" tile={<Tile word={x.group ? x.group.charAt(0) : ""} colour={x.colour} />} name={x.group ?? `Your ${x.word} slot is empty`} dim={!x.group} amount={x.group ? signed(x.points) : null} tone={toneOf(x.points)}>
      {x.group ? `Your ${x.word}: ${x.members.map((m) => first(m.name)).join(", ")}` : null}
    </NightRow>
  );
}

/** Points a rule moved ("Bounty on Linnea · Voted out by your Maggie"), as a row beside yours. */
export function MovedLine({ x }: { x: NonNullable<RevealSlide["moved"]>[number] }) {
  return (
    <NightRow data="moved" tile={<Tile photo={x.photo} name={x.face} out={x.out} word={<VenetianMask aria-hidden className="size-5" />} />} name={x.label} amount={signed(x.points)} tone={toneOf(x.points)}>
      {x.line}
    </NightRow>
  );
}

/** An episode's goals (lane 8 part 1): each goal, who of yours hit it (their face and a tick), who else on the couch did, what it paid; a
 *  goal nobody of yours hit, quiet. */
export function Goals({ list, live = false }: { list: (Omit<GoalRow, "also"> & { also: Person[] })[]; /** The episode still plays: the ones nobody's hit are still to come. */ live?: boolean }) {
  const look = usePeopleLook(list.flatMap((g) => g.also));
  // A goal nobody on the couch hit says nothing about anyone: those share one quiet line. (Points nobody hit: what's told once they've left.)
  const told = list.filter((g) => g.hit.length || g.also.length || g.points);
  const none = list.filter((g) => !told.includes(g));
  return (
    <ul data-reveal-goals className={`grid gap-3 ${live ? "mt-2" : "mt-5 px-2.5"}`}>
      {!live && told.some((g) => g.also.length) && <AlsoHead>{told.some((g) => g.hit.length) ? "Also hit" : "Hit"}</AlsoHead>}
      {told.map((g, i) => (
        <NightRow
          key={g.label}
          data={g.hit.length ? "goal-hit" : "goal"}
          tile={g.hit.length ? <Tile photo={g.hit[0].photo} name={g.hit[0].name} mark="right" at={i} /> : <Tile word={g.points ? <VenetianMask aria-hidden className="size-5" /> : <X aria-hidden className="size-4 text-muted-foreground" strokeWidth={3} />} />}
          name={g.label}
          dim={!g.hit.length && !g.points}
          also={{ people: g.also, colour: look.colour }}
          verb="Also hit by"
          amount={g.hit.length || g.points ? signed(g.points) : null}
        >
          {g.hit.length ? g.hit.map((c) => first(c.name)).join(" and ") : g.points ? null : "None of yours"}
        </NightRow>
      ))}
      {/* While the episode plays, each one still to come on its own line: the night's list to watch for. */}
      {live && none.length > 0 && (
        <li>
          <small className="type-small block text-muted-foreground">Still to come</small>
          <ul className="mt-1 grid gap-1">
            {none.map((g) => (
              <li key={g.label} data-goal-open className="flex items-baseline gap-2.5 text-detail">
                <i aria-hidden className="size-2.5 flex-none rounded-[2px] outline-1 -outline-offset-1 outline-edge" />
                {g.label}
              </li>
            ))}
          </ul>
        </li>
      )}
      {!live && none.length > 0 && (
        <li className="type-small text-muted-foreground">
          Nobody hit: {none.map((g) => g.label).join(" · ")}
        </li>
      )}
    </ul>
  );
}

/** A game in stages' track (lane 8 part 1): a bar a stage, done full, tonight's lit, those to come faint, each named under it. */
export function StageTrack({ steps, detail = false }: { steps: StageStep[]; /** Each step's episodes under its name, a finished one's winner in their place (the door). */ detail?: boolean }) {
  return (
    <ol data-reveal-stages className="mt-4 flex gap-2">
      {steps.map((x) => (
        <li key={x.key} className="min-w-0 flex-1" aria-current={x.state === "now" ? "step" : undefined}>
          <i aria-hidden className={`block h-1 rounded-[1px] ${x.state === "now" ? "bg-foreground" : x.state === "done" ? "bg-muted-foreground" : "bg-secondary"}`} />
          <span className={`type-small mt-1.5 block ${x.state === "now" ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{x.name}</span>
          {detail && (x.won || x.when) && <small className="type-small block text-muted-foreground">{x.won ?? x.when}</small>}
          <span className="sr-only">{x.state === "now" ? "Tonight" : x.state === "done" ? "Over" : "To come"}</span>
        </li>
      ))}
    </ol>
  );
}
