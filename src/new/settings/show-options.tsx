"use client";

import { useState, useSyncExternalStore } from "react";
import { BookOpen, CalendarClock, History, KeyRound, ListChecks, LogOut, Tv, UserPlus, Users, X } from "lucide-react";
import { gameAdmin, useAfterReveal, useAfterWatching, useProfile, useSeasonDraft, useShowNotify, watching, type DraftGame, type KeepUp, type OutPreview } from "../data";
import { openCouchSheet } from "../couch/couch-sheets";
import { openPlan, PlanIcon } from "../couch/watch-plans";
import { useOneTap, useSaySees, type Sees } from "../couch-sees";
import { useNav } from "../nav";
import { paths } from "../routes";
import { draftNeedsYou, openWhere, useBackstageNeeds, useShow, type ShowData } from "../show/use-show";
import { useMe } from "../session";
import { useReach } from "../show/remind";
import { ShowNotifySheet } from "../show/notify-sheet";
import { useScoreWaits } from "../sports/scores";
import { useNow } from "../ui/bars";
import { HoldSheet } from "../ui/guards";
import { OptionsButton, OptionsSheet, Tile, Tiles } from "../ui/options";
import { usePushedPage } from "../ui/page";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { muteEnd } from "./api";
import { Ask, Segmented } from "./controls";
import { ActionRow, BellMark, EyeMark, Rows, ToggleRow, Under, ValueRow } from "./rows";
import { epName } from "@/lib/game/show-words";
import { seasonTail } from "@/lib/game/season-name.js";

// A show's options (docs/design-round/settings-one-door.md): what its ⋯ opens, on the show and from Your shows alike. Before it, the
// show's bar had a gear beside the ⋯: the gear a page headed "Your settings", the same words as your own, and the ⋯ a menu whose last
// row opened the gear's page. Now one sheet, headed by the show: what you can do with it as tiles, then how it treats you, each row its
// value now (settings Round 2's rows: how far you've watched, when results show, a new episode, notifications, who sees you watch it),
// then what whoever runs a game here needs, and leaving, last and red. A choice opens in place; showing results sooner asks first, since
// nobody can unsee one. `?page=you`, `?menu=1` and `?notify=1` on a show still open it (pushes, links from before).

let asked: string | null = null;
const listeners = new Set<() => void>();
const set = (id: string | null) => {
  asked = id;
  listeners.forEach((l) => l());
};
const sub = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

/** Opens a show's options over whatever page you're on (the host is the signed-in layout's). */
export const openShowOptions = (seasonId: string) => set(seasonId);

/** The one host, in the signed-in layout. */
export function ShowOptionsHost() {
  const id = useSyncExternalStore(sub, () => asked, () => null);
  // Keeps the show it opened with while it slides away.
  const [shown, setShown] = useState(id);
  if (id && id !== shown) setShown(id);
  if (!shown) return null;
  return <Options key={shown} seasonId={shown} open={id === shown} />;
}

