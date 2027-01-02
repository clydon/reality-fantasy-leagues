"use client";

import { called as first } from "@/lib/game/cast-name.js";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Heart, ListOrdered, Ticket } from "lucide-react";
import { Hearts } from "../ui/hearts";
import { FitLine, FitName } from "../ui/fit-line";
import type { RevealSlide } from "@/lib/game/episode-view";
import { WE_GUESSED } from "@/lib/game/due-words.js";
import { cutLineAt } from "@/lib/game/cut-stand";
import type { GameView } from "@/lib/game/game-view";
import { amountOf, leadOf, lastWeekWords, leadWords, ordinal, placeWords, togetherWords, weeksRevealWords } from "@/lib/game/modules";
import type { SeasonReveal } from "../data";
import { CardReveal } from "./bingo";
import { gameMark } from "../ui/fold";
import { Avatar } from "../ui/bars";
import { usePeopleLook } from "./people-look";
import { Face } from "./parts";
import { faceLines } from "./moves";
import { useCastNames } from "../sports/faces";
import { useParams } from "next/navigation";
import { recordWords, signed } from "@/lib/game/glance";
import { rankedHead } from "@/lib/game/night-words";
import { AlsoHead, GroupTag, Goals, MovedLine, NightRow, SlotLine, StageTrack, Tile, toneOf } from "./night-parts";
import { rowsShown, someNamed } from "@/lib/game/people-named";
import { splitOf } from "@/lib/game/lineup-night";
import { epName } from "@/lib/game/show-words";
import { LEVEL_WORDS, playoffRun, runTail, wonFinal } from "@/lib/game/playoff-runs";
import { WORDS, wonStory, type StorySeat, type StoryWords, type WonStory } from "@/lib/game/won-story";
import { nobodyScored } from "@/lib/game/whos-won";
import { glanceCats } from "@/lib/sports/categories-view";
import { catsTally } from "@/lib/sports/game-glance";
import { paceOf, TheRest, WinnerField, WonPicture } from "./won-picture";
import { CategoryStrip, RotoPlaces } from "../sports/categories";
import { aheadWords, settledWords } from "@/lib/game/level-split";
import { NightBars } from "./night-bars";
import { saidOn } from "./story/reveal";
import { DuelCard } from "./matchup/reveal-card";
import { BackToYou } from "./cap/cost";
import { useSay } from "./say";

// The reveal's game slides (docs/design-round/l1-views-shape.md §6): a slide a game, every game in the page's order (each with its own
// lineup, never only the first game's), then at a season's end a winner's slide a game and one "Your season". Full screen on Night;
// a place in words ("Up to 2nd", never "T2"); going home in Live Red; nothing yellow.

/** A total as the app says numbers, a thousands separator and its decimal at any size ("126.5": a gap of 10.5 read as 10 beside "107"); a
 *  bank's whole from 100 ("1,047"). */
const total = (x: number, bank = false) => (bank && Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString("en-US");
/** "1–0–3" in words ("1 win, 3 ties": DESIGN.md, a record is never bare figures at a first view). */
const recordSaid = (r: string) => {
  const [wins, losses, ties = 0] = r.split("–").map(Number);
  return recordWords({ wins, losses, ties } as Parameters<typeof recordWords>[0]);
};

/** The table's unit as leadWords says it (episodes won are said by their lead's own words). */
const unitOf = (u: NonNullable<RevealSlide["table"]>["unit"]) => (u === "episodes" ? undefined : u);

/** The kicker: the game's square and "LINEUP LEAGUE · EPISODE 6". */
export function Kicker({ id, name, tail }: { id: string; name: string; tail: string }) {
  const { color } = gameMark(id, name);
  // (A game of one episode is named for it already.)
  const said = name.endsWith(` · ${tail}`) ? name : `${name} · ${tail}`;
  return (
    <span className="type-kicker mb-3 flex items-center gap-2 text-muted-foreground">
      <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: color }} />
      <span className="truncate">{said}</span>
    </span>
  );
}

/** The table's place as the reveal says it: "1st", "2nd", a tie the same place twice (never "T2"). */
const placeOf = (rank: string, place: number) => ordinal(place || Number(rank.replace(/^T/, "")) || 0);

/** How the night moved you, in words: "Up to 2nd", "Still 1st", "Down to 3rd" (a tie said: "Still tied 2nd"). Head to head's first week
 *  decided (`fresh`: nobody had a place before it, lane 6 part 52) says the place alone ("2nd"; it said "Down to 2nd" from everyone's 0-0). */
function changeOf(t: NonNullable<RevealSlide["table"]>, fresh = false): { words: string; fact: string } | null {
  const me = t.rows.find((x) => x.you);
  const seats = t.rows.map((x) => ({ name: x.name, place: x.after.place, value: x.after.total, you: x.you }));
  if (!me) {
    const w = leadWords({ lead: "points-race", seats, unit: unitOf(t.unit) });
    return { words: w.watcher.split(" · ")[0], fact: w.watcher.split(" · ").slice(1).join(" · ") };
  }
  const tied = t.rows.some((x) => x !== me && x.after.place === me.after.place);
  const at = placeWords(me.after.place, tied).toLowerCase();
  const words = fresh ? placeWords(me.after.place, tied) : me.after.place < me.before.place ? `Up to ${at}` : me.after.place > me.before.place ? `Down to ${at}` : `Still ${at}`;
  return { words, fact: leadWords({ lead: "points-race", seats, unit: unitOf(t.unit) }).fact };
}

/**
 * One game's slide: the kicker, the change big ("UP TO 2ND"; a pool's "Danny stayed"; Outlast's "You lost Ori" in Live Red), the fact
 * under it, yours as faces with their points, and the ladder (everyone, six rows at most, yours lifted) that reorders after a beat.
 */
