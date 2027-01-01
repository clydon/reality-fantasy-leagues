"use client";

// Head to head's screens (docs/design-round/h2h-spec.md), a week in the order it goes: the tile on Games, the line on Tonight, the matchup's own page
// (before, during and after), the reveal's card, the watch along's line, and the season (schedule, standings, somebody's own).
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { Kicker } from "../../show/reveal-slides";
import { TopBar } from "../../show/game-page-parts";
import { Face } from "../../show/parts";
import { num, said, type League, type Match, type Phase, type Side } from "./model";
import { MatchHead, MatchRow, Nights, Record, scaleOf, Sides, Teams, th, Threat, Title, who } from "./parts";

export const GAME = "Fantasy league";
const none = () => {};

export const others = (l: League, n: number, phase: Phase, but: string) => l.pairs(n).filter(([a, b]) => a !== but && b !== but).map(([a, b]) => l.match(n, a, b, phase));
export const mine = (l: League, n: number, phase: Phase) => {
  const [a, b] = l.pairs(n).find((p) => p.includes(l.me())) ?? l.pairs(n)[0];
  return l.match(n, a, b, phase);
};

export function Rest({ list, title }: { list: Match[]; title: string }) {
  if (!list.length) return null;
  return (
    <section data-h2h-rest>
      <Title>{title}</Title>
      <div className="rounded-[4px] bg-card">{list.map((m) => <MatchRow key={m.a.id} m={m} />)}</div>
    </section>
  );
}

