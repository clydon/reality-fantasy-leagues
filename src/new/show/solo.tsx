"use client";

import { Peek } from "@/new/face/peek";
import { useState } from "react";
import { Bot, Check, CircleQuestionMark, Shield, Users } from "lucide-react";
import { airTime } from "../clock";
import { moves, solo, useAfterSolo, usePool, type GameView, type PoolInfo } from "../data";
import { ordinal } from "../games";
import type { ShowData } from "../screens/show-space";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { PushedPage, usePushedPage } from "../ui/page";
import { HoldSheet } from "../ui/guards";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";
import { faceIn, first } from "./moves";
import { Block, Face } from "./parts";
import { useOpenReveal } from "./reveal";
import { RevealAsk } from "./reveal-ask";
import { seasonTail } from "@/lib/game/season-name.js";

// Playing solo (docs/PLAN-new-design.md step 9 part 3; the mock's solo.js): a season's public pool ("Survivor 51 ·
// Everyone": Survival Pool and a weekly Who goes home? against everyone on the app, usernames only, no chat), on the solo hub's
// Play on your own and a show's Games tab when you're solo (solo.ts on the server; nothing polls). The practice couch that sat
// beside it was retired (the user, 2026-11-18): computer players join any game now (docs/PLAN-start-a-game-redo.md E1).

/** "top 20%" while you're in the top half of a big enough field, else "12th of 40". */
export function standing(place: number, of: number): string {
  if (of < 5) return `${ordinal(place)} of ${of}`;
  const pct = Math.max(1, Math.ceil((place / of) * 100));
  return pct <= 50 ? `top ${pct}%` : `${ordinal(place)} of ${of}`;
}

/** Whether an episode this game counts has been decided yet (before, every place is a tie at nothing). */
const scored = (g: GameView) => g.from !== null && g.through >= g.from;

const day = (iso: string | null) => (iso ? airTime(Date.parse(iso)).split(" ")[0] : null);

/** The pool card's line once you're in: your streak and standing, then the pick (a reveal first, due, or made). */
function poolLine(g: GameView): string {
  const you = g.you;
  const bits = [`Streak ${you?.week ?? 0}`];
  if (you && scored(g)) bits.push(standing(you.place, g.players));
  if (g.revealFirst) bits.push(`reveal Episode ${g.revealFirst} first`);
  else if (g.pick?.open && !g.pick.pick) bits.push(day(g.pick.airsAt) ? `pick due ${day(g.pick.airsAt)}` : "pick due");
  else if (g.pick?.pick) bits.push(`picked ${first(faceIn(g, g.pick.pick)?.name ?? "")}`);
  return bits.join(" · ");
}