/** `league` and `episode`: a sport's (its categories' names; its own name for the week, "Week 4", never "Episode 4"). */
export function GameSlide({
  s,
  n,
  same = null,
  league = null,
  episode = null,
  card = null,
  ends = false,
  open = false,
}: {
  s: RevealSlide;
  /** "What happens next?" with nothing in yet (story/reveal.ts): what you said, and nothing else to tell. */
  open?: boolean;
  /** A game of bingo: whose card, on which episode (its slide is the card). */
  card?: { seasonId: string; couchId: string | null } | null;
  n: number;
  /** An earlier slide's game with the same starters (the check's cold read: the same rows six times read as a stuck reveal). */
  same?: string | null;
  league?: string | null;
  episode?: string | null;
  /** Its end slide comes after (reveal.tsx podiums): a sport's says its week here, never who won the season twice. */
  ends?: boolean;
}) {
  const named = useSay();
  const tail = episode ?? `${named.Ep(n)}`;
  // A sport's starters by surname and number (lane 6 part 55): the read's own stamp where the game's people are linked to the
  // season's roster, else the roster's by name, as the page's faces are (sports/faces.ts).
  const seasonId = useParams<{ seasonId?: string }>()?.seasonId ?? "";
  const names = useCastNames(seasonId, !!league && !!s.lineup?.starters.length, s.lineup?.starters ?? []);
  // (A show's starters go by their own names: a crew's job isn't a sport's position.)
  const athletes = (s.lineup?.starters ?? []).map((x) => (league ? { ...x, role: x.role ?? names.role(x.name) ?? undefined, last: x.last ?? names.last(x.name) ?? undefined } : { ...x, role: undefined }));
  // What the night's words say of an episode or the last round, in a sport's own ("Cut after Wk 6", "Lost the championship"; set big over
  // two lines, "The championship: you lost to Bo by 3": a dot began line 2).
  const unit = episode && /\s\d+$/.test(episode) ? episode.replace(/\s*\d+$/, "") : "Week";
  const say = (x: string) => (episode ? x.replace(/\bEp (\d+)\b/g, (_, k: string) => epName({ episode: unit }, Number(k), "tag")).replace(/\bthe final\b/g, "the championship").replace(/^Final · /, "The championship: ") : x);
  const name = s.table?.gameName === "Overall" && s.name ? `${s.name} · Overall` : (s.table?.gameName ?? s.lineup?.gameName ?? s.game?.gameName ?? "Your game");
  const g = s.game;
  // Head to head before any week was decided: no place to move from (part 51's rule: no place before then).
  const fresh = !!s.match && !!s.table && s.table.rows.every((r) => r.before.place === s.table!.rows[0].before.place);
  const change = s.table ? changeOf(s.table, fresh) : null;
  // A pool's pick or a team's night says it in the game's own words; a lineup's, by the table.
  const own = g && (g.streak || g.faces?.length) ? g : null;
  const lost = g?.cost ?? (!!own?.faces?.some((f) => f.fate === "out" && !g?.streak) || (!!g?.streak && g.streak.to === 0 && g.streak.from > 0 && !g.saved));
  // A pool's night (A15): the pick's face big, then the run filling or a heart emptying, before the ladder.
  const pool = !s.lineup && own?.streak ? own : null;
  // A lineup with no table to say a place from (an own-pace reveal): its episode's points.
  const l = s.lineup;
  const scored = l ? `${signed(l.total)} ${Math.abs(l.total) === 1 ? "point" : "points"}` : "";
  // Head to head leads with the week's game ("You lost to Riley by 2"), then where it left you and your record in words.
  const m = s.match ?? null;
  // No place before a point (lane 5, C13): while nobody has scored, a season's calls say where yours stand (the news), anything else that
  // nobody has yet; no ladder of zeros.
  const none = !!s.table && s.table.rows.length > 1 && s.table.rows.every((x) => x.after.total === 0) && !m && !own && !s.lineup;
  // The episode that ended a game by its table says who won it ("You won the season"; "Bo won the season" over "you finished 3rd · …"),
  // never "Still 1st" (lane 6 part 46); head to head says it under its week's result (m.season).
  const end = !m && !own && change && s.seasonEnd && !(league && ends) ? s.seasonEnd.split(" · ") : null;
  // Won by weeks won (lane 6 part 50): who won the episode, then the season in its weeks ("You won the week" over "1st · 3 weeks won"),
  // never "Still 1st" over a points gap. A sport's word is its own ("Week 4": "week").
  const word = episode ? episode.replace(/\s*\d+$/, "").toLowerCase() : "episode";
  const wk = !m && !own && !end && s.table?.won ? weeksRevealWords(s.table, [word, `${word}s`]) : null;
  const lw = league && ends && s.seasonEnd && !m && !own && !wk && !s.roto && s.table ? lastWeekWords(s.table.rows, word) : null;
  // A game's night (lane 7 part 2; every kind of game since lane 8 part 1): the bell's own words, from one read (episode-view.ts nightOf,
  // plainNight), the cost in Live Red. A week by categories keeps its own slide (lane 6 part 39: "Took 2 of 9" over the week's strip,
  // never a margin or the starters' points), and a sport's says its season's end and who won its week as above, as its page and bell do.
  const nt = s.night && !m?.cats && !(league && (end || wk || m?.season || (ends && s.seasonEnd))) ? s.night : null;
  const big = nt ? cap(say(rankedHead(nt.head, g?.answers ?? s.answers ?? []))) : none ? "Nobody’s scored yet" : m ? say(m.words) : own ? own.title : end ? end[0] : wk ? wk.big : lw ? lw.big : (change?.words ?? g?.title ?? scored);
  // With only who left in, what the night came to is never said as final (BACKLOG 663): "No points so far · full scores to come".
  const soFar = nt && l?.soFar ? cap(`${nt.standing ? `${nt.standing.split(" · ")[0]} so far · ` : ""}full scores to come`) : null;
  // The week that ended it says the season's end in place of the move and the record (the ladder under it has them).
  const fact = soFar ?? (nt ? say(nt.standing) : none ? "" : m ? [m.cats?.took, m.season && league && ends ? null : (m.season ?? change?.words), m.season ? null : m.record].filter(Boolean).join(" · ") : own ? own.line : end ? [...end.slice(1), change?.fact].filter(Boolean).join(" · ") : wk ? wk.fact : lw ? lw.fact : change ? change.fact : g?.line ? g.line : l?.soFar ? "So far · full scores to come" : "");
  const red = nt ? nt.cost : lost;
  // Rows a starter while they fit beside the ladder; a lineup of six or more keeps the faces, and so does a sport's (its starters' stats
  // aren't moments: a row would have no why). An episode's goals are the rows of a game played on them (each goal, and who of yours hit
  // it), never its picks as well.
  const rows = !!nt && !league && !same && !s.goals && !!s.lineup && s.lineup.starters.length > 0 && s.lineup.starters.length <= 5;
  if (open)
    return (
      <div data-reveal-slide={s.leagueId} data-reveal-open>
        <Kicker id={s.leagueId} name={name} tail={tail} />
        <Big>Your guesses</Big>
        <Answers list={saidOn(s).map((a) => ({ ...a, payoff: "", rule: null, also: undefined }))} />
      </div>
    );
  // Head to head between two lineups on a show: the game itself, as its page has it. (The playoffs' news is the night's own, past who beat whom.)
  if (s.duel)
    return (
      <div data-reveal-slide={s.leagueId}>
        <Kicker id={s.leagueId} name={name} tail={tail} />
        {s.note && <div className="-mt-1.5 mb-2"><Note>{s.note}</Note></div>}
        <DuelCard d={s.duel} news={nt && m && !s.duel.match.soFar && !/^(you|your team) (beat|lost to|tied)/i.test(nt.head) ? cap(say(nt.head)) : null} />
      </div>
    );
  // Co-op (lane 4, A27): the couch's hearts, tonight's one emptying when nobody saw it coming, the night in words.
  if (g?.coop)
    return (
      <div data-reveal-slide={s.leagueId} data-reveal-coop={g.coop.saved ? "saved" : "lost"}>
        <Kicker id={s.leagueId} name={name} tail={tail} />
        <CoopNight c={g.coop} />
        <Big lost={!g.coop.saved} won={/^(The couch|You) won$/.test(g.title)}>{g.title}</Big>
        <p className="mt-2 text-body leading-snug text-muted-foreground">{g.line}</p>
        {g.coop.people && g.coop.people.length > 0 && <CoopPeople list={g.coop.people} ask={g.coop.ask ?? null} />}
      </div>
    );
  if (pool)
    return (
      <div data-reveal-slide={s.leagueId} data-reveal-pool={pool.lives ? "lives" : "run"}>
        <Kicker id={s.leagueId} name={name} tail={tail} />
        <PoolNight g={pool} lost={lost} />
        {s.note && <Note>{s.note}</Note>}
        {s.table && s.table.rows.length > 1 && <Ladder t={s.table} />}
      </div>
    );
  return (
    <div data-reveal-slide={s.leagueId}>
      <Kicker id={s.leagueId} name={name} tail={tail} />
      <Big lost={red} won={/^(You|Your team) won( the season)?$/.test(big)}>{big}</Big>
      {fact && <p className="type-body mt-2 leading-snug text-muted-foreground">{cap(fact)}</p>}
      {s.note && <Note>{s.note}</Note>}
      {s.stages && <StageTrack steps={s.stages} />}
      {s.goals && <Goals list={s.goals} />}
      {/* By categories: the week's strip, never the starters' points (a categories game has none: every one said "0"). */}
      {m?.cats && league && (
        <div data-reveal-cats className="mt-4">
          <CategoryStrip league={league} cells={m.cats.cells} />
        </div>
      )}
      {/* Roto: where you stand in each category, never the starters' points (each one's were "0"). */}
      {s.roto && league && (
        <div data-reveal-roto className="mt-4">
          <RotoPlaces league={league} cells={s.roto} />
        </div>
      )}
      {rows && <Yours l={s.lineup!} passes={nt!.bench?.passes ?? null} moved={s.moved} />}
      {same && !m?.cats && <p className="type-small mt-4 text-muted-foreground">Same lineup as {same}</p>}
      {!rows && !s.goals && !m?.cats && !s.roto && s.lineup && s.lineup.starters.length > 0 && (
        <div data-reveal-yours className="mt-4 flex flex-wrap gap-x-2 gap-y-2">
          {/* An athlete by surname, never cut, his number under it (lane 6 part 55: "Devon", a first name); a castaway by what they go by. Someone
              who went home from your bench stands beside them, greyed: the news, or a replacement owed, is about them. */}
          {[...athletes.map((x) => ({ x, benched: false })), ...(s.lineup.bench ?? []).filter((x) => x.out).map((x) => ({ x, benched: true }))].map(({ x, benched }) => {
            const f = faceLines(x, { cast: athletes });
            return (
              <span key={x.name} className={`flex w-[64px] flex-col items-center gap-1 ${same ? "mt-2" : ""}`}>
                <Face src={x.photo} name={league ? f.name : x.name} className={`size-11 rounded-[3px] ${x.out ? "grayscale" : ""} ${benched ? "opacity-55" : ""}`} />
                <span className="flex w-full flex-col items-center leading-tight">
                  {x.role ? (
                    <span className={`whitespace-nowrap text-center font-semibold ${f.long ? "text-badge" : "text-detail"} ${benched ? "text-muted-foreground" : ""}`}>{f.name}</span>
                  ) : (
                    <span className={`w-full text-center text-detail font-semibold ${benched ? "text-muted-foreground" : ""}`}>
                      <FitName px={13}>{f.name}</FitName>
                    </span>
                  )}
                  {f.second && <span className="text-badge tabular-nums text-muted-foreground">{f.second}</span>}
                </span>
                {benched ? <small className="text-badge font-bold uppercase text-muted-foreground">Bench</small> : <b className={`type-num text-num-row leading-none ${x.points ? "text-foreground" : "text-muted-foreground"}`}>{signed(x.points)}</b>}
              </span>
            );
          })}
        </div>
      )}
      {card && <CardReveal target={{ ...card, episode: n }} />}
      {!s.lineup && (g?.answers ?? s.answers ?? []).length > 0 && <Answers list={(g?.answers ?? s.answers)!} />}
      {!s.lineup && own?.faces && own.faces.length > 0 && (
        <div data-reveal-yours className="mt-4 flex flex-wrap gap-x-2 gap-y-2">
          {own.faces.slice(0, 6).map((f) => (
            <span key={f.name} className={`flex w-[64px] flex-col items-center gap-1 ${f.fate === "gone" ? "opacity-55" : ""}`}>
              <Face src={f.photo} name={f.name} className={`size-11 rounded-[3px] ${f.fate === "out" || f.fate === "gone" ? "grayscale" : ""}`} />
              <span className="w-full text-center text-detail font-semibold">
                <FitName px={13}>{first(f.name)}</FitName>
              </span>
              {/* One from each: the group they fill, in its colour. */}
              {f.slot && <GroupTag word={f.slot.word} colour={f.slot.colour} />}
              <small className={`text-badge font-bold uppercase ${f.fate === "out" ? "text-live" : "text-muted-foreground"}`}>
                {/* A finalist reached the end (lib/game/exits.ts): their place, never Out. */}
                {f.fate === "out" ? "Out" : f.fate === "won" ? "Won" : f.fate === "final" ? (f.place ? ordinal(f.place) : "Finalist") : f.fate === "gone" ? `Out ${named.ep(f.outEp ?? "?", "short")}` : league ? null : "In"}
              </small>
            </span>
          ))}
        </div>
      )}
      {/* What a rule moved for you, where no starter's rows carry it (a whole team's bounty, the same lineup as another game). */}
      {!rows && !s.goals && !!(s.moved?.length || s.lineup?.slots?.length || s.lineup?.other?.length) && (
        <ul className="mt-4 grid gap-3 px-2.5">
          {s.lineup?.slots?.map((x, i) => (
            <SlotLine key={`slot-${i}`} x={x} />
          ))}
          {s.moved?.map((x) => (
            <MovedLine key={x.label} x={x} />
          ))}
          {s.lineup?.other?.map((o) => (
            <OtherLine key={o.label} o={o} pad={0} />
          ))}
        </ul>
      )}
      {/* Everyone else's losses, quiet under yours (the night's others: "Riley's Danny went home"). */}
      {nt && !s.lineup && own?.others && own.others.length > 0 && <p className="type-small mt-2 text-muted-foreground">{own.line}</p>}
      {s.table && s.table.rows.length > 1 && !none && <Ladder t={s.table} say={say} figures={!!m?.cats} />}
      {/* Nobody else in it: your nights, tonight's the last one in (l7-p19-alone-shape.md S8). */}
      {s.table?.nights && s.table.nights.length > 1 && s.table.nights.some((x) => x.points !== 0) && (
        <div data-reveal-nights className="mt-6">
          <NightBars nights={s.table.nights} height={64} lit $={s.table.unit === "worth" ? "$" : ""} />
        </div>
      )}
    </div>
  );
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** The one line a rule earned or still holds for you ("Double points tonight, chosen by Jordan", "1 mulligan and a buyback left"): the
 *  line under the news (lane 8 part 1, the shape's A8). */
function Note({ children }: { children: React.ReactNode }) {
  return (
    <p data-reveal-note className="type-body mt-1.5 font-semibold leading-snug">
      {children}
    </p>
  );
}

const NB = "\u00a0";

/** Points no row carries (predictions, the rest), quiet, so the rows add up to the night. */
function OtherLine({ o, pad = 52 }: { o: { label: string; points: number }; pad?: number }) {
  return (
    <li className="flex items-baseline gap-2">
      <small className="type-small min-w-0 flex-1 text-muted-foreground" style={{ paddingLeft: pad }}>
        {o.label}
      </small>
      <b className="type-num min-w-10 flex-none text-right text-num-row text-foreground">{signed(o.points)}</b>
    </li>
  );
}

/** Why someone scored, whole: what scored first, then what cost, each with its points (a label and its points never part at a line's
 *  end), then what counted for nothing, without a number. `most`: how many it says before "and 2 more". */
function Why({ items, most = 6 }: { items: { label: string; points: number }[] | undefined; most?: number }) {
  const x = splitOf(items);
  // What counted for nothing is said only where little else is (it's the reason a night was quiet).
  const said = [...x.plus, ...x.minus, ...(x.plus.length + x.minus.length < 2 ? x.none.slice(0, 2) : [])];
  if (!said.length) return <>No points</>;
  const shown = said.slice(0, most);
  const more = said.length - shown.length;
  return (
    <>
      {shown.map((m, i) => {
        const words = m.label.split(" ");
        const end = words.pop();
        const tail = i < shown.length - 1 || more > 0 ? `${NB}·` : "";
        return (
          <span key={`${m.label}:${m.points}`}>
            {words.length > 0 && `${words.join(" ")} `}
            <span className="whitespace-nowrap">
              {end}
              {m.points !== 0 && <span className="font-semibold text-foreground">{`${NB}${signed(m.points)}`}</span>}
              {tail}
            </span>{" "}
          </span>
        );
      })}
      {more > 0 && `${more} more`}
    </>
  );
}

/**
 * Yours on a team game's slide (lane 7 part 2, l7-p2-slide-shape.md; the one row since lane 8 part 1): a row a starter or a pick, why they
 * scored and who else started them, a tribe slot's, what a rule moved, what no row carries, then the bench's best at 55%, said as the pass
 * it cost ("Starting Ori would've put you 1st"), best ball's as not counted.
 */
function Yours({ l, passes, moved = [] }: { l: NonNullable<RevealSlide["lineup"]>; passes: string | null; moved?: RevealSlide["moved"] }) {
  const people = l.starters.flatMap((x) => x.also ?? []);
  const look = usePeopleLook(people);
  // Your bench's best, and whoever went home from it (the check: the news named someone the slide never showed).
  const tight = useContext(Tight);
  const bench = tight > 1 ? [] : (l.bench ?? []).filter((x, i) => i === 0 || x.out);
  const verb = l.picked || l.all ? "Also picked" : "Also started";
  const most = tight ? 1 : l.starters.length > 3 ? 3 : 6;
  return (
    <ul data-reveal-yours="rows" className="mt-5 grid gap-3 px-2.5">
      {l.guessed && <li className="type-small text-muted-foreground">{WE_GUESSED}</li>}
      {people.length > 0 && <AlsoHead>{verb}</AlsoHead>}
      {l.starters.map((x) => (
        <NightRow key={x.name} data="yours" tile={<Tile photo={x.photo} name={x.name} out={x.out} captain={x.captain} />} name={x.name} tag={x.tag} also={{ people: x.also ?? [], colour: look.colour }} verb={`${verb} by`} amount={signed(x.points)} tone={toneOf(x.points)}>
          <Why items={x.items} most={most} />
          {/* (Three people for $100: whoever went home gives back what they cost.) */}
          {x.back !== undefined && <BackToYou n={x.back} />}
        </NightRow>
      ))}
      {l.slots?.map((x, i) => (
        <SlotLine key={`slot-${i}`} x={x} />
      ))}
      {moved?.map((x) => <MovedLine key={x.label} x={x} />)}
      {/* What no row carries (predictions, the rest), so the rows add up to the night (the check's first finding). */}
      {l.other?.map((o) => (
        <OtherLine key={o.label} o={o} />
      ))}
      {bench.length > 0 && (
        <li data-reveal-bench className="list-none border-t border-edge pt-3">
          <ul className="grid gap-3">
            {bench.map((x, i) => (
              <NightRow key={x.name} data="bench" dim tile={<Tile photo={x.photo} name={x.name} out={x.out} />} name={x.name} amount={x.out && (l.best || !x.points) ? null : signed(x.points)}>
                {x.out ? `Went home · ${l.best ? "not counted" : "on your bench"}` : l.best ? "Not counted" : ((i === 0 ? passes : null) ?? "On your bench")}
              </NightRow>
            ))}
          </ul>
        </li>
      )}
    </ul>
  );
}

/**
 * Your answers on a game of questions' slide (lane 5, C39; the one row since lane 8 part 1): what it asked, what you said, the rule that
 * decided it or what was right, who else said the same, what it paid; each mark lands in turn (300 ms, 250 ms apart), then the ladder. A
 * call of three people is one row with its three faces.
 */
const yesNo = (a: { said: string; photo: string | null }) => !a.photo && /^(Yes|No)$/.test(a.said);
function Answers({ list }: { list: NonNullable<NonNullable<RevealSlide["game"]>["answers"]> }) {
  const look = usePeopleLook(list.flatMap((a) => a.also ?? []));
  const anyAlso = list.some((a) => a.also?.length);
  return (
    <ul data-reveal-answers className="mt-5 grid gap-3 px-2.5">
      {anyAlso && <AlsoHead>Also said</AlsoHead>}
      {list.slice(0, 6).map((a, i) => {
        const mark = !a.plain && (a.mark === "right" || a.mark === "wrong") ? a.mark : null;
        // No face to show: the answer itself where it's short ("Yes", "42"; a week's picks "6/8"), else a list (an order called once).
        const word = a.photo ? null : a.icon === "ticket" ? <Ticket aria-hidden className="size-5 text-muted-foreground" /> : (a.short ?? (a.said.length <= 4 ? a.said : null)) ?? <ListOrdered aria-hidden className="size-5 text-muted-foreground" />;
        const amount = a.amount !== undefined ? a.amount : /^[+−]/.test(a.payoff) ? a.payoff : null;
        const sr = a.mark === "right" ? "Right" : a.mark === "wrong" ? "Wrong" : a.mark === "off" ? "Doesn't count" : "Still to settle";
        const rule = a.rule ?? (a.amount === undefined && a.payoff && !amount ? a.payoff : null);
        if (a.faces?.length)
          return (
            <li key={`${a.ask}:${i}`} data-reveal-answer={a.mark}>
              <span className="flex items-baseline gap-2">
                <small className="type-small min-w-0 flex-1 text-muted-foreground">{a.ask}</small>
                <b className="type-num min-w-10 flex-none text-right text-num-row">{amount}</b>
              </span>
              <span className="mt-1.5 flex flex-wrap gap-x-5 gap-y-3">
                {a.faces.map((f, k) => (
                  <span key={f.name} className="flex flex-col items-start gap-1">
                    <Tile photo={f.photo} name={f.name} out={f.mark === "wrong"} mark={f.mark === "open" ? null : f.mark} at={i + k} />
                    <span>
                      <b className="type-row block">{first(f.name)}</b>
                      <small className="type-small block text-muted-foreground">{f.line}</small>
                    </span>
                  </span>
                ))}
              </span>
              <span className="sr-only">{sr}</span>
            </li>
          );
        return (
          <NightRow
            key={`${a.ask}:${i}`}
            data={`answer-${a.mark}`}
            // (A yes or no is in its tile: what it was about is the line.)
            ask={yesNo(a) ? null : a.ask}
            tile={a.photo ? <Tile photo={a.photo} name={a.said} out={a.out} mark={mark} at={i} /> : <Tile word={word} mark={mark} at={i} />}
            name={yesNo(a) ? a.ask : a.said}
            dim={a.mark === "off"}
            also={{ people: a.also ?? [], colour: look.colour }}
            verb="Also said by"
            amount={amount}
            tone={amount ? "up" : "flat"}
            sr={sr}
          >
            {rule}
          </NightRow>
        );
      })}
    </ul>
  );
}

/** What someone said, in a tile: a person's face (their letter where the show has no picture of them), or "Yes" and "No" as they are. A name
 *  is never the word in the tile: it ran out of its 40 px. */
const saidTile = (x: { said: string; photo: string | null }) => {
  const word = /^(Yes|No)$/.test(x.said) ? x.said : null;
  return { photo: x.photo, name: word || x.said === "Answered" ? null : x.said, word };
};

/** Together's night, person by person, you first and lifted: who they said, and whether they saw it coming. */
function CoopPeople({ list, ask }: { list: NonNullable<NonNullable<NonNullable<RevealSlide["game"]>["coop"]>["people"]>; ask: string | null }) {
  const look = usePeopleLook(list);
  // Past six, two across: the face, the name and what they said, right ones ticked (a row each ran off the stage: l7-p18-twelve-shape.md).
  if (list.length > 6)
    return (
      <ul data-reveal-coop-people={list.length} className="mt-5 grid grid-cols-2 gap-x-3 gap-y-2.5">
        {ask && <li className="type-small col-span-2 text-muted-foreground">{ask}</li>}
        {list.map((x, i) => (
          <li key={x.id} className="flex min-w-0 items-center gap-2">
            <Tile {...saidTile(x)} mark={x.right ? "right" : "wrong"} at={Math.floor(i / 2)} />
            <span className="min-w-0 leading-tight">
              <b className={`block truncate text-row font-semibold ${x.you ? "" : "text-muted-foreground"}`}>{x.you ? "You" : first(x.name)}</b>
              <small className="type-small block leading-tight text-muted-foreground">
                <FitName px={13}>{x.said}</FitName>
                {x.guessed && <span className="block text-detail">our guess</span>}
              </small>
            </span>
            <span className="sr-only">{x.right ? "Right" : "Wrong"}</span>
          </li>
        ))}
      </ul>
    );
  return (
    <ul data-reveal-coop-people className="mt-5 grid gap-1">
      {ask && <li className="type-small px-2.5 pb-1 text-muted-foreground">{ask}</li>}
      {list.map((x, i) => (
        <li key={x.id} className={`flex items-center gap-2.5 rounded-[3px] px-2.5 py-1.5 ${x.you ? "bg-secondary" : ""}`}>
          <Avatar id={x.id} name={x.name} size={24} colour={look.colour(x.id)} />
          <span className="flex-none">
            <b className="block text-row font-semibold">{x.you ? "You" : first(x.name)}</b>
            {x.guessed && <small className="type-small block whitespace-nowrap leading-tight text-muted-foreground">our guess</small>}
          </span>
          <small className="type-small min-w-0 flex-1 text-right leading-tight text-muted-foreground">{x.said}</small>
          <Tile {...saidTile(x)} mark={x.right ? "right" : "wrong"} at={i} />
          <span className="sr-only">{x.right ? "Right" : "Wrong"}</span>
        </li>
      ))}
    </ul>
  );
}

/** How much less a slide says to stand whole on its stage (reveal.tsx Fitted measures it): 0 as designed, then one reason a starter, then no
 *  bench. Its ladder has the room that's left (useRoom). A row cut by the phone's edge, yours, was the persona pass's (BACKLOG 701). */
export const Tight = createContext(0);

/** The slide's change, big: "UP TO 2ND", "Danny stayed", Outlast's "You lost Ori" (Live Red when it cost you). */
export function Big({ lost = false, won = false, children }: { lost?: boolean; /** Your win, in the good green the winner's slide says it in. */ won?: boolean; children: React.ReactNode }) {
  return (
    <b data-reveal-change className={`type-caption block text-headline italic leading-[0.95] [text-wrap:balance] ${won ? "text-good" : lost ? "text-live" : ""}`}>
      {children}
    </b>
  );
}

/** A pool's night, yours first (A15): the pick's face at 120 px, "Ori stayed" (or "went home" in Live Red), then the run as cells with
 *  the new one filling ("6 in a row"), or the hearts with tonight's one emptying, and the night's words. Reduced motion: the end state. */
function CoopNight({ c }: { c: NonNullable<NonNullable<RevealSlide["game"]>["coop"]> }) {
  const [after, setAfter] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAfter(true), 450);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="mb-3">
      <Hearts left={after ? c.to : c.from} of={c.of} size={40} />
    </div>
  );
}

