"use client";

import { Peek } from "@/new/face/peek";
import { useState } from "react";
import { DoorOpen, LogOut, Sofa, Users } from "lucide-react";
import { airTime } from "../clock";
import { openCouchSheet } from "../couch/couch-sheets";
import { DidntLoad, PeopleTable, Said } from "../couch/people-table";
import { moves, solo, useAfterSolo, usePool, useSeasonStats, type GameView, type PoolInfo } from "../data";
import { ordinal } from "../games";
import type { ShowData } from "../screens/show-space";
import { RowBox, Rows, Under, ValueRow } from "../settings/rows";
import { FitName } from "../ui/fit-line";
import { PushedPage, usePushedPage } from "../ui/page";
import { HoldSheet } from "../ui/guards";
import { Btn, SectionHead } from "../ui/parts";
import { toast } from "../ui/toast";
import { faceIn, first } from "./moves";
import { Block, Face } from "./parts";
import { useOpenReveal } from "./reveal";
import { RevealAsk } from "./reveal-ask";
import { seasonTail } from "@/lib/game/season-name.js";
import { useSay, type Say } from "./say";

// Playing solo (docs/PLAN-new-design.md step 9 part 3; the mock's solo.js): a season's public pool ("Survivor 51 ·
// Everyone": Survival Pool and a weekly Who goes home? against everyone on the app, usernames only, no chat), on Home's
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
function poolLine(g: GameView, say: Say): string {
  const you = g.you;
  const bits = [inARow(you?.week ?? 0)];
  if (you && scored(g)) bits.push(standing(you.place, g.players));
  if (g.revealFirst) bits.push(`reveal ${say.ep(g.revealFirst)} first`);
  else if (g.pick?.open && !g.pick.pick) bits.push(day(g.pick.airsAt) ? `pick by ${day(g.pick.airsAt)}` : "pick due");
  else if (g.pick?.pick) bits.push(`${first(faceIn(g, g.pick.pick)?.name ?? "")} to stay`);
  return bits.join(", ").replace(/^./, (c) => c.toUpperCase());
}
/** "4 in a row"; none yet says so. */
const inARow = (n: number) => (n ? `${n} in a row` : "nothing in a row yet");
const poolName = (label: string) => `The ${label} pool`;
const playing = (n: number) => `${n} playing`;
const others = (n: number) => `${n} other ${n === 1 ? "person" : "people"}`;
/** Who sees what of you in a pool of people you don't know. */
const SEEN = "They see your username, nothing else.";

/** A season's pool as a card: what you do in it, how many are in, or how yours is going. */
export function PoolCard({ info, art, onOpen }: { info: PoolInfo; art: string | null; onOpen: () => void }) {
  const say = useSay();
  return (
    <button type="button" data-pool={info.seasonId} onClick={onOpen} className="nd-press mt-2 flex w-full items-center gap-3 rounded-[4px] bg-card p-2.5 text-left first:mt-0">
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element -- the show's key art, any host
        <img src={art} alt="" className="size-16 flex-none rounded-[3px] object-cover" />
      ) : (
        <span className="grid size-16 flex-none place-items-center rounded-[3px] bg-secondary" aria-hidden>
          <Users className="size-6 text-muted-foreground" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <b className="type-row block">{poolName(info.label)}</b>
        <small className="type-small mt-0.5 block text-pretty text-muted-foreground">
          {info.game ? poolLine(info.game, say) : info.full ? `Full, with ${info.players} playing` : `Pick who stays, every week${info.players ? `, against ${others(info.players)}` : ""}`}
        </small>
      </span>
      <span className="flex h-10 flex-none items-center rounded-[3px] bg-card px-3.5 text-body-small font-bold outline-1 -outline-offset-1 outline-input">{info.joined ? "Open" : "Join"}</span>
    </button>
  );
}

/** Whether a season's pool is worth a card: it's open to you, or you're in it already. */
export const poolShown = (p: PoolInfo) => p.joined || !p.blocked;

/** The other way to play it, always the better one: with people you know. */
function WithFriends() {
  return (
    <Rows data="with-friends">
      <ValueRow data="with-friends" icon={Sofa} title="Better with friends" line="Every kind of game, with only people you know" onClick={() => openCouchSheet({ kind: "switch" })} />
    </Rows>
  );
}

// ---------- the Games tab, solo ----------

