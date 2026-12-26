"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { logOutTo } from "@/lib/auth-client";
import type { WayIn } from "@/lib/server/way-in";
import { couches as couchApi, saveFirstRun, setCouch, type CouchInvite } from "../data";
import { paths } from "../routes";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { CheckEmail } from "./account";
import { WhoForm } from "./you";
import { FarChoices } from "./how-far";
import { seasonTail } from "@/lib/game/season-name.js";
import { asksFar, placesOf } from "./places";

// An invite for someone new (docs/PLAN-new-design.md step 9 part 2; the mock's landing.js joinRoute, joinAccount and
// joinWhereSheet): the couch is on the page first (JoinScreen), then joining asks for an account (a sheet: Google when
// it's set up, else the account form), then where you are in the couch's shows (so nothing on it spoils them; nothing
// seen until you say), then you're on the couch and its games are yours to join. An emailed link or Google comes back
// with ?welcome=1, which carries on from where you are. An account early access hasn't let in joins when the desk's
// Who gets in lets invites in (the join lets it in), and otherwise is told it's on the list.

type Phase = "idle" | "account" | "where" | "waiting";

/** `game`: a game's own link (game-invite.tsx): its button's words, and where to go once you're on the couch. */
export function InviteWayIn({ code, inv, way, welcome, game }: { code: string; inv: CouchInvite; way: WayIn; welcome: boolean; game?: { leagueId: string; /** What it's called, for a link of its own (`inv.just`), which has no couch to name. */ name: string; label: string; /** The episode it starts with, at your own pace. */ from?: number | null; open: (couchId: string) => Promise<void> } }) {
  const qc = useQueryClient();
  const [signedIn, setSignedIn] = useState(!!way.me);
  const [named, setNamed] = useState(!way.me || !!way.me.username);
  const [phase, setPhase] = useState<Phase>("idle");
  const [check, setCheck] = useState<string | null>(null);
  const [where, setWhere] = useState<Record<string, number>>({});
  /** Which of the couch's shows they've answered for; one that hasn't begun has nothing to ask. */
  const [said, setSaid] = useState<string[]>([]);
  const asks = asksFar(inv.seasons);
  const all = asks.every((s) => said.includes(s.seasonId));
  const [busy, setBusy] = useState(false);
  // A game's own link is its code alone; the couch's says which game.
  const link = game && !inv.just ? paths.joinGame(code, game.leagueId) : paths.join(code);
  const and = link.includes("?") ? "&" : "?";
  const here = `${link}${and}welcome=1`;
  const name = (inv.just && game?.name) || inv.couch.name;
  const sees = inv.just ? "What everybody in it will see" : `What ${name} will see`;

  async function join(at = where) {
    setBusy(true);
    try {
      const { follows, leagues } = placesOf(inv.seasons, at);
      if (follows.length || leagues.length) await saveFirstRun(follows, leagues);
      if (inv.just && game) {
        await game.open("");
        return setPhase("idle");
      }
      const r = await couchApi.join(code);
      setCouch(r.couchId);
      setPhase("idle");
      if (game) return void (await game.open(r.couchId));
      // The page reads the invite again and says it itself: you're on it, and its games are yours to join.
      await qc.invalidateQueries({ queryKey: ["new-design"] });
    } catch (e) {
      if ((e as { status?: number }).status === 403) setPhase("waiting");
      else toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** Signed in: where they are in its shows, or, with nothing to ask (a sport, nothing out yet), straight in. */
  const next = () => (asks.length ? setPhase("where") : void join());

  // Back from Google or an emailed link: on to where you are.
  const carried = useRef(false);
  useEffect(() => {
    if (welcome && way.me && named && !carried.current) {
      carried.current = true;
      next();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as they come back
  }, [welcome, way.me, named]);

  if (phase === "waiting") {
    return (
      <div className="rounded-[4px] bg-card p-4" data-waiting>
        <b className="type-caption block text-[26px]">You&rsquo;re on the list</b>
        <p className="mt-2 type-body text-muted-foreground">
          We&rsquo;re letting people in a few at a time, and your shows are saved. Once you&rsquo;re in, open this invite again to join {name}.
        </p>
        <Btn wide className="mt-3" onClick={() => logOutTo(paths.welcome)}>
          Sign out
        </Btn>
      </div>
    );
  }

  return (
    <div data-invite-way-in>
      {!game && <p className="type-body text-muted-foreground">See what everyone&rsquo;s watching, talk about it with nothing spoiled, and play along.</p>}
      <Btn tone="must" wide className={game ? "" : "mt-3"} data-join-couch disabled={busy} onClick={() => (signedIn ? next() : setPhase("account"))}>
        {busy ? "Joining…" : (game?.label ?? `Join ${name}`)}
      </Btn>
      {!signedIn && (
        <p className="mt-3 text-center text-detail text-muted-foreground">
          Already have an account?{" "}
          <a href={paths.signin(link)} className="font-bold text-foreground underline underline-offset-[3px]">
            Sign in
          </a>
        </p>
      )}

      <Sheet open={phase === "account"} onOpenChange={(o) => !o && setPhase("idle")} title="Who are you?" subtitle={sees}>
        <div className="flex flex-col gap-2.5" data-invite-account>
          {check ? (
            <CheckEmail email={check} line={`Open it on this phone to finish joining ${name}.`} />
          ) : (
            <WhoForm
              way={way}
              back={{ to: here, error: `${link}${and}error=google` }}
              verified={here}
              signIn={paths.signin(link)}
              photo={way.signups === "open"}
              onCheck={setCheck}
              onIn={() => {
                setSignedIn(true);
                setNamed(true);
                setPhase("idle");
                // One sheet down, the next up.
                setTimeout(next, 300);
              }}
            />
          )}
        </div>
      </Sheet>

      <Sheet
        open={phase === "where"}
        onOpenChange={(o) => !o && setPhase("idle")}
        title={inv.seasons.length === 1 ? `How far are you in ${inv.seasons[0].name.replace(/^The /, "")}${seasonTail(inv.seasons[0])}?` : "How far are you in its shows?"}
        subtitle={game ? (game.from && (where[inv.seasons[0]?.seasonId] ?? 0) < game.from - 1 ? `The game starts with Episode ${game.from}: you join in once you've watched up to it` : "Nothing past it shows") : "So nothing on the couch spoils it"}
      >
        <div data-invite-where>
          {asks.map((s) => {
            const label = `${s.name.replace(/^The /, "")}${seasonTail(s)}`;
            return (
              <div key={s.seasonId} data-where={label} className="mt-4 first:mt-1">
                {asks.length > 1 && <h3 className="mb-2 type-head">{label}</h3>}
                <FarChoices
                  label={label}
                  aired={s.aired}
                  seen={where[s.seasonId] ?? 0}
                  said={said.includes(s.seasonId)}
                  onSay={(n) => setWhere((w) => ({ ...w, [s.seasonId]: n }))}
                  onDone={(n) => {
                    const at = { ...where, [s.seasonId]: n };
                    const now = [...new Set([...said, s.seasonId])];
                    setWhere(at);
                    setSaid(now);
                    // The last one answered is the way in: there's nothing left to press.
                    if (asks.every((x) => now.includes(x.seasonId))) void join(at);
                  }}
                />
              </div>
            );
          })}
          {(busy || all) && (
            <Btn tone="must" wide className="mt-4" data-where-go disabled={busy} action={() => join()}>
              {busy ? "Joining…" : game ? "Play" : "Continue"}
            </Btn>
          )}
        </div>
      </Sheet>

      {/* Back from Google, with no name of theirs yet. */}
      <Sheet open={!named && !!way.me} onOpenChange={() => {}} title="Who are you?" subtitle={sees}>
        <WhoForm way={way} back={{ to: here, error: here }} verified={here} signIn={paths.signin(link)} photo={way.signups === "open"} onCheck={setCheck} onIn={() => setNamed(true)} />
      </Sheet>
    </div>
  );
}