function PoolNight({ g, lost }: { g: NonNullable<RevealSlide["game"]>; lost: boolean }) {
  const [after, setAfter] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAfter(true), 450);
    return () => clearTimeout(id);
  }, []);
  const st = g.streak!;
  const lv = g.lives ?? null;
  const cells = Math.min(13, st.to);
  return (
    <div className="grid justify-items-start gap-3">
      {/* A night with two picks shows both, whoever went home greyed (lane 8 part 1). */}
      {!!g.faces?.length && (
        <span className="flex gap-2">
          {g.faces.map((f, i) => (
            <Face key={`${f.id}:${i}`} src={f.photo} name={f.name} className={`size-30 rounded-[4px] text-num-lead ${f.fate === "out" ? "grayscale" : ""}`} />
          ))}
        </span>
      )}
      <Big lost={lost} won={g.title === "You won"}>{g.title}</Big>
      {lv ? (
        <span data-reveal-hearts className="flex items-center gap-2" aria-label={`${lv.to} of ${lv.of} lives left`}>
          {Array.from({ length: lv.of }, (_, i) => {
            const full = i < (after ? lv.to : lv.from);
            return <Heart key={i} aria-hidden className={`size-10 transition-[fill,color,transform] duration-300 motion-reduce:transition-none ${full ? "fill-foreground text-foreground" : "text-edge"} ${!full && i < lv.from && after ? "scale-90" : ""}`} />;
          })}
        </span>
      ) : st.to > 0 ? (
        <span className="grid gap-2">
          <span data-reveal-run className="flex flex-wrap gap-[3px]" aria-hidden>
            {Array.from({ length: cells }, (_, i) => {
              const fresh = i === cells - 1 && st.to > st.from;
              return <i key={i} className={`block size-[18px] rounded-[2px] bg-foreground transition-[opacity,transform] duration-300 motion-reduce:transition-none ${fresh && !after ? "scale-50 opacity-0" : ""}`} />;
            })}
          </span>
          <span className="flex items-baseline gap-2">
            <b className="type-score text-num-lead">{st.to}</b>
            <span className="text-body text-muted-foreground">in a row</span>
          </span>
        </span>
      ) : null}
      {/* The hearts say how many are left; the line is what the night did to them. */}
      {(lv || st.to === 0 || g.last) && g.line && !/^\d+ (life|lives) left$/.test(g.line) && <p className="text-body leading-snug text-muted-foreground">{g.line}</p>}
    </div>
  );
}

