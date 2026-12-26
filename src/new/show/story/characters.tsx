"use client";

// A story's Characters (docs/PLAN-story-games.md, "What a story keeps of its people"; the user, 2026-12-26: "So many small nuances aren't covered in recaps", and of the show as it was,
// "feels barren"): who's who, large, with who plays them, and what's known of each in words. Whoever the write-ups name stands with the last sentence that names them, those in one sentence
// together, the newest episode first; then who's gone, then everybody else. Nothing's counted, and what isn't known isn't there. Every sentence is from an episode you've seen (every-stat.ts).
import { Fragment, useMemo, useState, type ReactNode } from "react";
import type { CastStat, SeasonStats } from "../../data";
import type { EveryStat } from "@/lib/stats/every";
import type { Told } from "@/lib/game/story-told";
import { bigOf } from "../../face/model";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { goneHome } from "../finish";
import { Face } from "../parts";

/** Rows of three shown before "All 40". */
const SOME = 18;

/** Yours in a game you play, and what each has scored in one made before a story stopped being counted. */
export interface Marks {
  mine: Set<string>;
  points: Map<string, number> | null;
}

/** One of them: their picture, their name, a line of what's happened to them, and who plays them. */
export function Character({ c, big, marks, px = 17, className = "", onOpen }: { c: CastStat; big?: string | null; marks?: Marks; px?: number; className?: string; onOpen: () => void }) {
  const out = goneHome(c);
  const points = marks?.points?.get(c.name);
  return (
    <button type="button" data-character={c.name} aria-label={[c.name, big, c.bio?.playedBy && `played by ${c.bio.playedBy}`].filter(Boolean).join(", ")} onClick={onOpen} className={`nd-press min-w-0 self-start text-left ${className}`}>
      <span className="relative mb-1.5 block overflow-hidden rounded-[3px]">
        <Face src={c.photo} name={c.first} out={out} className={`aspect-[4/5] w-full text-headline ${out ? "opacity-60" : ""}`} />
        {marks?.mine.has(c.name) && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" />}
      </span>
      <Named c={c} big={big} points={points} px={px} />
    </button>
  );
}

function Named({ c, big, points, px }: { c: CastStat; big?: string | null; points?: number; px: number }) {
  return (
    <>
      <b className={`type-caption block leading-[1.05] ${goneHome(c) ? "text-muted-foreground" : ""}`} style={{ fontSize: px }}>
        <FitName px={px}>{c.first}</FitName>
      </b>
      {big && <span data-big className="type-small mt-0.5 block text-pretty font-semibold leading-tight">{big}</span>}
      {c.bio?.playedBy && <span data-played-by className="type-small mt-0.5 block text-pretty leading-tight text-muted-foreground">{c.bio.playedBy}</span>}
      {points !== undefined && <span className="type-small mt-0.5 block leading-tight text-muted-foreground">{`${Math.round(points * 10) / 10} ${Math.abs(points) === 1 ? "point" : "points"}`}</span>}
    </>
  );
}

/** The pieces that stand on the page: each person once, in the last episode that names them, at the piece that opens on them where one does; whoever's gone isn't in one. */
function lastTold(told: Told[], people: EveryStat["people"], here: Map<string, CastStat>): { t: Told; who: CastStat[] }[] {
  const at = new Map<Told, CastStat[]>();
  for (const i of new Set(told.flatMap((t) => t.who))) {
    const c = here.get(people[i]?.name ?? "");
    if (!c || goneHome(c)) continue;
    const theirs = told.filter((t) => t.who.includes(i));
    const last = theirs.filter((t) => t.ep === theirs.at(-1)!.ep);
    const t = last.find((x) => x.who[0] === i) ?? last[0];
    at.set(t, [...(at.get(t) ?? []), c]);
  }
  const place = (t: Told, c: CastStat) => t.who.findIndex((i) => people[i]?.name === c.name);
  return [...at].map(([t, who]) => ({ t, who: who.sort((a, b) => place(t, a) - place(t, b)) })).sort((a, b) => b.t.ep - a.t.ep || told.indexOf(a.t) - told.indexOf(b.t));
}

export function Characters({ d, every, words, titles, marks, counted, onOpen }: { d: SeasonStats; every: EveryStat; words: { episode: string; ep: string; people: string }; /** The names of the episodes you've seen. */ titles: Record<number, string>; marks?: Marks; /** What's been counted by eye, under the newest episode's people. */ counted?: ReactNode; onOpen: (c: CastStat) => void }) {
  const [all, setAll] = useState(false);
  const { shown, gone, rest, big } = useMemo(() => {
    const here = new Map(d.cast.map((c) => [c.name, c]));
    const shown = lastTold(every.story?.told ?? [], every.people, here);
    const said = new Set(shown.flatMap((x) => x.who.map((c) => c.name)));
    const gone = d.cast.filter(goneHome).sort((a, b) => b.out! - a.out!);
    // The last big thing that happened to each: "Got together, Ep 3".
    const big = new Map(d.cast.flatMap((c) => ((b) => (b ? [[c.name, `${b.words}, ${words.ep} ${b.ep}`] as const] : []))(bigOf(c, d).at(-1))));
    return { shown, gone, rest: d.cast.filter((c) => !said.has(c.name) && !goneHome(c)), big };
  }, [d, every, words.ep]);
  const tile = (c: CastStat, px?: number) => <Character key={c.name} c={c} big={big.get(c.name)} marks={marks} px={px} onOpen={() => onOpen(c)} />;
  const eps = [...new Set(shown.map((x) => x.t.ep))];
  return (
    <div data-characters className="px-4 pb-6">
      {eps.map((ep, k) => (
        <Fragment key={ep}>
        <section data-told-ep={ep} className="pt-5">
          <h2 className="type-section">{`${words.episode} ${ep}`}</h2>
          {titles[ep] && <p className="type-small mt-0.5 text-muted-foreground">{titles[ep]}</p>}
          {shown.filter((x) => x.t.ep === ep).map(({ t, who }, i) => (
            <Piece key={t.words} t={t} who={who} first={!i} tile={tile} big={big} marks={marks} onOpen={onOpen} />
          ))}
        </section>
        {!k && counted && <div className="-mx-4">{counted}</div>}
        </Fragment>
      ))}
      {!eps.length && counted && <div className="-mx-4">{counted}</div>}
      {gone.length > 0 && (
        <section data-characters-gone className="pt-8">
          <h2 className="type-section mb-3">Gone</h2>
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">{gone.map((c) => tile(c))}</div>
        </section>
      )}
      {rest.length > 0 && (
        <section data-characters-rest className={shown.length || gone.length ? "pt-8" : "pt-4"}>
          {(shown.length > 0 || gone.length > 0) && <h2 className="type-section mb-3">Everybody else</h2>}
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">{(all || rest.length <= SOME + 3 ? rest : rest.slice(0, SOME)).map((c) => tile(c))}</div>
          {!all && rest.length > SOME + 3 && (
            <Btn wide className="mt-4 h-11" data-all-characters onClick={() => setAll(true)}>
              {`All ${rest.length}`}
            </Btn>
          )}
        </section>
      )}
    </div>
  );
}

/** Whoever one sentence is about, and the sentence: by themselves beside it, two or more in a row over it. */
function Piece({ t, who, first, tile, big, marks, onOpen }: { t: Told; who: CastStat[]; first: boolean; tile: (c: CastStat, px?: number) => ReactNode; big: Map<string, string>; marks?: Marks; onOpen: (c: CastStat) => void }) {
  const space = first ? "pt-3" : "mt-5 border-t border-border pt-5";
  if (who.length === 1) {
    const [c] = who;
    return (
      <button type="button" data-told={c.name} data-character={c.name} onClick={() => onOpen(c)} className={`nd-press flex w-full items-start gap-3.5 text-left ${space}`}>
        <span className="relative block w-[calc((100%-20px)/3)] flex-none overflow-hidden rounded-[3px]">
          <Face src={c.photo} name={c.first} className="aspect-[4/5] w-full text-headline" />
          {marks?.mine.has(c.name) && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white" />}
        </span>
        <span className="min-w-0 flex-1">
          <Named c={c} big={big.get(c.name)} points={marks?.points?.get(c.name)} px={24} />
          <span className="type-body mt-2 block text-pretty leading-snug text-foreground/90">{t.words}</span>
        </span>
      </button>
    );
  }
  return (
    <div data-told={who.map((c) => c.name).join("|")} className={space}>
      <div className={`grid gap-x-2.5 gap-y-4 ${who.length === 2 || who.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>{who.map((c) => tile(c, who.length === 2 || who.length === 4 ? 24 : 19))}</div>
      <p className="type-body mt-2.5 text-pretty leading-snug text-foreground/90">{t.words}</p>
    </div>
  );
}
