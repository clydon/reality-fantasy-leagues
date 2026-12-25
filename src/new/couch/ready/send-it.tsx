"use client";

import { Send } from "lucide-react";
import { useCouchGames, useHome, useInviteCode } from "../../data";
import { ownName } from "../../games";
import { paths } from "../../routes";
import { Btn } from "../../ui/parts";
import { toast } from "../../ui/toast";
import { seasonTail } from "@/lib/game/season-name.js";
import { picksAsked, sportsGameName } from "@/lib/sports/play-name";

// Send it to someone (docs/design-round/first-card-shape.md): a game's link, in the phone's own share sheet, else copied, with the code
// under it for somebody on the other end of a call. The link is the sender's couch code with the game on it (/join/CODE?game=), so it
// works for as long as the code does; what whoever opens it may do is what the game says about joining (couch-joins.ts).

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

export const gameLink = (code: string, leagueId: string) => `${typeof window === "undefined" ? "" : window.location.origin}${paths.joinGame(code, leagueId)}`;

/** What the message says: who asks, what to, on what. */
export const sendWords = (w: Pick<SendWhat, "game" | "show" | "question" | "message">) => w.message ?? `${w.question ? `${w.question} ` : ""}Play ${w.game} with me on ${w.show}.`;

/** Send it, from a game's own pages: nothing where nobody new can join (its own Who can join says so). */
export function SendGame({ couchId, leagueId, show, tone }: { couchId: string | null; leagueId: string; /** "Below Deck 13"; null: read with the game. */ show: string | null; tone?: "must" | "optional" }) {
  const games = useCouchGames(couchId, !!couchId, { calls: true }).data;
  const g = games?.games.find((x) => x.leagueId === leagueId);
  if (!couchId || !g || g.mode === "locked" || g.ended) return null;
  const season = games?.seasons.find((s) => s.seasonId === g.seasonId);
  const game = g.sport ? sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null, event: g.event ?? null }) : ownName(g);
  return <SendIt tone={tone} what={{ couchId, leagueId, game, message: g.sport ? picksAsked({ ...g, on: g.on ?? null })?.message : null, show: show ?? (season ? `${season.name.replace(/^The /, "")}${seasonTail(season)}` : "it") }} />;
}

export function SendIt({ what, tone = "must", label = "Send it to someone", onSent }: { what: SendWhat; tone?: "must" | "optional"; label?: string; onSent?: () => void }) {
  const code = useInviteCode(what.couchId).data?.code ?? null;
  // Said before it's sent: the link is the couch's own, so whoever joins the game is on the couch as well (the user, 2026-12-24: "did I accidentally
  // invite this user to our couch or just the game?").
  const couch = useHome().data?.couches.find((c) => c.id === what.couchId)?.name;
  const share = async () => {
    if (!code) return;
    const url = gameLink(code, what.leagueId);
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
      <Btn tone={tone} wide data-send disabled={!code} onClick={share}>
        <Send className="size-[18px]" aria-hidden />
        {label}
      </Btn>
      <p data-send-couch className="mt-2 min-h-6 text-center text-body-small text-foreground/85">
        {couch && `Whoever joins is on your couch too, ${couch}.`}
      </p>
      {/* Its place is held, empty, until the code's in: a sentence never shows without its end. */}
      <p className="mt-0.5 flex min-h-6 items-center justify-center gap-1.5 text-body-small text-muted-foreground">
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