/** A show's Games tab when you're solo: the season's pool, and a couch as the better way. (The practice couch that sat beside it
 *  was retired, 2026-11-18: computer players join any game now, docs/PLAN-start-a-game-redo.md E1.) */
export function SoloGames({ show }: { show: ShowData }) {
  const seasonId = show.header?.seasonId ?? "";
  const pool = usePool(seasonId, !!show.header);
  const page = usePushedPage("pool");
  const p = pool.data;
  if (!p) return <div aria-busy className="mx-4 mt-[26px] h-40 animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />;
  if (!poolShown(p)) return null;
  return (
    <Block title="On your own" aside="No couch needed">
      <div data-solo-pool>
        <PoolCard info={p} art={show.header?.show.artUrl ?? null} onOpen={page.show} />
      </div>
      <div className="mt-2.5">
        <WithFriends />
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
    <PushedPage open={page.open} onClose={page.close} title={poolName(label)}>
      <div className="pb-12" data-pool-page={pool.data?.joined ? "in" : "out"}>
        {pool.error && !pool.data ? (
          <DidntLoad again={() => pool.refetch()} />
        ) : !pool.data ? (
          <div aria-busy className="mx-4 mt-4 h-72 animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
        ) : pool.data.game ? (
          <PoolIn info={pool.data} game={pool.data.game} />
        ) : (
          <PoolOut show={show} info={pool.data} />
        )}
      </div>
    </PushedPage>
  );
}

/** Not in it: what you'd do, with the faces you'd do it with (as far as you've watched), how it stands, and Join. */
function PoolOut({ show, info }: { show: ShowData; info: PoolInfo }) {
  const say = useSay();
  const after = useAfterSolo();
  const stats = useSeasonStats(info.seasonId, null).data;
  const cast = (stats?.cast ?? []).filter((c) => c.out == null);
  const seen = show.seenThrough;
  const behind = seen != null && seen < show.latestAired;
  const next = show.latestAired + 1;
  // Tap somebody and you join with them picked. Not when you're behind: whether they can be picked would say if they're still in.
  const [who, setWho] = useState<string | null>(null);
  const join = async () => {
    const r = await solo.join(info.seasonId);
    let picked = false;
    if (who) {
      const g = (await solo.read(info.seasonId).catch(() => null))?.game;
      const id = g?.cast.find((c) => c.name === who)?.id;
      if (g?.pick?.open && id && g.pick.available.includes(id)) picked = await moves.pick(g.leagueId, g.pick.epId, g.playerId, id).then(() => true, () => false);
    }
    await after();
    toast(`You're in the ${info.label} pool${picked ? `, with ${first(who!)} to stay` : r.start > 1 ? ` from ${say.ep(r.start)}` : ""}`);
  };
  const can = !behind && !info.blocked && !info.full;
  const top = info.look?.top ?? [];
  const started = (info.look?.through ?? 0) > 0 && top.some((r) => r.total > 0);
  const left = (show.header?.episodeCount ?? 0) - (info.look?.through ?? 0);
  return (
    <>
      <Said line={`${info.players && can ? `You and ${info.players} ${info.players === 1 ? "other" : "others"} on the app pick one person` : "One person"} ${show.words.episode === "Episode" ? "an episode" : `each ${show.words.episode.toLowerCase()}`}, nobody twice till you’ve picked them all. Wrong, and your streak starts again.`}>Pick who stays</Said>
      {cast.length > 0 && can && <h3 className="type-body px-4 pb-2.5 font-semibold">{`Who stays in ${show.words.episode} ${next}?`}</h3>}
      {cast.length > 0 && (
        <div data-pool-faces={cast.length} className="grid grid-cols-7 gap-1.5 px-4">
          {cast.slice(0, 14).map((c) => {
            const on = who === c.name;
            const Tag = can ? "button" : "span";
            return (
              <Tag key={c.name} data-pool-face={c.name} {...(can ? { type: "button" as const, "aria-pressed": on, onClick: () => setWho(on ? null : c.name) } : {})} className={`block min-w-0 rounded-[3px] text-left ${can ? "nd-press" : ""} ${on ? "outline-2 outline-offset-2 outline-foreground" : ""}`}>
                <Face src={c.photo} name={c.first} className={`aspect-square w-full rounded-[3px] transition-opacity ${who && !on ? "opacity-60" : ""}`} />
                <b className="mt-1 block text-badge font-semibold leading-tight">
                  <FitName px={12}>{c.first}</FitName>
                </b>
              </Tag>
            );
          })}
        </div>
      )}
      {/* Asked over them, the faces say the rest; else what they are. */}
      {cast.length > 0 && (!can || cast.length > 14) && <p className="type-small px-4 pt-2 text-muted-foreground">{[!can && (seen ? `Still in after ${say.ep(seen)}` : `${cast.length} to choose from`), cast.length > 14 && `${can ? "And" : "and"} ${cast.length - 14} more`].filter(Boolean).join(", ")}</p>}
      <div className="mt-5">
        {started ? (
          <PeopleTable data="pool-look" head="Longest streak" first={3} all={info.players > top.length ? `The top ${top.length}` : undefined} rows={top.map((r) => ({ id: r.userId ?? r.name, name: r.name, place: r.place, n: r.total }))} />
        ) : (
          <p data-pool-new className="px-4 type-body text-muted-foreground">
            {info.players ? `${playing(info.players)}, and nobody’s ahead yet.` : "Nobody’s in it yet. You’d be the first."}
          </p>
        )}
        {/* Where you'd come in, joining now, and what they'd see of you. */}
        {started && <p className="type-small px-4 pt-2 text-muted-foreground">{`After ${show.words.episode} ${info.look!.through}${left > 0 ? `, with ${left} to go` : ""}. ${can ? `Join now and you’re ${top[0].total} behind. ` : ""}${SEEN}`}</p>}
      </div>
      <div className="px-4 pt-5">
        {behind && !info.blocked && (
          <p className="type-small mb-3 text-foreground" data-pool-behind>
            You’re on {say.ep(seen)}. Picking for {say.ep(next)} shows who’s still in.
          </p>
        )}
        {info.blocked ? (
          <p className="type-body text-muted-foreground">{info.blocked}.</p>
        ) : info.full ? (
          <p className="type-body text-muted-foreground">It’s full for this season.</p>
        ) : (
          <Btn tone="must" wide action={join} data-pool-join>
            {who ? `Join with ${first(who)}` : "Join"}
          </Btn>
        )}
        <div className="mt-6">
          <WithFriends />
        </div>
      </div>
    </>
  );
}

