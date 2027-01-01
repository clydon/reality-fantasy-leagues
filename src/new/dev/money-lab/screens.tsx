"use client";

// A salary cap's screens (docs/design-round/salary-cap-spec.md), in the order a season goes: the game being made, a team bought, the page before an episode,
// somebody gone home and somebody bought with their money, a swap, the reveal, who was a bargain, somebody else's team, the end. And a sport's auction.
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { Kicker } from "../../show/reveal-slides";
import { TopBar } from "../../show/game-page-parts";
import { Face } from "../../show/parts";
import { bestTonight, bought, type Bought, type Buy, canSpend, cash, cast, costs, left, LEAGUE, made, num, PLACES, PLAY, round, SEASON, type Seat, shop, standings, sum, teamAfter, moved } from "./model";
import { Bar, BuyRow, GroupHead, Money, MONEY, Nights, Priced, type Share, Tag, Title } from "./parts";

export const GAME = "Salary cap";
const none = () => {};
const th = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;
const share = (id: string, cost: number, would = false): Share => ({ id, name: cast(id).name, photo: cast(id).photo, cost, would });
const shares = (l: Buy[]) => l.map((b) => share(b.id, b.paid));
const who = (s: Seat) => (s.you ? "You" : s.name);
const Who = ({ s, size = 20 }: { s: Seat; size?: number }) => <Avatar id={s.id} name={s.name} size={size} bot={s.bot} />;

export function GamePage({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div className="pb-8">
      <TopBar onBack={none} show={SEASON.show} game={GAME} onMenu={none} />
      <div role="tablist" aria-label="This game" className="mx-4 mb-3 mt-1 flex justify-between gap-1 rounded-[3px] bg-card p-[3px]">
        {["My team", "Best buys", "Season", "Castaways"].map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === tab} className={`nd-press type-tab relative h-9 flex-auto whitespace-nowrap rounded-[2px] px-2 before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] ${t === tab ? "chosen" : "text-muted-foreground"}`}>{t}</button>
        ))}
      </div>
      {children}
    </div>
  );
}

// ---------- your team, before an episode ----------

function TeamRow({ s, b, seen, top, }: { s: Seat; b: Buy; seen: number; top: number }) {
  const c = cast(b.id);
  return (
    <div data-row={b.id} className="flex min-h-[66px] items-center gap-3.5 border-t border-border py-2 first:border-t-0">
      <Priced src={c.photo} name={c.name} n={b.paid} />
      <span className="min-w-0 flex-1">
        <b className="block text-body font-semibold leading-tight"><FitName px={16}>{c.name}</FitName></b>
        {seen > 0 && <span className="mt-1.5 flex items-end gap-2.5"><Nights of={c.points.slice(Math.max(0, seen - 5), seen)} top={top} />{costs(b.id, seen) !== b.paid && <small data-now={costs(b.id, seen)} className="whitespace-nowrap text-detail leading-none text-muted-foreground">{`${cash(costs(b.id, seen))} now`}</small>}</span>}
      </span>
      {seen > 0 && <b className="type-num w-9 flex-none text-right text-num">{num(made(s, b, seen))}</b>}
      <Btn className="h-11 w-[72px] flex-none !px-0">Swap</Btn>
    </div>
  );
}

