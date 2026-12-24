"use client";

import { SendGame } from "../couch/ready/send-it";
import { Choice, Choices } from "./choice";
import { Rows, ValueRow, FactRow } from "../settings/rows";
import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { UserMinus } from "lucide-react";
import { backstage, gameAdmin, moves, useMembers, type GameSettings, type LeagueRole, type Member, type WaiverAdminGame } from "../data";
import { Face } from "../show/parts";
import { Btn } from "../ui/parts";
import { FitName } from "../ui/fit-line";
import { ComputerPlayers } from "../backstage/computer-players";
import { ClaimFor } from "../backstage/waivers";
import { airTime } from "../clock";
import { called } from "@/lib/game/cast-name.js";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { manageApi, type OutOfGame } from "../settings/api";
import { Avatar } from "../ui/bars";
import { HoldSheet } from "../ui/guards";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";

// Settings Round 3a (docs/design-round/settings-r3-spec.md, "Who's playing"; -first-view.md, view 5): one game's people on its
// Manage this game, a row each with their role, and a sheet that shows only what's yours to change: a Commissioner sets their
// role in this game (C35: roles are per game now) and takes them out of this game alone (A14, held, restorable for 30 days);
// a Helper sees who's in. Computer players are this game's (C36). Invite and Leave aren't here: they're the couch's and the
// game's ⋯'s. While a waiver window is open, someone with no picks in gets Pick for them on their sheet, for a Helper too (the
// check's finding 6): a Helper's row is a door only then, since otherwise her sheet would hold nothing of hers.

export const ROLE_WORDS: Record<LeagueRole, string> = { commissioner: "Commissioner", admin: "Helper", member: "Player" };
/** The same on somebody's row, as what they do; the name of it is on their sheet, where it's given and taken. */
const DOES: Record<LeagueRole, string | null> = { commissioner: "Runs it", admin: "Helps run it", member: null };
const ROLES: [LeagueRole, string][] = [
  ["commissioner", "Runs it: how it plays, and who does what"],
  ["admin", "Lets people in, and helps when somebody goes home"],
  ["member", "Plays, and runs nothing"],
];

function useAfter() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["new-design"] });
}

async function undo(seasonId: string, couchId: string, batch: string, after: () => Promise<unknown>) {
  try {
    await backstage.undo(seasonId, couchId, batch);
    await after();
    toast("Undone");
  } catch (e) {
    toast.quiet((e as Error).message);
  }
}

