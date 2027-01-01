"use client";

// Your ballot: the one page it's all on. Before the show a tap changes a pick; once it's started nothing on it can, and each is marked as it's read. And the stop after the first five, where somebody has a
// whole ballot already, with our guesses in every place they've left.
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Ellipsis, Send, UserPlus } from "lucide-react";
import { lockTime } from "../../clock";
import { useApp } from "./app";
import { besides, filmOf, nomineeOf, ord, possessive, winnersOf, type Award, type Nominee } from "./model";
import { IsIn } from "./night";
import { Crowd, Paper, type Mark } from "./paper";
import { Face, FitLine, Going, Lettering, Press, Thumb } from "./parts";

/** How each place stood when the ballot was last looked at: back on it, it's simply there, and only what's changed since comes in. */
const last = new Map<string, Record<string, string>>();

export function YourBallot() {
  const { b, leagueId, go, leave, menu, invite, shut, reveal, holder } = useApp(), { page } = b;
  const whose = `${leagueId}:${holder?.id ?? ""}`;
  const begun = page.night.begun, all = b.awards.length, mine = Object.keys(b.mine).length, left = b.awards.filter((a) => !a.pick && !shut(a));
  const mark = (a: Award): Mark => (a.covered ? "covered" : a.won && a.won.right !== null ? (a.won.right ? "right" : "wrong") : "open");
  const stood = (a: Award) => `${a.pick ?? ""} ${mark(a)}`;
  const [was] = useState(() => (mine ? last.get(whose) : undefined));
  useEffect(() => { last.set(whose, Object.fromEntries(b.awards.map((a) => [a.key, stood(a)]))); });
  const told = b.awards.some((a) => a.won), playing = page.people.filter((p) => p.playing);
  const people = begun
    ? playing.map((p) => ({ f: p, top: p.points, under: p.name, you: p.you }))
    : b.others.map((f) => ({ f, top: mine ? besides(b, f).same : f.picked, under: f.name })).sort((x, y) => y.top - x.top);
  const waiting = b.awards.filter((a) => a.covered);
  const starts = page.night.startsAt && !begun ? lockTime(Date.parse(page.night.startsAt)).replace(/^[A-Z][a-z]{2}, (?=[A-Z][a-z]{2} \d)/, "") : null; // (Beside the page's name there's room for the date or the day, not both.)
  return (
    <main data-at={begun ? "ballot-night" : "ballot-before"} className="bal-page-tall mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      <div className="flex h-[56px] flex-none items-center gap-0.5 pl-1 pr-1">
        <button type="button" aria-label="Back" onClick={leave} className="nd-press grid size-11 flex-none place-items-center"><ChevronLeft className="size-6" aria-hidden /></button>
        <div className="min-w-0 flex-1 pr-3"><h1 className="type-title"><FitLine sizes={[34, 32, 30, 28, 26, 24, 22, 20]}>{holder ? `${possessive(holder.name)} ballot` : "Your ballot"}</FitLine></h1></div>
        {begun && b.you?.playing ? (
          <span className="flex items-baseline gap-2"><b className="type-score text-headline-card">{b.you.points}</b><span className="type-row text-[#c9d1e0]">{told && b.you.place && playing.length > 1 ? ord(b.you.place) : page.longShots ? "points" : "right"}</span></span>
        ) : (
          <span className="flex-none text-right"><b className="type-row block leading-[1.2]">{!mine ? "None yet" : mine < all ? `${mine} of ${all} yours` : `All ${all} yours`}</b>{starts && <span className="type-small block leading-[1.2] text-muted-foreground">Closes {starts}</span>}</span>
        )}
        {holder ? <span className="w-2" /> : <button type="button" aria-label="Options" onClick={menu} className="nd-press grid size-11 flex-none place-items-center"><Ellipsis className="size-5" aria-hidden /></button>}
      </div>
      {!holder && people.length > (begun ? 1 : 0) && (
        <div className="flex-none pb-2.5 pt-1">
          {!begun && <p className="type-small px-3 pb-2 text-[#c9d1e0]">{mine ? "How many of theirs are the same as yours" : "How many they’ve picked so far"}</p>}
          <Crowd list={people} onTap={(f) => go("friend", f.id)} />
        </div>
      )}
      <div className="min-h-0 flex-1"><Paper b={b} has={b.whole} own={b.mine} mark={mark} won={winnersOf} calm={!!was} fresh={(a) => !!was && was[a.key] !== stood(a)} onTap={(a) => (page.ownPace && !a.pick && !shut(a) ? go("pick", a.key) : a.covered ? reveal(a) : a.won ? go("winner", a.key) : begun && b.you ? go("tell", a.key) : !shut(a) && go("pick", a.key))} /></div>
      <div className="flex min-h-[68px] flex-none items-center gap-2 px-3 pb-[env(safe-area-inset-bottom,0px)]">
        {begun && waiting.length ? <div className="w-full"><IsIn a={waiting[0]} more={waiting.length - 1} onClick={() => reveal(waiting[0])} /></div> : begun && page.ended ? <><Press className="flex-1" onClick={() => go("send")}><Send className="size-[18px]" aria-hidden />Send it</Press><Press tone="go" className="flex-1" onClick={() => go("end")}>How it ended</Press></> : begun && b.you ? (
          <p className="type-row px-1 leading-[1.25] text-[#c9d1e0]">Seen who won one? Tap it.{!told && b.you.playing && mine < all && <span className="type-small block">We guessed the {all - mine} you left.</span>}</p>
        ) : begun ? (
          <p className="type-row px-1 text-[#c9d1e0]">{b.you?.playing ? (mine < all ? `Picks are closed. We guessed the ${all - mine} you left.` : "Picks are closed.") : "It’s started. Picks are closed."}</p>
        ) : left.length ? (
          <>
            {holder && !!mine && <Press onClick={() => go("handed")} className="!px-4">Done</Press>}
            {invite && !holder && <Press onClick={invite} className="!px-3.5"><UserPlus className="size-5" aria-hidden />Invite</Press>}
            {mine ? <Going className="flex-1" line={left.length > 1 ? "We’ve guessed them for now" : "We’ve guessed it for now"} onClick={() => go("pick", left[0].key)}>Pick the other {left.length > 1 ? left.length : "one"}</Going> : <Press tone="go" className="flex-1" onClick={() => go("pick", left[0].key)}>Make your picks</Press>}
          </>
        ) : mine ? (
          <>
            {holder && !!mine && <Press onClick={() => go("handed")} className="!px-4">Done</Press>}
            {invite && !holder && <Press onClick={invite} className="!px-3.5"><UserPlus className="size-5" aria-hidden />Invite</Press>}
            {!holder && <Press tone="go" className="flex-1" onClick={() => go("send")}><Send className="size-[18px]" aria-hidden />Send your ballot</Press>}
          </>
        ) : <p className="type-row px-1 text-[#c9d1e0]">You&rsquo;re looking on.</p>}
      </div>
    </main>
  );
}

