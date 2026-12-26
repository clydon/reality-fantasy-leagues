"use client";

// The page of one of a real game's own (Who wins, over or under, touchdowns, one player's yards): the live engine's kinds (sports/make-model.ts), which have a part of the game, a line and a
// player where a season's have weeks, on the same page as every other kind (one.tsx). A tap on a side, a player or over or under is your pick and the start at once.
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import * as MG from "@/lib/sports/make-game";
import type { BoardSeat, Spec } from "@/lib/game/game-board";
import { stepsOf } from "@/lib/game/game-steps";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { lockWords } from "../couch/gallery-bold/model";
import type { Mark } from "../couch/gallery-bold/sport";
import type { CoverSeat } from "../covers/cast";
import { Frame, Label, Levers, Picks, Stepped } from "../manage/board/controls";
import { BoardWorld } from "../manage/board/kit";
import { WhosHere } from "../manage/board/people";
import { Steps } from "../manage/board/steps";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Face } from "../show/parts";
import { useMakeModel, type Draft } from "../sports/make-model";
import { TeamMark } from "../sports/parts";
import { useGameScores } from "../sports/scores";
import { SportPick } from "../stats/sport-pick";
import { Sheet } from "../ui/sheet";
import { FirstTap, type TapAnswer } from "./first-tap";
import { StartIt } from "./foot";
import { StartFrame } from "./frame";
import { markOf, ordered, type MatchGame } from "./match-game";
import { OneHead } from "./one";
import { tells } from "./setting";