/** `open`: somebody's gone home and nobody's been bought for them yet. */
export function TeamPage({ s, seen, open = false }: { s: Seat; seen: number; open?: boolean }) {
  const team = teamAfter(s, seen, open);
  const plays = new Set(s.nights[seen]?.played.map((p) => p.id) ?? team.slice(0, PLAY).map((b) => b.id));
  const [on, off] = [team.filter((b) => plays.has(b.id)), team.filter((b) => !plays.has(b.id))];
  const top = Math.max(1, ...team.flatMap((b) => cast(b.id).points.slice(0, seen)));
  const gone = open ? s.buys.filter((b) => b.to === seen) : [];
  return (
    <>
      <Money of={shares(team)} open={PLACES - team.length} />
      <div className="grid gap-4 px-4 pt-4">
        {gone.map((b) => (
          <section key={b.id} data-gone={b.id} className="rounded-[4px] bg-card p-3.5">
            <div className="flex items-center gap-3">
              <Face src={cast(b.id).photo} name={cast(b.id).name} out className="size-12 flex-none rounded-[3px] opacity-70" />
              <span className="min-w-0 flex-1">
                <b className="block text-body font-semibold leading-tight">{`${cast(b.id).name} went home`}</b>
                <span className="mt-1.5 flex items-center gap-2 text-row text-muted-foreground"><Tag n={b.paid} size="s" />back to you</span>
              </span>
            </div>
            <Btn wide className="mt-3.5 h-12 !bg-secondary">Buy somebody new</Btn>
          </section>
        ))}
        <section>
          <GroupHead aside={seen > 0 ? <span className="mr-[86px]">Made you</span> : null}>{`Playing in Episode ${seen + 1}`}</GroupHead>
          {on.map((b) => <TeamRow key={b.id} s={s} b={b} seen={seen} top={top} />)}
        </section>
        {off.length > 0 && (
          <section>
            <GroupHead>On the bench</GroupHead>
            {off.map((b) => <TeamRow key={b.id} s={s} b={b} seen={seen} top={top} />)}
          </section>
        )}
        <Btn tone="must" wide className="h-[52px]">{`Watch Episode ${seen + 1}`}</Btn>
      </div>
    </>
  );
}

// ---------- buying ----------

function Cell({ id, after, off, on, own = false }: { id: string; after: number; off: boolean; on: boolean; /** Yours already: nothing to pay. */ own?: boolean }) {
  const c = cast(id);
  return (
    <button type="button" data-shop={c.name} data-off={off || undefined} aria-pressed={on} disabled={off} className={`nd-press min-w-0 rounded-[3px] p-1 pb-1.5 text-left ${on ? "chosen" : ""}`}>
      <span className="relative block">
        <Face src={c.photo} name={c.name} className={`aspect-square w-full rounded-[2px] text-num ${off ? "opacity-35 grayscale" : ""}`} />
        {!own && <Tag n={costs(id, after)} off={off} className="absolute -bottom-1 -right-1" />}
      </span>
      <b className={`mt-2 block text-row font-semibold leading-tight ${off ? "text-muted-foreground" : ""}`}><FitName px={15}>{c.name}</FitName></b>
      {after > 0 && <span className="block text-detail leading-tight text-muted-foreground">{`${num(sum(c.points.slice(0, after)))} points`}</span>}
    </button>
  );
}
function Head({ title }: { title: string }) {
  return (
    <div className="flex h-14 items-center justify-between px-4">
      <h1 className="type-sheet-title">{title}</h1>
      <button type="button" className="nd-press -mr-2 h-11 px-2 text-row font-bold">Close</button>
    </div>
  );
}
const Foot = ({ children }: { children: ReactNode }) => <div className="sticky bottom-0 z-10 border-t border-border bg-background px-4 pb-4 pt-2.5">{children}</div>;
const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-4 gap-x-1.5 gap-y-3">{children}</div>;

/** A whole team bought at once. Nobody moves as the money goes: who's out of reach fades where they are. `after`: 0 before the first episode, when everybody costs the same. */
export function BuildPage({ after, picks }: { after: number; picks: string[] }) {
  const team = picks.map((id) => ({ id, paid: costs(id, after) }));
  const more = PLACES - team.length;
  const most = more ? canSpend(after, team) : 0;
  return (
    <div>
      <Head title={`Buy ${PLACES} people`} />
      <div className="sticky top-0 z-10"><Money of={team.map((t) => share(t.id, t.paid))} open={more} /></div>
      <div className="px-3 pb-5 pt-3">
        {after === 0 && <p className="mb-2 flex items-center gap-2 px-1 text-row">Everybody costs <Tag n={costs(shop(0)[0].id, 0)} size="s" /> till they’ve played</p>}
        <Grid>{shop(after).map((c) => <Cell key={c.id} id={c.id} after={after} on={picks.includes(c.id)} off={!picks.includes(c.id) && (!more || costs(c.id, after) > most)} />)}</Grid>
      </div>
      <Foot><Btn tone="must" wide className="h-[52px]" disabled={more > 0}>{more ? `${more} more to buy` : "This is my team"}</Btn></Foot>
    </div>
  );
}

