"use client";

import { useMemo, type ReactNode } from "react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Base, PageFacts } from "@/lib/game/start-gallery/index.js";
import { showWall, type WallKind } from "@/lib/game/start-gallery/wall.js";
import type { CastStats } from "@/lib/game/cast-stats";
import { seasonWord } from "@/lib/game/season-name.js";
import type { HomeShow, WizardOptions } from "../data";
import { say, type HowLong, type Input } from "../couch/gallery-bold/model";
import { CoverProvider } from "../covers/parts";
import type { CoverSeat } from "../covers/cast";
import { useShowWorld } from "../covers/use-world";
import { ShowArt } from "../ui/show-bar";
import { StartFrame, StartHead } from "./frame";
import { showLengths, type LenId } from "./lengths";
import { dealt, useOnPage } from "./on-page";
import { WallWaiting } from "./stop";
import { KindWall, Lengths, WallFoot, type KindWallProps } from "./wall";

type GM = typeof GalleryModule;
export type Verdict = { state: string; need?: number; bots?: number; gone?: "typed" | "along" };
export interface WallAt {
  len: string;
  group: string;
  q: string;
}
export interface StartWallProps {
  open: boolean;
  onBack: () => void;
  at: WallAt;
  setAt: (at: WallAt) => void;
  /** Between how long and the covers: a setup left part way, what's true of the season for now. */
  over?: ReactNode;
  onMake: (words: string) => void;
  onOwn: () => void;
  /** Take a sip on the episode you'd watch along (src/new/sip), or on the game it's on; none: there's none. */
  onSip: (() => void) | null;
  seats: CoverSeat[];
  shelves: KindWallProps["shelves"];
  /** What a tap on it opens. */
  sheets?: ReactNode;
  playing: Set<string>;
  /** How a kind stands for whoever's looking, where that isn't the catalogue's own word (a draft anybody can have anybody in, on your own). */
  forYou?: (id: string, v: Verdict | undefined, span: HowLong["span"]) => Verdict | undefined;
}

/** Start a game on a show. */
export function ShowWall(p: StartWallProps & { gm: GM; input: Input; pg: PageFacts; bases: Base[]; o: WizardOptions; show: HomeShow | null; stats: CastStats | undefined; again: boolean; few: boolean; own: boolean; /** What plays to the end of the season, asked already. */ verdicts: Map<string, Verdict>; not: KindWallProps["not"]; onKind: (id: string, len: LenId) => void }) {
  const { gm, input, pg, bases, at, verdicts, forYou, own, playing } = p;
  const sip = !!p.onSip;
  const onPage = useOnPage();
  const page = !!onPage;
  const lengths = useMemo(() => showLengths(input, p.few), [input, p.few]);
  const len = lengths.find((l) => l.id === at.len) ?? lengths[0];
  const world = useShowWorld({ seasonId: input.seasonId, art: p.show?.show.backdropUrl || p.show?.show.artUrl || p.o.artUrl, stats: p.stats, seats: p.seats, again: p.again });
  // What plays for each length, by the engine's own check; the others asked only once something's typed.
  const every = !!at.q.trim();
  const walls = useMemo(() => {
    const each = input.ownPace ? "Every ep" : "Weekly";
    return new Map(
      lengths.flatMap((l) => {
        if (l.id !== len.id && !every) return [];
        const by = l.span.to === null ? verdicts : new Map(gm.galleryFor(pg, l.span as never).map((v) => [v.id, v as Verdict]));
        const w = showWall({ bases, state: (id) => (forYou ? forYou(id, by.get(id), l.span) : by.get(id)), leads: gm.leadsHere(pg, l.span as never, input.ep), one: l.id === "next", each, own, playing, goes: pg.results, sip, story: pg.ctx.story === true });
        const words = (t: string) => say(t, input.nouns, true);
        const said = (ks: WallKind[]) => ks.map((k) => ({ ...k, name: words(k.name), line: words(k.line) }));
        return [[l.id, { ...w, kinds: said(w.kinds), typed: said(w.typed ?? []) }] as const];
      })
    );
  }, [lengths, len.id, every, gm, pg, bases, input, verdicts, own, playing, forYou, sip]);
  // (One the page has led with already is still found by typing.)
  const led = onPage?.led;
  const wall = useMemo(() => ((w) => (led && !every ? { ...w, kinds: w.kinds.filter((k) => k.id !== led) } : w))(walls.get(len.id)!), [walls, len.id, led, every]);
  const beyond = useMemo(() => {
    const seen = new Set(wall.kinds.map((k) => k.id));
    return [...walls].flatMap(([id, w]) => [...w.kinds, ...(w.typed ?? [])].filter((k) => !seen.has(k.id) && seen.add(k.id)).map((k) => ({ ...k, len: id })));
  }, [walls, wall]);
  const pick = (k: WallKind) => (k.id === "own" ? p.onOwn() : k.id === "sip" ? p.onSip?.() : p.onKind(k.id, (k as { len?: LenId }).len ?? len.id));
  const art = p.show?.show.backdropUrl || p.show?.show.artUrl || p.o.artUrl;
  return (
    <CoverProvider value={world}>
    <StartFrame
      open={p.open}
      onClose={p.onBack}
      data="wall"
      over={p.sheets}
      foot={<WallFoot q={at.q} onQ={(q) => p.setAt({ ...at, q })} onEnter={() => {}} onSurprise={() => (onPage?.shuffle ? onPage.shuffle() : ((k) => k && pick(k))(dealt(`${input.seasonId}:${len.id}`, wall.kinds)))} />}
    >
      <StartHead
        ground={<ShowArt seasonId={`start-${input.seasonId}`} artUrl={art} name={input.show} bare className="absolute inset-0 size-full opacity-80" position="50% 24%" />}
        kicker={p.show ? [p.show.show.name.replace(/\s*\([^)]*\)\s*$/, ""), seasonWord(p.show)].filter(Boolean).join(" · ") : input.label}
        title="Start a game"
        onBack={p.onBack}
      />
      {!p.stats ? (
        <div className={page ? "" : "px-4"}>
          <WallWaiting />
        </div>
      ) : (
          <div data-wall={len.id} className={`flex flex-col ${page ? "gap-2" : "gap-3 px-4 pb-6 pt-0.5"}`}>
            <Lengths of={lengths} at={len.id} onPick={(id) => p.setAt({ ...at, len: id, group: "all" })} />
            {p.over}
            <div>
              <KindWall wall={wall} beyond={beyond} bases={bases} group={at.group} onGroup={(group) => p.setAt({ ...at, group })} q={at.q} onPick={pick} onMake={p.onMake} shelves={p.shelves} not={p.not} />
            </div>
          </div>
      )}
    </StartFrame>
    </CoverProvider>
  );
}