/** The game's own page, on Matchup: the tabs as they are, then the matchup, its own head and all. */
export function GamePage({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div className="pb-10">
      <TopBar onBack={none} show="Survivor · Season 51" game={GAME} onMenu={none} />
      <div className="mx-4 mt-1">
        <div role="tablist" aria-label="This game" className="flex w-full justify-between gap-1 rounded-[3px] bg-card p-[3px]">
          {["Matchup", "My team", "Season", "Castaways"].map((t) => (
            <button key={t} type="button" role="tab" aria-selected={t === tab} className={`nd-press type-tab relative h-9 flex-auto whitespace-nowrap rounded-[2px] px-2 before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] ${t === tab ? "chosen" : "text-muted-foreground"}`}>
              {t}
            </button>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}

/** One matchup, yours or anybody's: the same page before, during and after, so what's learnt before an episode is where it's looked for after it. */
export function MatchPage({ l, m, locks }: { l: League; m: Match; locks: [string, string] | null }) {
  const last = m.b && m.phase === "before" ? (l.w.results[m.a.id] ?? []).filter((r) => r.against === m.b!.id && r.episode < m.n).pop() : null;
  const words = m.phase === "before" ? "" : said(m);
  // (A playoff tie goes to whoever finished higher today; with the proposal, every tie is by the season's points.)
  const tie = !m.b || m.phase !== "before" ? null : l.o.settle ? l.better(m.a.id, m.b.id, m.n) : m.round ? (m.a.place < m.b.place ? m.a.id : m.b.id) : null;
  const goes = tie ? (tie === m.a.id ? m.a : m.b!) : null;
  const how = l.o.settle ? "more points this season" : "finished higher";
  return (
    <div data-h2h-page={m.phase}>
      <div className="mt-3">
        <MatchHead m={m} locks={locks} step={{ back: m.n > 1, on: m.phase === "after" && m.n < Math.max(...l.w.castWeeks.episodes) }} />
      </div>
      <div className="grid gap-6 px-4 pt-4">
        {words && (
          <div>
            <p data-h2h-said className="type-caption text-headline-card italic leading-[0.95] [text-wrap:balance]">{words}</p>
            {m.level && <p className="type-sub mt-1.5 text-muted-foreground">{how.charAt(0).toUpperCase() + how.slice(1)}</p>}
          </div>
        )}
        {m.phase === "before" ? (
          <>
            {m.b && m.a.you && <Threat m={m} />}
            <Teams m={m} />
            {goes && <p className="type-small -mt-3 text-center text-muted-foreground">{`A tie goes to ${goes.you ? "you" : goes.name}: ${how}`}</p>}
            {last && (
              <section>
                <Title>Last time</Title>
                <div className="rounded-[4px] bg-card"><MatchRow m={l.match(last.episode, m.a.id, m.b!.id, "after")} /></div>
              </section>
            )}
          </>
        ) : m.b ? (
          <Sides m={m} bench={m.phase === "after"} />
        ) : (
          <Alone s={m.a} />
        )}
        <Rest list={others(l, m.n, m.phase, m.a.id)} title={m.phase === "after" ? "The rest of the league" : "Also this episode"} />
      </div>
    </div>
  );
}
/** An episode with nobody to play: what yours did. */
function Alone({ s }: { s: Side }) {
  return (
    <section className="rounded-[4px] bg-card px-3 py-1.5">
      {(s.starters ?? []).map((p) => (
        <div key={p.id} className="flex min-h-12 items-center gap-2.5 border-t border-border py-1.5 first:border-t-0">
          <Face src={p.photo} name={p.name} className="size-9 flex-none rounded-[3px]" />
          <b className="flex-1 text-row font-semibold">{p.name}</b>
          <b className="type-num text-num">{num(p.points ?? 0)}</b>
        </div>
      ))}
    </section>
  );
}

/** The game's tile on Games: who you've got, with both teams' faces. */
export function Tile({ l, m }: { l: League; m: Match }) {
  const hands = (s: Side, end: boolean) => (
    <span className={`flex gap-[3px] ${end ? "justify-end" : ""}`}>
      {s.team.map((p) => <Face key={p.id} src={p.photo} name={p.name} className="aspect-square w-[27px] min-w-0 rounded-[2px] text-badge" />)}
    </span>
  );
  const place = m.a.place;
  return (
    <div className="rounded-[4px] bg-card">
      <div className="flex min-h-12 items-center justify-between gap-3 px-3.5 pt-1.5">
        <b className="type-row">{GAME}</b>
        <span className="flex items-center gap-1 text-detail text-muted-foreground">{`${th(place)} of ${l.w.table.length}`}<ChevronRight className="size-4" aria-hidden /></span>
      </div>
      <p className="type-small px-3.5 text-muted-foreground">{m.phase === "before" ? `Episode ${m.n}` : `Episode ${m.n} · ${said(m)}`}</p>
      <MatchRow m={m} className="!border-t-0 !px-3.5 !pt-2">
        {m.b && <span className="mt-2 grid grid-cols-2 gap-x-3">{hands(m.a, false)}{hands(m.b, true)}</span>}
      </MatchRow>
    </div>
  );
}

/** Tonight: the episode to watch, and who you've got in it. */
export function Tonight({ m }: { m: Match }) {
  return (
    <div className="px-4 pb-8 pt-4">
      <Title>{`Episode ${m.n}`}</Title>
      <Btn tone="must" wide>{`Watch Episode ${m.n}`}</Btn>
      <div className="mt-6">
        <Title>Your games in it</Title>
        <div className="rounded-[4px] bg-card">
          <p className="type-small px-3 pt-2.5 text-muted-foreground">{GAME}</p>
          <MatchRow m={m} />
        </div>
      </div>
    </div>
  );
}

/** In the watch along's games: the score as this person's own watching goes on. */
export function During({ m }: { m: Match }) {
  return (
    <div className="px-4 pt-6">
      <Title>Your games</Title>
      <div className="rounded-[4px] bg-card">
        <p className="type-small px-3 pt-2.5 text-muted-foreground">{GAME}</p>
        <MatchRow m={m} />
      </div>
    </div>
  );
}

/** The reveal's card: you against them, where it was won or lost, then the rest of the league and where it leaves you. */
export function Reveal({ l, m }: { l: League; m: Match }) {
  const [was, is] = [l.standings(m.n - 1), l.standings(m.n)].map((s) => s.find((r) => r.id === m.a.id)!.place);
  return (
    <div className="pb-8" data-h2h-reveal>
      <div className="px-4 pt-6"><Kicker id="h2h" name={GAME} tail={`Episode ${m.n}`} /></div>
      <p data-h2h-said className="type-caption px-4 text-headline italic leading-[0.95] [text-wrap:balance]">{said(m)}</p>
      <div className="mt-4"><MatchHead m={m} /></div>
      <div className="grid gap-6 px-4 pt-4">
        <Sides m={m} bench={false} />
        <Rest list={others(l, m.n, "after", m.a.id)} title="The rest of the league" />
        <p className="type-body flex items-center justify-between"><span>{was === is ? `Still ${th(is)} of ${l.w.table.length}` : `${is < was ? "Up" : "Down"} to ${th(is)} of ${l.w.table.length}`}</span><Record rec={m.a.rec} className="text-muted-foreground" /></p>
      </div>
    </div>
  );
}

/** Every episode's game of somebody's: who, how it went and the score, then the ones to come. */
export function Schedule({ l, id, seen, only = false }: { l: League; id: string; seen: number; only?: boolean }) {
  const last = l.w.playoffs ? l.w.playoffs.from - 1 : l.w.castWeeks.episodes.length;
  const eps = Array.from({ length: only ? Math.min(seen, last) : last }, (_, i) => i + 1);
  return (
    <div className="rounded-[4px] bg-card" data-h2h-schedule={id}>
      {eps.map((n) => {
        const [a, b] = l.pairs(n).find((p) => p.includes(id))!;
        const m = l.match(n, id, a === id ? b : a, n <= seen ? "after" : "before");
        const next = n === seen + 1;
        const res = m.phase !== "after" || (!m.b && !m.middle) ? null : m.winner === "a" ? "Won" : m.winner === "b" ? "Lost" : "Tied";
        return (
          <button key={n} type="button" data-h2h-week={n} className={`nd-press grid min-h-12 w-full grid-cols-[38px_30px_minmax(0,1fr)_40px_minmax(74px,auto)] items-center gap-x-2.5 border-t border-border px-3 py-1.5 text-left first:border-t-0 ${next ? "chosen" : ""}`}>
            <span className="type-num whitespace-nowrap text-num-row text-muted-foreground">{`Ep ${n}`}</span>
            {m.b ? <Avatar id={m.b.id} name={m.b.name} size={30} bot={m.b.bot} /> : <span />}
            <b className={`min-w-0 text-row leading-tight ${m.b || m.middle ? "font-semibold" : "font-normal text-muted-foreground"}`}>{m.b ? <FitName px={15}>{who(m.b)}</FitName> : m.middle ? "Middle score" : "Nobody to play"}</b>
            <b className={`text-row ${res === "Won" ? "font-bold" : "font-normal text-muted-foreground"}`}>{next ? "Next" : res}</b>
            <span className={`type-num whitespace-nowrap text-right text-num-row ${res === "Won" ? "" : "text-muted-foreground"}`}>{res ? `${num(m.a.total!)} to ${num((m.b ?? m.middle)!.total!)}` : ""}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Who's where, made of wins: each column says what it counts. */
export function Standings({ l, seen }: { l: League; seen: number }) {
  const rows = l.standings(seen);
  const ties = rows.some((r) => r.rec.tied);
  const cut = l.w.playoffs?.teams ?? 0;
  const cols = ties ? "grid-cols-[20px_30px_minmax(0,1fr)_34px_34px_34px_52px]" : "grid-cols-[20px_30px_minmax(0,1fr)_40px_40px_56px]";
  return (
    <div className="rounded-[4px] bg-card" data-h2h-standings>
      <div className={`grid ${cols} items-end gap-x-1.5 px-3 pb-1.5 pt-3 text-detail text-muted-foreground`}>
        <span className="col-span-3" />
        {["Won", "Lost", ...(ties ? ["Tied"] : []), "Points"].map((h) => <span key={h} className="text-right">{h}</span>)}
      </div>
      {rows.map((r, i) => (
        <div key={r.id}>
          <button type="button" className={`nd-press grid ${cols} min-h-12 w-full items-center gap-x-1.5 border-t border-border px-3 py-1.5 text-left ${r.you ? "chosen" : ""}`}>
            <span className="type-num text-num-row">{r.place}</span>
            <Avatar id={r.id} name={r.name} size={28} bot={r.bot} />
            <b className={`min-w-0 pl-1 text-row leading-tight ${r.you ? "font-extrabold" : "font-semibold"}`}><FitName px={15}>{r.you ? "You" : r.name}</FitName></b>
            <b className="type-num text-right text-num">{r.rec.won}</b>
            <b className="type-num text-right text-num text-muted-foreground">{r.rec.lost}</b>
            {ties && <b className="type-num text-right text-num text-muted-foreground">{r.rec.tied}</b>}
            <span className="type-num text-right text-num-row text-muted-foreground">{num(r.season)}</span>
          </button>
          {i === cut - 1 && i < rows.length - 1 && (
            <p className="flex items-center gap-2 px-3 text-detail font-semibold text-muted-foreground"><i aria-hidden className="h-px flex-1 bg-edge" />{`Top ${cut} go to the playoffs`}<i aria-hidden className="h-px flex-1 bg-edge" /></p>
          )}
        </div>
      ))}
    </div>
  );
}

/** The playoffs, a round at a time, each game a row like any other. */
export function Playoffs({ l, seen }: { l: League; seen: number }) {
  const po = l.w.playoffs;
  if (!po || seen < po.from - 1) return null;
  return (
    <div className="grid gap-4" data-h2h-playoffs>
      {po.bracket.filter((r) => r.episode <= seen + 1).map((r) => (
        <div key={r.episode}>
          <p className="type-label mb-1.5 text-muted-foreground">{`${r.episode === po.from + po.rounds - 1 ? "Final" : "Semifinals"} · Episode ${r.episode}`}</p>
          <div className="rounded-[4px] bg-card">{l.pairs(r.episode).map(([a, b]) => <MatchRow key={a} m={l.match(r.episode, a, b, r.episode <= seen ? "after" : "before")} />)}</div>
        </div>
      ))}
    </div>
  );
}

export function SeasonTab({ l, seen }: { l: League; seen: number }) {
  return (
    <div className="grid gap-6 px-4 pt-5">
      {l.w.playoffs && seen >= l.w.playoffs.from - 1 && <section><Title>Playoffs</Title><Playoffs l={l} seen={seen} /></section>}
      <section><Title>Standings</Title><Standings l={l} seen={seen} /></section>
      <section><Title>Your schedule</Title><Schedule l={l} id={l.me()} seen={seen} /></section>
    </div>
  );
}

/** Somebody's own page: their games as your schedule has yours, then who's scored for them, each night of theirs a bar. */
export function Somebody({ l, id, seen }: { l: League; id: string; seen: number }) {
  const r = l.standings(seen).find((x) => x.id === id)!;
  const weeks = l.w.table.find((x) => x.playerId === id)!.weeks.filter((w) => w.episode <= seen);
  const got = new Map<string, number>();
  for (const w of weeks) for (const s of w.started) got.set(s.id, (got.get(s.id) ?? 0) + s.points * (l.o.times ?? 1));
  const now = new Set(l.teamAt(seen + 1, id));
  const list = [...new Set([...got.keys(), ...now])].map((c) => ({ p: l.person(c, seen + 1), got: got.get(c) ?? 0, on: now.has(c) })).sort((a, b) => b.got - a.got);
  const scale = scaleOf({ a: { team: list.map((x) => x.p) }, b: null } as unknown as Match);
  return (
    <div className="px-4 pb-8 pt-5" data-h2h-somebody={id}>
      <div className="flex items-center gap-3">
        <Avatar id={id} name={r.name} size={56} bot={r.bot} />
        <span className="min-w-0">
          <b className="type-sheet-title block leading-none [overflow-wrap:anywhere]">{r.name}</b>
          <Record rec={r.rec} className="mt-1.5 block text-muted-foreground" />
        </span>
      </div>
      <div className="mt-6 grid gap-6">
        <section><Title>Every game</Title><Schedule l={l} id={id} seen={seen} only /></section>
        <section>
          <Title aside={<span className="flex items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-[1px] bg-foreground" />started</span>}>Who scored for them</Title>
          <div className="rounded-[4px] bg-card px-3">
            {list.map(({ p, got: t, on }) => (
              <div key={p.id} className="flex min-h-14 items-center gap-2.5 border-t border-border py-1.5 first:border-t-0">
                <Face src={p.photo} name={p.name} out={!on} className="size-10 flex-none rounded-[3px]" />
                <span className="w-[104px] flex-none">
                  <b className={`block text-row font-semibold leading-tight ${on ? "" : "text-muted-foreground"}`}>{p.name}</b>
                  {!on && <span className="text-detail text-muted-foreground">Off the team</span>}
                </span>
                <span className="min-w-0 flex-1"><Nights p={p} {...scale} height={22} lit={new Set(weeks.filter((w) => w.started.some((x) => x.id === p.id)).map((w) => w.episode))} /></span>
                <b className="type-num w-12 flex-none text-right text-num">{num(t)}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