/** One place: somebody gone home, or `swap`, somebody you'd give up. `pick`: who's tapped; the money's already as it would be, and nothing's done till the button. */
export function BuyPage({ s, seen, open = false, swap = null, pick = null }: { s: Seat; seen: number; open?: boolean; swap?: string | null; pick?: string | null }) {
  const team = teamAfter(s, seen, open).filter((b) => b.id !== swap);
  const money = left(team);
  const all = shop(seen, [...team.map((b) => b.id), ...(swap ? [swap] : [])]);
  const [can, no] = [all.filter((c) => costs(c.id, seen) <= money), all.filter((c) => costs(c.id, seen) > money)];
  const cell = (id: string, off: boolean) => <Cell key={id} id={id} after={seen} off={off} on={pick === id} />;
  // Somebody of yours takes no money: whoever's in the other half of the team changes places with them.
  const plays = new Set(s.nights[seen]?.played.map((p) => p.id));
  const mine = swap ? team.filter((b) => plays.has(b.id) !== plays.has(swap)) : [];
  const inside = mine.some((b) => b.id === pick);
  return (
    <div>
      <Head title={swap ? `Swap ${cast(swap).name} for` : "Buy somebody new"} />
      <div className="sticky top-0 z-10"><Money of={inside ? shares(teamAfter(s, seen, open)) : [...shares(team), ...(pick ? [share(pick, costs(pick, seen), true)] : [])]} was={pick && !inside ? money : null} /></div>
      <div className="grid gap-5 px-3 pb-5 pt-4">
        {mine.length > 0 && (
          <section data-mine>
            <div className="mb-2 px-1"><GroupHead>{plays.has(swap!) ? "On your bench" : "Playing for you"}</GroupHead></div>
            <Grid>{mine.map((b) => <Cell key={b.id} id={b.id} after={seen} off={false} on={pick === b.id} own />)}</Grid>
          </section>
        )}
        <section><div className="mb-2 px-1"><GroupHead>You can buy</GroupHead></div><Grid>{can.map((c) => cell(c.id, false))}</Grid></section>
        {no.length > 0 && <section><div className="mb-2 px-1"><GroupHead>Costs too much</GroupHead></div><Grid>{no.map((c) => cell(c.id, true))}</Grid></section>}
      </div>
      <Foot><Btn tone="must" wide className="h-[52px]" disabled={!pick}>{!pick ? "Pick somebody" : swap ? `Swap ${cast(swap).name} for ${cast(pick).name}` : `Buy ${cast(pick).name} for ${cash(costs(pick, seen))}`}</Btn></Foot>
    </div>
  );
}

// ---------- the reveal ----------