export function WhoIsPlaying({
  seasonId,
  couchId,
  leagueId,
  gameName,
  commissioner,
  waivers,
  missing = null,
  ep = "Ep",
  names = null,
  joining,
}: {
  seasonId: string;
  couchId: string;
  leagueId: string;
  gameName: string;
  commissioner: boolean;
  /** This game's waivers (Manage this game reads them once): an open window offers Pick for them on a person's sheet. */
  waivers?: WaiverAdminGame | null;
  /** Settings Round 3b (166): who hasn't set this episode's lineup or pick, with their choices: a runner sets it from their sheet. */
  missing?: GameSettings["missing"];
  /** The show's word for an episode ("Ep"). */
  ep?: string;
  /** A team's season: each game's name (show-words.ts epName), said in place of "Ep 4". */
  names?: Record<number, GameLabel> | null;
  /** Who can join, under the people it's about (game-settings.tsx). */
  joining?: ReactNode;
}) {
  const [all, setAll] = useState(false);
  const at = (n: number) => epName({ episode: ep, ep, names }, n, "short");
  const data = useMembers(seasonId, couchId);
  const [person, setPerson] = useState<string | null>(null);
  const [helping, setHelping] = useState<{ playerId: string; name: string } | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  // Settings Round 3b (166): someone who hasn't set this episode's move, and it isn't you (your own is the strip's).
  const missingFor = (m: Member) => (m.you ? null : (missing?.people.find((x) => x.userId === m.userId) ?? null));
  // Who can be picked for: the window's open, their picks aren't in, it isn't you, and you've seen the week's episode.
  const open = waivers?.period?.phase === "open" && !waivers.revealFirst ? waivers : null;
  const pickable = (m: Member) => {
    const c = open?.claims.find((x) => x.userId === m.userId);
    return c && !c.in && !c.you ? { playerId: c.playerId, name: c.name } : null;
  };
  if (!data.data) return <div aria-busy className="h-[216px] animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />;
  const game = data.data.games.find((g) => g.leagueId === leagueId);
  // Runners first (Commissioners, then Helpers), then players, each by name: who runs it is what people look for here.
  const rank = (m: Member) => ({ commissioner: 0, admin: 1, member: 2 })[m.roles[leagueId]];
  const people = data.data.members.filter((m) => m.roles[leagueId]).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const chosen = people.find((m) => m.userId === person) ?? null;
  // Past six, the first four and whoever still has a move to make; the rest a tap away.
  const long = people.length > 6 && !all;
  const shown = long ? people.filter((m, i) => i < 4 || missingFor(m)) : people;
  return (
    <div data-who-plays={leagueId}>
      <Rows data="people">
        {shown.map((m) => {
          const door = commissioner || !!pickable(m) || !!missingFor(m);
          const role = m.roles[leagueId];
          const shared = {
            mark: (
              <span className={`rounded-[3px] ${m.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                <Avatar id={m.userId} name={m.name} size={28} />
              </span>
            ),
            title: m.you ? "You" : m.name,
            // Only what isn't plain: somebody who plays, as everyone here does, has nothing after their name.
            value: DOES[role],
            line: missingFor(m) ? <span data-person-missing>{missing!.kind === "lineup" ? `No lineup for ${at(missing!.episode)} yet` : `No pick for ${at(missing!.episode)} yet`}</span> : undefined,
            data: `person-${m.name}`,
          };
          return (
            <div key={m.userId} data-person={m.name} data-person-role={role} className="[&:not(:first-child)>*_[data-row-words]]:border-t">
              {door ? <ValueRow {...shared} onClick={() => setPerson(m.userId)} /> : <FactRow {...shared} />}
            </div>
          );
        })}
        {long && (
          <div data-people-more className="[&:not(:first-child)>*_[data-row-words]]:border-t">
            <ValueRow title={`All ${people.length}`} unfolds={false} onClick={() => setAll(true)} />
          </div>
        )}
        {joining}
      </Rows>
      {/* Anyone else, by the game's own link: who may join is the game's Who can join, above. */}
      <div className="mt-3">
        <SendGame couchId={couchId} leagueId={leagueId} show={null} tone="optional" />
      </div>
      {game && <ComputerPlayers seasonId={seasonId} couchId={couchId} games={[game]} />}
      {chosen && (
        <PersonSheet
          key={chosen.userId}
          seasonId={seasonId}
          couchId={couchId}
          leagueId={leagueId}
          gameName={gameName}
          member={chosen}
          members={people}
          commissioner={commissioner}
          pickFor={pickable(chosen)}
          moveFor={missingFor(chosen) && missing ? { kind: missing.kind, name: at(missing.episode) } : null}
          onMoveFor={() => {
            setMoving(chosen.userId);
            setPerson(null);
          }}
          due={open?.period?.due ?? null}
          onPickFor={(who) => {
            setPerson(null);
            setHelping(who);
          }}
          onClose={() => setPerson(null)}
        />
      )}
      {moving && missing && (() => {
        const who = missing.people.find((x) => x.userId === moving);
        return who ? <MoveFor key={who.playerId} leagueId={leagueId} missing={missing} who={who} name={at(missing.episode)} onClose={() => setMoving(null)} /> : null;
      })()}
      {open && <ClaimFor key={helping?.playerId ?? "none"} seasonId={seasonId} couchId={couchId} game={open} who={helping} onClose={() => setHelping(null)} />}
    </div>
  );
}

function PersonSheet({
  seasonId,
  couchId,
  leagueId,
  gameName,
  member,
  members,
  commissioner,
  pickFor,
  due,
  onPickFor,
  moveFor = null,
  onMoveFor,
  onClose,
}: {
  seasonId: string;
  couchId: string;
  leagueId: string;
  gameName: string;
  member: Member;
  members: Member[];
  commissioner: boolean;
  /** Their seat in an open waiver window with no picks in: Pick for them, first. */
  pickFor: { playerId: string; name: string } | null;
  due: string | null;
  onPickFor: (who: { playerId: string; name: string }) => void;
  /** Settings Round 3b (166): this episode's lineup or pick they haven't set: Set it for them, first. */
  moveFor?: { kind: "lineup" | "pick"; name: string } | null;
  onMoveFor?: () => void;
  onClose: () => void;
}) {
  const after = useAfter();
  const [hold, setHold] = useState<OutOfGame | null | false>(false);
  const [busy, setBusy] = useState(false);
  const role = member.roles[leagueId];
  // The last Commissioner can't step down (roles.ts): said on the choices before anyone taps.
  const last = role === "commissioner" && members.filter((m) => m.roles[leagueId] === "commissioner").length < 2;
  const set = async (next: LeagueRole) => {
    if (busy || next === role) return;
    setBusy(true);
    try {
      const r = await gameAdmin.role(seasonId, couchId, member.userId, next, [leagueId]);
      await after();
      onClose();
      const said = next === "commissioner" ? "a Commissioner" : next === "admin" ? "a Helper" : "a player";
      toast(`${member.you ? "You're" : `${member.name} is`} ${said} in ${gameName}`, r.batch ? { undo: () => void undo(seasonId, couchId, r.batch, after) } : undefined);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const askOut = async () => {
    setHold(null);
    try {
      setHold(await manageApi.removeFromGame(seasonId, couchId, member.userId, leagueId, true));
    } catch (e) {
      setHold(false);
      toast.quiet((e as Error).message);
    }
  };
  const consequence = (o: OutOfGame) =>
    `${member.name} leaves ${gameName}. ${o.drafted ? "Their team and points stay in the standings, but nobody plays them." : "Nothing's been drafted yet, so the seat just goes."} Their other games and the couch stay.`;
  const sub = `${ROLE_WORDS[role]} in ${gameName}`;
  return (
    <>
      <Sheet open={hold === false} onOpenChange={(o) => !o && onClose()} title={member.name} subtitle={sub}>
        <div data-person-sheet={member.name} className="flex flex-col gap-3 pb-2">
          {(moveFor || pickFor) && (
            <Rows flat>
              {moveFor && (
                <div data-person-move-for={member.name}>
                  <ValueRow title={moveFor.kind === "lineup" ? "Set their lineup" : "Make their pick"} line={`Nothing’s in for ${moveFor.name}. It says you did it, and they can still change it`} onClick={() => onMoveFor?.()} />
                </div>
              )}
              {pickFor && (
                <div data-person-pick-for={member.name} className="[&:not(:first-child)>*_[data-row-words]]:border-t">
                  <ValueRow title="Choose for them" line={`Nobody chosen yet${due ? `, and it goes in ${airTime(Date.parse(due))}` : ""}. You won’t see what they had`} onClick={() => onPickFor(pickFor)} />
                </div>
              )}
            </Rows>
          )}
          {commissioner ? (
            <>
              <Choices label="Their part in this game">
                {ROLES.map(([k, line]) => {
                  const blocked = last && k !== "commissioner";
                  return (
                    <Choice
                      key={k}
                      data={`role-${k}`}
                      dataset={{ "data-role": k }}
                      title={ROLE_WORDS[k]}
                      line={line}
                      chosen={role === k}
                      why={blocked ? "Make somebody else Commissioner first: a game always has one" : null}
                      onPick={() => !busy && void set(k)}
                    />
                  );
                })}
              </Choices>
              {!member.you && (
                <Rows flat>
                  <div data-remove-from-game>
                    <ValueRow leave icon={UserMinus} title="Take them out of this game" line="Their other games and the couch stay" onClick={() => void askOut()} />
                  </div>
                </Rows>
              )}
            </>
          ) : pickFor || moveFor ? null : (
            <p className="type-body text-muted-foreground">Only a Commissioner changes who does what, or takes somebody out.</p>
          )}
        </div>
      </Sheet>
      <HoldSheet
        open={hold !== false}
        onOpenChange={(o) => {
          if (!o) {
            setHold(false);
            onClose();
          }
        }}
        title={`Remove ${member.name} from ${gameName}?`}
        subtitle="Their seat stops playing"
        consequence={hold ? consequence(hold) : null}
        problem={hold ? hold.problem : null}
        cta={`remove ${member.name}`}
        onConfirm={async () => {
          const r = await manageApi.removeFromGame(seasonId, couchId, member.userId, leagueId);
          await after();
          toast(`${member.name} is out of ${gameName} · restorable for 30 days`, r.batch ? { undo: () => void undo(seasonId, couchId, r.batch!, after) } : undefined);
        }}
      />
    </>
  );
}

/**
 * Set a move someone forgot (Settings Round 3b, A16's 166): their team as faces for a lineup (as many as start), or who they may
 * pick for a pool, chosen here and sent as theirs (the lineup and pick routes take a runner's, logged "Set Joanna's lineup"). Only
 * what's public: their team, who's still in. Their earlier moves aren't shown.
 */
function MoveFor({ leagueId, missing, who, name, onClose }: { leagueId: string; missing: NonNullable<GameSettings["missing"]>; who: NonNullable<GameSettings["missing"]>["people"][number]; name: string; onClose: () => void }) {
  const after = useAfter();
  const lineup = missing.kind === "lineup";
  const need = Math.min(missing.starters, who.options.length);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const tap = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : lineup ? (c.length >= need ? c : [...c, id]) : [id]));
  const send = async () => {
    setBusy(true);
    try {
      if (lineup) await moves.lineup(leagueId, missing.epId, who.playerId, chosen);
      else await moves.pick(leagueId, missing.epId, who.playerId, chosen[0]);
      await after();
      toast(`${lineup ? `Set ${who.name}'s lineup` : `Made ${who.name}'s pick`} for ${name}`);
      onClose();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const ready = lineup ? chosen.length === need : chosen.length === 1;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={lineup ? `${who.name}'s lineup` : `${who.name}'s pick`} subtitle={`${name} · ${lineup ? `${need} start` : "who survives"}`}>
      <div data-move-for={who.name} className="flex flex-col gap-3 pb-2">
        <div className="grid grid-cols-4 gap-2">
          {who.options.map((o) => {
            const on = chosen.includes(o.id);
            return (
              <button key={o.id} type="button" data-move-option={o.id} aria-pressed={on} onClick={() => tap(o.id)} className={`nd-press flex flex-col items-center gap-1 rounded-[4px] p-1.5 ${on ? "chosen" : ""}`}>
                <Face src={o.photo} name={o.name} className="h-[60px] w-[46px] rounded-[2px] text-row" />
                <span className="w-full text-center text-detail font-semibold">
                  <FitName px={13}>{called(o.name)}</FitName>
                </span>
              </button>
            );
          })}
        </div>
        <Btn tone="must" wide disabled={!ready || busy} data-move-for-go onClick={() => void send()}>
          {busy ? "Saving…" : lineup ? `Set ${who.name}'s lineup${ready ? "" : ` · ${chosen.length} of ${need}`}` : `Make ${who.name}'s pick`}
        </Btn>
      </div>
    </Sheet>
  );
}
