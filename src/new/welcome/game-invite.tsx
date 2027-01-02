"use client";

import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { colourOf, initialOf } from "@/lib/people";
import type { WayIn } from "@/lib/server/way-in";
import { JoinGameSheet, JoinStart } from "../couch/join-game";
import { couches as couchApi, setCouch, useAfterCouch, useHome, type CouchInvite, type Door, type JoinGame } from "../data";
import { ownName, verbLine } from "../games";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { Avatar, Wordmark } from "../ui/bars";
import { Btn, BtnLink } from "../ui/parts";
import { BookDoor } from "../show/story/book-tag";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { BallotDoor, ComeByName } from "./ballot-door";
import { InviteWayIn } from "./invite";
import { Faces } from "./invite-faces";
import { seasonTail } from "@/lib/game/season-name.js";
import { when } from "@/lib/hub/words";
import { startWord } from "@/lib/sports/make-game";
import { leagueName } from "@/lib/sports/matchup";
import { closesAt, oneAsked, picksAsked, sportsGameName } from "@/lib/sports/play-name";

// A game's link (docs/design-round/first-card-shape.md, "Send it"): the game first, whoever sent it, one button. The button takes someone new through an
// account and where they are in this one show (welcome/invite.tsx, the couch's own way in), then into the game. Two links open it (docs/PLAN-ways-in.md):
//   /join/T4KW9P            the game's own (`inv.just`), the usual one: a seat in the game and no place on its couch, which nothing here says there is. What
//                           there is to pick or choose first is asked here, since the game's own page isn't theirs to open till they're in it.
//   /join/QKR8ET?game=<id>  the couch's code with the game on it: onto the couch, and into the game where it lets anyone in with nothing to pick; else the
//                           game's page says the next thing.
// What neither does: name anybody who's still in the show (a face there is a spoiler for someone behind), or change who the game lets join.

type Season = CouchInvite["seasons"][number];

/** The invite's game, while it can still be joined or opened; null: the couch's own invite stands. */
export function invitedGame(inv: CouchInvite | undefined, leagueId: string | null): { g: JoinGame; season: Season } | null {
  if (!inv || !leagueId) return null;
  for (const season of inv.seasons) {
    const g = season.games.find((x) => x.leagueId === leagueId);
    if (g) return { g, season };
  }
  return null;
}

/** Whether somebody has something to choose before they're in: a team, or where to start. */
const chooses = (g: JoinGame) => g.teamSize > 0 || (g.underway && !g.ownPace);
/** Into the game: at once where they may join and there's nothing to choose first; else it's asked next (a team, where to start, a yes from whoever
 *  runs it). */
export async function intoGame(door: Door, g: JoinGame): Promise<{ joined: boolean; asked: boolean }> {
  if (g.you?.playing) return { joined: false, asked: false };
  if (g.mode === "ask" && !g.you?.letIn) {
    await couchApi.ask(door, g.leagueId);
    return { joined: false, asked: true };
  }
  if ((g.mode !== "open" && !g.you?.letIn) || chooses(g)) return { joined: false, asked: false };
  await couchApi.joinGame(door, g.leagueId, { start: null, team: [] });
  return { joined: true, asked: false };
}

/** A game's link while it's read: the page's own shape, wordless. */
export function GameInviteLoading({ home }: { home: string }) {
  return (
    <div aria-busy className="min-h-dvh" data-game-invite="loading">
      <div className="flex min-h-[56dvh] flex-col px-4 pb-5 pt-[calc(14px+env(safe-area-inset-top,0px))]">
        <NavLink href={home} aria-label="Home" className="inline-block self-start">
          <Wordmark />
        </NavLink>
        <span className="mt-auto h-5 w-44 animate-pulse rounded-[2px] bg-card" />
        <span className="mt-2.5 h-11 w-64 animate-pulse rounded-[2px] bg-card" />
        <span className="mt-2.5 h-5 w-28 animate-pulse rounded-[2px] bg-card" />
      </div>
      <div className="px-4 pt-2">
        <span className="block h-7 w-72 animate-pulse rounded-[2px] bg-card" />
        <span className="mt-[70px] block h-[52px] animate-pulse rounded-[3px] bg-card" />
      </div>
    </div>
  );
}

/** Signed in: whether they've said where they are in this show already (then nothing's asked). */
function KnowsTheShow({ seasonId, yes, no }: { seasonId: string; yes: ReactNode; no: ReactNode }) {
  const { data: home, isError } = useHome();
  if (!home && !isError) return <div aria-busy className="h-[52px] animate-pulse rounded-[3px] bg-secondary" />;
  return typeof home?.shows.find((s) => s.seasonId === seasonId)?.seenThrough === "number" ? yes : no;
}

