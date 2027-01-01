"use client";

// You and a friend on a show, game by game (docs/design-round/show-games-tab-spec.md, 8): how many each of you is ahead in; where you're ahead, where she is,
// and any you're level in, your place at the left and hers at the right; then an episode's nights side by side, stepped through; then the games only one of
// you plays. The league's own page of two (couch/us/you-and-them.tsx), on places. Pushed over the Games tab, so Back is the tab as you left it.

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { glanceOf } from "@/lib/game/glance";
import { epName, epTitle } from "@/lib/game/show-words";
import { gapWords, pairOf, usIn } from "@/lib/game/show-us";
import { Steps } from "../../couch/us/steps";
import { PairGroup, YouAndThem } from "../../couch/us/you-and-them";
import type { GameView } from "../../data";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { PushedPage } from "../../ui/page";
import type { ShowData } from "../use-show";
import { NightMark, PlaceWords } from "./marks";
import { bestNight, lineOfSeat, nightNum, nightOf } from "./table";

const ROW = "nd-press flex w-full items-center gap-2 border-t border-border px-3.5 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

export interface PairIn {
  show: ShowData;
  /** Every one of the couch's games here, yours and the ones you aren't in. */
  games: GameView[];
  me: string;
  /** The last episode you've seen. */
  ep: number;
  over: boolean;
  nameOf: (g: GameView) => string;
  nameFor: (id: string, was: string) => string;
  /** The last episode a friend's seen, where that's less than you. */
  behind: (id: string) => number | null;
}
export function PairPage({ open, onClose, ...x }: PairIn & { open: boolean; onClose: () => void }) {
  const who = useSearchParams().get("who");
  const was = who && x.games.flatMap((g) => usIn(g)).find((r) => r.userId === who)?.name;
  const now = open && who && who !== x.me && was ? x.nameFor(who, was) : null;
  // Its name stays while the page slides away.
  const [name, setName] = useState("");
  if (now && now !== name) setName(now);
  return (
    <PushedPage open={open} onClose={onClose} title={name ? `You and ${name}` : ""} back="Games">
      {now && who ? <Body key={who} who={who} name={now} {...x} /> : open && <p className="px-4 pt-6 text-row text-muted-foreground">They don’t play here.</p>}
    </PushedPage>
  );
}

function Body({ show, games, me, who, name, ep, over, nameOf, behind }: PairIn & { who: string; name: string }) {
  const p = pairOf(games, me, who);
  const both = [...p.you, ...p.them, ...p.level];
  const only = both.length === 1 ? both[0] : null;
  const seasonId = show.header?.seasonId ?? "";
  const at = behind(who);
  const href = (g: GameView) => paths.gamePage(seasonId, g.leagueId);
  const line = (g: GameView, id: string) => lineOfSeat(show, g, id);

  /** How far apart, and whose way: "You by 3 points", "Riley by 2", "Level". */
  const apart = (g: GameView) => {
    const gl = glanceOf(g, { watcher: true });
    const [m, t] = [me, who].map((id) => gl.field.find((f) => f.userId === id)!);
    const by = gapWords(gl.design.value, m, t);
    return m.place === t.place ? "Level" : by ? `${m.place < t.place ? "You" : name} by ${by}` : null;
  };
  /** The same as a line of its own, under the only game there is: "You lead by 3 points". */
  const leads = (g: GameView) => {
    const m = /^(.*) by (.*)$/.exec(apart(g) ?? "");
    return !m ? apart(g) : over ? `${m[1]} finished ${m[2]} ahead` : `${m[1]} ${m[1] === "You" ? "lead" : "leads"} by ${m[2]}`;
  };
  const row = (g: GameView) => {
    const [m, t, by] = [line(g, me), line(g, who), apart(g)];
    return (
      <NavLink key={g.leagueId} href={href(g)} data-pair-game={g.leagueId} aria-label={`${nameOf(g)}. You: ${m?.place?.word ?? "no place"}, ${m?.cell ?? ""}. ${name}: ${t?.place?.word ?? "no place"}, ${t?.cell ?? ""}${by ? `. ${by}` : ""}`} className={`${ROW} min-h-[66px] py-2`}>
        <span className="flex w-[74px] flex-none">
          <PlaceWords x={m} />
        </span>
        <span className="min-w-0 flex-1 text-center">
          <b className="type-row block text-pretty [overflow-wrap:anywhere]">{nameOf(g)}</b>
          {by && <span className="mt-0.5 block text-detail text-muted-foreground">{by}</span>}
        </span>
        <span className="flex w-[74px] flex-none justify-end">
          <PlaceWords x={t} end />
        </span>
      </NavLink>
    );
  };
  // One game between you is that game's own numbers: "ahead in 1 of 1" says less.
  const own = (id: string) => ((x) => ({ n: x?.[2] ?? null, word: x ? [x[1], x[3]].map((w) => w.trim()).filter(Boolean).join(" ") : "" }))(/^(\D*?)([$−]*\d[\d.,]*)(.*)$/.exec((only && line(only, id)?.cell) || ""));
  const [mine, theirs] = [own(me), own(who)];
  const first = (id: string) => !!only && only.table.filter((r) => r.userId === me || r.userId === who).every((r) => r.userId === id || r.place >= only.table.find((q) => q.userId === id)!.place);
  return (
    <div data-pair={who} className="px-4 pb-16 pt-4">
      {both.length > 0 &&
        (only ? (
          <YouAndThem you={{ id: me, name: "You" }} them={{ id: who, name }} yours={{ n: mine.n, lit: first(me) }} theirs={{ n: theirs.n, lit: first(who) }} word={mine.word} over={nameOf(only)} foot={leads(only)} line={at !== null ? `Seen ${epName(show.words, at, "short")}` : null} />
        ) : (
          <YouAndThem
            you={{ id: me, name: "You" }}
            them={{ id: who, name }}
            yours={{ n: p.you.length, of: both.length, lit: p.you.length >= p.them.length }}
            theirs={{ n: p.them.length, of: both.length, lit: p.them.length >= p.you.length }}
            word=""
            over={over ? "Finished ahead in" : "Ahead in"}
            line={at !== null ? `Seen ${epName(show.words, at, "short")}` : null}
          />
        ))}
      {!only && (
        <>
          {/* In the score's own order, yours first; and "where": under a score you're winning, "Riley's ahead" was read as the whole of it. */}
          {p.you.length > 0 && <PairGroup data="you" title={over ? `Where you beat ${name}` : "Where you’re ahead"}>{p.you.map(row)}</PairGroup>}
          {p.them.length > 0 && <PairGroup data="them" title={over ? `Where ${name} beat you` : `Where ${name}’s ahead`}>{p.them.map(row)}</PairGroup>}
          {p.level.length > 0 && <PairGroup data="level" title="Level">{p.level.map(row)}</PairGroup>}
        </>
      )}
      {both.length > 0 && <Nights show={show} both={both} me={me} who={who} name={name} ep={ep} seen={at} nameOf={nameOf} href={href} />}
      <Alone title={`Only ${name} plays`} games={p.onlyThem} nameOf={nameOf} href={href} />
      <Alone title="Only you play" games={p.onlyYou} nameOf={nameOf} href={href} mine />
      {!both.length && !p.onlyThem.length && <p className="mt-6 text-row text-muted-foreground">{`${name} doesn’t play here.`}</p>}
    </div>
  );
}