export function Reveal({ s, n }: { s: Seat; n: number }) {
  const night = s.nights[n - 1];
  const best = bestTonight(n);
  const paid = (x: Seat, id: string) => x.buys.find((b) => b.id === id && b.from < n && (b.to === null || b.to >= n))!.paid;
  const rows = LEAGUE.map((x) => ({ x, k: x.nights[n - 1] })).sort((a, b) => b.k.total - a.k.total);
  const [was, is] = [n - 1, n].map((k) => standings(k).find((r) => r.s === s)!.place);
  const c = cast(best.p.id);
  const change = moved(n);
  return (
    <div className="grid gap-6 px-4 pb-8 pt-6" data-reveal={n}>
      <div>
        <Kicker id="cap" name={GAME} tail={`Episode ${n}`} />
        <p className="type-caption text-headline italic leading-[0.95]">{`You made ${num(night.total)}`}</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {night.played.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-[4px] bg-card">
              <span className="relative block">
                <Face src={cast(p.id).photo} name={cast(p.id).name} className="aspect-[5/4] w-full" />
                <Tag n={paid(s, p.id)} size="l" className="absolute bottom-2 left-2" />
              </span>
              <span className="flex items-center justify-between gap-2 px-3 pt-2.5">
                <b className="min-w-0 text-body font-semibold leading-tight"><FitName px={16}>{cast(p.id).name}</FitName></b>
                <b className="type-num text-headline-card">{num(p.points)}</b>
              </span>
              <span className="block min-h-9 px-3 pb-3 pt-0.5 text-detail leading-snug text-muted-foreground">{p.why?.replace(/ \(.*\)$/, "")}</span>
            </div>
          ))}
        </div>
      </div>
      <section data-best={c.id}>
        <Title>Best buy tonight</Title>
        <div className="flex items-stretch gap-4 overflow-hidden rounded-[4px] bg-card pr-4">
          <Face src={c.photo} name={c.name} className="w-[96px] flex-none self-stretch object-cover" />
          <div className="min-w-0 flex-1 py-3.5">
            <span className="flex items-center gap-2"><b className="type-caption text-num-lead">{c.name}</b><Who s={best.s} size={24} /></span>
            <span className="mt-2.5 flex items-center gap-2.5 text-row text-muted-foreground"><Tag n={best.paid} /> made <b className="type-num text-headline-card text-foreground">{num(best.p.points)}</b></span>
          </div>
        </div>
      </section>
      <section>
        <Title>Everybody</Title>
        <div className="rounded-[4px] bg-card px-3">
          {rows.map(({ x, k }) => (
            <div key={x.id} className={`flex min-h-[60px] items-center gap-2.5 border-t border-border py-2 first:border-t-0 ${x.you ? "font-extrabold" : ""}`}>
              <Who s={x} size={32} />
              <b className={`min-w-0 flex-1 text-row ${x.you ? "font-extrabold" : "font-semibold"}`}>{who(x)}</b>
              <span className="flex gap-3">{k.played.map((p) => <Priced key={p.id} src={cast(p.id).photo} name={cast(p.id).name} n={paid(x, p.id)} size={40} />)}</span>
              <b className="type-num w-11 text-right text-num">{num(k.total)}</b>
            </div>
          ))}
        </div>
      </section>
      <section data-moved>
        <Title>New prices</Title>
        <div className="grid grid-cols-2 gap-2.5">
          {[change.up, change.down].map((m) => (
            <div key={m.c.id} className="flex items-center gap-2.5 rounded-[4px] bg-card p-2.5">
              <Face src={m.c.photo} name={m.c.name} className="size-14 flex-none rounded-[3px]" />
              <span className="min-w-0 flex-1">
                <b className="block text-row font-semibold"><FitName px={15}>{m.c.name}</FitName></b>
                <span className="mt-1.5 flex items-center gap-1.5"><s className="type-num text-num-row text-muted-foreground">{cash(m.was)}</s><Tag n={m.is} /></span>
              </span>
            </div>
          ))}
        </div>
      </section>
      <p className="type-body">{was === is ? `Still ${th(is)} of ${LEAGUE.length}` : `${is < was ? "Up" : "Down"} to ${th(is)} of ${LEAGUE.length}`}</p>
    </div>
  );
}

// ---------- who was a bargain ----------

