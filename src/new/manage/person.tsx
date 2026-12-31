"use client";

// What whoever runs a game does with somebody in it, from their face on its settings (board/people.tsx; docs/design-round/settings-r3-spec.md, "Who's playing"): say who helps, set what
// somebody forgot, choose for them while waivers are open, take somebody out, how good a bot is. A role's called what it does: runs it, helps, plays.
import { useState } from "react";
import { UserMinus } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import { LEVEL_WORDS, type BotLevel } from "@/lib/game/computer-players";
import type { BoardSeat } from "@/lib/game/game-board";
import { ClaimFor } from "../backstage/waivers";
import { airTime } from "../clock";
import { SendGame } from "../couch/ready/send-it";
import { backstage, gameAdmin, moves, type GameBoard, type LeagueRole } from "../data";
import { manageApi, type OutOfGame } from "../settings/api";
import { ActionRow, Rows, ValueRow } from "../settings/rows";
import { Face } from "../show/parts";
import { openPick } from "../show/replace/open";
import { HoldSheet } from "../ui/guards";
import { FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Picks } from "./board/controls";

/** Somebody else, by the game's own link: who can come in is said beside everybody. */
export const InviteSheet = ({ couchId, leagueId, name, onClose }: { couchId: string; leagueId: string; name: string; onClose: () => void }) => (
  <Sheet open onOpenChange={(o) => !o && onClose()} title="Invite to this game" subtitle={name}>
    <div data-invite-sheet className="pb-2"><SendGame couchId={couchId} leagueId={leagueId} show={null} tone="must" every /></div>
  </Sheet>
);

export interface People {
  seasonId: string;
  couchId: string;
  g: GameBoard;
  /** Read again, once a write's in. */
  after: () => Promise<unknown>;
  onClose: () => void;
}
const undoOf = ({ seasonId, couchId, after }: Pick<People, "seasonId" | "couchId" | "after">, batch: string | null | undefined) =>
  batch
    ? {
        undo: () =>
          void (async () => {
            try {
              await backstage.undo(seasonId, couchId, batch);
              await after();
              toast("Undone");
            } catch (e) {
              toast.quiet((e as Error).message);
            }
          })(),
      }
    : undefined;

const ROLES: [LeagueRole, string][] = [["commissioner", "Runs it"], ["admin", "Helps"], ["member", "Plays"]];
const roleOf = (s: BoardSeat): LeagueRole => (s.role === "runs" ? "commissioner" : s.role === "helps" ? "admin" : "member");

/** The open week of replacements, once whoever's looking has seen the episode it's about. */
const weekOf = (g: GameBoard) => (g.waivers?.period?.phase === "open" && !g.waivers.revealFirst ? g.waivers : null);
const claimOf = (g: GameBoard, s: BoardSeat) => weekOf(g)?.claims.find((c) => c.playerId === s.id && !c.in && !c.you) ?? null;
const dueOf = (g: GameBoard, s: BoardSeat) => g.due?.people.find((x) => x.playerId === s.id) ?? null;
/** A game always has somebody who runs it. */
const isLast = (g: GameBoard, s: BoardSeat) => s.role === "runs" && g.people.filter((x) => x.role === "runs").length < 2;
/** Whether there's anything to do with somebody, for whoever's looking: a face with nothing on its sheet is only a face. */
export const actsOn = (g: GameBoard, s: BoardSeat): boolean => !!dueOf(g, s) || !!claimOf(g, s) || !!g.toFill[s.id] || (g.you === "runs" && (!!s.bot || (!!s.userId && !(s.you && isLast(g, s)))));

/** Somebody, for whoever runs the game: what they do in it, what they haven't done yet, and the way out. */
export function PersonSheet({ p, s }: { p: People; s: BoardSeat }) {
  const { seasonId, couchId, g, after, onClose } = p;
  const [doing, setDoing] = useState<"move" | "claim" | null>(null);
  const [hold, setHold] = useState<OutOfGame | false>(false);
  const runs = g.you === "runs";
  const [due, week, claim, last, fill] = [dueOf(g, s), weekOf(g), claimOf(g, s), isLast(g, s), g.toFill[s.id] ?? 0];
  if (doing === "move" && due && g.due) return <MoveFor g={g} who={due} after={after} onClose={onClose} />;
  if (doing === "claim" && week && claim) return <ClaimFor seasonId={seasonId} couchId={couchId} game={week} who={{ playerId: claim.playerId, name: claim.name }} onClose={onClose} />;
  const role = async (to: LeagueRole) => {
    const r = await gameAdmin.role(seasonId, couchId, s.userId!, to, [g.id]);
    await after();
    onClose();
    toast(`${s.you ? "You" : s.name}: ${ROLES.find(([k]) => k === to)![1].toLowerCase()}`, undoOf(p, r.batch));
  };
  return (
    <>
      <Sheet open={hold === false} onOpenChange={(o) => !o && onClose()} title={s.you ? "You" : s.name}>
        <div data-person-sheet={s.name} className="flex flex-col gap-3 pb-2">
          {(due || claim || fill > 0) && (
            <Rows flat>
              {due && <ValueRow data="move-for" title={g.due!.kind === "lineup" ? "Set their lineup" : "Make their pick"} value={g.due!.says} onClick={() => setDoing("move")} />}
              {fill > 0 && <ValueRow data="pick-for" title="Pick for them" value={`${fill} to replace`} onClick={() => (onClose(), openPick({ leagueId: g.id, player: s.id, name: s.name }))} />}
              {claim && <ValueRow data="claim-for" title="Choose for them" value={week!.period!.due ? `by ${airTime(Date.parse(week!.period!.due))}` : null} onClick={() => setDoing("claim")} />}
            </Rows>
          )}
          {runs && s.userId && <RolePicks now={roleOf(s)} last={last} onPick={role} />}
          {runs && s.userId && !s.you && (
            <Rows flat>
              <ActionRow leave data="take-out" icon={UserMinus} title="Take them out" action={async () => setHold(await manageApi.removeFromGame(seasonId, couchId, s.userId!, g.id, true))} />
            </Rows>
          )}
        </div>
      </Sheet>
      <HoldSheet
        open={hold !== false}
        onOpenChange={(o) => !o && (setHold(false), onClose())}
        title={`Take ${s.name} out of ${g.name}?`}
        consequence={hold ? (hold.drafted ? "Their team and points stay in the standings. Nobody plays them." : "Their seat goes with them.") : null}
        problem={hold ? hold.problem : null}
        cta={`take ${s.name} out`}
        onConfirm={async () => {
          const r = await manageApi.removeFromGame(seasonId, couchId, s.userId!, g.id);
          await after();
          toast(`${s.name} is out`, undoOf(p, r.batch));
        }}
      />
    </>
  );
}
/** What they do in it. The last to run it goes on running it. */
function RolePicks({ now, last, onPick }: { now: LeagueRole; last: boolean; onPick: (to: LeagueRole) => Promise<void> }) {
  const [to, setTo] = useState<LeagueRole | null>(null);
  const options = ROLES.filter(([k]) => !last || k === now);
  return (
    <div data-role-picks>
      <Picks
        name="What they do"
        on={to ?? now}
        options={options.map(([v, says]) => ({ v, data: `role-${v}`, says }))}
        onPick={(v) => {
          if (to) return;
          setTo(v);
          onPick(v).catch((e) => (setTo(null), toast.quiet((e as Error).message)));
        }}
      />
    </div>
  );
}