/** A pick on the wall: the picture, and the award it's for. */
function Tile({ a, n, onClick, i }: { a: Award; n?: Nominee; onClick: () => void; i: number }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${a.called}: ${n ? n.name : "not picked"}`} className="bal-tile relative block min-w-0 flex-1 overflow-hidden bg-card text-left" style={{ animationDelay: `${i * 30}ms` }}>
      {n && <Thumb n={n} still={n.kind === "work"} className="absolute inset-0" />}
      <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,0)_40%,rgba(6,9,14,.6)_66%,rgba(6,9,14,.95))]" />
      <span className="absolute inset-x-2 bottom-2 block">
        {n && (n.kind === "work" ? <Lettering n={n} w={76} h={34} left short /> : (n.picture || n.still || n.poster) && <b className="type-caption block"><FitLine two="first" least={12} leading={0.94} className="name-gap" sizes={[19, 17, 15, 14]}>{n.name}</FitLine></b>)}
        <span className="mt-1 block text-[#dfe5f0]"><FitLine two="first" least={9} leading={1.12} className="font-semibold" sizes={[12.5, 12, 11.5, 11, 10.5]}>{a.short}</FitLine></span>
      </span>
    </button>
  );
}

/** After five: somebody can stop here. */
export function YoureIn() {
  const { b, go, leave } = useApp();
  const mine = Object.keys(b.mine).length, rest = b.awards.filter((a) => !a.pick), guessed = rest.filter((a) => b.whole[a.key]);
  const film = filmOf(b.first), faces = b.first.filter((a) => a !== film), top = nomineeOf(film, film?.pick);
  const like = b.others.map((f) => ({ f, ...besides(b, f, b.first) })).sort((x, y) => y.same - x.same)[0];
  const two = guessed.length > 11, half = Math.ceil(guessed.length / 2), rows = two ? [guessed.slice(0, half), guessed.slice(half)] : guessed.length ? [guessed] : [];
  return (
    <main data-at="youre-in" className="bal-page mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      <div className="px-4 pb-4 pt-7"><h1 className="type-title bal-in"><FitLine sizes={[62]}>You’re in</FitLine></h1><p className="type-body mt-2 leading-[1.35] text-[#c9d1e0] [text-wrap:balance]">{rest.length ? <>That&rsquo;s {mine === 5 ? "five" : mine}. {guessed.length ? `We’ve guessed the other ${rest.length > 1 ? rest.length : "one"}. Change any of them.` : `${rest.length} more to pick.`}</> : "That’s all of them."}</p></div>
      <div className="flex min-h-0 flex-1 flex-col gap-[3px]">
        {film && (
          <button type="button" aria-label={`${film.called}: ${top?.name ?? "not picked"}`} onClick={() => go("pick", film.key)} className="bal-tile relative block min-h-0 flex-[1.25] overflow-hidden bg-card text-left">
            {top && <Thumb n={top} still named={false} className="absolute inset-0" />}
            <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.1),transparent_40%,rgba(6,9,14,.9))]" />
            <span className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-4">{top ? <Lettering n={top} w={220} h={70} left /> : <span />}<span className="type-small flex-none font-semibold">{film.short}</span></span>
          </button>
        )}
        {!!faces.length && <div className="flex min-h-0 flex-1 gap-[3px]">{faces.map((a, i) => <Tile key={a.key} a={a} n={nomineeOf(a, a.pick)} onClick={() => go("pick", a.key)} i={i + 1} />)}</div>}
      </div>
      {!!rows.length && <div aria-hidden className="mt-[3px] flex flex-none flex-col gap-[2px]" data-rest>{rows.map((r, k) => <div key={k} className="flex h-[38px] gap-[2px]">{r.map((a, i) => <span key={a.key} className="bal-tile relative min-w-0 flex-1 overflow-hidden" style={{ animationDelay: `${240 + (k * r.length + i) * 22}ms` }}><span className="bal-guess absolute inset-0 block"><Thumb n={nomineeOf(a, b.whole[a.key])!} size="w185" named={false} className="absolute inset-0" /></span></span>)}</div>)}</div>}
      {like && like.same > 0 && (
        <button type="button" onClick={() => go("friend", like.f.id)} className="nd-press mx-4 mt-3 flex min-h-12 items-center gap-3 text-left"><Face f={like.f} size={44} /><span className="min-w-0 flex-1"><b className="type-row block">{like.f.name}&rsquo;s is closest to yours</b><span className="type-small block text-muted-foreground">The same on {like.same} of {b.first.length}</span></span><ChevronRight className="size-5 text-muted-foreground" aria-hidden /></button>
      )}
      <div className="flex flex-none gap-2 px-4 pb-[max(20px,env(safe-area-inset-bottom,0px))] pt-4">
        <Press onClick={rest.length ? leave : () => go("your-ballot")} className="flex-none px-5">I&rsquo;m done</Press>
        {rest.length > 0 && <Going className="flex-1" line={`Pick the other ${rest.length} yourself`} onClick={() => go("pick", rest[0].key)}>Keep going</Going>}
      </div>
    </main>
  );
}