function Buys({ list, mine }: { list: Bought[]; mine: boolean }) {
  const [maxPaid, maxMade] = [Math.max(...list.map((x) => x.b.paid)), Math.max(1, ...list.map((x) => x.made))];
  return (
    <div className="rounded-[4px] bg-card px-3 pt-3" data-buys={list.length}>
      <p className="grid grid-cols-[1fr_48px_1fr] gap-x-2.5 pb-1 text-detail text-muted-foreground"><span className="text-right">Cost</span><span /><span>Made</span></p>
      {list.map((x, i) => (
        <BuyRow
          key={`${x.s.id}${x.b.id}${x.b.from}`}
          photo={cast(x.b.id).photo}
          name={cast(x.b.id).name}
          by={mine ? null : <Who s={x.s} size={22} />}
          paid={x.b.paid}
          made={x.made}
          maxPaid={maxPaid}
          maxMade={maxMade}
          gone={mine && x.b.to !== null}
          say={mine && list.length > 2 ? (i === 0 ? "Best buy" : i === list.length - 1 ? "Worst buy" : null) : null}
        />
      ))}
    </div>
  );
}
export function BuysPage({ s, seen }: { s: Seat; seen: number }) {
  return (
    <div className="grid gap-6 px-4 pt-2">
      <section><Title>{s.you ? "Your buys" : `${s.name}’s buys`}</Title><Buys mine list={bought(seen, [s])} /></section>
      {s.you && <section><Title>Best buys in the game</Title><Buys mine={false} list={bought(seen).filter((x) => x.made >= 10).slice(0, 3)} /></section>}
      {s.you && <Worth seen={seen} />}
    </div>
  );
}
/** The same hundred dollars, spent six ways: everybody's team as their money. */
function Worth({ seen }: { seen: number }) {
  return (
    <section data-worth>
      <Title aside="Points a dollar">Everybody’s money</Title>
      <div className="rounded-[4px] bg-card px-3">
        {standings(seen).map(({ s, total }) => ({ s, worth: total / Math.max(1, sum(s.buys.filter((b) => b.from < seen).map((b) => b.paid))) })).sort((a, b) => b.worth - a.worth).map(({ s, worth }) => {
          return (
            <button key={s.id} type="button" className="nd-press block w-full border-t border-border py-3 text-left first:border-t-0">
              <span className="mb-2 flex items-center gap-2.5">
                <Who s={s} size={28} />
                <b className={`flex-1 text-row ${s.you ? "font-extrabold" : "font-semibold"}`}>{who(s)}</b>
                <b className="type-num text-num">{worth.toFixed(2)}</b>
                <ChevronRight className="-mr-1 size-4 text-muted-foreground" aria-hidden />
              </span>
              <Bar of={shares(teamAfter(s, seen))} height={62} tag="s" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Somebody({ s, seen }: { s: Seat; seen: number }) {
  const r = standings(seen).find((x) => x.s === s)!;
  return (
    <div className="pb-8" data-somebody={s.id}>
      <div className="flex items-center gap-3 px-4 pb-4 pt-5">
        <Avatar id={s.id} name={s.name} size={56} bot={s.bot} />
        <span className="min-w-0 flex-1"><b className="type-sheet-title block leading-none">{s.name}</b><span className="mt-1.5 block text-row text-muted-foreground">{`${th(r.place)} · ${num(r.total)} points`}</span></span>
      </div>
      <Money of={shares(teamAfter(s, seen))} />
      <div className="mt-5"><BuysPage s={s} seen={seen} /></div>
    </div>
  );
}

/** One castaway: what they cost after each episode over what they did in it. */
export function Castaway({ id, seen, b }: { id: string; seen: number; b: Buy | null }) {
  const c = cast(id);
  const cost = c.cost.slice(0, seen + 1), pts = c.points.slice(0, seen);
  const [hi, top] = [SEASON.ceiling, Math.max(1, ...pts)];
  return (
    <div className="pb-8" data-castaway={id}>
      <div className="flex items-stretch gap-4 bg-plate pr-4">
        <Face src={c.photo} name={c.name} className="w-[120px] flex-none self-stretch object-cover" />
        <div className="grid flex-1 content-center gap-3 py-5">
          <h1 className="type-sheet-title leading-none">{c.name}</h1>
          <p className="flex items-center gap-2.5 text-row"><Tag n={costs(id, seen)} size="l" /> today</p>
          {b && <p className="flex items-center gap-2.5 text-row text-plate-muted"><Tag n={b.paid} size="m" /> when you bought</p>}
        </div>
      </div>
      <div className="grid gap-6 px-4 pt-5">
        <section>
          <Title>Price</Title>
          <div className="flex items-end gap-1.5 rounded-[4px] bg-card px-3 pb-2.5 pt-3">
            {cost.map((v, i) => (
              <span key={i} className="flex min-w-0 flex-1 flex-col items-center">
                <b className="type-num mb-1 text-num-row" style={{ color: MONEY }}>{v}</b>
                <i className="block w-full rounded-[1px]" style={{ height: 4 + (v / hi) * 84, background: MONEY, opacity: i === seen ? 1 : 0.55 }} />
                <small className="mt-1.5 text-badge leading-none text-muted-foreground">{i || "Start"}</small>
              </span>
            ))}
          </div>
        </section>
        <section>
          <Title>Points</Title>
          <div className="flex items-end gap-1.5 rounded-[4px] bg-card px-3 pb-2.5 pt-3">
            <span className="flex-1" />
            {pts.map((v, i) => (
              <span key={i} className="flex min-w-0 flex-1 flex-col items-center">
                <b className="type-num mb-1 text-num-row">{num(v)}</b>
                <i className="block w-full rounded-[1px] bg-foreground" style={{ height: 2 + (Math.max(0, v) / top) * 70 }} />
                <small className="mt-1.5 text-badge leading-none text-muted-foreground">{i + 1}</small>
              </span>
            ))}
          </div>
        </section>
        {b ? <Btn wide className="h-12">{`Swap ${c.name} for somebody else`}</Btn> : null}
      </div>
    </div>
  );
}

// ---------- the season ----------

/** The standings with everybody's best buy on them; the last episode's over, who won and the season's. */
export function Season({ n }: { n: number }) {
  const over = n >= SEASON.episodes;
  const rows = standings(n);
  const [top] = bought(n).filter((x) => x.made >= 10);
  const c = cast(top.b.id);
  const won = rows[0].s;
  const table = (
    <section>
      <Title aside="Points">{over ? "Final standings" : "Standings"}</Title>
      <div className="rounded-[4px] bg-card">
        {rows.map(({ s, total, place }) => {
          const [b] = bought(n, [s]).filter((x) => x.made > 0);
          return (
            <div key={s.id} className={`grid min-h-[64px] grid-cols-[18px_32px_1fr_auto_44px] items-center gap-x-2.5 border-t border-border px-3 py-2 first:border-t-0 ${s.you ? "chosen" : ""}`}>
              <b className="type-num text-num-row">{place}</b>
              <Who s={s} size={32} />
              <b className={`text-row ${s.you ? "font-extrabold" : "font-semibold"}`}>{who(s)}</b>
              <span className="flex items-center gap-2.5 pr-1.5"><small className="text-right text-detail leading-tight text-muted-foreground">Best buy</small><Priced src={cast(b.b.id).photo} name={cast(b.b.id).name} n={b.b.paid} size={42} /></span>
              <b className="type-num text-right text-num">{num(total)}</b>
            </div>
          );
        })}
      </div>
    </section>
  );
  return (
    <div className="grid gap-6 px-4 pb-8 pt-3" data-season={n}>
      {over && <p className="type-caption flex items-center gap-3 text-headline italic"><Avatar id={won.id} name={won.name} size={52} bot={won.bot} />{won.you ? "You won" : `${won.name} won`}</p>}
      {!over && table}
      <section data-top={c.id}>
        <Title>{over ? "Buy of the season" : "Best buy so far"}</Title>
        <div className="flex items-stretch overflow-hidden rounded-[4px] bg-card">
          <span className="relative block w-[148px] flex-none"><Face src={c.photo} name={c.name} className="aspect-square w-full" /><Tag n={top.b.paid} size="l" className="absolute bottom-2 left-2" /></span>
          <div className="flex min-w-0 flex-1 flex-col justify-between p-3.5">
            <b className="type-caption text-num-lead leading-none"><FitName px={24}>{c.name}</FitName></b>
            <span className="flex items-baseline gap-2"><b className="type-num text-headline leading-none">{num(top.made)}</b><span className="text-row text-muted-foreground">points</span></span>
            <span className="flex items-center gap-2 text-row"><Who s={top.s} size={28} />{who(top.s)}</span>
          </div>
        </div>
      </section>
      {over && table}
    </div>
  );
}

// ---------- outside the game's page ----------

/** The game on Games and on Tonight: your money, as a strip. */
export function Tile({ s, seen }: { s: Seat; seen: number }) {
  const team = teamAfter(s, seen);
  const r = standings(seen).find((x) => x.s === s)!;
  return (
    <button type="button" data-tile className="nd-press block w-full rounded-[4px] bg-card px-3.5 pb-3.5 pt-1 text-left">
      <span className="flex min-h-11 items-center justify-between gap-3">
        <b className="type-row">{GAME}</b>
        <span className="flex items-center gap-1 text-detail text-muted-foreground">{`${th(r.place)} of ${LEAGUE.length}`}<ChevronRight className="size-4" aria-hidden /></span>
      </span>
      <Bar of={shares(team)} height={64} tag="s" />
      <span className="mt-2 block text-row"><b className="type-num text-num" style={{ color: MONEY }}>{cash(left(team))}</b> left</span>
    </button>
  );
}

/** The top of Start a game's page for it, in the place of three faces with a price: what you get, and what it goes on. The rest of the page stays as it is. */
export function StartPage() {
  const of = [0, 5, 8].map((k) => shop(6)[k]).map((c) => share(c.id, c.cost[6]));
  return (
    <div className="pb-4" data-start>
      <div className="flex h-14 items-center px-4"><button type="button" className="nd-press flex h-11 items-center gap-1 text-row font-semibold"><ChevronLeft className="size-5" aria-hidden />All games</button></div>
      <Money of={of} />
      <div className="px-4">
        <h1 className="type-title mt-5">On a budget</h1>
        <p className="mt-1.5 text-row font-semibold">The good ones cost more</p>
        <div className="mt-4 grid grid-cols-3 rounded-[4px] bg-card">
          {[["$100", "to spend"], [String(PLACES), "people to buy"], [String(PLAY), "play each episode"]].map(([n, w]) => (
            <span key={w} className="border-l border-border p-3 first:border-l-0">
              <b className="type-num block text-headline-card" style={n.startsWith("$") ? { color: MONEY } : undefined}>{n}</b>
              <span className="mt-1 block text-row leading-tight text-muted-foreground">{w}</span>
            </span>
          ))}
        </div>
        <div className="mt-2.5 grid gap-2.5">
          {["Somebody goes home: buy somebody new", "Swap one person an episode"].map((w) => <p key={w} className="flex min-h-14 items-center rounded-[4px] bg-card px-3.5 text-row font-semibold">{w}</p>)}
        </div>
      </div>
    </div>
  );
}

/** A sport's auction, the same money: what you've bid is as wide as it is. */
const shot = (id: number) => `https://a.espncdn.com/i/headshots/nfl/players/full/${id}.png`;
const BIDS: [string, string, number, string][] = [["QB", "Allen", 38, shot(3918298)], ["RB", "Robinson", 61, shot(4430807)], ["RB", "Cook", 27, shot(4379399)], ["WR", "Chase", 44, shot(4362628)]];
export function Auction() {
  const of = BIDS.map(([, name, cost, photo]) => ({ id: name, name, cost, photo }));
  return (
    <div className="pb-6" data-auction>
      <div className="flex h-14 items-center justify-center"><b className="type-bar-title">Auction</b></div>
      <Money of={of} total={200} open={3} />
      <div className="px-4 pt-3">
        {BIDS.map(([pos, name, n, photo]) => (
          <div key={name} className="flex min-h-[62px] items-center gap-3 border-t border-border py-1.5 first:border-t-0">
            <span className="w-8 text-row font-bold text-muted-foreground">{pos}</span>
            <Face src={photo} name={name} className="size-11 flex-none rounded-[3px] bg-secondary" />
            <b className="min-w-0 flex-1 text-body font-semibold">{name}</b>
            <button type="button" aria-label={`${name} down`} className="nd-press grid size-11 place-items-center text-num">−</button>
            <Tag n={n} size="l" />
            <button type="button" aria-label={`${name} up`} className="nd-press grid size-11 place-items-center text-num">+</button>
          </div>
        ))}
        {["WR", "TE", "W/R/T"].map((pos) => (
          <button key={pos} type="button" className="nd-press flex min-h-[56px] w-full items-center gap-3 border-t border-border text-left">
            <span className="w-8 text-row font-bold text-muted-foreground">{pos.length > 2 ? "Flex" : pos}</span>
            <span className="flex-1 text-body font-semibold">Find one</span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
export { round };
