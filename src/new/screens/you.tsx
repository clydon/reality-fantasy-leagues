"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import type { WayIn } from "@/lib/server/way-in";
import { couches as couchApi, setCouch, useAfterCouch, useCouchInvite, type CouchInvite, type JoinGame } from "../data";
import { FaceStack } from "../couch/couch-sheets";
import { JoinGameRow, JoinGameSheet, joinLine } from "../couch/join-game";
import { gameColour, ownName } from "../games";
import { colourOf } from "@/lib/people";
import { faceSeed } from "@/lib/faces";
import { faceUri } from "../ui/face-art";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { PageHeader, Wordmark } from "../ui/bars";
import { Btn, BtnLink, EmptyState, SectionHead } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { GameInvite, GameInviteLoading, invitedGame } from "../welcome/game-invite";
import { InviteWayIn } from "../welcome/invite";
import { seasonTail } from "@/lib/game/season-name.js";

// Joining a couch (/join/[code]): real signed in (step 9 part 1) and for someone new (part 2: welcome/invite.tsx makes the
// account). First run is welcome/first-run.tsx; Settings is settings/settings.tsx (step 15).

/** Who's on it, for somebody not signed in: the invite's own faces, since there's no home of theirs to read them from. */
const Faces = ({ people }: { people: CouchInvite["couch"]["faces"] }) => (
  <span className="flex flex-none" aria-hidden>
    {people.slice(0, 3).map((m, i) => {
      const seed = m.face ? faceSeed(m.userId, m.face) : null;
      return (
        <span key={m.userId} data-face-of={m.userId} className={`type-num grid size-[34px] place-items-center overflow-hidden rounded-[3px] text-[16px] text-[#121018] shadow-[0_0_0_2px_var(--card)] ${i ? "-ml-1.5" : ""}`} style={{ background: colourOf(m.userId, m.colour) }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched */}
          {seed ? <img src={faceUri(seed)} alt="" className="size-full" /> : m.name.slice(0, 1).toUpperCase()}
        </span>
      );
    })}
  </span>
);

/**
 * An invite (/join/[code]; the mock's round2.js joinRoute): the couch first (whose code, who's on it), then joining it,
 * then its games, each saying who may join (Join, Ask to join, Locked). Someone new (signed out, back from making an
 * account with ?welcome=1, or not let in yet) joins through welcome/invite.tsx: an account, where you are, the couch.
 */