/** The show's ⋯. */
export function ShowOptionsButton({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const needs = useBackstageNeeds(seasonId, show);
  return <OptionsButton of={show.header?.show.name ?? "This show"} due={needs.length ? "a game you run needs you" : null} data-show-options={seasonId} onClick={() => openShowOptions(seasonId)} className="grid size-11 place-items-center rounded-[3px] text-white" />;
}

const KEEP: { id: KeepUp; title: string; value: string }[] = [
  { id: "ask", title: "Ask me", value: "Asks if you've seen it" },
  { id: "auto", title: "Mark watched", value: "Marked watched" },
  { id: "off", title: "I'll do it", value: "You mark them" },
];
type Results = "wait" | "now";

function Options({ seasonId, open }: { seasonId: string; open: boolean }) {
  const show = useShow(seasonId);
  const me = useMe();
  const nav = useNav();
  const now = useNow(false);
  const afterWatching = useAfterWatching();
  const afterReveal = useAfterReveal();
  const { data: p } = useProfile(open);
  const waits = useScoreWaits(open);
  const notify = useShowNotify(seasonId, open).data;
  const { phone, reaches } = useReach(open);
  const needs = useBackstageNeeds(seasonId, show);
  const drafting = show.games.some((g) => g.yourRole && (g.gameType === "classic-draft" || g.gameType === "active-roster"));
  const drafts = useSeasonDraft(seasonId, show.couch?.id ?? null, { enabled: open && drafting }).data?.games ?? [];
  const [choosing, setChoosing] = useState<"results" | "keep" | null>(null);
  const [asking, setAsking] = useState<"auto" | "now" | null>(null);
  const [bell, setBell] = useState(false);
  const [leave, setLeave] = useState<OutPreview | null | false>(false);
  const how = usePushedPage("how-it-works");
  const saySees = useSaySees();
  const once = useOneTap();
  const h = show.header;
  if (!h) return null;

  const close = () => set(null);
  const plain = h.show.name.replace(/\s*\([^)]*\)\s*$/, "");
  const name = `${plain}${seasonTail(h)}`;
  const short = plain.replace(/^The /, "");
  const sport = h.show.kind === "sport";
  const finished = h.status === "completed";
  // With nothing chosen here, a sport's goes by its league's own switch (this may be the league's), else by your page's, as a show's does.
  const usualNow = sport ? !waits({ id: null, league: h.sportsSlate ? null : (h.sportsLeague ?? null) }) : p ? !p.hideScores : false;
  const resultsNow = show.results ? show.results === "now" : usualNow;
  const liveSport = sport && resultsNow;
  const onCouch = !!show.couch && !show.solo;
  const seen = show.seenThrough;
  const total = h.episodeCount ?? null;
  const watched = liveSport || seen == null ? null : seen === 0 ? "Not started" : finished && total && seen >= total ? "All of it" : epName(show.words, seen, "long");
  const nextAt = show.upNext && !show.upNext.live ? (show.upNext.airAt ?? null) : null;

  const here = (notify?.moments ?? []).filter((m) => m.on && !m.here).length;
  const silent = !!notify && (!!notify.muted || reaches === false || phone === "blocked");
  const bellValue = !notify ? "…" : notify.muted ? (notify.muted === "forever" ? "Off" : `Off ${muteEnd(notify.muted, now)}`) : phone === "blocked" ? "Blocked" : reaches === false ? "Off" : here ? "Some off" : "On";

  const draft = (kind: "snake" | "blind") => {
    const list = drafts.filter((g) => g.kind === kind && g.phase !== "done");
    return list.find((g) => g.phase === "live") ?? list[0] ?? null;
  };
  const draftTile = (g: DraftGame) => (
    <Tile key={g.leagueId} data="draft" icon={Users} label={g.kind === "blind" ? "Blind draft" : "Draft room"} due={draftNeedsYou(g)} href={`${paths.showPage(seasonId, g.kind === "blind" ? "blind" : "draft")}?game=${g.leagueId}`} onClick={close} />
  );

  const save = async (change: Parameters<typeof watching.follow>[1], said: string, undo: Parameters<typeof watching.follow>[1]) => {
    setAsking(null);
    setChoosing(null);
    try {
      await watching.follow(seasonId, change);
      await afterWatching();
      toast(said, {
        undo: async () => {
          try {
            await watching.follow(seasonId, undo);
            await afterWatching();
          } catch (e) {
            toast.quiet((e as Error).message);
          }
        },
      });
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };

  // Who can see you: it moves as it's tapped, and is what the server has (couch-sees.ts).
  const shared = show.following && !show.watchingPrivately;
  const share = async (to: Sees, said: string, undo: Sees) => {
    try {
      await saySees(seasonId, to);
      toast(said, { undo: () => void saySees(seasonId, undo).catch((e) => toast.quiet((e as Error).message)) });
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };

  const keep = KEEP.find((k) => k.id === show.keepUp) ?? KEEP[2];
  const canKeep = show.following && !show.plays && !finished && !liveSport;

  return (
    <>
      <OptionsSheet
        open={open}
        onOpenChange={(o) => !o && close()}
        name={name}
        line={show.couch?.name}
        // Its photo; a show with only a poster gets the poster's colours, too soft to read the name lettered on it under this one.
        cover={<ShowArt seasonId={`options-${seasonId}`} artUrl={h.show.backdropUrl ?? h.show.artUrl} name={short} bare className={`size-full ${h.show.backdropUrl ? "" : "scale-150 blur-xl"}`} />}
      >
        <Tiles>
          {show.couch && (
            <Tile
              data="invite"
              icon={UserPlus}
              label="Invite"
              onClick={() => {
                close();
                openCouchSheet({ kind: "invite", couchId: show.couch!.id, show: `${short}${seasonTail(h)}` });
              }}
            />
          )}
          {onCouch && (
            <Tile
              data="plan"
              icon={PlanIcon}
              label="Watch along"
              onClick={() => {
                close();
                openPlan({ kind: "new", seasonId, couchId: show.couch!.id });
              }}
            />
          )}
          {show.ready && <Tile data="how" icon={BookOpen} label="How it works" onClick={() => (close(), window.location.pathname.startsWith(`/show/${seasonId}/`) ? how.show() : nav.push(`${paths.show(seasonId)}?page=how-it-works`))} />}
          {[draft("snake"), draft("blind")].filter((g): g is DraftGame => !!g).map(draftTile)}
        </Tiles>

        <Rows flat data="show">
          <ValueRow data="notify" mark={<BellMark off={silent} />} title="Notifications" value={bellValue} onClick={() => (close(), setBell(true))} />
          {watched && (
            <ValueRow data="watched" icon={ListChecks} title="Watched" value={watched} onClick={() => (close(), openWhere(show))} />
          )}
          <ValueRow
            data="results"
            mark={<EyeMark shut={!resultsNow} />}
            title={sport ? "Scores" : "Results"}
            value={!p ? "…" : resultsNow ? "Straight away" : "After I watch"}
            unfolds={choosing === "results"}
            onClick={() => (setAsking(null), setChoosing(choosing === "results" ? null : "results"))}
          />
          {choosing === "results" && (
            <Under data="results-here">
              <Segmented<Results>
                label={`When ${name}'s ${sport ? "scores" : "results"} show`}
                options={[
                  { id: "wait", title: "After I watch" },
                  { id: "now", title: "Straight away" },
                ]}
                value={resultsNow ? "now" : "wait"}
                attrs={(id) => ({ "data-choice": `results-${id}` })}
                // Picking what your page says already takes the show's own setting away, so there's no third choice to learn.
                onPick={(id) => (id === "now" ? setAsking("now") : void save({ results: usualNow ? "wait" : null }, `${name}: after you watch`, { results: show.results }))}
              />
              {asking === "now" && (
                <Ask data="now" title={`Show ${name}'s ${sport ? "scores" : "results"} before you've watched?`} keep="Keep them hidden" go="Show them" onKeep={() => setAsking(null)} onGo={() => void save({ results: usualNow ? null : "now" }, `${name}: straight away`, { results: show.results })} />
              )}
            </Under>
          )}
          {canKeep && (
            <ValueRow data="new-episode" icon={CalendarClock} title={show.header?.show.kind === "awards" ? "When it airs" : "New episodes"} value={keep.value} unfolds={choosing === "keep"} onClick={() => (setAsking(null), setChoosing(choosing === "keep" ? null : "keep"))} />
          )}
          {canKeep && choosing === "keep" && (
            <Under data="new-episode">
              <Segmented<KeepUp>
                label={show.header?.show.kind === "awards" ? "When it airs" : "When a new episode airs"}
                options={KEEP.map(({ id, title }) => ({ id, title }))}
                value={keep.id}
                attrs={(id) => ({ "data-choice": `keep-${id}` })}
                onPick={(id) => (id === "auto" ? setAsking("auto") : void save({ keepUp: id }, `${name}: ${KEEP.find((k) => k.id === id)!.value.toLowerCase()}`, { keepUp: show.keepUp }))}
              />
              {asking === "auto" && (
                <Ask data="auto" title="Mark each one watched as it airs?" line="Its results show then too, even the week you watch late." keep="Keep asking" go="Mark watched" onKeep={() => setAsking(null)} onGo={() => void save({ keepUp: "auto" }, `${name}: marked watched as each one airs`, { keepUp: show.keepUp })} />
              )}
            </Under>
          )}
          {onCouch && (show.following || show.plays) && (
            <ToggleRow
              data="shared"
              mark={<EyeMark shut={!shared} />}
              title="My couch can see I watch it"
              on={shared}
              onChange={(on) => once() && void share({ following: true, private: !on }, on ? `${name}: your couch sees it` : `${name}: only you see it`, { following: show.following, private: show.watchingPrivately })}
            />
          )}
        </Rows>

        {(show.runs.length > 0 || (!!show.couch && show.games.length > 0) || me.isSuperAdmin) && (
          <Rows flat data="games" className="mt-3">
            {show.runs.length > 0 && <ValueRow data="runs" icon={KeyRound} title={show.runs.length === 1 ? "The game you run" : "Games you run"} value={needs.length ? null : String(show.runs.length)} due={needs.length > 0} href={paths.backstage(seasonId)} />}
            {!!show.couch && show.games.length > 0 && <ValueRow data="history" icon={History} title="Recent changes" href={paths.backstage(seasonId, "history")} />}
            {me.isSuperAdmin && <ValueRow data="desk" icon={Tv} title={show.header?.show.kind === "awards" ? "This show in Admin" : "This season in Admin"} href={paths.deskItem("season", seasonId)} />}
          </Rows>
        )}

        {show.plays && show.couch ? (
          <Rows flat data="leave" className="mt-3">
            <ActionRow
              leave
              data="leave"
              icon={LogOut}
              title={<span data-show-leave>{show.play?.filter((g) => g.you).length === 1 ? "Leave my game here" : "Leave my games here"}</span>}
              line={show.following ? "The show stays on your Home" : "The show comes off your Home too"}
              action={async () => {
                const out = await gameAdmin.leave(seasonId, show.couch!.id, true);
                close();
                setLeave(out);
              }}
            />
          </Rows>
        ) : show.following ? (
          <Rows flat data="leave" className="mt-3">
            <ActionRow
              leave
              data="remove"
              icon={X}
              title={<span data-show-remove>Take it off my Home</span>}
              action={async () => {
                const priv = show.watchingPrivately;
                await watching.follow(seasonId, { following: false });
                await afterWatching();
                close();
                // Off the show's own page, which is about to say you don't watch it; anywhere else, where you were.
                if (window.location.pathname.startsWith(`/show/${seasonId}`)) nav.push(paths.home);
                toast(`${short} is off your Home`, {
                  undo: async () => {
                    try {
                      await watching.follow(seasonId, { following: true, private: priv });
                      await afterWatching();
                    } catch (e) {
                      toast.quiet((e as Error).message);
                    }
                  },
                });
              }}
            />
          </Rows>
        ) : null}
      </OptionsSheet>
      <ShowNotifySheet seasonId={seasonId} open={bell} onOpenChange={setBell} nextAt={nextAt} finished={finished} />
      {/* Hard to undo, so a hold; never as a game's last Commissioner. */}
      <HoldSheet
        open={leave !== false}
        onOpenChange={(o) => !o && setLeave(false)}
        title="Leave all your games here?"
        consequence={
          leave
            ? `You leave ${leave.games.join(", ")}. ${leave.drafted ? "Your teams and points stay in the standings, but nobody plays them." : "Nothing's been drafted yet, so your seats just go."} You stay on the couch, and whoever runs the games can bring you back. To leave just one, use that game's own ⋯.`
            : null
        }
        problem={leave ? leave.problem : null}
        cta="leave"
        onConfirm={async () => {
          await gameAdmin.leave(seasonId, show.couch!.id);
          await afterReveal();
          toast("You've left the games here");
          nav.push(paths.home);
        }}
      />
    </>
  );
}