/** A bot's: how good it is, and out. */
export function BotSheet({ p, s }: { p: People; s: BoardSeat }) {
  const { seasonId, couchId, g, after, onClose } = p;
  const [hold, setHold] = useState(false);
  const [to, setTo] = useState<BotLevel | null>(null);
  return (
    <>
      <Sheet open={!hold} onOpenChange={(o) => !o && onClose()} title={s.name}>
        <div data-bot-sheet className="flex flex-col gap-3 pb-2">
          <Picks
            name="How good it is"
            on={to ?? s.level}
            options={(Object.keys(LEVEL_WORDS) as BotLevel[]).map((v) => ({ v, data: v, says: LEVEL_WORDS[v] }))}
            onPick={(level) => {
              if (to) return;
              setTo(level);
              gameAdmin.bots(seasonId, couchId, g.id, { action: "level", playerId: s.id, level }).then(
                async (r) => (await after(), onClose(), toast(`${s.name}: ${LEVEL_WORDS[level].toLowerCase()}`, undoOf(p, r.batch))),
                (e) => (setTo(null), toast.quiet((e as Error).message))
              );
            }}
          />
          {!g.bots?.stay && (
            <Rows flat>
              <ValueRow leave data="bot-out" icon={UserMinus} title="Take it out" onClick={() => setHold(true)} />
            </Rows>
          )}
        </div>
      </Sheet>
      <HoldSheet
        open={hold}
        onOpenChange={(o) => !o && (setHold(false), onClose())}
        title={`Take ${s.name} out?`}
        consequence={g.bots?.team ? "Its team goes with it." : "Its seat goes with it."}
        cta={`take ${s.name} out`}
        restore="Undo brings it back for 30 days, from Recent changes"
        onConfirm={async () => {
          const r = await gameAdmin.bots(seasonId, couchId, g.id, { action: "remove", playerId: s.id });
          await after();
          toast(`${s.name} is out`, undoOf(p, r.batch));
        }}
      />
    </>
  );
}

/** What somebody forgot, set for them (Settings Round 3b, A16's 166): their team as faces for a lineup, or whoever they may pick. Only what's public: their team, and who's still in.
 *  What they had before isn't shown. */
function MoveFor({ g, who, after, onClose }: { g: GameBoard; who: NonNullable<GameBoard["due"]>["people"][number]; after: () => Promise<unknown>; onClose: () => void }) {
  const due = g.due!;
  const lineup = due.kind === "lineup";
  const need = lineup ? Math.min(due.starters, who.options.length) : 1;
  const [chosen, setChosen] = useState<string[]>([]);
  const tap = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : !lineup ? [id] : c.length >= need ? c : [...c, id]));
  const send = async () => {
    if (lineup) await moves.lineup(g.id, due.epId, who.playerId, chosen);
    else await moves.pick(g.id, due.epId, who.playerId, chosen[0]);
    await after();
    toast(lineup ? `${who.name}’s lineup is in` : `${who.name}’s pick is in`);
    onClose();
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={lineup ? `${who.name}’s lineup` : `${who.name}’s pick`} subtitle={due.says} foot={<Btn tone="must" wide disabled={chosen.length < need} data-move-for-go action={send}>{chosen.length < need && lineup ? `${chosen.length} of ${need}` : lineup ? "Set it" : "Pick them"}</Btn>}>
      <div data-move-for={who.name} className="grid grid-cols-4 gap-2 pb-2">
        {who.options.map((id) => {
          const f = due.faces[id];
          const on = chosen.includes(id);
          return (
            <button key={id} type="button" data-move-option={id} aria-pressed={on} onClick={() => tap(id)} className={`nd-press flex flex-col items-center gap-1 rounded-[4px] p-1.5 ${on ? "chosen" : ""}`}>
              <Face src={f.photo} name={f.name} className="h-[60px] w-[46px] rounded-[2px] text-row" />
              <span className="w-full text-center text-detail font-semibold"><FitName px={13}>{called(f.name)}</FitName></span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
