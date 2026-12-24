"use client";

// The vote on an episode's page (docs/design-round/looks-show.md, 2): whoever got votes as a face with how many, and beside it the faces of who
// voted for them, each with its name. Who it sent home is first, grey with the red word, as everywhere on the page; whoever it only put up for
// it, At risk. A face opens that person's night. What the vote was worth in your game is one tap under it, with its number.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { FitLine, FitName } from "../../ui/fit-line";
import { Tag } from "../tonight/parts";
import type { Moment } from "./moments";
import { Pic, VoteBoard, type Ctx } from "./pieces";
import { votesSaid, type VotedFor } from "./votes";

const NONE: ReadonlyMap<string, string> = new Map();
/** A crowd: the names stay readable, the last place says how many more. */
const MOST = 14;

export function WhoVoted({ rows, moments, ctx, cancelled = false, saves = NONE, onFace, onOpen }: { rows: VotedFor[]; /** Votes were thrown out that night (an idol): whoever stayed with the most of them stayed because of it. */ cancelled?: boolean; /** Who threw them out, by what they played ("idol"). */ saves?: ReadonlyMap<string, string>; /** The vote's own counts, where they scored something. */ moments: Moment[]; ctx: Ctx; onFace: (name: string) => void; onOpen: (m: Moment) => void }) {
  const [worth, setWorth] = useState(false);
  // Whoever got some with nothing more known of them, all in one line at the end; anybody sent home has a place of their own.
  const told = rows.filter((r) => r.out || r.votes || r.by.length);
  const some = rows.filter((r) => !told.includes(r));
  // Somebody stayed with the most and nobody up for it played anything: it was played for them, so whose votes any idol cancelled isn't known.
  const known = rows.some((r) => r.stayed && r.votes && !saves.has(r.name) && !(r.mate && saves.has(r.mate))) ? NONE : saves;
  // (How many it scored, not what it came to for you: "+4.5 for you" right over your team's "+3.5" read as one of them being wrong.)
  const people = new Set(moments.flatMap((x) => x.units.flatMap((u) => u.people))).size;
  return (
    <div data-who-voted className="overflow-hidden rounded-[4px] bg-card">
      {told.map((r) => (
        <Row key={r.name} r={r} ctx={ctx} cancelled={cancelled} saves={known} onFace={onFace} />
      ))}
      {some.length > 0 && (
        <section data-got-votes className="border-t border-border p-3">
          <span className="type-row block">Got votes too</span>
          <Faces names={some.map((r) => r.name)} ctx={ctx} onFace={onFace} />
        </section>
      )}
      {ctx.night && moments.length > 0 && (
        <div className="border-t border-border">
          <button type="button" data-vote-worth aria-expanded={worth} onClick={() => setWorth(!worth)} className="nd-press flex min-h-12 w-full items-center gap-2 px-3 text-left">
            <span className="type-row flex-1">Points from the vote</span>
            <span className="type-small text-muted-foreground">{`${people} ${people === 1 ? "person" : "people"}`}</span>
            <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${worth ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {worth && <VoteBoard moments={moments} ctx={ctx} onOpen={onOpen} />}
        </div>
      )}
    </div>
  );
}

function Row({ r, ctx, cancelled, saves, onFace }: { r: VotedFor; ctx: Ctx; cancelled: boolean; saves: ReadonlyMap<string, string>; onFace: (name: string) => void }) {
  const called = [r.name, ...(r.mate ? [r.mate] : [])].map(ctx.call).join(" & ");
  const said = votesSaid(r, saves, cancelled, ctx.call);
  const shown = r.by.length > MOST ? r.by.slice(0, MOST - 1) : r.by;
  const more = r.votes - shown.length;
  return (
    <section data-voted-for={r.name} aria-label={`${called}: ${said}${r.by.length ? `, from ${r.by.map(ctx.call).join(", ")}` : ""}${r.out ? ". Voted out" : r.up ? ". At risk" : ""}`} className="flex gap-3 border-t border-border p-3 first:border-t-0">
      <button type="button" onClick={() => onFace(r.name)} aria-label={`${ctx.call(r.name)}: their night`} className="nd-press relative block h-[92px] w-[84px] flex-none overflow-hidden rounded-[3px] text-left text-white">
        {r.mate ? (
          <span className="absolute inset-0 flex">
            {[r.name, r.mate].map((n) => (
              <span key={n} className="relative min-w-0 flex-1 overflow-hidden">
                <Pic name={n} ctx={ctx} gone={r.out} className="!absolute inset-0 !rounded-none" />
              </span>
            ))}
          </span>
        ) : (
          <Pic name={r.name} ctx={ctx} gone={r.out} className="!absolute inset-0 !rounded-none" />
        )}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.9))]" />
        {r.out ? <Tag tone="live" className="absolute left-0 top-1.5">Out</Tag> : r.up && <Tag tone="quiet" className="absolute left-0 top-1.5">At risk</Tag>}
        <span className="absolute inset-x-1.5 bottom-1.5 flex items-end justify-between gap-1">
          <b className="type-caption min-w-0 flex-1 text-row leading-none">
            <FitLine two="first" leading={1} className="name-gap" sizes={[15, 14, 13, 12, 11]}>{called}</FitLine>
          </b>
          {r.votes > 0 && <b className="type-num flex-none text-num-lead leading-none">{r.votes}</b>}
        </span>
      </button>
      <span className="min-w-0 flex-1">
        <span className="type-row block text-pretty">{r.by.length ? `${said}, from` : said}</span>
        <Faces names={shown} ctx={ctx} onFace={onFace} more={r.by.length ? more : 0} />
      </span>
    </section>
  );
}

/** People small, each by name; `more`: that many whose names aren't known. */
function Faces({ names, ctx, onFace, more = 0 }: { names: string[]; ctx: Ctx; onFace: (name: string) => void; more?: number }) {
  if (!names.length) return null;
  return (
    <span className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1.5">
      {names.map((name) => (
        <button key={name} type="button" data-voter={name} onClick={() => onFace(name)} className="nd-press w-[52px] self-start">
          <Pic name={name} ctx={ctx} size={52} />
          <span className="mt-0.5 block text-detail font-semibold leading-tight">
            <FitName px={13}>{ctx.call(name)}</FitName>
          </span>
        </button>
      ))}
      {more > 0 && (
        <span data-voter-more={more} className="grid size-[52px] place-items-center rounded-[2px] bg-secondary">
          <b className="type-num text-num-row">{`+${more}`}</b>
        </span>
      )}
    </span>
  );
}