function SoloCard(props: { kicker: string; title: string; line: string; go: string; art?: string | null; bots?: boolean; onClick: () => void; data: Record<string, string> }) {
  const { kicker, title, line, go, art, bots, onClick, data } = props;
  return (
    <button type="button" onClick={onClick} {...data} className="nd-press mt-2 flex w-full items-center gap-3 rounded-[4px] bg-card p-2.5 text-left first:mt-0">
      {bots ? (
        <span className="grid size-16 flex-none grid-cols-2 place-items-center rounded-[3px] bg-secondary p-2 text-muted-foreground" aria-hidden>
          <Bot className="col-span-2 size-5" />
          <Bot className="size-5" />
          <Bot className="size-5" />
        </span>
      ) : art ? (
        // eslint-disable-next-line @next/next/no-img-element -- the show's key art, any host
        <img src={art} alt="" className="size-16 flex-none rounded-[3px] object-cover" />
      ) : (
        <span className="grid size-16 flex-none place-items-center rounded-[3px] bg-secondary" aria-hidden>
          <Users className="size-6 text-muted-foreground" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="type-kicker block text-muted-foreground">{kicker}</span>
        <b className="type-caption block text-[20px] leading-tight">{title}</b>
        <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{line}</small>
      </span>
      <span className="flex h-10 flex-none items-center rounded-[3px] bg-card px-3.5 text-row font-bold outline-1 -outline-offset-1 outline-input">{go}</span>
    </button>
  );
}

export function PoolCard({ info, art, onOpen }: { info: PoolInfo; art: string | null; onOpen: () => void }) {
  return (
    <SoloCard
      kicker="Public pool"
      title={`${info.label} · Everyone`}
      line={info.game ? poolLine(info.game) : info.full ? `Full: ${info.players} playing` : "Survival Pool and predictions against everyone on the app"}
      go={info.joined ? "Open" : "Join"}
      art={art}
      onClick={onOpen}
      data={{ "data-pool": info.seasonId }}
    />
  );
}

/** Whether a season's pool is worth a card: it's open to you, or you're in it already. */
export const poolShown = (p: PoolInfo) => p.joined || !p.blocked;

// ---------- the Games tab, solo ----------

/** A show's Games tab when you're solo: the season's pool, under a line saying what it is. (The practice couch that sat beside it
 *  was retired, 2026-11-18: computer players join any game now, docs/PLAN-start-a-game-redo.md E1.) */
export function SoloGames({ show }: { show: ShowData }) {
  const seasonId = show.header?.seasonId ?? "";
  const pool = usePool(seasonId, !!show.header);
  const page = usePushedPage("pool");
  const name = (show.header?.show.name ?? "this show").replace(/^The /, "");
  const p = pool.data;
  if (!p) return <div aria-busy className="mx-4 mt-[26px] h-40 animate-pulse rounded-[4px] bg-card" />;
  if (!poolShown(p)) return null;
  return (
    <Block title="On your own" aside="No couch needed">
      <p className="mb-3 type-body text-muted-foreground" data-solo-lede>
        Play {name} against everyone on the app. Start a couch any time to play with friends instead.
      </p>
      <div>
        <PoolCard info={p} art={show.header?.show.artUrl ?? null} onOpen={page.show} />
      </div>
    </Block>
  );
}

// ---------- the pool's page ----------

/** The season's public pool, pushed over the show (`?page=pool`): join it, or your streak, your pick, your call, the board. */
export function PoolPage({ show }: { show: ShowData }) {
  const page = usePushedPage("pool");
  const seasonId = show.header?.seasonId ?? "";
  const pool = usePool(seasonId, page.open && !!show.header);
  const label = pool.data?.label ?? (show.header ? `${show.header.show.name.replace(/^The /, "")}${seasonTail(show.header)}` : "");
  return (
    <PushedPage open={page.open} onClose={page.close} title={`${label} · Everyone`}>
      <div className="pb-10" data-pool-page={pool.data?.joined ? "in" : "out"}>
        {!pool.data ? (
          <div aria-busy className="mx-4 mt-4 h-72 animate-pulse rounded-[4px] bg-card" />
        ) : pool.data.game ? (
          <PoolIn info={pool.data} game={pool.data.game} />
        ) : (
          <PoolOut show={show} info={pool.data} />
        )}
      </div>
    </PushedPage>
  );
}

function PoolOut({ show, info }: { show: ShowData; info: PoolInfo }) {
  const after = useAfterSolo();
  const [busy, setBusy] = useState(false);
  const art = show.header?.show.artUrl ?? null;
  const behind = show.seenThrough != null && show.seenThrough < show.latestAired;
  async function join() {
    setBusy(true);
    try {
      const r = await solo.join(info.seasonId);
      await after();
      toast(`You're in the ${info.label} pool${r.start > 1 ? ` from Episode ${r.start}` : ""}`);
    } catch (e) {
      toast.quiet(e instanceof Error ? e.message : "Couldn't join");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className={`dark relative overflow-hidden text-foreground ${art ? "h-[200px]" : "h-[120px]"}`}>
        {art && (
          // eslint-disable-next-line @next/next/no-img-element -- the show's key art, any host
          <img src={art} alt="" className="absolute inset-0 size-full object-cover" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,14,21,.1),rgba(11,14,21,.95))]" />
        <div className="absolute inset-x-4 bottom-4">
          <b className="type-caption block text-[44px] leading-none">Everyone</b>
          <span className="type-label mt-1 block text-muted-foreground">{info.label} public pool</span>
        </div>
      </section>
      <section className="px-4 pt-5">
        <ul className="flex flex-col gap-3">
          {[
            [Shield, "Survival Pool", "Pick one person a week who survives. No repeats until you've picked everyone still in."],
            [CircleQuestionMark, "Predictions", "One tap a week on who goes home."],
            [Users, "Just usernames", "No chat and no reactions: those stay on couches."],
          ].map(([Icon, title, line]) => {
            const I = Icon as typeof Shield;
            return (
              <li key={title as string} className="flex gap-3">
                <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
                  <I className="size-5" aria-hidden />
                </span>
                <span>
                  <b className="block text-row font-semibold">{title as string}</b>
                  <small className="block text-detail leading-snug text-muted-foreground">{line as string}</small>
                </span>
              </li>
            );
          })}
        </ul>
        {info.players > 0 && <p className="mt-4 text-detail text-muted-foreground">{info.players === 1 ? "1 person is" : `${info.players} people are`} playing.</p>}
        {behind && !info.blocked && (
          <p className="mt-3 rounded-[3px] bg-card p-3 text-detail leading-snug text-muted-foreground" data-pool-behind>
            You&apos;re on Episode {show.seenThrough}. The pool picks for the next episode to air, so its picks show who&apos;s still in.
          </p>
        )}
        {info.blocked ? (
          <p className="mt-4 text-sm text-muted-foreground">{info.blocked}.</p>
        ) : info.full ? (
          <p className="mt-4 text-sm text-muted-foreground">The pool is full for this season.</p>
        ) : (
          <Btn tone="must" wide className="mt-5" disabled={busy} onClick={join} data-pool-join>
            Join the {info.label} pool
          </Btn>
        )}
      </section>
    </>
  );
}

function PoolIn({ info, game: g }: { info: PoolInfo; game: GameView }) {
  const after = useAfterSolo();
  const openReveal = useOpenReveal();
  const [busy, setBusy] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Every Reveal asks first (the user, 2026-12-18), as Tonight's does (show/reveal-ask.tsx).
  const [asking, setAsking] = useState(false);
  const pick = g.pick;
  const call = g.call;
  const you = g.you;
  const when = pick?.airsAt ? airTime(Date.parse(pick.airsAt)) : null;
  async function save(kind: "pick" | "call", id: string) {
    if (busy) return;
    setBusy(`${kind}:${id}`);
    try {
      if (kind === "pick" && pick) await moves.pick(g.leagueId, pick.epId, g.playerId, id);
      else await solo.call(info.seasonId, call?.call === id ? null : id);
      await after();
      const name = first(faceIn(g, id)?.name ?? "");
      toast(kind === "pick" ? `${name} locked in${you?.week ? ` · streak ${you.week} on the line` : ""}` : call?.call === id ? "Call taken back" : `You called ${name} going home`);
    } catch (e) {
      toast.quiet(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <section className="flex items-center gap-4 px-4 pt-5" data-pool-hero>
        <b className="type-num text-[72px] leading-none">{you?.week ?? 0}</b>
        <div className="min-w-0">
          <span className="type-caption block text-row tracking-[0.04em]">
            Your streak{you && scored(g) ? ` · ${standing(you.place, g.players)}` : ""}
          </span>
          <p className="mt-1 text-detail leading-snug text-muted-foreground">
            {g.revealFirst
              ? "Results are in that you haven't seen: reveal them, then make this week's pick."
              : pick?.open
                ? `Pick who stays in Episode ${pick.episode}${when ? ` by ${when}` : ""}. No repeats until you've picked everyone still in.`
                : pick
                  ? `Picks for Episode ${pick.episode} closed when it started.`
                  : "Picks open with the next episode."}
          </p>
        </div>
      </section>

      {g.revealFirst ? (
        <section className="px-4 pt-5">
          <button type="button" onClick={() => setAsking(true)} data-pool-reveal className="nd-press flex min-h-[60px] w-full items-center gap-3 rounded-[4px] bg-card px-3 text-left">
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">Episode {g.revealFirst} is in</b>
              <small className="block text-detail text-muted-foreground">Reveal it to make this week&apos;s pick and call.</small>
            </span>
            <span className="text-row font-semibold text-chyron-line">Reveal</span>
          </button>
        </section>
      ) : (
        <>
          {pick && (
            <Block title="Your pick" aside={pick.open ? "Closes at airtime" : "Closed"}>
              <Tiles seasonId={info.seasonId} g={g} ids={pick.open ? pick.available : pick.pick ? [pick.pick] : []} chosen={pick.pick} busy={busy} disabled={!pick.open} onTap={(id) => save("pick", id)} data="pick" />
              {pick.open && pick.blocked.length > 0 && (
                <p className="mt-2 text-detail text-muted-foreground">
                  Not this week: {pick.blocked.map((b) => first(faceIn(g, b.id)?.name ?? "")).join(", ")} (picked already).
                </p>
              )}
            </Block>
          )}
          {call && (
            <Block title="Who goes home?" aside={call.right ? `${call.right} called right` : "One tap a week"}>
              <Tiles seasonId={info.seasonId} g={g} ids={call.open ? call.available : call.call ? [call.call] : []} chosen={call.call} busy={busy} disabled={!call.open} onTap={(id) => save("call", id)} data="call" />
            </Block>
          )}
        </>
      )}

      <Block title="The board" aside="Everyone · usernames only">
        <div data-pool-board>
          {g.table.length === 0 && <p className="border-t border-border py-3 text-sm text-muted-foreground">Nobody on the board yet.</p>}
          {g.table.map((r, i) => (
            <div key={r.playerId}>
              {i > 0 && r.place > g.table[i - 1].place + 1 && <div className="border-t border-border py-1 text-center text-muted-foreground" aria-hidden>···</div>}
              <div className={`flex min-h-14 items-center gap-2.5 border-t ${r.you ? "-mx-2 rounded-[2px] border-transparent bg-secondary px-2" : "border-border"}`} data-board-row={r.name}>
                <span className="type-num w-[34px] flex-none text-num text-muted-foreground">{r.rank}</span>
                <Avatar id={r.userId ?? r.playerId} name={r.name} size={28} />
                <span className="flex min-w-0 flex-1 items-center gap-1.5 text-row font-semibold">
                  <span className="truncate">{r.name}</span>
                  {r.you && <span className="type-caption rounded-[2px] bg-foreground px-1.5 py-0.5 text-[10px] tracking-[0.06em] text-background">You</span>}
                </span>
                {r.calls > 0 && <small className="flex-none text-detail text-muted-foreground">{r.calls} called</small>}
                <b className="type-num min-w-[34px] flex-none text-right text-num">{r.total}</b>
              </div>
            </div>
          ))}
        </div>
        <p className="pt-3 text-detail text-muted-foreground">
          {g.players === 1 ? "1 person" : `${g.players} people`} · ranked by the longest streak, then right picks.{" "}
          {scored(g) ? `Through Episode ${g.through}.` : g.from === null ? "Picks count once it starts." : `Picks count from Episode ${g.from}.`}
        </p>
      </Block>

      <section className="px-4 pt-8">
        <button type="button" onClick={() => setLeaving(true)} className="text-row font-semibold text-muted-foreground" data-pool-leave>
          Leave the pool
        </button>
      </section>
      <LeaveSheet open={leaving} onOpenChange={setLeaving} label={info.label} seasonId={info.seasonId} />
      {g.revealFirst ? (
        <RevealAsk
          open={asking}
          onOpenChange={setAsking}
          title={`Watched all of Episode ${g.revealFirst}?`}
          subtitle={info.label}
          data={{ "data-reveal-ask": g.revealFirst }}
          line={`Who went home plays next, then all your games on ${info.label}.`}
          onYes={() => {
            setAsking(false);
            openReveal(g.revealFirst!);
          }}
        />
      ) : null}
    </>
  );
}

function Tiles(props: { seasonId: string; g: GameView; ids: string[]; chosen: string | null; busy: string | null; disabled: boolean; onTap: (id: string) => void; data: "pick" | "call" }) {
  const { seasonId, g, ids, chosen, busy, disabled, onTap, data } = props;
  if (!ids.length) return <p className="text-sm text-muted-foreground">{disabled ? "None made." : "Nobody to choose."}</p>;
  return (
    <div className="grid grid-cols-4 gap-2">
      {ids.map((id) => {
        const c = faceIn(g, id);
        const on = chosen === id;
        return (
          <div key={id} className="relative min-w-0">
            <button
              type="button"
              disabled={disabled || !!busy}
              aria-pressed={on}
              onClick={() => onTap(id)}
              {...{ [`data-${data}`]: c?.name ?? id }}
              className={`w-full nd-press relative rounded-[3px] text-left disabled:opacity-100 ${on ? "outline-2 outline-offset-1 outline-foreground" : ""}`}
            >
              <Face src={c?.photo ?? null} name={c?.name} className="aspect-square w-full rounded-[3px] text-[24px]" />
              {on && (
                <span className="absolute left-1 top-1 grid size-5 place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
              )}
              <b className="type-caption mt-1 block text-body-small">
                <FitName px={14}>{first(c?.name ?? "")}</FitName>
              </b>
            </button>
            <Peek seasonId={seasonId} who={{ name: c?.name ?? "", photo: c?.photo ?? null }} called={first(c?.name ?? "")} game={g.leagueId} choose={disabled ? undefined : { label: on ? "Your pick" : `Pick ${first(c?.name ?? "")}`, off: on || !!busy, onChoose: () => onTap(id) }} />
          </div>
        );
      })}
    </div>
  );
}

/** Leave the pool: your seat goes for good (solo.ts leavePool), so it's the hold (settings rule 6, hard to undo), with nothing to
 *  restore. Settings Round 4: it was a plain button whose "go with you" could read as keeping them. */
function LeaveSheet({ open, onOpenChange, label, seasonId }: { open: boolean; onOpenChange: (o: boolean) => void; label: string; seasonId: string }) {
  const after = useAfterSolo();
  return (
    <HoldSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Leave the pool?"
      subtitle={`${label} · Everyone`}
      consequence="Your picks, calls and streak are deleted for good. You can join again from the next episode, starting over."
      cta="leave the pool"
      restore={null}
      onConfirm={async () => {
        await solo.leave(seasonId);
        await after();
        toast(`You left the ${label} pool`);
      }}
    />
  );
}
