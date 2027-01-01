"use client";

import { Fragment, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { firstName, num, type GlanceM } from "@/lib/game/glance";
import type { GameView } from "@/lib/game/game-view";
import { lineWords, ordinal } from "@/lib/game/modules";
import { pageNeed } from "@/lib/game/page-parts";
import { epName } from "@/lib/game/show-words";
import { useEpisodeCalls, useGameQuestions, type DraftGame } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { episodesOf, type ShowData } from "./use-show";
import { Hearts } from "../ui/hearts";
import { callAsk, callLine, callRight } from "./calls";
import { cardList, happened, momentCount, nextWords, overUnderOf, shownRows, wentHome, type CardList, type CardPlay, type CardRow } from "./card-rows";
import { lineMarks } from "./card-words";
import type { Door } from "./game-sheets";
import { championsOf, SeasonBest, YourSeason, YourSeasonPicks } from "./league-moments";
import { castName } from "./moves";
import { GroupTag } from "./night-parts";
import { ChangedPart, CoopNights, CutsPart, EpisodesWonPart, GoalsNext, GoalsNight, hasOwnBefore, OwnBefore, StagesPart, stageLinesOf, stageStepsOf, TogetherPart } from "./own-part";
import { Face } from "./parts";
import { PersonTile } from "./people-look";
import { bestLineup, slotsOf } from "./season-story";
import { idList, nothingLeft, shownAsks, stillIn, verdictLine, verdictWords } from "./questions";
import { someNamed, teamNamed } from "@/lib/game/people-named";

// The Games tab's card opened in place (lane 7 part 16; docs/design-round/l7-p16-card-shape.md): one list, everyone in the order that wins
// this game with what the last episode did to each on their own row (card-rows.ts), then at most one part a list can't be (a sheet's
// questions, the couch's nights, a night's goals, the parts of a game in stages), who's in for the next episode, and the way in. Before the
// start: the game set out at zero and who holds whom; a draft on: everyone's picks so far; over: how it was won, the season, the final table.

type Drill = { open: (d: Door) => void };
interface Props {
  show: ShowData;
  /** The game that played the episode (a stage of one in stages), and the game itself. */
  g: GameView;
  gl: GlanceM;
  whole: GameView;
  wholeGl: GlanceM;
  /** A game in stages: its stages. */
  stages: GameView[];
  n: number;
  watcher: boolean;
  openDoor: (d: Door) => void;
}

/** The page's own parts inside the card: no panel of their own. */
const OWN = "[&_[data-own-part]]:bg-transparent [&_[data-own-part]]:p-0";
const COLS = "grid grid-cols-[minmax(26px,max-content)_28px_minmax(0,1fr)_auto_auto] items-center gap-x-2";

/** Whether the card has something to open that its closed face doesn't say. */
export function opensOn(g: GameView, x: { over: boolean; before: boolean; has: boolean; draft: DraftGame | null }): boolean {
  if (g.solo === "public") return false;
  if (x.draft) return picksMade(x.draft) > 0;
  if (g.table.length < 2) return false;
  return x.over || x.has || (x.before && (hasOwnBefore(g) || g.table.some((r) => r.team.length > 0)));
}
export const picksMade = (d: DraftGame) => (d.kind === "snake" ? d.made : 0);

function One({ x, mine }: { x: CardPlay; mine: boolean }) {
  const head = (
    <>
      <Face src={x.photo} name={x.name} className={`size-5 flex-none rounded-[2px] text-badge ${x.gone ? "opacity-55 grayscale" : ""}`} />
      <span className={`text-detail font-semibold ${x.gone ? "text-muted-foreground" : "text-foreground"}`}>{x.name}</span>
      {x.amount != null && <b className={`type-num text-detail ${x.up ? "text-good" : "text-muted-foreground"}`}>{x.amount}</b>}
      {x.word && <span className="text-detail text-muted-foreground">{x.word}</span>}
      {x.tag && <GroupTag word={x.tag.word} colour={x.tag.colour} />}
    </>
  );
  // Yours: a line each, with why running on after the number.
  if (mine && x.why)
    return (
      <span data-row-why className="block text-detail leading-[1.45] text-muted-foreground">
        <span className="mr-1.5 inline-flex items-center gap-1.5 align-top">{head}</span>
        {x.why}
      </span>
    );
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap">{head}</span>;
}

/** Someone's row: where they are, their night, what it did (A3). `extra`: what a sheet's read adds (the answers they got right). */
function Row({ r, watcher, extra = null, value = null, showNight, risk = false, onOpen }: { r: CardRow; /** The next cut would take them, though the table has others below (cut-stand.ts): said on the row. */ risk?: boolean; watcher: boolean; extra?: { plays?: CardPlay[]; words?: string | null } | null; value?: string | null; showNight: boolean; onOpen: () => void }) {
  const me = r.p.you && !watcher;
  const first = r.p.record && r.words ? r.words : null;
  const plays = extra?.plays ?? r.plays;
  const words = extra?.words ?? r.words;
  const why = me && plays.some((x) => x.why);
  const under = plays.length > 0 || !!words || !!r.out || !!r.bench || !!r.split;
  return (
    <button type="button" data-board-standing={me ? "you" : r.p.first} onClick={onOpen} className={`nd-press block w-full px-1 py-2 text-left ${me ? "chosen rounded-[2px]" : ""}`}>
      <span className={COLS}>
        <span className={`type-num text-num-row ${me ? "text-foreground" : "text-muted-foreground"}`}>{r.place == null ? "" : ordinal(r.place)}</span>
        <PersonTile id={r.p.userId ?? r.p.playerId} name={r.p.name} size={24} you={me} bot={r.p.bot} />
        <span className={`truncate text-row ${me ? "font-extrabold" : r.p.out ? "text-muted-foreground" : ""}`}>{me ? "You" : r.p.first}{risk && <small data-at-risk className="ml-2 text-detail font-semibold text-live">At risk</small>}</span>
        {showNight ? <span data-row-night className={`type-num min-w-11 text-right text-num-row ${r.night?.up ? "text-good" : "text-muted-foreground"}`}>{r.night?.text ?? ""}</span> : <span />}
        <span className="flex min-w-[52px] justify-end">{r.lives ? <Hearts left={r.lives.left} of={r.lives.of} size={12} /> : <b data-row-value className="type-num text-num-row">{value ?? r.value}</b>}</span>
      </span>
      {under && (
        <span data-row-plays className={`mt-1.5 pl-[34px] ${why ? "grid gap-1" : "flex flex-wrap items-center gap-x-3 gap-y-1"}`}>
          {r.split && <span data-split className="w-full text-detail text-muted-foreground">{r.split.charAt(0).toUpperCase() + r.split.slice(1)}</span>}
          {/* Head to head: how it went, then who did it. */}
          {first && <span className="text-detail">{first}</span>}
          {plays.map((x) => (
            <One key={x.id} x={x} mine={me} />
          ))}
          {r.out && <span className="text-detail text-muted-foreground">{r.out}</span>}
          {words && !first && <span className="text-detail text-muted-foreground">{words}</span>}
          {r.bench && <span data-row-bench className="text-detail text-muted-foreground">{r.bench}</span>}
        </span>
      )}
      {r.share != null && (
        <span aria-hidden data-row-race className="relative ml-[34px] mr-px mt-2.5 mb-1 block h-[3px] rounded-[1px] bg-foreground/10 after:absolute after:-top-[3px] after:right-0 after:h-[9px] after:w-0.5 after:bg-foreground">
          <i className={`block h-full rounded-[1px] ${me ? "bg-foreground" : "bg-muted-foreground"}`} style={{ width: `${r.share * 100}%` }} />
        </span>
      )}
    </button>
  );
}

function List({ list, gl, g, title, n, over, watcher, openDoor, extras = {}, values = null, head = null }: { list: CardList; gl: GlanceM; g: GameView; title: string; n: number; over: boolean; watcher: boolean; openDoor: (d: Door) => void; extras?: Record<string, { plays?: CardPlay[]; words?: string | null }>; values?: Record<string, string> | null; head?: string | null }) {
  const all = gl.byPlace.map((p) => p.playerId);
  // The playoffs on: a line under the last still in them (as "Missed the playoffs", it names who's below), so 1–1–6 over 3–2–4 has its reason.
  const alive = !over && gl.design.value === "record" ? gl.byPlace.filter((p) => p.record?.alive) : [];
  const knocked = alive.length > 0 && alive.length < gl.byPlace.length && gl.byPlace.some((p) => p.record?.seed != null && !p.record.alive) ? alive[alive.length - 1].playerId : null;
  const whole = list.groups.flatMap((x) => x.rows).length;
  const rows = list.groups.length === 1 ? shownRows(list.groups[0].rows) : null;
  const marks = over || !rows ? [] : lineMarks(all, rows.map((r) => r.p.playerId), gl.lines);
  const finish = over ? null : (gl.lines.find((l) => l.kind === "finish")?.label ?? null);
  const pair = gl.design.value === "record" && !over;
  const open = (r: CardRow) => openDoor(pair ? { kind: "matchup", playerId: r.p.playerId, episode: n, game: g.leagueId } : { kind: "person", playerId: r.p.playerId, episode: n, game: g.leagueId });
  const cut = over ? undefined : gl.lines.find((l) => l.kind === "cut");
  const row = (r: CardRow) => <Row key={r.p.playerId} r={r} risk={!!cut && cut.after == null && !!cut.going?.includes(r.p.playerId)} watcher={watcher} extra={extras[r.p.playerId]} value={values?.[r.p.playerId] ?? null} showNight={!!list.nightHead} onOpen={() => open(r)} />;
  return (
    <section data-board-standings>
      <h3 className={`${COLS} px-1 pb-1 text-detail text-muted-foreground`}>
        <span className="col-span-3 min-w-0">
          <span className="type-label">{title}</span>
          {finish && <span> · {finish.charAt(0).toLowerCase() + finish.slice(1)}</span>}
        </span>
        {list.nightHead ? <span className="min-w-11 text-right">{list.nightHead}</span> : <span />}
        <span className="min-w-[52px] text-right">{head ?? list.head}</span>
      </h3>
      {rows
        ? rows.map((r, i) => {
            const mark = r.p.playerId === knocked ? { kind: "playoffs" as const, label: "Knocked out" } : marks.find((m) => m.under === r.p.playerId);
            const last = i === rows.length - 1;
            return (
              <Fragment key={r.p.playerId}>
                <div className={mark || last ? "" : "border-b border-border"}>{row(r)}</div>
                {mark && <p data-board-line={mark.kind} className={`flex items-center gap-2 py-0.5 text-badge font-bold before:h-px before:flex-1 after:h-px after:flex-1 ${mark.kind === "cut" ? "text-live before:bg-live after:bg-live" : "text-muted-foreground before:bg-edge after:bg-edge"}`}>{mark.label}</p>}
              </Fragment>
            );
          })
        : list.groups.map((x) => (
            <div key={x.team!.id} data-card-side={x.team!.yours ? "you" : x.team!.id} className="mb-3 last:mb-0">
              <p className={`${COLS} border-t px-1 pb-1 pt-2 ${x.team!.yours ? "border-foreground" : "border-edge"}`}>
                <span className={`type-num text-num-row ${x.team!.yours ? "" : "text-muted-foreground"}`}>{ordinal(x.team!.place)}</span>
                <b className="type-row col-span-2 min-w-0 font-bold">{x.team!.names}</b>
                {list.nightHead ? <span className={`type-num min-w-11 text-right text-num-row ${x.team!.night?.up ? "text-good" : "text-muted-foreground"}`}>{x.team!.night?.text ?? ""}</span> : <span />}
                <b className="type-num min-w-[52px] text-right text-num">{x.team!.value}</b>
              </p>
              {x.rows.map(row)}
            </div>
          ))}
      {rows && whole > rows.length && (
        <button type="button" data-board-all onClick={() => openDoor({ kind: "table", game: g.leagueId })} className="nd-press flex min-h-11 w-full items-center justify-between px-1 text-body-small font-semibold text-muted-foreground">
          All {whole}
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </section>
  );
}

// ---------- a sheet's questions ----------

/** One question of the night, whoever got it in colour and the rest faint (A7). */
interface Asked {
  id: string;
  ask: string;
  line: string;
  people: { id: string; name: string; bot: boolean; you: boolean; right: boolean | null }[];
}

function AskedRows({ list, gl, watcher }: { list: Asked[]; gl: GlanceM; watcher: boolean }) {
  if (!list.length) return null;
  const known = list.some((q) => q.people.some((p) => p.right !== null));
  const botOf = new Set(gl.field.filter((p) => p.bot).map((p) => p.playerId));
  // In the list's order on every row, so a column is one person's.
  const placeOf = (id: string) => gl.byPlace.findIndex((p) => p.userId === id || p.playerId === id);
  return (
    <section data-card-asked className="mt-4 first:mt-0">
      <h3 className="mb-1 flex justify-between gap-3 px-1 text-detail text-muted-foreground">
        <span className="type-label">{list.length > 1 ? "The questions" : "The question"}</span>
        {known && <span>Who got it</span>}
      </h3>
      {list.map((q) => {
        const got = q.people.filter((p) => p.right);
        return (
          <div key={q.id} className="flex items-center gap-3 border-t border-border px-1 py-2">
            <span className="min-w-0 flex-1">
              <b className="block text-body-small font-semibold leading-snug">{q.ask}</b>
              <small className="block text-detail leading-snug text-muted-foreground">{q.line}</small>
            </span>
            {q.people.some((p) => p.right !== null) && <span role="img" aria-label={got.length ? `${got.map((p) => (p.you && !watcher ? "You" : firstName(p.name))).join(", ")} got it` : "Nobody got it"} className="flex max-w-[118px] flex-none flex-wrap justify-end gap-1">
              {[...q.people].sort((a, b) => placeOf(a.id) - placeOf(b.id)).map((p) => (
                <span key={p.id} className={p.right ? "" : "opacity-40 grayscale"}>
                  <PersonTile id={p.id} name={p.name} size={24} bot={p.bot || botOf.has(p.id)} />
                </span>
              ))}
            </span>}
          </div>
        );
      })}
    </section>
  );
}

/** What a question came to, and what it paid where that's the game's own way: a pot, a ticket, only one of you right. */
function askedLine(x: Parameters<typeof verdictWords>[0], d: Parameters<typeof verdictWords>[1], faces: Parameters<typeof verdictWords>[2]): string {
  const won = x.people.filter((p) => p.right && p.earned > 0);
  if (x.ticket) return won.length ? (won.length > 1 ? `${won.length} came in` : "One came in") : "None came in";
  if (x.share === "only") return verdictLine(x, d, faces);
  const line = verdictWords(x, d, faces);
  if (x.verdict?.state !== "known") return line;
  const each = won.length && won.every((p) => p.earned === won[0].earned) ? `+${num(won[0].earned)}${won.length > 1 ? " each" : ""}` : null;
  if (x.share === "split" || x.rollover) return [line, won.length ? (each ? `the pot, ${each}` : "the pot, split") : x.rollover ? "the pot carries over" : null].filter(Boolean).join(" · ");
  return [line, d.bank || d.coop ? null : each].filter(Boolean).join(" · ");
}

const and = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** What a game of questions' own read says of the night: each question and who got it, and each person's in words. Null while it loads. */
function useAsked({ show, g, gl, n }: Pick<Props, "show" | "g" | "gl" | "n">): { asked: Asked[]; extras: Record<string, { plays?: CardPlay[]; words?: string | null }>; values: Record<string, string> | null; order: string[]; pending: boolean; /** What an over or under has counted so far. */ line: string | null } {
  const seasonId = show.header?.seasonId ?? null;
  const kind = gl.design.compare;
  const sheet = kind === "said" || kind === "called";
  const byCalls = sheet && g.page.questions.some((q) => q.control === "calls");
  const once = sheet && !byCalls && g.page.facts.bank == null && g.page.questions.length > 0 && g.page.questions.every((q) => q.section === "once");
  const q = useGameQuestions(seasonId, g.leagueId, once ? null : n, sheet && !byCalls);
  const c = useEpisodeCalls(seasonId, show.couch?.id ?? null, n, byCalls);
  const none = { asked: [], extras: {}, values: null, order: [], pending: false, line: null };
  if (!sheet) return none;
  const seatOf = (uid: string) => gl.field.find((p) => p.userId === uid || p.playerId === uid) ?? null;
  const tally = (asked: Asked[]) =>
    Object.fromEntries(
      gl.field.map((p) => {
        const mine = asked.flatMap((x) => x.people.filter((y) => seatOf(y.id)?.playerId === p.playerId && y.right !== null));
        return [p.playerId, { words: mine.length ? `${mine.filter((y) => y.right).length} of ${mine.length} ${g.page.facts.bank != null ? "bets won" : "right"}` : asked.length ? (g.page.facts.bank != null ? "no bets" : "no answers") : null }];
      })
    );
  if (byCalls) {
    const d = c.data;
    if (!d) return { ...none, pending: c.isPending };
    if (!d.verdicts || !d.people.length) return none;
    const asked = d.questions.map((x) => ({ id: x.key, ask: callAsk(x), line: callLine(x, d.verdicts?.[x.key]), people: d.people.map((p) => ({ id: p.userId, name: p.name, bot: false, you: !!seatOf(p.userId)?.you, right: callRight(d.verdicts?.[x.key], p.calls[x.key]) })) }));
    return { ...none, asked, extras: tally(asked) };
  }
  const d = q.data;
  if (!d) return { ...none, pending: q.isPending };
  const faces = new Map([...d.cast, ...(d.groups ?? [])].map((x) => [x.id, x]));
  if (once) {
    // Season calls before a point (A6): whom each picked to win, and the most each can still get.
    if (gl.field.some((p) => p.value !== 0)) return none;
    const s = stillIn(d, g.cast, gl.field);
    // (Nothing left to win is said in words, never "up to 0".)
    const values = Object.fromEntries(s.map((x) => [x.playerId, x.most > 0 ? `up to ${num(x.most)}` : ""]));
    const o = overUnderOf(g);
    const said = (pid: string) => d.questions.find((x) => x.id === o?.id)?.people.find((x) => x.playerId === pid)?.answer;
    if (o) {
      const { n: count } = overUnderAt(g, d);
      return {
        ...none,
        line: count == null ? null : `${o.what ?? "The count"}: ${num(count)} so far`,
        extras: Object.fromEntries(s.map((x) => [x.playerId, { words: typeof said(x.playerId) === "string" ? `${said(x.playerId)} ${num(o.line)}` : nothingLeft(x) }])),
        values,
        order: s.map((x) => x.playerId),
      };
    }
    return {
      line: null,
      asked: [],
      extras: Object.fromEntries(s.map((x) => [x.playerId, { plays: x.winner ? [{ id: x.winner.id, name: castName(g.cast.find((k) => k.id === x.winner!.id), g), photo: x.winner.photo, amount: null, up: false, gone: x.winner.gone, word: x.winner.gone ? "to win, gone home" : "to win", tag: null, why: null }] : [], words: nothingLeft(x) ?? (x.winner ? null : "no pick to win") }])),
      values,
      order: s.map((x) => x.playerId),
      pending: false,
    };
  }
  const rank = shownAsks(d, n).find((x) => x.answer === "confidence") ?? null;
  const asked = shownAsks(d, n)
    .filter((x) => x !== rank)
    .map((x) => ({ id: x.id, ask: x.ticket ? "Their tickets" : x.ask, line: askedLine(x, d, faces), people: x.people.map((p) => ({ id: p.userId ?? p.playerId, name: p.name, bot: false, you: p.you, right: x.verdict?.state === "known" ? !!p.right : null })) }));
  const extras = tally(asked);
  if (rank) {
    const right = rank.verdict?.state === "known" ? rank.verdict.right : [];
    for (const p of gl.field) {
      const list = idList(rank.people.find((y) => y.playerId === p.playerId)?.answer);
      const at = right.map((id) => [id, list.indexOf(id)] as const).filter(([, i]) => i >= 0);
      const words = !list.length ? "no ranking" : at.length ? `had ${and(at.map(([id, i]) => `${firstName(faces.get(id)?.name)} ${ordinal(i + 1)}`))}` : "didn't rank them";
      extras[p.playerId] = { words: asked.length ? `${words} · ${extras[p.playerId]?.words ?? ""}` : words };
    }
  }
  return { ...none, asked, extras };
}

// ---------- while it's on ----------

const Line = ({ children, data }: { children: ReactNode; data: string }) => (
  <p data-card-line={data} className="mb-3 px-1 text-row font-semibold leading-snug">
    {children}
  </p>
);

/** An over or under's line on the closed card: your side and the count so far; someone watching, how the couch split. */
export function OverUnderFact({ show, g, watcher }: { show: ShowData; g: GameView; watcher: boolean }) {
  const o = overUnderOf(g)!;
  const d = useGameQuestions(show.header?.seasonId ?? null, g.leagueId, null).data;
  const x = overUnderAt(g, d);
  const side = g.calls?.[o.id];
  if (!watcher && (side === "over" || side === "under")) return <>{x.n == null ? `You said ${side} ${num(o.line)}` : lineWords({ side, line: o.line, n: x.n, what: o.what })}</>;
  if (!x.over.length && !x.under.length) return <>Points at the finale</>;
  return <>{[x.over.length ? `${someNamed(x.over)} said over ${num(o.line)}` : null, x.under.length ? `${someNamed(x.under)} under` : null].filter(Boolean).join(", ")}</>;
}

/** Where it stands: the count so far, and who said which. */
function overUnderAt(g: GameView, d: ReturnType<typeof useGameQuestions>["data"]): { n: number | null; over: string[]; under: string[] } {
  const q = d?.questions.find((x) => x.id === overUnderOf(g)?.id);
  const settle = q?.settle as { by?: string; take?: string; moment?: string; who?: string } | undefined;
  const said = (side: string) => (q?.people ?? []).filter((p) => p.answer === side).map((p) => firstName(p.name));
  return { n: settle?.by === "moment" && settle.take === "count" && settle.moment && !settle.who ? momentCount(g, settle.moment) : null, over: said("over"), under: said("under") };
}

export function NightOpen(p: Props) {
  const { show, g, gl, whole, wholeGl, stages, n, watcher, openDoor } = p;
  const name = (c: GameView["cast"][number]) => castName(c, g);
  const ep = (k: number) => epName(show.words, k, "short");
  const s = useAsked(p);
  const all = cardList({ whole, wholeGl, played: g, playedGl: gl, n, ep, over: false, watcher, name });
  // Season calls before a point (A6): nobody's placed and no night has paid, the surest still first.
  const list: CardList = s.values ? { ...all, nightHead: null, groups: all.groups.map((x) => ({ ...x, rows: s.order.flatMap((id) => x.rows.filter((r) => r.p.playerId === id)).map((r) => ({ ...r, place: null })) })) } : all;
  const last = (whole.to ?? episodesOf(show)) || null;
  const need = last != null && n + 1 === last ? pageNeed(whole, wholeGl).line : null;
  const what = s.line ?? happened(gl, g, n, { name, ep: ep(n), watcher });
  // Said once: a question's own answer below, or a watcher's closed row above, may have it.
  const told = what && (s.asked.some((q) => q.line.startsWith(what)) || (watcher && gl.last.best == null && wentHome(g, n).length === 1 && what.endsWith("went home"))) ? null : what;
  const times = g.plays.times?.[n];
  const moved = (whole.season?.changes ?? []).filter((c) => c.episodes.length === 1 && c.episodes[0] === n && !/: nobody gained$/.test(c.line)).map((c) => c.line);
  // Who still has something to do, for the episode that's next for you (someone behind reads their own, never the couch's).
  const waits = g.progress && g.progress.episode === n + 1 ? g.progress : null;
  const playing = (id: string) => { const p = gl.field.find((x) => x.playerId === id); return !p || (!p.out && p.record?.alive !== false); };
  const set = waits && waits.people.filter((x) => playing(x.playerId)).length > 1 ? { ...waits, people: waits.people.filter((x) => playing(x.playerId)) } : null;
  // Head to head: who plays whom next, in the same breath as who's in.
  const next = g.games && g.games.episode > n && gl.design.value === "record" ? g.games : null;
  const seat = (id: string | null) => {
    const x = id == null ? null : gl.field.find((k) => k.playerId === id || k.row.side?.id === id);
    return x ? (x.you && !watcher ? "you" : x.first) : null;
  };
  const pairs = (next?.games ?? []).map((k) => [seat(k.a), k.stand === "median" ? "the middle score" : seat(k.b)] as const);
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const playLine = pairs
    .map(([a, b]) => (!a ? null : a === "you" ? (b ? `you play ${b}` : "you sit out") : b === "you" ? `you play ${a}` : b ? `${a} plays ${b}` : `${a} sits out`))
    .filter((x): x is string => !!x)
    .sort((a, b) => Number(b.startsWith("you ")) - Number(a.startsWith("you ")));
  return (
    <>
      {need && <Line data="need">{need}</Line>}
      {(told || times || moved.length > 0) && (
        <p data-card-line="night" className={`mb-3 px-1 text-row leading-snug ${need ? "text-muted-foreground" : ""}`}>
          {[told, times ? `Points counted ${times === 2 ? "double" : `×${num(times)}`}` : null, ...moved].filter(Boolean).join(" · ")}
        </p>
      )}
      {whole.coop ? (
        <>
          <List list={list} gl={wholeGl} g={whole} title={g.page.questions[0]?.ask ?? "The couch"} n={n} over={false} watcher={watcher} openDoor={openDoor} />
          <div className="mt-4 px-1">
            <h3 className="type-label text-muted-foreground">Night by night</h3>
            <CoopNights show={show} wg={whole} />
          </div>
        </>
      ) : (
        <>
          <List list={list} gl={wholeGl} g={whole} title={s.values ? "Season calls" : "Standings"} n={n} over={false} watcher={watcher} openDoor={(d) => openDoor(d.kind === "table" || g === whole ? d : stagedDoor(d, g, gl, wholeGl))} extras={s.extras} values={s.values} head={s.values ? "Can still get" : null} />
          {s.pending ? <div aria-busy className="mt-4 h-24 rounded-[3px] bg-secondary/50" /> : <AskedRows list={s.asked} gl={gl} watcher={watcher} />}
          {g.season?.goals?.nights.some((x) => x.episode === n) && (
            <section className="mt-4 px-1">
              <h3 className="type-label text-muted-foreground">{ep(n)}&apos;s goals</h3>
              <GoalsNight wg={g} gl={gl} ep={n} />
            </section>
          )}
          {stages.length > 1 && (
            <div className={`${OWN} mt-4 px-1`}>
              <StagesPart steps={stageStepsOf(show, whole, stages)} />
            </div>
          )}
        </>
      )}
      {(set || playLine.length > 0) && (
        <p data-board-set={set ? `${set.done}/${set.of}` : undefined} className="mt-3 border-t border-border px-1 pt-3 text-detail text-muted-foreground">
          {playLine.length > 0 && `${ep(next!.episode)}: ${cap(playLine.join(", "))}`}
          {playLine.length > 0 && set && " · "}
          {set && (playLine.length ? nextWords(set, gl.you?.playerId ?? null, ep(set.episode)).replace(/^[^:]+: /, "") : nextWords(set, watcher ? null : (gl.you?.playerId ?? null), ep(set.episode)))}
        </p>
      )}
    </>
  );
}

/** A game in stages: a row opens that person's episode in the stage that played it. */
function stagedDoor(d: Door, g: GameView, gl: GlanceM, wholeGl: GlanceM): Door {
  if (d.kind !== "person" && d.kind !== "matchup") return d;
  const p = wholeGl.field.find((x) => x.playerId === d.playerId);
  const here = gl.field.find((x) => (p?.userId ? x.userId === p.userId : x.playerId === d.playerId));
  return here ? { ...d, playerId: here.playerId, game: g.leagueId } : d;
}

// ---------- before the start, the draft ----------

export function BeforeOpen({ show, g, gl, stages, watcher, openDoor }: { show: ShowData; g: GameView; gl: GlanceM; stages: GameView[]; watcher: boolean; openDoor: (d: Door) => void }) {
  const drill: Drill = { open: (d) => openDoor({ ...d, game: g.leagueId } as Door) };
  const from = stages[0] ?? g;
  const teamed = (g.teams?.teams.filter((t) => t.members.length).length ?? 0) > 1;
  const holds = !teamed && from.table.some((r) => r.team.length > 0);
  return (
    <>
      {/* A game of goals: the goals, over a strip of episodes nobody has won yet. Couch teams: who's with whom, in the list below. */}
      {hasOwnBefore(g) && (stages.length > 1 || (!teamed && !g.page.facts.raceTo)) && (
        <div className={`${OWN} px-1`}>{g.card?.next ? <GoalsNext show={show} wg={g} /> : <OwnBefore show={show} wg={g} gl={gl} stages={stages.length ? stageStepsOf(show, g, stages) : []} lines={stages.length ? stageLinesOf(show, stages) : []} drill={drill} />}</div>
      )}
      {teamed &&
        g.teams!.teams
          .filter((t) => t.members.length)
          .sort((a, b) => Number(b.members.includes(gl.you?.playerId ?? "")) - Number(a.members.includes(gl.you?.playerId ?? "")))
          .map((t) => <Holders key={t.id} g={from} watcher={watcher} title={teamNamed([...t.members].sort((a, b) => Number(b === gl.you?.playerId) - Number(a === gl.you?.playerId)).map((id) => (id === gl.you?.playerId && !watcher ? "You" : firstName(g.table.find((r) => r.playerId === id)?.name))))} order={t.members} teams={Object.fromEntries(from.table.map((r) => [r.playerId, r.team]))} />)}
      {holds && <Holders g={from} watcher={watcher} title="Who has whom" order={from.table.map((r) => r.playerId)} teams={Object.fromEntries(from.table.map((r) => [r.playerId, r.team]))} />}
    </>
  );
}

/** Everyone and whom they hold, a row each. `up`: whoever's picking. */
function Holders({ g, watcher, title, order, teams, up = null, of = null }: { g: GameView; watcher: boolean; title: string; order: string[]; teams: Record<string, string[]>; up?: string | null; of?: number | null }) {
  return (
    <section data-card-holders className="mt-4 first:mt-0">
      <h3 className="px-1 pb-1 type-label text-muted-foreground">{title}</h3>
      {order.map((id) => {
        const r = g.table.find((x) => x.playerId === id);
        if (!r) return null;
        const me = r.you && !watcher;
        const team = (teams[id] ?? []).map((c) => g.cast.find((x) => x.id === c)).filter((c): c is GameView["cast"][number] => !!c);
        return (
          <div key={id} data-card-holds={me ? "you" : firstName(r.name)} className={`border-b border-border px-1 py-2 last:border-b-0 ${me ? "chosen rounded-[2px]" : ""}`}>
            <span className="flex items-center gap-2">
              <PersonTile id={r.userId ?? id} name={r.name} size={24} you={me} bot={r.bot} />
              <b className={`min-w-0 flex-1 text-row ${me ? "font-extrabold" : "font-normal"}`}>{me ? "You" : firstName(r.name)}</b>
              {up === id ? <span className="text-detail font-bold">{me ? "Your turn" : "Picking now"}</span> : of ? <span className="text-detail text-muted-foreground"><b className="type-num text-num-row text-foreground">{team.length}</b> of {of}</span> : null}
            </span>
            {team.length > 0 && (
              <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 pl-8">
                {team.map((c) => {
                  const paid = g.prices?.paid[c.id]?.price;
                  return <One key={c.id} mine={false} x={{ id: c.id, name: castName(c, g), photo: c.photo, amount: paid != null ? `$${num(paid)}` : null, up: false, gone: c.left && !c.won, word: null, tag: g.season?.places?.[c.id] ?? null, why: null }} />;
                })}
              </span>
            )}
          </div>
        );
      })}
    </section>
  );
}

/** A turn-by-turn draft on: whom each has so far, in the draft's order (A11). */
export function DraftOpen({ g, d, watcher }: { g: GameView; d: DraftGame; watcher: boolean }) {
  const seats = d.seats.map((x) => x.playerId);
  const faces = new Map(d.cast.map((c) => [c.id, c]));
  // Everyone picked is still on the show, so the draft's own list has the face where the game's hasn't.
  const cast = [...g.cast, ...[...faces.values()].filter((c) => !g.cast.some((x) => x.id === c.id)).map((c) => ({ ...g.cast[0], ...c, left: false, won: false }))] as GameView["cast"];
  const table = seats.map((id) => g.table.find((r) => r.playerId === id) ?? ({ ...g.table[0], ...d.seats.find((x) => x.playerId === id)!, team: [] } as GameView["table"][number]));
  return <Holders g={{ ...g, cast, table }} watcher={watcher} title="Everyone's picks" order={seats} teams={Object.fromEntries(d.teams.map((t) => [t.playerId, t.castawayIds]))} up={d.clock?.playerId ?? null} of={d.size} />;
}

// ---------- over ----------

export function EndOpen({ show, whole, wholeGl, stages, n, watcher, openDoor }: Omit<Props, "g" | "gl">) {
  const champs = championsOf(whole, wholeGl).list;
  const who = wholeGl.you ?? champs[0] ?? null;
  const ep = (k: number) => epName(show.words, k, "short");
  const teams = !!whole.teams?.set && whole.teams.teams.length > 1;
  const once = whole.page.get === "none" && whole.page.questions.length > 0 && whole.page.questions.every((q) => q.section === "once");
  const list = cardList({ whole, wholeGl, played: whole, playedGl: wholeGl, n, ep, over: true, watcher, name: (c) => castName(c, whole) });
  // What the season was in one look, in what won it: the couch's nights, the parts, who won each episode, the cuts, the calls; else the
  // season's line. A points graph under a game that points didn't win told the wrong story ("still 2nd at the end", Weeks Won).
  const own = whole.coop ? (
    <TogetherPart show={show} wg={whole} gl={wholeGl} />
  ) : stages.length > 1 ? (
    <StagesPart steps={stageStepsOf(show, whole, stages)} />
  ) : wholeGl.design.value === "weeks" ? (
    <EpisodesWonPart show={show} wg={whole} gl={wholeGl} />
  ) : whole.page.facts.cut?.every ? (
    <CutsPart show={show} wg={whole} />
  ) : null;
  return (
    <>
      {/* (Who won and by how much is the closed card's line, just above.) */}
      <div data-board-season className="mb-4 grid gap-4 empty:hidden">
        {own ? <div className={`${OWN} px-1 ${whole.coop ? "[&_h3_[data-hearts]]:hidden" : ""}`}>{own}</div> : teams ? null : once ? <div className="-mt-4 px-1"><YourSeasonPicks show={show} wg={whole} /></div> : who ? <div className="px-1"><YourSeason show={show} wg={whole} gl={wholeGl} who={who} inCard /></div> : null}
        {!own && !teams && <div className="px-1 empty:hidden"><SeasonBest show={show} wg={whole} gl={wholeGl} champ={champs[0] ?? null} inCard lean /></div>}
        <SeasonFacts whole={whole} wholeGl={wholeGl} watcher={watcher} />
        {/* The secret role, once it's out: it moved the table. */}
        {whole.roles && (
          <div className={`${OWN} px-1`}>
            <ChangedPart show={show} wg={whole} gl={wholeGl} />
          </div>
        )}
      </div>
      {!whole.coop && <List list={list} gl={wholeGl} g={whole} title="Final standings" n={n} over watcher={watcher} openDoor={openDoor} />}
    </>
  );
}

/** What the season's line doesn't say, for whoever set lineups or picked for goals: what the bench cost, how many goals theirs hit. */
function SeasonFacts({ whole, wholeGl, watcher }: { whole: GameView; wholeGl: GlanceM; watcher: boolean }) {
  const me = watcher ? null : wholeGl.you;
  if (!me) return null;
  const best = whole.gameType === "active-roster" && whole.you && !whole.page.stages?.length ? bestLineup(whole.you, slotsOf(whole)) : null;
  const left = best ? Math.round(best.weeks.reduce((n, w) => n + Math.max(0, w.best - w.got), 0) * 100) / 100 : 0;
  const goals = whole.season?.goals?.season.filter((g) => g.happened > 0) ?? [];
  const facts: [string, string][] = [];
  if (left > 0) facts.push(["Bench", `${num(left)} ${left === 1 ? "point" : "points"} you didn't start`]);
  if (goals.length) facts.push(["Goals", `Yours hit ${goals.reduce((n, g) => n + (g.seats[me.playerId] ?? 0), 0)} of ${goals.reduce((n, g) => n + g.happened, 0)}`]);
  if (!facts.length) return null;
  return (
    <div data-season-facts className="-mt-2 px-1">
      {facts.map(([tag, text]) => (
        <p key={tag} className="flex items-baseline gap-2.5 text-row">
          <span className="flex-none rounded-[4px] bg-secondary px-2 py-0.5 text-badge font-extrabold uppercase tracking-[0.06em] text-muted-foreground">{tag}</span>
          <span className="min-w-0">{text}</span>
        </p>
      ))}
    </div>
  );
}

export const OpenGame = ({ show, whole, over }: { show: ShowData; whole: GameView; over: boolean }) => (
  <NavLink href={paths.gamePage(show.header?.seasonId ?? "", whole.leagueId)} data-board-open-game={whole.leagueId} className="nd-press mt-3 flex min-h-11 items-center justify-between rounded-[3px] bg-secondary px-3.5 text-row font-bold">
    {over && !whole.archived ? "See the final" : `Open ${whole.name}`}
    <ChevronRight className="size-4" aria-hidden />
  </NavLink>
);