/** The nights of the games you're both in, side by side, an episode at a time. */
function Nights({ show, both, me, who, name, ep, seen, nameOf, href }: { show: ShowData; both: GameView[]; me: string; who: string; name: string; ep: number; seen: number | null; nameOf: (g: GameView) => string; href: (g: GameView) => string }) {
  const eps = [...new Set(both.flatMap((g) => g.plays.episodes))].filter((n) => n <= ep).sort((a, b) => a - b);
  const [on, setOn] = useState(eps.at(-1) ?? ep);
  const i = eps.indexOf(on);
  const rows = both.map((g) => ({ g, m: nightOf(g, me, on), t: nightOf(g, who, on) })).filter((x) => x.g.plays.episodes.includes(on));
  if (!eps.length) return null;
  const said = (n: number | undefined) => (n === undefined ? null : String(n));
  return (
    <section className="mt-9" data-pair-night={on}>
      <h2 className="type-section">{`${show.words.episode} by ${show.words.episode.toLowerCase()}`}</h2>
      <div className="mt-4 overflow-hidden rounded-[4px] bg-card">
        <div className="px-1 pt-1">
          <Steps label={epTitle(show.words, on, "long")} prev={said(eps[i - 1])} next={said(eps[i + 1])} onStep={(n) => setOn(Number(n))} />
        </div>
        {rows.map(({ g, m, t }) => {
          const best = bestNight([m, t]);
          return (
            <NavLink key={g.leagueId} href={href(g)} data-pair-night-game={g.leagueId} aria-label={`${nameOf(g)}. You: ${m?.say ?? "nothing"}. ${name}: ${t?.say ?? "nothing"}`} className={`${ROW} min-h-[54px] first:border-t`}>
              <span className="grid w-[56px] flex-none justify-items-start">
                <NightMark x={m} lit={best === null || nightNum(m) === best} />
              </span>
              <span className="min-w-0 flex-1 text-pretty text-center text-body-small font-semibold [overflow-wrap:anywhere]">{nameOf(g)}</span>
              <span className="grid w-[56px] flex-none justify-items-end">
                <NightMark x={t} lit={best === null || nightNum(t) === best} none={seen !== null && seen < on ? `${name} hasn’t seen it` : "nothing here"} />
              </span>
            </NavLink>
          );
        })}
        {seen !== null && seen < on && <p className="border-t border-border px-3.5 py-2.5 text-right text-detail text-muted-foreground">{`${name} hasn’t seen it`}</p>}
      </div>
    </section>
  );
}

/** The games one of you is in and the other isn't: a line each, with no numbers to compare. */
function Alone({ title, games, nameOf, href, mine }: { title: string; games: GameView[]; nameOf: (g: GameView) => string; href: (g: GameView) => string; mine?: boolean }) {
  if (!games.length) return null;
  // Yours with nobody else on the couch: how many, and that's all there is to say of them here.
  if (mine && games.every((g) => usIn(g).length === 1)) return <p data-alone-bots className="mt-6 text-pretty text-detail text-muted-foreground">{`Your other ${games.length === 1 ? "game" : `${games.length} games`} here ${games.length === 1 ? "is" : "are"} against bots.`}</p>;
  return (
    <PairGroup title={title} data="alone">
      {games.map((g) => (
        <NavLink key={g.leagueId} href={href(g)} className={`${ROW} min-h-12 justify-between py-2`}>
          <b className="type-row min-w-0 text-pretty">{nameOf(g)}</b>
          <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      ))}
    </PairGroup>
  );
}