/** What's left of the stage under where something on a slide begins (px; `first` until it's measured): a phone can be short, a line can wrap, and a
 *  reveal's last slide has its buttons under it. From the slide itself: it and all of it move together as it comes in. */
export function useRoom<E extends HTMLElement = HTMLDivElement>(slide: string, first: number) {
  const ref = useRef<E>(null);
  const [room, setRoom] = useState(first);
  // (Before it's painted: a row is never drawn and taken away.)
  useLayoutEffect(() => {
    const el = ref.current;
    const stage = el?.closest<HTMLElement>("[data-stage]");
    const root = el?.closest<HTMLElement>(slide);
    if (!el || !stage || !root) return;
    const look = () => setRoom(Math.floor(stage.clientHeight - parseFloat(getComputedStyle(stage).paddingTop) - (el.getBoundingClientRect().top - root.getBoundingClientRect().top)));
    look();
    const ro = new ResizeObserver(look);
    ro.observe(stage);
    ro.observe(root);
    return () => ro.disconnect();
  }, [slide]);
  return [ref, room] as const;
}

/** Everyone, up to six rows of 36 px (place, face, name, the episode's change, total), yours lifted; it reorders once after 600 ms. As many as the
 *  stage has the height for, a little closer together before one goes: never a row cut by the marks at the foot. */
