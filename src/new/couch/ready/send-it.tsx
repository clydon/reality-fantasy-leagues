"use client";

import { useState } from "react";
import { Copy, Send, UserPlus } from "lucide-react";
import { useCouchGames, useGameCode, useHome, useInviteCode } from "../../data";
import { ownName } from "../../games";
import { paths } from "../../routes";
import { Switch } from "../../settings/controls";
import { Btn } from "../../ui/parts";
import { Qr } from "../../ui/qr";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import { seasonTail } from "@/lib/game/season-name.js";
import { oneAsked, picksAsked, sportsGameName } from "@/lib/sports/play-name";

// Send it to someone (docs/design-round/first-card-shape.md): a game's link, in the phone's own share sheet, else copied, with the code
// under it for somebody on the other end of a call. It's the game they're asked to, and nothing else (docs/PLAN-ways-in.md): the link is the game's own
// (/join/T4KW9P). "Invite to the couch too?" is asked on its own, off, and turns it into the sender's couch code with the game on it
// (/join/CODE?game=): on the couch as well. What whoever opens either may do is what the game says about joining (couch-joins.ts).

export interface SendWhat {
  couchId: string;
  leagueId: string;
  /** "Survival pool", "Below Deck 13". */
  game: string;
  show: string;
  /** Its question, whole: what they'd be answering. */
  question?: string | null;
  /** The whole message, where a game's own says it better than its name does (a week's picks). */
  message?: string | null;
}

const here = () => (typeof window === "undefined" ? "" : window.location.origin);
/** The game's own link, or, onto the couch too, the couch's code with the game on it. */
export const gameLink = (code: string, leagueId: string, too: boolean) => `${here()}${too ? paths.joinGame(code, leagueId) : paths.join(code)}`;

/** What the message says: who asks, what to, on what. */
export const sendWords = (w: Pick<SendWhat, "game" | "show" | "question" | "message">) => w.message ?? `${w.question ? `${w.question} ` : ""}Play ${w.game} with me on ${w.show}.`;

/** Send it, from a game's own pages: nothing where nobody new can join (its own Who can join says so). `door`: one button that says it's an invite, and every way to
 *  send it in a sheet (the foot of a game's page: "Send it to someone" didn't say what); `every`: those ways where it stands, in a sheet of its own already. */
export function SendGame({ couchId, leagueId, show, tone, door, every }: { couchId: string | null; leagueId: string; /** "Below Deck 13"; null: read with the game. */ show: string | null; tone?: "must" | "optional"; door?: boolean; every?: boolean }) {
  const games = useCouchGames(couchId, !!couchId, { calls: true }).data;
  const g = games?.games.find((x) => x.leagueId === leagueId);
  if (!couchId || !g || g.mode === "locked" || g.ended) return null;
  const season = games?.seasons.find((s) => s.seasonId === g.seasonId);
  const one = g.sport ? oneAsked({ ...g, on: g.on ?? null }) : null;
  const game = one?.name ?? (g.sport ? sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null, event: g.event ?? null }) : ownName(g));
  const what: SendWhat = { couchId, leagueId, game, message: g.sport ? (one ?? picksAsked({ ...g, on: g.on ?? null }))?.message : null, show: show ?? (season ? `${season.name.replace(/^The /, "")}${seasonTail(season)}` : "it") };
  return door ? <InviteDoor what={what} tone={tone} /> : <SendIt tone={tone} what={what} every={every} />;
}

function InviteDoor({ what, tone }: { what: SendWhat; tone?: "must" | "optional" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn tone={tone} wide data-invite-game={what.leagueId} onClick={() => setOpen(true)}>
        <UserPlus className="size-[18px] flex-none" aria-hidden />
        Invite someone to this game
      </Btn>
      <Sheet open={open} onOpenChange={setOpen} title={`Invite to ${what.game}`} subtitle={what.show}>
        <div data-invite-sheet className="pb-2">
          <SendIt what={what} every />
        </div>
      </Sheet>
    </>
  );
}