export function GameInvite({ code, inv, g, season, way, welcome }: { code: string; inv: CouchInvite; g: JoinGame; season: Season; way: WayIn; welcome: boolean }) {
  const nav = useNav();
  const after = useAfterCouch();
  // A sport's game by the one name it has everywhere ("Week 16 picks"), and a week's picks by what they're on and what there is to do.
  const one = g.sport ? oneAsked({ ...g, on: g.on ?? null }) : null;
  const name = one?.name ?? (g.sport ? sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null, event: g.event ?? null }) : ownName(g));
  const picks = g.sport ? picksAsked({ ...g, on: g.on ?? null }) : null;
  // A game on one real game is closed as that starts: a link opened after it says so, before anybody's made an account to play it.
  const [now] = useState(() => Date.now());
  const at = closesAt(g);
  const late = at !== null && at <= now;
  const show = at !== null ? [leagueName(season.sportsLeague ?? ""), late ? (g.ended || g.played ? null : "on now") : when(at, now)].filter(Boolean).join(", ") : (picks?.of ?? `${season.name.replace(/^The /, "")}${seasonTail(season)}`);
  const runner = g.runners[0] ?? "whoever runs it";
  const playing = !!g.you?.playing;
  // (A couch's invite leaves out a game that's over; the game's own link is still in somebody's messages.)
  const over = !playing && (g.ended || !!g.played);
  const closed = over || (g.mode === "locked" && !playing);
  // Someone new, or on this show for the first time: where they are comes first, so nothing on it spoils them.
  const newcomer = !way.me || welcome || !way.me.approved;
  const open = () => nav.push(paths.gamePage(season.seasonId, g.leagueId));
  /** Something to choose first, asked on a sheet over this page; and whether they've asked to be let in, while they're on it. */
  const [choosing, setChoosing] = useState(false);
  const [asked, setAsked] = useState(false);
  /** In by the game's own link: nothing's a couch's, and the game opens once they're one of its players. */
  const comeIn = async () => {
    const r = await intoGame({ code }, g);
    if (!r.joined && !r.asked && !playing) {
      // (Somebody early access hasn't let in yet hears that here, not from a sheet that never fills.)
      await couchApi.mayJoin(code);
      return setChoosing(true);
    }
    await after();
    if (r.asked) return setAsked(true);
    if (r.joined) toast(one ? "You’re in" : `You're in ${name}`);
    open();
  };
  const enter = async (couchId: string) => {
    if (inv.just) return comeIn();
    const r = await intoGame(couchId, g);
    await after();
    toast(r.joined ? `You're in ${name}` : r.asked ? `Asked ${runner} to let you in` : `Welcome to ${inv.couch.name}`);
    open();
  };
  const play = async () => {
    if (playing) return open();
    if (inv.just) return comeIn();
    if (!inv.onIt) setCouch((await couchApi.join(code)).couchId);
    await enter(inv.couch.id);
  };
  // An award show's ballot: nobody picks once it's started, at the one pace it's played live. (Dealt films, whoever comes late is given theirs.)
  const shut = !!g.ballot?.begun && !g.ballot.films && !g.ownPace, picking = !!g.ballot && !g.ballot.films;
  const label = playing ? (picking ? "Your ballot" : "Open it") : late || shut ? "See how it’s going" : g.mode === "ask" && !g.you?.letIn ? `Ask ${runner} to let you in` : picking ? "Start picking" : g.ballot ? "I\u2019m in" : "Play it";
  const wayInto = <InviteWayIn code={code} inv={{ ...inv, seasons: [season] }} way={way} welcome={welcome} game={{ leagueId: g.leagueId, name, label, from: g.ownPace && !g.sport ? g.start : null, open: enter }} />;
  const playNow = (
    <Btn tone="must" wide data-invite-play action={play} busyLabel="Getting you in…">
      {label}
    </Btn>
  );
  // At your own pace it's played from the episode it was made on: said before anyone says where they are.
  const from = g.ownPace && !g.sport && typeof g.start === "number" && g.start > 1 ? g.start : null;
  // What you'd do in it, in a line. A sport's has no episodes: a week's picks are who wins each game, and any other says it as its rules do.
  const doing = !g.sport ? verbLine(g.gameType) : late ? `${one ? "Picks" : "It"} closed at ${startWord(season.sportsLeague)}` : ((one ?? picks)?.line ?? (g.many && g.gameType === "questions" ? "Pick who wins each game" : (g.does ?? null)));
  const faces = g.faces.slice(0, 5);
  const names = g.faces.map((f) => f.name);
  const who = !names.length ? null : names.length === 1 ? `${names[0]} is playing` : names.length === 2 ? `${names[0]} and ${names[1]} are playing` : names.length === 3 ? `${names[0]}, ${names[1]} and ${names[2]} are playing` : `${names[0]}, ${names[1]} and ${names.length - 2} more are playing`;
  // By a game's own link, somebody with no account needs only a name for a ballot: it's a party, and there are picks to make.
  const byName = !!g.ballot && !!inv.just && !way.me && g.mode === "open";
  const act = closed && inv.just ? (
        <>
          <p data-invite-closed className="text-body text-muted-foreground">
            {over ? "This one’s over." : "Nobody new can join this one now."}{inv.onIt || !inv.from ? "" : ` Ask ${inv.from} about the next one.`}
          </p>
          <BtnLink wide className="mt-3" href={inv.onIt ? paths.gamePage(season.seasonId, g.leagueId) : way.me ? paths.home : paths.welcome}>
            {inv.onIt ? "See how it’s going" : way.me ? "Home" : "Game Your Show"}
          </BtnLink>
        </>
      ) : asked ? (
        <p data-invite-asked className="flex min-h-[52px] items-center gap-3 rounded-[3px] bg-secondary px-4 py-2 text-row font-bold">
          <Check className="size-4 flex-none text-good" strokeWidth={3} aria-hidden />
          <span>
            Asked {runner}
            <span className="block text-detail font-normal text-muted-foreground">We’ll tell you when you’re let in, and this link opens the game.</span>
          </span>
        </p>
      ) : closed ? (
        <>
          <p data-invite-closed className="text-body text-muted-foreground">Nobody new can join this one now. {inv.onIt ? "" : `${inv.couch.name} is still open to you.`}</p>
          <BtnLink tone="must" wide className="mt-3" href={inv.onIt ? paths.gamePage(season.seasonId, g.leagueId) : paths.join(code)}>
            {inv.onIt ? "See how it's going" : `Join ${inv.couch.name}`}
          </BtnLink>
        </>
      ) : newcomer ? (
        byName ? <ComeByName code={code} label={label} signIn={paths.signin(paths.join(code))} go={paths.gamePage(season.seasonId, g.leagueId)} /> : wayInto
      ) : inv.just && !playing && g.mode === "ask" && !g.you?.letIn ? (
        <JoinStart door={{ code }} game={g} noPlaying />
      ) : inv.onIt || g.sport || playing ? (
        playNow
      ) : (
        <KnowsTheShow seasonId={season.seasonId} yes={playNow} no={wayInto} />
      );
  if (g.ballot)
    return (
      <BallotDoor id={g.leagueId} ballot={g.ballot} from={inv.from} host={g.faces.find((f) => f.name === inv.from) ?? null} show={season.name} who={who} faces={faces} home={way.me ? paths.home : paths.welcome} note={playing || closed || asked ? null : g.ballot.films ? (g.ballot.begun ? "Whatever’s still to be given out counts for you." : null) : shut ? "Picks closed when the show started." : g.ownPace ? "You can change a pick till you’ve seen who won it." : "You can change your picks till it starts."}>
        {act}
      </BallotDoor>
    );
  return (
    <div className="min-h-dvh pb-16" data-game-invite={g.leagueId}>
      <section className="dark relative isolate flex min-h-[56dvh] flex-col overflow-hidden px-4 pb-5 pt-[calc(14px+env(safe-area-inset-top,0px))] text-foreground">
        <ShowArt seasonId={season.seasonId} artUrl={season.artUrl} name={season.name} bare className="absolute inset-x-0 top-14 -z-[2] h-[calc(100%-56px)] w-full" />
        <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,var(--background)_60px,rgba(11,14,21,.25)_38%,rgba(11,14,21,.86)_78%,var(--background))]" />
        <NavLink href={way.me ? paths.home : paths.welcome} aria-label="Home" className="inline-block self-start">
          <Wordmark />
        </NavLink>
        <div className="mt-auto pt-24">
          <p className="text-body font-semibold">{inv.from ? `${inv.from} wants you in this one` : "You're invited to this one"}</p>
          <h1 className="type-caption mt-1.5 text-balance text-headline italic leading-[.9]">{name}</h1>
          <p className="mt-2 text-body text-foreground/85">{show}</p>
        </div>
      </section>
      <section className="px-4 pt-2">
        {doing && <p className="text-num font-extrabold leading-tight tracking-[-0.01em]">{doing}.</p>}
        {g.book && <BookDoor className="mt-3" />}
        {who && (
          <p data-invite-playing className="mt-3 flex items-center gap-2.5 text-body-small text-muted-foreground">
            {inv.just ? <Faces people={faces} size={30} apart /> : (
            <span className="flex gap-1">
              {faces.map((f) =>
                way.me ? (
                  <Avatar key={f.userId} id={f.userId} name={f.name} size={30} />
                ) : (
                  // Signed out, whose picture is whose isn't ours to say: their colour and initial.
                  <b key={f.userId} aria-hidden className="type-num grid size-[30px] place-items-center rounded-[3px] text-body text-[#0b0e15]" style={{ background: colourOf(f.userId) }}>
                    {initialOf(f.name)}
                  </b>
                )
              )}
            </span>
            )}
            {who}
          </p>
        )}
        <div className="mt-5">
          {act}
          {!playing && !closed && !asked && (
            <p className="mt-3 text-center text-body-small leading-snug text-muted-foreground">
              {/* (A sport's live: there's no episode of it to be on.) */}
              {[from && `It starts with Episode ${from}.`, !season.sportsLeague && !g.book && "Nothing past the episode you\u2019re on ever shows.", !inv.onIt && !inv.just && `You\u2019ll join ${inv.couch.name}, the group playing it.`].filter(Boolean).join(" ")}
            </p>
          )}
        </div>
      </section>
      {inv.just && <JoinGameSheet door={{ code }} game={choosing ? g : null} onOpenChange={setChoosing} />}
    </div>
  );
}
