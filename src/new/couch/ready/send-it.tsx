"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { useCouchGames, useGameCode, useHome, useInviteCode } from "../../data";
import { ownName } from "../../games";
import { paths } from "../../routes";
import { Switch } from "../../settings/controls";
import { Btn } from "../../ui/parts";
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

/** Send it, from a game's own pages: nothing where nobody new can join (its own Who can join says so). */
export function SendGame({ couchId, leagueId, show, tone }: { couchId: string | null; leagueId: string; /** "Below Deck 13"; null: read with the game. */ show: string | null; tone?: "must" | "optional" }) {
  const games = useCouchGames(couchId, !!couchId, { calls: true }).data;
  const g = games?.games.find((x) => x.leagueId === leagueId);
  if (!couchId || !g || g.mode === "locked" || g.ended) return null;
  const season = games?.seasons.find((s) => s.seasonId === g.seasonId);
  const one = g.sport ? oneAsked({ ...g, on: g.on ?? null }) : null;
  const game = one?.name ?? (g.sport ? sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null, event: g.event ?? null }) : ownName(g));
  return <SendIt tone={tone} what={{ couchId, leagueId, game, message: g.sport ? (one ?? picksAsked({ ...g, on: g.on ?? null }))?.message : null, show: show ?? (season ? `${season.name.replace(/^The /, "")}${seasonTail(season)}` : "it") }} />;
}

export function SendIt({ what, tone = "must", label = "Send it to someone", onSent }: { what: SendWhat; tone?: "must" | "optional"; label?: string; onSent?: () => void }) {
  // Asked on its own, and off (the user, 2026-12-24: "We should default to just this game then have an explicit "invite to couch too?""). Alone on a couch
  // there's nobody to put them with, so nothing's asked: a game with nobody else there is only ever sent as a game.
  const couch = useHome().data?.couches.find((c) => c.id === what.couchId);
  const asks = (couch?.members.length ?? 0) > 1;
  const [yes, setYes] = useState(false);
  const too = asks && yes;
  const own = useGameCode(what.couchId, what.leagueId).data?.code ?? null;
  const onto = useInviteCode(what.couchId, too).data?.code ?? null;
  const code = too ? onto : own;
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
      <Btn tone={tone} wide data-send disabled={!code} onClick={share}>
        <Send className="size-[18px]" aria-hidden />
        {label}
      </Btn>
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