/** `every`: its link as a code to point a camera at, and Copy beside the phone's own share. */
export function SendIt({ what, tone = "must", label = "Send it to someone", every, onSent }: { what: SendWhat; tone?: "must" | "optional"; label?: string; every?: boolean; onSent?: () => void }) {
  // Asked on its own, and off (the user, 2026-12-24: "We should default to just this game then have an explicit "invite to couch too?""). Alone on a couch
  // there's nobody to put them with, so nothing's asked: a game with nobody else there is only ever sent as a game.
  const couch = useHome().data?.couches.find((c) => c.id === what.couchId);
  const asks = (couch?.members.length ?? 0) > 1;
  const [yes, setYes] = useState(false);
  const too = asks && yes;
  const own = useGameCode(what.couchId, what.leagueId).data?.code ?? null;
  const onto = useInviteCode(what.couchId, too).data?.code ?? null;
  const code = too ? onto : own;
  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(gameLink(code, what.leagueId, too));
      toast("Link copied: paste it to them");
      onSent?.();
    } catch {
      toast.quiet(`Couldn't copy it. The code is ${code}`);
    }
  };
  const share = async () => {
    if (!code) return;
    const url = gameLink(code, what.leagueId, too);
    const text = sendWords(what);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${what.game} · ${what.show}`, text, url });
        onSent?.();
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast("Link copied: paste it to them");
      onSent?.();
    } catch {
      toast.quiet(`Couldn't copy it. The code is ${code}`);
    }
  };
  return (
    <div data-send-it={what.leagueId}>
      {asks && (
        <button
          type="button"
          role="switch"
          aria-checked={yes}
          data-couch-too={yes ? "on" : "off"}
          onClick={() => setYes(!yes)}
          className="nd-press mb-2.5 flex min-h-[64px] w-full items-center gap-3 rounded-[4px] bg-foreground/[0.06] px-3.5 py-2.5 text-left"
        >
          <span className="min-w-0 flex-1">
            <b className="block text-row font-semibold">Invite to the couch too?</b>
            <span className="mt-0.5 block text-detail leading-snug text-muted-foreground">{yes ? `Yes, onto ${couch!.name}` : `No, just ${what.game}`}</span>
          </span>
          <Switch on={yes} />
        </button>
      )}
      {every && (
        <div className="mb-4 mt-1 flex flex-col items-center gap-2.5">
          {/* (Its place is held while the link's on its way.) */}
          {code ? <Qr link={gameLink(code, what.leagueId, too)} label="A code for their camera" className="size-[212px]" /> : <span aria-busy className="size-[212px] animate-pulse rounded-[4px] bg-secondary" />}
          <p className="text-body-small text-muted-foreground">With you? They point their camera at it.</p>
        </div>
      )}
      <div className={every ? "grid grid-cols-2 gap-2" : ""}>
        <Btn tone={tone} wide data-send disabled={!code} onClick={share} className={every ? "px-2" : ""}>
          <Send className="size-[18px] flex-none" aria-hidden />
          {every ? "Send link" : label}
        </Btn>
        {every && (
          <Btn wide data-send-copy disabled={!code} onClick={copy} className="px-2">
            <Copy className="size-[18px] flex-none" aria-hidden />
            Copy link
          </Btn>
        )}
      </div>
      {/* Its place is held, empty, until the code's in: a sentence never shows without its end. */}
      <p className="mt-2 flex min-h-6 items-center justify-center gap-1.5 text-body-small text-muted-foreground">
        {code && (
          <>
            <span>
              Or tell them: gameyourshow.com/join/
              <b data-send-code className="type-num select-all text-body tracking-[0.08em] text-foreground">
                {code}
              </b>
            </span>
          </>
        )}
      </p>
    </div>
  );
}