export function JoinScreen({ code, way, welcome, game = null }: { code: string; way: WayIn; welcome: boolean; /** A game's own link: it leads (welcome/game-invite.tsx), while the couch still has it. */ game?: string | null }) {
  const q = useCouchInvite(code.toUpperCase());
  const after = useAfterCouch();
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState<JoinGame | null>(null);
  const inv = q.data;
  if (q.error) {
    return (
      <div className="pb-16">
        <PageHeader title="Join a couch" back={{ label: "Home", parent: way.me ? paths.home : paths.welcome }} />
        <EmptyState
          icon={KeyRound}
          title="No couch with that code"
          line={`Check ${code.toUpperCase()} with whoever sent it.`}
          action={<BtnLink href={way.me ? paths.home : paths.welcome}>{way.me ? "Home" : "Game Your Show"}</BtnLink>}
        />
      </div>
    );
  }
  const lead = inv?.seasons[0];
  // Left with just their games since this link was sent (docs/PLAN-ways-in.md): it's a way to those, the one it names first, and to nothing else.
  const invited = invitedGame(inv, game) ?? (inv?.theirs && lead?.games[0] ? { g: lead.games[0], season: lead } : null);
  // Its own place held while it's read, never the couch's page first and the game's after.
  if (game && !inv && !q.error) return <GameInviteLoading home={way.me ? paths.home : paths.welcome} />;
  if (inv && invited) return <GameInvite code={code.toUpperCase()} inv={inv} g={invited.g} season={invited.season} way={way} welcome={welcome} />;
  // Someone new: signed out, back from making an account, or not let in yet (early access).
  const newcomer = !way.me || welcome || !way.me.approved;
  return (
    <div className="pb-16" data-join-page={inv?.couch.name ?? ""}>
      {/* Over the couch's show's art. */}
      <section className="dark relative isolate overflow-hidden px-4 pb-6 pt-[calc(14px+env(safe-area-inset-top,0px))] text-foreground">
        {lead && (
          <>
            <ShowArt seasonId={lead.seasonId} artUrl={lead.artUrl} name={lead.name} className="absolute inset-0 -z-[2] size-full" />
            <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(11,14,21,.35),rgba(11,14,21,.82)_55%,var(--background))]" />
          </>
        )}
        <NavLink href={way.me ? paths.home : paths.welcome} aria-label="Home" className="inline-block">
          <Wordmark />
        </NavLink>
        <span className="type-caption mt-[88px] block w-fit bg-chyron py-1 pl-[7px] pr-3.5 text-detail tracking-[0.06em] text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
          {inv?.onIt ? inv.couch.name : <>Invite · {code.toUpperCase()}</>}
        </span>
        <h1 className="type-caption mt-2 min-h-[46px] text-[48px] leading-[.95]">{inv ? (game ? "That game is over" : inv.onIt ? "You’re on the couch" : inv.from ? `${inv.from} saved you a seat` : "Pull up a seat") : ""}</h1>
        {inv && (
          <div className="mt-3 flex items-center gap-2.5 text-row font-semibold">
            {way.me && inv.signedIn ? <FaceStack people={inv.couch.faces} size={34} /> : <Faces people={inv.couch.faces} />}
            {inv.onIt ? `${inv.couch.size} of you` : `${inv.couch.name} · ${inv.couch.size} on the couch`}
          </div>
        )}
      </section>
      {!inv ? (
        <div aria-busy className="mx-4 h-60 animate-pulse rounded-[4px] bg-card" />
      ) : (
        <>
          {/* Clear of the header. */}
          <section className="px-4 pt-4">
            {inv.onIt ? (
              <div data-on-couch>
                {lead ? (
                  <Btn tone="must" wide className="h-14 text-body" data-go-show onClick={() => nav.push(paths.show(lead.seasonId))}>
                    Go to {lead.name.replace(/^The /, "")}
                    {seasonTail(lead)}
                  </Btn>
                ) : (
                  <BtnLink tone="must" wide href={paths.home} className="h-14 text-body">
                    Go to {inv.couch.name}
                  </BtnLink>
                )}
              </div>
            ) : newcomer ? (
              <InviteWayIn code={code} inv={inv} way={way} welcome={welcome} />
            ) : inv.signedIn ? (
              <>
                <p className="type-body text-muted-foreground">See what everyone&rsquo;s watching, talk about it with nothing spoiled, and play along.</p>
                <Btn
                  tone="must"
                  wide
                  className="mt-3"
                  data-join-couch
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const r = await couchApi.join(code);
                      setCouch(r.couchId);
                      await after();
                      toast(`You joined ${r.name}`);
                    } catch (e) {
                      toast.quiet((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? "Joining…" : `Join ${inv.couch.name}`}
                </Btn>
              </>
            ) : null}
          </section>
          {inv.seasons.map((s) => {
            // Who may join, once for all of them where it's the same.
            const lines = new Set(s.games.map((g) => joinLine(inv.onIt ? g : { ...g, you: null })));
            const one = s.games.length > 1 && lines.size === 1 ? [...lines][0] : null;
            return (
            <section key={s.seasonId} className="mt-7 px-4" data-join-season={s.seasonId}>
              <SectionHead title={`${s.name.replace(/^The /, "")}${seasonTail(s)} games`} aside={s.next && !s.games.some((g) => g.sport) ? `Episode ${s.next} is next` : undefined} flush />
              {one && <p className="mb-1 type-small text-muted-foreground">{one}</p>}
              {inv.onIt ? (
                s.games.map((g) => <JoinGameRow key={g.leagueId} couchId={inv.couch.id} g={g} said={!!one} onJoin={setJoining} />)
              ) : (
                <ul>
                  {s.games.map((g) => (
                    <li key={g.leagueId} className="border-t border-border py-3 first:border-t-0" data-join-game={g.gameName}>
                      <div className="flex items-center gap-2.5">
                        <i className="size-3 flex-none rounded-full" style={{ background: gameColour(g.gameName) }} aria-hidden />
                        <b className="type-caption flex-1 text-[20px]">{ownName(g)}</b>
                        {g.players > 0 && <span className="type-small text-muted-foreground">{g.players} playing</span>}
                      </div>
                      {g.does && <p className="mt-1.5 type-sub">{g.does}</p>}
                      {!one && <p className="mt-1 type-small text-muted-foreground">{joinLine({ ...g, you: null })}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            );
          })}
          {inv.onIt && <JoinGameSheet couchId={inv.couch.id} game={joining} onOpenChange={(o) => !o && setJoining(null)} />}
        </>
      )}
    </div>
  );
}