function Ladder({ t, say = (x) => x, figures = false }: { t: NonNullable<RevealSlide["table"]>; /** Its words in a sport's own (GameSlide's). */ say?: (x: string) => string; /** By categories: the record in figures ("28–25–1" counts categories, not wins). */ figures?: boolean }) {
  const named = useSay();
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMoved(true), 600);
    return () => clearTimeout(id);
  }, []);
  const look = usePeopleLook(t.rows.map((x) => ({ id: x.userId ?? x.playerId, name: x.name })));
  const key = moved ? "after" : "before";
  const by = (k: "before" | "after") => [...t.rows].sort((a, b) => a[k].place - b[k].place || a.name.localeCompare(b.name));
  const [box, room] = useRoom("[data-reveal-slide]", Infinity);
  // The game's own unit (lane 7 part 2): worth in dollars, episodes won as a bare count, points otherwise.
  const $ = t.unit === "worth";
  const val = (v: number) => ($ ? `$${total(v)}` : total(v, t.unit === "bank"));
  const delta = (d: number) => `${d > 0 ? "+" : "−"}${$ ? "$" : ""}${Math.abs(d) >= 100 ? Math.round(Math.abs(d)).toLocaleString("en-US") : Math.round(Math.abs(d) * 10) / 10}`;
  if (t.teams?.length) return <TeamLadder t={t} moved={moved} />;
  const whole = by("after").map((x) => x.playerId);
  // Knockouts' next cut: a Live Red rule over the first seat below it, once the ladder has moved.
  const going = new Set(t.cut?.going ?? []);
  const cutOut = new Set(t.outs ?? []);
  // (Under a line where they're the bottom of the ladder; else each is said on its row: the ladder is the season's, the cut the points since
  // the last one.)
  const lined = cutLineAt(whole.filter((id) => !cutOut.has(id)), t.cut?.going) != null;
  // Six rows, you always one of them (l7-p18-twelve-shape.md T2: "You finished 7th" stood over six other people), the same six before and after.
  const laid = (most: number) => {
    const shown = new Set(rowsShown(by("after"), (x) => x.you, most).map((x) => x.playerId));
    const more = whole.length - shown.size;
    // Where places are skipped, a break: "and 6 more" alone read as six below you (the check).
    const jump = more > 0 ? whole.flatMap((id, i) => (shown.has(id) ? [i] : [])).findIndex((p, i) => p !== i) : -1;
    const order = by(key).filter((x) => shown.has(x.playerId)).map((x) => x.playerId);
    const line = lined ? order.findIndex((id) => going.has(id)) : -1;
    // The cut's own room: the seats under it move down to make it, its words above the rule at the right.
    const GAP = line > 0 ? 22 : 0;
    const BREAK = jump > 0 ? 14 : 0;
    return { order, more, jump, line, GAP, BREAK, rest: GAP + BREAK + (more > 0 ? 24 : 0) };
  };
  const needs = (k: number) => (k - 1) * CLOSE + TALL + laid(k).rest;
  let most = Math.min(6, whole.length);
  while (most > 0 && needs(most) > room) most--;
  const { order, more, jump, line, GAP, BREAK, rest } = laid(most);
  const n = order.length;
  const ROW = n > 1 && Number.isFinite(room) ? Math.min(40, Math.floor((room - rest - TALL) / (n - 1))) : 40;
  const y = (i: number) => i * ROW + (GAP && i >= line ? GAP : 0) + (BREAK && i >= jump ? BREAK : 0);
  // (All its rows' height, then the least it should have: the slide's Fitted goes by them.)
  const wants = `${needs(Math.min(6, whole.length))} ${needs(Math.min(4, whole.length))}`;
  // No room for a row: the slide's own line has said your place.
  if (!n) return <div ref={box} data-reveal-ladder="none" data-ladder-needs={wants} className="mt-5" />;
  return (
    <div ref={box} data-reveal-ladder={moved ? "after" : "before"} data-ladder-needs={wants} className="relative mt-5" style={{ height: (n - 1) * ROW + TALL + rest }}>
      {BREAK > 0 && (
        <span aria-hidden data-ladder-break className="absolute left-[15px] flex flex-col items-center gap-[3px]" style={{ top: y(jump) - BREAK - 2 }}>
          {[0, 1, 2].map((k) => (
            <i key={k} className="block size-[3px] rounded-full bg-muted-foreground" />
          ))}
        </span>
      )}
      {GAP > 0 && (
        <div data-reveal-cut aria-label={say(`Cut after ${named.ep(t.cut!.after, "short")}`)} className="absolute inset-x-0 flex items-end justify-end border-b border-live pb-0.5" style={{ top: y(line) - GAP, height: GAP - 4 }}>
          <span className="text-badge font-bold uppercase leading-none text-live">{say(`Cut after ${named.ep(t.cut!.after, "short")}`)}</span>
        </div>
      )}
      {t.rows.map((x) => {
        const i = order.indexOf(x.playerId);
        if (i < 0) return null;
        const at = x[key];
        const d = Math.round((x.after.total - x.before.total) * 10) / 10;
        return (
          <div
            key={x.playerId}
            className={`absolute inset-x-0 flex h-9 items-center gap-2.5 rounded-[3px] px-2.5 transition-transform duration-[420ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${x.you ? "z-[1] bg-secondary" : ""} ${cutOut.has(x.playerId) ? "text-muted-foreground" : ""}`}
            style={{ transform: `translateY(${y(i)}px)` }}
          >
            <span className="type-num w-9 text-num-row">{cutOut.has(x.playerId) ? "Out" : placeOf(at.rank, at.place)}</span>
            <Avatar id={x.userId ?? x.playerId} name={x.name} size={24} colour={look.colour(x.userId ?? x.playerId)} />
            <span className={`flex flex-col justify-center ${x.did && !x.ran ? "flex-none" : "min-w-0 flex-1"}`}>
              <b className="truncate text-row font-semibold leading-tight">{x.you ? "You" : first(x.name)}{!lined && moved && going.has(x.playerId) && <small data-at-risk className="ml-2 text-detail font-semibold text-live">At risk</small>}</b>
              {/* Level with the next row, placed above it: what split them, in with the new order (lane 7 part 19). */}
              {x.split && !x.ran && !x.lives && <small data-split className={`whitespace-nowrap text-badge leading-none text-muted-foreground transition-opacity duration-300 motion-reduce:transition-none ${moved ? "" : "opacity-0"}`}>{aheadWords(x.split)}</small>}
            </span>
            {/* The playoffs decide the order once they're on (lane 7 part 11): how far each went, in with the new order. */}
            {x.ran && <small data-ran className={`flex-none text-detail font-semibold transition-opacity duration-300 motion-reduce:transition-none ${moved ? "" : "opacity-0"}`}>{say(x.ran.replace(/ · .*/, ""))}</small>}
            {/* Their night in words, where a number can't say it (lane 8 part 1): a pool's pick, a mulligan spent, a place in the stage. */}
            {x.did && !x.ran && <small data-did className="min-w-0 flex-1 text-right text-detail leading-[1.15] text-muted-foreground [text-wrap:balance]">{say(x.did)}</small>}
            {/* Head to head ranks by record, so the record is its number (points would contradict the order); episodes won, theirs beside
                the night's points (its words, above). */}
            {/* A pool on lives: its hearts, tonight's change in them, never a streak's number (A15). */}
            {x.lives ? (
              <Hearts left={moved ? x.lives.after : x.lives.before} of={x.lives.of} size={14} />
            ) : (
              <>
                {d !== 0 && !x.record && !x.did && <small className="type-num text-detail text-muted-foreground">{delta(d)}</small>}
                {x.record && !x.ran && !figures ? (
                  <span className="flex-none text-detail font-semibold">{recordSaid(x.record)}</span>
                ) : (
                  <span className={`type-num text-right ${x.ran ? "text-detail text-muted-foreground" : x.record ? "text-num-row" : t.unit === "episodes" ? "text-num" : "min-w-10 text-num"}`}>{x.record ?? val(at.total)}</span>
                )}
                {t.unit === "episodes" && <small className="-ml-1 flex-none text-detail text-muted-foreground">won</small>}
              </>
            )}
          </div>
        );
      })}
      {more > 0 && (
        <small data-ladder-more={more} className="absolute bottom-0 left-2.5 text-detail text-muted-foreground">
          and {more} more
        </small>
      )}
    </div>
  );
}