const curly = (t: string) => t.replace(/'/g, "’");
const up = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
/** What a line moves by: five yards, one of anything else. */
const byOf = (stat: string, line: number) => (/YDS/i.test(stat) || line >= 60 ? 5 : 1);
/** How many of a team's likely players stand to be tapped. */
const LIKELY = 15;

export interface MatchDraft {
  /** The wall's kind (start-gallery/wall.js), for its cover and its name. */
  kind: string;
  name: string;
  line: string;
  often: string;
  d: Draft;
}
export function MatchOne({ open, onBack, onGone, league, game, marks, came, seats, onInvite }: { open: boolean; onBack: () => void; /** It's started. */ onGone: () => void; league: string; game: MatchGame & { id: string }; /** Its teams' letters and colours, there before the live game's read. */ marks: Map<string, Mark>; came: MatchDraft; seats: CoverSeat[]; onInvite?: () => void }) {
  const nav = useNav();
  const [d, setD] = useState(came.d);
  const [who, setWho] = useState(false);
  const M = useMakeModel(league, game.id, d);
  const set = (x: Partial<Draft>) => setD({ ...d, ...x });
  const amount = MG.amountsOf(league).find((a) => a.key === d.stat) ?? null;
  const counted = d.kind === "pool" ? MG.countedOf(league, d.stat) : null;
  const player = d.kind === "ou" && d.stat !== "score" ? M.playerOf(d.of) : null;
  const colour = (team: string) => ((c) => (c ? (c.startsWith("#") ? c : `#${c}`) : null))(M.sides.find((s) => s.id === team)?.color);
  const part = M.pick(d.partId);
  const words = MG.makeWords(league, M.askOf(d));
  const spec = ((r) => ("spec" in r ? (r.spec as Spec) : null))(MG.makeSpec(league, M.askOf(d)));

  // How they've done lately, the games you've seen alone.
  const scores = useGameScores(!!player);
  const last = (M.fetched?.last ?? []).filter((g) => scores({ id: g.event, league, at: g.at, state: "post", final: true }).open).slice(-5);

  // The first tap, where one's the whole of it: a side, over or under, one player.
  const likely = useMemo(() => {
    const stats = d.kind === "pool" ? Object.keys(counted?.points ?? {}) : [d.stat];
    const at = new Set((d.kind === "pool" ? counted?.positions : amount?.positions) ?? []);
    const sum = (p: (typeof M.players)[number]) => stats.reduce((n, k) => n + (p.avg[k] ?? 0), 0);
    return M.players.filter((p) => at.has(p.position ?? "") && !/^(o|out|ir)$/i.test(p.injury ?? "")).sort((a, b) => sum(b) - sum(a)).slice(0, LIKELY);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the players are the model's own list, kept while they're the same
  }, [M.players, d.kind, d.stat, counted, amount]);
  const one = d.kind === "most" || (d.kind === "pool" && d.count === 1 && d.how === "pick");
  const answers: TapAnswer[] =
    d.kind === "winner" ? ordered(game.sides).map((s) => ((m) => ({ id: s.id, says: m.short, art: <TeamMark abbr={m.abbr} color={m.color} size="md" team={teamKeyOf(league, s.id)} /> }))(markOf(marks, s)))
    : d.kind === "ou" ? [{ id: "over", says: `Over ${M.lineNow}` }, { id: "under", says: `Under ${M.lineNow}` }]
    : one ? likely.map((p) => ({ id: p.name, says: p.short, photo: p.headshot, colour: colour(p.team) }))
    : [];
  const go = (a: TapAnswer | null) =>
    void M.start(d, {
      ...(a ? { first: d.kind === "pool" ? { people: [a.id] } : { answers: { [d.kind]: a.id } } } : {}),
      onMade: (r) => (onGone(), nav.push(paths.gamePage(r.seasonId, r.leagueId))),
      onUndone: () => nav.replace(paths.matchup(league, game.id)),
    });
  const off = M.at.status === "post" ? "It’s over" : !M.sides.length ? "One moment" : null;

  const people = useMemo<BoardSeat[]>(() => seats.map((s, i) => ({ id: s.id, userId: s.id, name: s.name, ...(i ? { asked: true as const } : { you: true as const, role: "runs" as const }) })), [seats]);
  const world = useMemo(() => ({ p: { people, team: [], others: [] }, sport: true, words: { part: "game", parts: "games" } }), [people]);
  const parts = M.choices;
  return (
    <StartFrame
      open={open}
      onClose={onBack}
      data="one"
      foot={<StartIt when={M.at.status === "pre" ? (lockWords(game.at ?? null) ?? "Tonight") : up(part.label)} hears={tells(people.filter((p) => p.asked).map((p) => p.name))} off={off} busy={M.busy} onStart={() => go(null)} />}
      over={
        <Sheet open={who} onOpenChange={(v) => !v && setWho(false)} title="Whose" tall>
          {who && <SportPick league={league} cast={M.players.map((p) => ({ id: p.id, name: p.name, team: M.sides.find((s) => s.id === p.team)?.short ?? null, position: p.position ?? null, out: p.injury && /^(o|out|ir|d)$/i.test(p.injury) ? p.injury : null, photo: p.headshot ?? null, color: colour(p.team) }) as never)} points={{ [d.stat]: 1 }} likely={amount?.positions ?? []} picked={d.of ? [d.of] : []} onToggle={(id) => (set({ of: id, line: null }), setWho(false))} poolName={came.name} />}
        </Sheet>
      }
    >
      <OneHead kind={came.kind} name={came.name} line={came.line} often={came.often} onBack={onBack} />
      <div data-one-page={came.kind} className="px-4 pb-6">
        {M.moved && <p data-one-moved className="mb-2 rounded-[4px] bg-card px-3.5 py-3 text-row font-bold leading-snug">{curly(M.moved)}</p>}
        {answers.length > 0 && <FirstTap key={`${d.kind}-${d.stat}`} question={curly(d.kind === "winner" ? "Who wins?" : words.sentence.replace(/:?\s*over or under[^?]*\?*$/i, "").replace(/([^?.])$/, "$1?"))} answers={answers} faces={one} busy={M.busy} off={!!off} onTap={go} />}
        {spec && <Steps of={stepsOf(spec, { part: "game", sport: league })} />}
        <Levers>
          {player && (
            <button type="button" data-lever="player" onClick={() => setWho(true)} className="nd-press flex min-h-[66px] w-full items-center gap-3 px-3.5 py-1.5 text-left">
              <span className="block size-11 flex-none overflow-hidden rounded-[3px] bg-secondary"><Face src={player.headshot} name={player.name} className="size-full" /></span>
              <Label>{player.name}</Label>
              <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
            </button>
          )}
          {(d.kind === "most" || player) && MG.amountsOf(league).length > 1 && (
            <Frame tall data="stat">
              <Label>What counts</Label>
              <div className="mt-2.5"><Picks name="What counts" cols={2} on={d.stat} onPick={(stat) => set({ stat, line: null })} options={MG.amountsOf(league).map((a) => ({ v: a.key, says: up(a.plural) }))} /></div>
            </Frame>
          )}
          {d.kind === "pool" && (
            <>
              <Frame tall data="stat">
                <Label>What counts</Label>
                <div className="mt-2.5"><Picks name="What counts" cols={2} on={d.stat} onPick={(stat) => set({ stat })} options={M.quick.filter((q) => !M.midGame || M.live(Object.keys(q.points))).map((q) => ({ v: q.id, says: q.label }))} /></div>
              </Frame>
              <Frame data="count">
                <Label>{up(counted?.who ?? "player")}s each</Label>
                <Stepped n={d.count} min={1} max={MG.MAX_EACH} what="Each" onSet={(count) => set({ count })} />
              </Frame>
              <Frame tall data="how">
                <Label>Whose they are</Label>
                <div className="mt-2.5"><Picks name="Whose they are" on={d.how} onPick={(how) => set({ how })} options={[{ v: "pick" as const, says: "Anyone’s" }, { v: "draft" as const, says: "Yours alone" }]} /></div>
              </Frame>
            </>
          )}
          {d.kind === "ou" && (
            <Frame data="line">
              <Label>The line</Label>
              <Stepped n={M.lineNow} min={0.5} max={999.5} what="The line" onSet={(n) => set({ line: Math.max(0.5, M.lineNow + (n > M.lineNow ? 1 : -1) * byOf(d.stat, M.lineNow)) })} />
            </Frame>
          )}
          {last.length > 2 && (
            <div data-lever="last" className="border-t border-border px-3.5 pb-3.5 pt-3">
              <Label>Last {last.length}</Label>
              <ul className="mt-2.5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${last.length}, minmax(0, 1fr))` }}>
                {last.map((g) => (
                  <li key={g.event} className={`flex flex-col items-center gap-1 rounded-[3px] py-2 ${g.value > M.lineNow ? "bg-foreground/[.14]" : "bg-foreground/[.04] text-muted-foreground"}`}>
                    <b className="type-num leading-none" style={{ fontSize: 24 }}>{Math.round(g.value * 10) / 10}</b>
                    <small className="text-detail font-semibold">{g.opponent ?? "?"}</small>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {parts.length > 1 && (
            <Frame tall data="part">
              <Label>How much of it</Label>
              <div className="mt-2.5"><Picks name="How much of it" cols={Math.min(3, parts.length)} on={d.partId} onPick={(partId) => set({ partId, ...(d.kind === "ou" ? { line: null } : {}) })} options={parts.map((c) => ({ v: c.id, says: c.id === "whole" ? "All of it" : c.label }))} /></div>
            </Frame>
          )}
        </Levers>
        <BoardWorld value={world}><WhosHere seats={people} joins={null} onInvite={onInvite} /></BoardWorld>
      </div>
    </StartFrame>
  );
}