function PoolIn({ info, game: g }: { info: PoolInfo; game: GameView }) {
  const say = useSay();
  const after = useAfterSolo();
  const openReveal = useOpenReveal();
  const [busy, setBusy] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Every Reveal asks first (the user, 2026-12-18), as Tonight's does (show/reveal-ask.tsx).
  const [asking, setAsking] = useState(false);
  const pick = g.pick;
  const call = g.call;
  const you = g.you;
  // Who goes home? opens by itself once your pick is in and it's the thing left; tapped, it's as you left it.
  const [calling, setCalling] = useState<boolean | null>(null);
  const callOpen = calling ?? (!!pick?.pick && !!call?.open && !call.call);
  const when = pick?.airsAt ? airTime(Date.parse(pick.airsAt)) : null;
  async function save(kind: "pick" | "call", id: string) {
    if (busy) return;
    setBusy(`${kind}:${id}`);
    try {
      if (kind === "pick" && pick) await moves.pick(g.leagueId, pick.epId, g.playerId, id);
      else await solo.call(info.seasonId, call?.call === id ? null : id);
      if (kind === "call") setCalling(true);
      await after();
      const name = first(faceIn(g, id)?.name ?? "");
      toast(kind === "pick" ? `${name} to stay${you?.week ? `, for ${you.week + 1} in a row` : ""}` : call?.call === id ? "Call taken back" : `You called ${name} going home`);
    } catch (e) {
      toast.quiet(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(null);
    }
  }
  const face = (id: string | null) => first(faceIn(g, id ?? "")?.name ?? "");
  const streak = you?.week ?? 0;
  const place = you && scored(g) ? `${standing(you.place, g.players).replace(/^t/, "T")}. ` : "";
  const mine = pick?.pick ? face(pick.pick) : null;
  // What there is to do, then what's riding on it; with nothing to do, how you stand.
  const head = g.revealFirst ? `${say.Ep(g.revealFirst)} is in` : pick?.open ? (mine ? `${mine} to stay` : "Pick who stays") : streak ? `${streak} in a row` : "Picks are in";
  const line = g.revealFirst
    ? "Reveal it, then pick who stays next."
    : pick?.open
      ? `${say.Ep(pick.episode)}${mine ? `, yours to change${when ? ` till ${when}` : ""}` : when ? `, by ${when}` : ""}. ${streak ? `Right makes ${streak + 1} in a row.` : place}`
      : `${place}${pick ? `${say.Ep(pick.episode)} has started.` : "The next pick opens with the next episode."}`;
  return (
    <>
      <div data-pool-hero>
        <Said line={line.trim()}>{head}</Said>
      </div>

      {g.revealFirst ? (
        <div className="px-4">
          <Btn tone="must" wide onClick={() => setAsking(true)} data-pool-reveal>
            Reveal {say.ep(g.revealFirst)}
          </Btn>
        </div>
      ) : (
        <>
          {pick && (
            <section className="px-4">
              <SectionHead flush title="Your pick" aside={pick.open ? null : "Closed"} />
              <Tiles seasonId={info.seasonId} g={g} ids={pick.open ? pick.available : pick.pick ? [pick.pick] : []} chosen={pick.pick} busy={busy} disabled={!pick.open} onTap={(id) => save("pick", id)} data="pick" />
              {pick.open && pick.blocked.length > 0 && <p className="type-small mt-2.5 text-muted-foreground">You’ve had {pick.blocked.map((b) => face(b.id)).join(", ")}.</p>}
            </section>
          )}
          {call && (
            <div className="px-4 pt-5">
              <Rows data="call">
                <RowBox data-pool-call={callOpen ? "open" : "shut"}>
                  <ValueRow icon={DoorOpen} title="And who goes home?" line={call.right ? `${call.right} right so far` : undefined} value={call.call ? face(call.call) : call.open ? "Not yet" : "None"} unfolds={callOpen} onClick={() => setCalling(!callOpen)} />
                  {callOpen && (
                    <Under>
                      <Tiles seasonId={info.seasonId} g={g} ids={call.open ? call.available : call.call ? [call.call] : []} chosen={call.call} busy={busy} disabled={!call.open} onTap={(id) => save("call", id)} data="call" />
                    </Under>
                  )}
                </RowBox>
              </Rows>
            </div>
          )}
        </>
      )}

      <section className="pt-8" data-pool-board={g.players}>
        <SectionHead title="Everybody" aside={playing(g.players)} />
        {g.table.length === 0 ? (
          <p className="type-small px-4 text-muted-foreground">Nobody’s on it yet.</p>
        ) : (
          <PeopleTable
            data="pool"
            head="Longest streak"
            all={g.players > g.table.length ? `The top ${Math.min(10, g.table.length)}` : undefined}
            rows={g.table.map((r, i) => ({
              id: r.userId ?? r.playerId,
              name: r.name,
              place: r.place,
              you: r.you,
              n: r.total,
              // The table's is the longest anybody's had; yours now is what your next pick is for.
              sub: [r.you ? (streak ? `${streak} now` : "none now") : null, r.calls > 0 ? `${r.calls} going home called` : null].filter(Boolean).join(", ") || null,
              // The top ten and you are sent (game-view.ts poolTop): people between them are left out.
              apart: i === 10 && r.place > 11,
            }))}
          />
        )}
        <p className="type-small px-4 pt-2.5 text-muted-foreground">
          {scored(g) ? `Through ${say.ep(g.through)}.` : g.from === null ? "Picks count once it starts." : `Picks count from ${say.ep(g.from)}.`} {SEEN}
        </p>
      </section>

      <section className="flex flex-col gap-3.5 px-4 pt-7">
        <WithFriends />
        <Rows data="leave-pool">
          <div data-pool-leave>
            <ValueRow leave icon={LogOut} title="Leave the pool" onClick={() => setLeaving(true)} />
          </div>
        </Rows>
      </section>
      <LeaveSheet open={leaving} onOpenChange={setLeaving} label={info.label} seasonId={info.seasonId} />
      {g.revealFirst ? (
        <RevealAsk
          open={asking}
          onOpenChange={setAsking}
          title={`Watched all of ${say.ep(g.revealFirst)}?`}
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
  if (!ids.length) return <p className="type-small text-muted-foreground">{disabled ? "None made." : "Nobody to choose."}</p>;
  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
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
              className={`nd-press relative w-full rounded-[3px] text-left disabled:opacity-100 ${on ? "outline-2 outline-offset-2 outline-foreground" : ""}`}
            >
              <Face src={c?.photo ?? null} name={c?.name} className={`aspect-square w-full rounded-[3px] text-[24px] ${chosen && !on ? "opacity-60" : ""}`} />
              <b className="mt-1 block text-body-small font-semibold">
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
      subtitle={poolName(label)}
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