/** A row of the ladder's height, and the least from one to the next (px). */
const TALL = 36;
const CLOSE = 37;

/** Couch teams' ladder (lane 7 part 2): a row a team (its name, its people's faces, its points), yours lifted; it reorders as the
 *  people's ladder does. */
function TeamLadder({ t, moved }: { t: NonNullable<RevealSlide["table"]>; moved: boolean }) {
  const teams = t.teams!;
  const look = usePeopleLook(teams.flatMap((x) => x.members));
  const key = moved ? "after" : "before";
  const by = (k: "before" | "after") => [...teams].sort((a, b) => a[k].place - b[k].place || a.name.localeCompare(b.name));
  const [box, room] = useRoom("[data-reveal-slide]", Infinity);
  const ROW = 48;
  const most = Math.max(0, Math.min(6, Number.isFinite(room) ? Math.floor((room + 4) / ROW) : 6));
  const shown = new Set(rowsShown(by("after"), (x) => x.you, most).map((x) => x.id));
  const order = by(key).filter((x) => shown.has(x.id)).map((x) => x.id);
  return (
    <div ref={box} data-reveal-ladder={moved ? "after" : "before"} data-reveal-teams data-ladder-needs={`${Math.min(6, teams.length) * ROW - 4} ${Math.min(4, teams.length) * ROW - 4}`} className="relative mt-5" style={{ height: Math.max(0, order.length * ROW - 4) }}>
      {teams.map((x) => {
        const i = order.indexOf(x.id);
        if (i < 0) return null;
        const at = x[key];
        const d = Math.round((x.after.total - x.before.total) * 10) / 10;
        return (
          <div
            key={x.id}
            className={`absolute inset-x-0 flex h-11 items-center gap-2.5 rounded-[3px] px-2.5 transition-transform duration-[420ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${x.you ? "z-[1] bg-secondary" : ""}`}
            style={{ transform: `translateY(${i * ROW}px)` }}
          >
            <span className="type-num w-9 text-num-row">{ordinal(at.place)}</span>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">{x.name}</b>
              {/* Each of theirs with their own night, so the team's adds up (or averages: said beside it). */}
              {/* Past four, their faces alone: six nights in a row were unreadable (l7-p18-twelve-shape.md; the page has each one's). */}
              <span className={`mt-0.5 flex items-center ${x.members.length > 4 ? "gap-1" : "gap-2.5"}`}>
                {x.members.map((y) => (
                  <span key={y.id} className="flex items-center gap-1">
                    <Avatar id={y.id} name={y.name} size={16} colour={look.colour(y.id)} />
                    {y.night !== undefined && x.members.length <= 4 && <small className="type-num text-detail text-muted-foreground">{signed(y.night)}</small>}
                  </span>
                ))}
              </span>
            </span>
            {d !== 0 && (
              <small className="text-detail text-muted-foreground">
                {x.mean && "average "}
                <span className="type-num">{signed(d)}</span>
              </small>
            )}
            <span className="type-num min-w-10 text-right text-num">{total(at.total)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** A game that ended with this episode, as its winner's slide draws it (from the game's own read, at your mark). */
export interface Podium {
  leagueId: string;
  name: string;
  /** The top three seats, by place (ties side by side on one step). */
  top: { id: string; name: string; place: number; total: number; you: boolean }[];
  you: { place: number; tied: boolean; total: number } | null;
  /** You won it, as Who's won counts a win (whos-won.ts): first in it, alone or level; never one you all played against the show, nor one nobody scored in. */
  mine: boolean;
  /** Nobody scored in it, so nobody won it. */
  none: boolean;
  winners: string[];
  /** The gap to 2nd when you won it alone. */
  ahead: { by: number; of: string } | null;
  /** Won level with the next one down, by something that happened (an award): what it was, and who that is (`you`: it's you, and that's said for your finish too). */
  settled: { words: string; you: boolean } | null;
  /** How its totals count: a pool's are runs ("5 in a row"), a pool on lives its lives left (A17), every other game its own (dollars,
   *  episodes won, right calls, lines: lane 8 part 1; a sport's roto points), else points. */
  unit: "points" | "run" | "lives" | "bank" | "worth" | "episodes" | "calls" | "lines" | "roto";
  /** What an episode is, for a game won by them ("3 episodes won"; a sport's "3 weeks won"). */
  each: string;
  /** Won together (lane 8 part 1): the couch or your team by its own words ("The couch won", "Jordan and Sam won"), and the line under. */
  together?: { title: string; line: string; won: boolean } | null;
  /** Head to head (lane 2; a sport's by categories too): won by its record and playoffs, never its points: your record in words, and
   *  whether a playoffs decided it. */
  h2h: { you: string | null; playoffs: boolean; /** How your playoffs went ("lost the final to Alex", "Beat Jordan in the final"), and the final that decided it, by its name ("the championship"), if one did. */ ran: string | null; final: string | null } | null;
  /** Everyone, by place (lane 8 part 2: the end slide names them all). */
  seats: StorySeat[];
  /** How it was won: its picture and its turning point (lib/game/won-story.ts). */
  story: WonStory | null;
  /** An episode by its name, for the picture's steps. */
  ep: (n: number) => string;
}

/** Your playoffs on your own card (lane 7 part 11): whom you beat or lost to in the final (`final`: by its name), by name (a team's own
 *  name), else the round you went out in. */
function finalLineOf(g: GameView, me: GameView["table"][number] | null, final: string): string | null {
  const run = playoffRun(g.matchups?.playoffs, me ? (me.side?.id ?? me.playerId) : null);
  if (!run) return null;
  const tail = runTail(run).replace(/\bthe final\b/, final);
  const them = run.vs ? g.table.find((r) => (r.side?.id ?? r.playerId) === run.vs) : null;
  const vs = them ? (them.side ? them.side.name : first(them.name)) : null;
  if (!vs || !run.round) return run.how === "won" ? null : tail;
  // The final's score (the cold read: "8 to 8" was a tap away), and what split a level one.
  const score = run.score ? `${total(run.score.mine)} to ${total(run.score.theirs)}` : null;
  if (run.level) return run.how === "won" ? `Level with ${vs} in ${final}, ${score} · you had the ${LEVEL_WORDS}` : run.how === "lost" ? `level in ${final}, ${score} · ${vs} had the ${LEVEL_WORDS}` : tail;
  if (run.how === "won") return [`Beat ${vs}`, score, `in ${final}`].filter(Boolean).join(" ");
  return run.how === "lost" ? [`lost ${final} to`, vs, score].filter(Boolean).join(" ") : tail;
}

/** `words`: the show's names for its episodes (`last` is said only of a game that ran to the season's end). */
export function podiumsOf(play: GameView[] | null | undefined, n: number, words: Partial<StoryWords> = {}, one = false): Podium[] {
  const out: Podium[] = [];
  const said = { ...WORDS, ...words };
  // (Alone, nobody won it: its end is its number, on its own night's slide and page. The couch's own game is won or lost by one, too: `one`,
  // its page's end card; the reveal said it on the game's own slide.)
  const ended = (g: GameView) => g.over && g.through === n && (g.table.length >= 2 || (one && !!g.coop?.result));
  for (const g of play ?? []) {
    if (!ended(g)) continue;
    // A stage that ended with its whole game is in that game's own slide (lane 8 part 2: "Jordan won" twice, a tap apart).
    if (g.stageOf && play!.some((x) => x.leagueId === g.stageOf && ended(x))) continue;
    const rows = [...g.table].sort((a, b) => a.place - b.place);
    const me = rows.find((x) => x.you) ?? null;
    const winners = rows.filter((x) => x.place === 1);
    const second = rows.find((x) => x.place > 1);
    // A pool on lives is won by lasting (A17: "Last one standing: Sam · you were 2nd"), its number the lives left, never its points.
    const lives = g.table.some((x) => x.lives != null);
    const lead = leadOf(g.page);
    // Couch teams place by the team (a seat's own place read "tied 3rd" on a team that came 2nd).
    const teams = lead === "teams" ? (g.teams?.teams ?? null) : null;
    const teamOf = (x: (typeof rows)[number]) => teams?.find((t) => t.members.includes(x.playerId)) ?? null;
    const placeOf = (x: (typeof rows)[number]) => teamOf(x)?.place ?? x.place;
    const tot = (x: (typeof rows)[number]) => (lives ? (x.lives ?? 0) : lead === "weeks-won" ? (g.weeksWon?.[x.playerId] ?? 0) : (teamOf(x)?.points ?? x.total));
    const coop = g.coop?.result ? { title: `${g.table.length === 1 ? "You" : "The couch"} ${g.coop.result === "won" ? "won" : "lost"}`, line: g.coop.result === "won" ? `${g.coop.lives} ${g.coop.lives === 1 ? "life" : "lives"} left` : "No lives left", won: g.coop.result === "won" } : null;
    const seats = teams ? rows.map((x) => ({ name: x.name, place: placeOf(x), side: teamOf(x)?.id ?? null, you: x.you })) : null;
    const sides = teams ? [...teams].sort((a, b) => a.place - b.place) : [];
    const team = seats && me ? togetherWords({ teams: seats }) : null;
    const level = sides.length > 1 && sides[1].place === 1;
    const teamWon = !!me && placeOf(me) === 1 && !level;
    const gap = sides.length > 1 ? Math.round((sides[0].points - sides[1].points) * 10) / 10 : 0;
    // Head to head by categories is won by its record in them ("25 categories won, 9 lost"): its points are zeros (lane 6 part 46).
    const byCats = g.categories?.by === "categories";
    const h2h = lead === "head-to-head" || byCats;
    const together = coop ?? (team && level ? { title: team, line: `${amountOf(sides[0].points)} ${teams!.length === 2 ? "each" : "at the top"}`, won: false } : team ? { title: team.split(" · ")[0], line: [teamWon ? null : `Your team was ${ordinal(placeOf(me!))}`, gap > 0 ? (teamWon ? `By ${amountOf(gap)}` : `${amountOf(gap)} behind`) : null].filter(Boolean).join(" · "), won: teamWon } : null);
    const none = !g.coop && nobodyScored(rows.map((x) => ({ place: placeOf(x), scored: !!x.total || !!x.record?.wins || !!teamOf(x)?.points })));
    out.push({
      leagueId: g.leagueId,
      name: g.name,
      together,
      top: rows.filter((x) => placeOf(x) <= 3).slice(0, Math.max(5, rows.filter((x) => placeOf(x) === 1).length)).map((x) => ({ id: x.userId ?? x.playerId, name: x.name, place: placeOf(x), total: tot(x), you: x.you })),
      you: me ? { place: placeOf(me), tied: rows.some((x) => x !== me && x.place === me.place), total: tot(me) } : null,
      mine: !g.coop && !!me && placeOf(me) === 1 && !none,
      none,
      winners: winners.map((x) => (x.you ? "You" : first(x.name))),
      h2h: h2h ? { you: byCats ? catsTally(glanceCats(g), me) : me ? recordWords(me.record) : null, playoffs: !!g.matchups?.playoffs, ran: finalLineOf(g, me, said.final), final: wonFinal(g.matchups?.playoffs) ? said.final : null } : null,
      ahead: !h2h && !lives && me && me.place === 1 && winners.length === 1 && second && tot(me) > tot(second) ? { by: Math.round((tot(me) - tot(second)) * 10) / 10, of: first(second.name) } : null,
      settled: winners.length === 1 && rows[0].split?.settles && rows[1] ? { words: settledWords(rows[0].split, rows[1].you ? "you" : first(rows[1].name), total(tot(rows[0]))), you: !!rows[1].you } : null,
      unit: lives ? "lives" : lead === "streak" ? "run" : g.page.facts.bank != null ? "bank" : lead === "worth" ? "worth" : lead === "weeks-won" ? "episodes" : g.page.rank === "roto" ? "roto" : g.linePoints === 1 ? "lines" : g.page.get === "none" && g.page.questions.some((q) => q.control === "calls") ? "calls" : "points",
      seats: [...rows].sort((a, b) => placeOf(a) - placeOf(b)).map((x) => ({ id: x.userId ?? x.playerId, name: x.you ? "You" : first(x.name), you: x.you, won: coop ? coop.won : placeOf(x) === 1, place: placeOf(x) })),
      story: wonStory(g, play ?? [], { ...words, last: g.to == null ? (words.last ?? null) : null, whole: g.to == null ? "all season" : "all the way" }),
      ep: said.ep,
      each: said.each,
    });
  }
  // A game you won first: the night's news for you, never under a loss (BACKLOG 464). One nobody scored in is the last of them.
  const turn = (p: Podium) => (p.none ? 2 : p.you?.place === 1 ? 0 : 1);
  return out.sort((a, b) => turn(a) - turn(b));
}

const titleOf = (p: Podium) => p.none ? "Nobody scored" : p.together?.title ?? (p.you?.place === 1 ? (p.winners.length > 1 ? `${someNamed(["You", ...p.winners.filter((w) => w !== "You")], p.seats.length, "Everyone")} tied` : "You won") : `${someNamed(p.winners)} ${p.winners.length > 1 ? "tied" : "won"}`);
// A bank is whole with a comma, never points (lane 5's end: "You won · 1951.66 points"); its gap a bare number ("900 ahead of Riley").
const bankN = (n: number) => `${n < 0 ? "−" : ""}${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
const pts = (n: number, unit: Podium["unit"] = "points", each = "episode") => (unit === "worth" || unit === "calls" || unit === "lines" || unit === "roto" ? amountOf(n, unit) : unit === "episodes" ? `${n} ${n === 1 ? each : `${each}s`} won` : unit === "bank" ? `Bank ${bankN(n)}` : unit === "run" ? `${n} in a row` : unit === "lives" ? `${n} ${n === 1 ? "life" : "lives"} left` : amountOf(n));
/** A pool on lives, its end in words (A17): "Last one standing · 1 life left", "Last one standing: Sam · you were 2nd". */
const standingLine = (p: Podium) =>
  p.you?.place === 1
    ? // Others lasted too, behind on lives or on points (lane 7 part 18: "Last ones standing" over two of four who were).
      p.top.some((x) => x.place !== 1 && x.total > 0)
      ? `${pts(p.you.total, "lives")} · the most ${p.top.some((x) => x.place !== 1 && x.total === p.you!.total) ? "points of those still in" : "of anyone still in"}`
      : p.winners.length > 1
        ? `Last ones standing · ${pts(p.you.total, "lives")}`
        : `Last one standing · ${pts(p.you.total, "lives")}`
    : `${p.winners.length > 1 ? "Last ones standing" : "Last one standing"}: ${someNamed(p.winners)}${p.you ? ` · you were ${placeWords(p.you.place, p.you.tied).toLowerCase()}` : ""}`;

/** A game's decisive numbers in one line (the data lover's: the final total and the margin): "40 points, by 7 over Jordan", "Jordan
 *  won with 41 points · you 38". */
function decisive(p: Podium): string {
  const u = (n: number) => pts(n, p.unit, p.each);
  if (p.none) return "Nobody scored";
  if (p.together) return [p.together.title, p.together.line].filter(Boolean).join(" · ");
  // Head to head is won by its record and playoffs: "Jordan won the final · you were 5th".
  if (p.h2h) {
    const how = p.h2h.final ? `won ${p.h2h.final}` : p.h2h.playoffs ? "won the playoffs" : "won";
    if (p.you?.place === 1) return `You ${how}${p.h2h.you ? ` · ${p.h2h.you}` : ""}`;
    return `${someNamed(p.winners)} ${how}${p.you ? ` · you were ${placeWords(p.you.place, p.you.tied).toLowerCase()}` : ""}`;
  }
  if (p.unit === "lives") return standingLine(p);
  const win = p.top.find((x) => x.place === 1);
  if (!p.you) return win ? `${someNamed(p.winners)} won with ${u(win.total)}` : "";
  if (p.you.place === 1) return p.ahead ? `You won · ${u(p.you.total)}, by ${p.unit === "bank" ? bankN(p.ahead.by) : p.unit === "worth" ? u(p.ahead.by) : p.ahead.by} over ${p.ahead.of}` : p.settled ? `You won. ${p.settled.words}` : `A tie for 1st · ${u(p.you.total)}`;
  return `${someNamed(p.winners)} won with ${win ? u(win.total) : "the most"} · you ${p.unit === "run" ? `${p.you.total} in a row` : p.unit === "worth" ? u(p.you.total) : total(p.you.total)}`;
}

const wonIt = (p: Podium) => !p.none && (p.together ? p.together.won : p.you?.place === 1);

/** Your finish in one line, under who won. */
function finishOf(p: Podium): string | null {
  const u = (n: number) => pts(n, p.unit, p.each);
  if (p.none) return null;
  if (p.together) return p.together.line;
  if (p.unit === "lives") return standingLine(p);
  if (p.settled && (!p.you || p.you.place === 1 || p.settled.you)) return p.settled.words;
  if (!p.you) return null;
  const place = `You were ${placeWords(p.you.place, p.you.tied).toLowerCase()}`;
  if (p.h2h) return p.you.place === 1 ? (p.h2h.ran ?? p.h2h.you) : [place, p.h2h.ran ?? p.h2h.you].filter(Boolean).join(" · ");
  if (p.ahead) return `${u(p.you.total)} · ${p.unit === "run" ? `${p.ahead.by} longer than` : `${p.unit === "bank" ? bankN(p.ahead.by) : p.unit === "episodes" ? p.ahead.by : pts(p.ahead.by, p.unit)} ahead of`} ${p.ahead.of}`;
  return p.you.place === 1 ? u(p.you.total) : `${p.settled ? `${p.settled.words} ` : ""}${place} · ${u(p.you.total)}`;
}

const noWatch = () => () => {};
/** The phone's height once the slide is up (the reveal is only ever drawn in the browser). */
const useScreenH = () => useSyncExternalStore(noWatch, () => window.innerHeight, () => 844);

/**
 * At a season's end, a game's winner's slide (every kind; lane 8 part 2, impeccable bolder): how the season went draws first, an episode at a
 * time, then the winner lands over it, large and crowned on their own colour, everyone else by place under them.
 */
export function WinnerSlide({ p }: { p: Podium }) {
  const line = finishOf(p);
  const look = usePeopleLook(p.seats.map((x) => ({ id: x.id, name: x.name })));
  const h = useScreenH();
  const short = h < 760;
  const pic = p.story?.picture ?? null;
  const { land } = paceOf(pic);
  const lost = !!p.together && !p.together.won && p.seats.every((x) => !x.won);
  const winners = p.seats.filter((x) => x.won).sort((a, b) => Number(b.you) - Number(a.you));
  const rest = lost || p.none ? [] : p.seats.filter((x) => !x.won);
  // What's left of the stage under everything over the picture.
  const [pictured, room] = useRoom("[data-reveal-winner]", 0);
  return (
    <div data-reveal-winner={p.leagueId}>
      <Kicker id={p.leagueId} name={p.name} tail="Final" />
      {lost || p.none ? <b className={`type-caption block text-headline italic leading-[0.95] ${lost ? "text-live" : ""}`}>{titleOf(p)}</b> : <WinnerField winners={winners} look={look} title={titleOf(p)} yours={!!wonIt(p)} land={land} short={short} />}
      {line && (
        <p className="type-body nd-rise mt-3 text-muted-foreground" style={{ animationDelay: `${land + 180}ms` }}>
          {line}
        </p>
      )}
      <TheRest seats={rest} look={look} land={land} short={short} />
      <div className={short ? "mt-4" : "mt-6"}>
        {/* It lands with the winner: "Sam never missed" over a picture still drawing told it early. */}
        {/* A secret role is said before the race it was part of (the game's own slide has said who, a few taps back). */}
        {p.story?.secret && (
          <p data-won-secret className="type-body nd-rise mb-2 flex items-center gap-2 font-semibold" style={{ animationDelay: `${land + 180}ms` }}>
            {p.seats
              .filter((x) => p.story!.secret!.who.includes(x.id))
              .map((x) => (
                <Avatar key={x.id} id={x.id} name={x.name} size={28} colour={look.colour(x.id)} />
              ))}
            <span className="min-w-0">{p.story.secret.words}</span>
          </p>
        )}
        {p.story?.turn && <p data-won-turn className="type-body nd-rise font-semibold" style={{ animationDelay: `${land + 180}ms` }}>{p.story.turn.words}</p>}
        <div ref={pictured}>{pic && !p.none && <WonPicture picture={pic} turn={p.story?.turn ?? null} seats={p.seats} look={look} room={room - 8} ep={p.ep} />}</div>
      </div>
      <p className="sr-only">{p.seats.map((x) => `${ordinal(x.place)}: ${x.you ? "you" : x.name}`).join(", ")}</p>
    </div>
  );
}

/** The game page's end card (lane 1 part 5): who won and your finish over the podium, still (nothing plays on a page's first paint). */
export function EndPodium({ p, before = null }: { p: Podium; /** Said first on the line ("Ended Episode 13"). */ before?: string | null }) {
  const u = (n: number) => pts(n, p.unit, p.each);
  // A watcher's (nobody's "you"): the winner's number.
  const theirs = !p.you && !p.h2h ? (((w) => (w ? u(w.total) : null))(p.top.find((x) => x.place === 1))) : null;
  const said = finishOf(p) ?? theirs;
  const line = before ? [before, said ? said.charAt(0).toLowerCase() + said.slice(1) : null].filter(Boolean).join(" · ") : said;
  const look = usePeopleLook(p.top.map((x) => ({ id: x.id, name: x.name })));
  // 2nd left, 1st in the middle and 16 px higher, 3rd right; ties side by side on their step.
  const step = (k: number) => p.top.filter((x) => x.place === k || (k === 3 && x.place > 3));
  // Past four on it, no steps: four across, whole names, you first (l7-p18-twelve-shape.md T6: five ran out of the card).
  const winners = p.top.filter((x) => x.place === 1).sort((a, b) => Number(b.you) - Number(a.you));
  const crowd = p.top.length > 4;
  return (
    <div data-end-podium={p.leagueId}>
      <b className={`type-caption block text-headline-card italic leading-[0.95] [text-wrap:balance] ${wonIt(p) ? "text-good" : ""}`}>{titleOf(p)}</b>
      {line && <p className="mt-2 text-row leading-snug text-muted-foreground">{line}</p>}
      {crowd && (
        <div aria-hidden data-end-crowd={winners.length} className="mt-4 grid grid-cols-4 gap-x-2 gap-y-3">
          {(winners.length > 4 ? winners : [...p.top].sort((a, b) => a.place - b.place).slice(0, 4)).map((x) => (
            <span key={x.id} className="flex min-w-0 flex-col items-center gap-1">
              <span className={`rounded-[8px] ${x.you ? "shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--foreground)]" : ""}`}>
                <Avatar id={x.id} name={x.name} size={44} colour={look.colour(x.id)} />
              </span>
              <span className="w-full min-w-0 text-center font-semibold">
                <FitLine sizes={[13, 12, 11, 10]}>{x.you ? "You" : first(x.name)}</FitLine>
              </span>
              {winners.length <= 4 && !p.none && <b className="type-num text-num-row leading-none text-muted-foreground">{ordinal(x.place)}</b>}
            </span>
          ))}
        </div>
      )}
      <div aria-hidden className={`mt-5 flex items-end justify-center gap-4 ${crowd ? "hidden" : ""}`}>
        {[2, 1, 3].map((k) => (
          <div key={k} className="flex gap-1.5" style={{ marginBottom: k === 1 ? 16 : 0 }}>
            {step(k).map((x) => (
              <span key={x.id} className="flex w-[64px] flex-col items-center gap-1">
                <span className={`rounded-[9px] ${x.you ? "shadow-[0_0_0_2px_var(--background),0_0_0_4.5px_var(--foreground)]" : ""}`}>
                  <Avatar id={x.id} name={x.name} size={56} colour={look.colour(x.id)} />
                </span>
                <span className="w-full min-w-0 text-center font-semibold">
                  <FitLine sizes={[13, 12, 11, 10]}>{x.you ? "You" : first(x.name)}</FitLine>
                </span>
                {!p.none && (!p.together || p.top.some((y) => y.place > 1)) ? <b className="type-num text-num-row leading-none text-muted-foreground">{ordinal(x.place)}</b> : null}
                {/* Everyone's own total under their place (the check: the slide gave only yours). */}
                {!p.together && !p.h2h && <small className="type-num text-detail leading-none text-muted-foreground">{p.unit === "worth" ? `$${total(x.total)}` : total(x.total, p.unit === "bank")}</small>}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="sr-only">{p.top.map((x) => `${ordinal(x.place)}: ${x.you ? "you" : x.name}`).join(", ")}</p>
    </div>
  );
}

/** After the winners' slides, the games that ended with this episode in one: how many of them you won, a row a game, your finish big and who won. `ended`:
 *  the episode, by its name, said over the count so it never reads as all you've won on the season (that's Who's won's: src/new/won/). */
export function YourSeasonSlide({ podiums, ended, all = false }: { podiums: Podium[]; ended: string; /** Every game, once the stage is tapped (reveal.tsx: the stage is the button, so nothing in it can be one). */ all?: boolean }) {
  // Its first game's race was here (lane 2, 576 (m)) until every game's own slide drew how it went (lane 8 part 2). As many as there's room
  // for over the end's buttons, however many of those there are, your wins first.
  const [list, room] = useRoom("[data-reveal-season]", Infinity);
  const most = Math.max(3, Math.floor((room - 8) / 59));
  const shown = !all && podiums.length > most ? podiums.slice(0, most - 1) : podiums;
  const won = podiums.filter((p) => p.mine).length;
  return (
    <div data-reveal-season>
      <span className="type-kicker mb-3 block text-muted-foreground">{`Your games that ended with ${ended}`}</span>
      <b className="type-caption block text-headline italic leading-[0.95] [text-wrap:balance]">{won ? `You won ${won} of ${podiums.length}` : "How they ended"}</b>
      <div ref={list} className="mt-5 flex flex-col" style={all && Number.isFinite(room) ? { maxHeight: room - 8, overflowY: "auto", overscrollBehavior: "contain" } : undefined}>
        {shown.map((p, i) => {
          const won = wonIt(p);
          return (
            <div key={p.leagueId} className="nd-rise flex min-h-14 items-center gap-3 border-t border-border py-2" style={{ animationDelay: `${all ? 0 : 120 + i * 120}ms` }}>
              <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: gameMark(p.leagueId, p.name).color }} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">{p.name}</b>
                <small className="block truncate text-detail text-muted-foreground">{decisive(p)}</small>
              </span>
              {p.you && !p.none && !(p.together && p.top.every((x) => x.place === 1)) && <b className={`type-num flex-none text-num leading-none ${won ? "text-good" : ""}`}>{ordinal(p.you.place)}</b>}
            </div>
          );
        })}
        {shown.length < podiums.length && (
          <span data-season-more className="type-row flex min-h-11 items-center border-t border-border">
            Show {podiums.length - shown.length} more games
          </span>
        )}
      </div>
    </div>
  );
}

/** Whether the reveal draws the slides (a read made since they were). */
export const hasSlides = (r: SeasonReveal) => Array.isArray(r.slides) && r.slides.length > 0;
