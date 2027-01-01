"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, EyeOff } from "lucide-react";
import { kickerOf, nextWords, allOut, pillOf, wideOf, type AddingSeason, type Wide } from "@/lib/game/adding";
import { frameStyle, splitFrame, UNFRAMED } from "@/lib/art-frame";
import { longOver, seasonChoiceLine } from "@/lib/game/listing";
import { episodeWordFromTitles, epName, epTitle } from "@/lib/game/show-words";
import { useAiredEpisodes, useCurrentCouch, useHome, useListingSeason, type ListingHit } from "../data";
import { paths } from "../routes";
import { Switch } from "../settings/controls";
import { Go, GoLink } from "../ui/go";
import { plainField } from "../ui/plain-field";
import { FarChoices, type Standing } from "../welcome/how-far";
import { ListingsCredit } from "./search";
import type { SeasonPick, WhereSeason } from "./where";

// Add to my shows (the user, 2026-12-25: "let's polish that up so grandma knows and it feels like a modern UI that blends well with the rest of the
// app"; the drawing: board-lab/add-show.tsx on `game-board`). The show is its own head: its picture, its name big over the foot of it, which season at the
// name's right. How far you are is the season itself (welcome/how-far.tsx). One switch, and one yellow that says what you'll watch next. What happened in
// the ones that are out is looked up without asking (Getting it ready). On your list already: there's nothing to ask, only somewhere to go.
//
// It's a hook, not a component, as what it draws is a sheet's own parts (ui/sheet.tsx: its title, its head, what scrolls and its foot), and Add a show is
// one sheet from the search to here.

/** What's being added: a season that's here, or a show in the TV listings (`season`: one of its seasons picked by number, else the one it'd follow). */
export type Adding =
  | { kind: "season"; s: WhereSeason; /** Who's on it, where the caller knows (a show's own page); else the couch's, from Home. */ people?: Standing[]; /** Where they'd got to before, on one they've been on. */ start?: number }
  | { kind: "listing"; hit: ListingHit; season?: number | null };

/** What heads a show here, kept for the page after it's added (added.tsx). `season`: the pill's words. */
export interface Head {
  title: string;
  season: string | null;
  wide: Wide | null;
  id: string;
  poster: string | null;
}

const plain = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;

export function useAddIt(
  t: Adding | null,
  o: {
    /** Another of its seasons, by number. None: this one only. */
    onPick?: (number: number, hit: ListingHit) => void;
    /** Resolves once it's added; throws when it isn't. */
    onAdd: (seen: number, priv: boolean, head: Head) => Promise<unknown>;
    /** Gone to its page (the sheet closes). */
    onGo: () => void;
    /** What stands under one that was over long ago: something on now (search.tsx OnNowBeside). */
    beside?: ReactNode;
  }
): { title: string; hero: { art: ReactNode; kicker: ReactNode; aside: ReactNode }; body: ReactNode; foot: ReactNode } | null {
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const hit = t?.kind === "listing" ? t.hit : null;
  const own = t?.kind === "season" ? t.s : null;
  const tv = hit ? hit.tvmazeId : own?.tvmazeId != null && own.seasonNumber != null && o.onPick ? own.tvmazeId : null;
  const asked = t?.kind === "listing" ? (t.season ?? null) : null;
  const q = useListingSeason(tv, asked);
  // The last show's answer never stands in for this one's; the last season's does, dimmed, while this one's read.
  const data = q.data && q.data.hit.tvmazeId === tv ? q.data : undefined;
  const reading = !!hit && !!data && q.isPlaceholderData;
  const aired = useAiredEpisodes(own && !own.episodes && own.aired && /^[0-9a-f-]{36}$/i.test(own.seasonId) ? own.seasonId : null);

  // How far, asked anew of each season; hiding it holds for the show, whichever season it ends up being.
  const show = hit ? `tv-${hit.tvmazeId}` : (own?.seasonId ?? "");
  const listed = data?.season ?? null;
  const key = `${show}:${hit ? (listed?.number ?? "") : ""}`;
  const [answer, setAnswer] = useState({ key: "", seen: 0 });
  const [hidden, setHidden] = useState({ show: "", on: false });
  // Being added: it's on their list before the sheet's done with it, and it doesn't turn into "On your list" under the finger that added it.
  const [adding, setAdding] = useState("");
  if (!t && adding) setAdding("");
  if (!t) return null;

  const seen = answer.key === key ? answer.seen : t.kind === "season" ? (t.start ?? 0) : 0;
  const hideKey = tv != null ? `tv-${tv}` : show;
  const priv = hidden.show === hideKey && hidden.on;

  // The season, whichever way it came.
  const s: (AddingSeason & { id: string | null }) | null = own
    ? { aired: own.aired, total: own.total, status: own.status, premiere: own.premiere, next: own.next, lastAt: own.lastAt ?? own.episodes?.find((e) => e.number === own.aired)?.airAt, id: own.seasonId }
    : data
      ? { aired: listed?.aired ?? 0, total: listed?.episodeCount, status: listed?.status ?? "upcoming", premiere: listed?.premiere ?? null, next: listed?.next, lastAt: listed?.lastAt, id: listed?.hereId ?? null }
      : null;
  const mineOf = (number: number) => home?.shows.find((x) => tv != null && x.show.tvmazeId === tv && x.seasonNumber === number && (x.following || x.games.length)) ?? null;
  const yours = adding === key ? null : own ? home?.shows.find((x) => x.seasonId === own.seasonId && (x.following || x.games.length)) : listed ? (mineOf(listed.number) ?? home?.shows.find((x) => x.seasonId === listed.hereId && (x.following || x.games.length))) : null;

  const word = own?.episodeWord ?? (hit?.kind === "sport" ? (episodeWordFromTitles((data?.episodes ?? []).map((e) => e.title)) ?? "Event") : "Episode");
  // A match by its name, aloud; an episode's title only where it gives nothing away (schedule.ts stepEpisodes).
  const titles = own ? (own.episodes ?? aired.data?.episodes ?? []) : (data?.episodes ?? []);
  const names: Record<number, string> = Object.fromEntries(titles.filter((e) => e.title).map((e) => [e.number, e.title!.startsWith(word) ? e.title! : `${epTitle({ episode: word }, e.number)}: ${e.title}`]));
  if (own?.names) for (const n of Object.keys(own.names).map(Number)) names[n] = epName({ episode: word, names: own.names }, n);

  const on = s?.id ?? null;
  const people: Standing[] =
    (t.kind === "season" && t.people) ||
    (on && couch ? couch.members.filter((m) => m.userId !== home?.user.id && m.watching.includes(on) && m.at?.[on] != null).map((m) => ({ id: m.userId, name: m.name, seen: m.at![on] })) : []);

  // Which season: only where there's more than one, and somewhere to take a pick.
  const number = own ? (own.seasonNumber ?? null) : (asked ?? listed?.number ?? null);
  const more = !!data && data.seasons.length > 1 && !!o.onPick && number != null;
  const pick: SeasonPick | null = more
    ? {
        seasons: data.seasons,
        number: number!,
        mine: (n) => !!mineOf(n),
        onPick: (n) => n !== number && o.onPick!(n, data.hit),
      }
    : null;
  const waiting = !!own && tv != null && q.isLoading;

  // With no pill to say which, a season that's one of many is in its name.
  const alone = data ? data.seasons.length < 2 : false;
  const title = hit ? plain(hit.name) : pick || waiting || alone ? plain(own!.show) : own!.label;
  const wide = own ? wideOf({ ours: own.wideUrl, poster: own.artUrl }) : data ? (data.wide ?? wideOf({ poster: listed?.art ?? hit!.thumb })) : q.error ? wideOf({ poster: hit!.thumb }) : null;
  const better = own && !own.wideUrl && listed && listed.number === own.seasonNumber && data?.wide ? data.wide : wide;

  const poster = own ? own.artUrl : (listed?.art ?? hit!.thumb);
  const at = pick?.seasons.find((c) => c.number === pick.number);
  const add = async () => {
    setAdding(key);
    await o.onAdd(seen, !!couch && priv, { title, season: at ? pillOf(at) : null, wide: better, id: show, poster });
  };
  const off = !s || reading;
  const failed = !!q.error && !!hit && !data;
  return {
    title,
    hero: {
      art: <HeadArt key={better?.src ?? "none"} wide={own && !own.wideUrl && waiting ? null : better} id={show} poster={poster} />,
      kicker: s && !reading ? kickerOf(s, !!yours) : null,
      aside: pick ? <SeasonPill pick={pick} /> : waiting ? <span aria-hidden data-where-picking className="h-11 w-[112px] flex-none" /> : null,
    },
    body: (
      <div data-where-ask data-where={own?.label ?? `${title}${listed ? ` ${listed.number}` : ""}`} data-where-on-list={yours ? "" : undefined} aria-busy={off || undefined} className={s && (yours || s.aired === 0) ? "" : "pt-4"}>
        {failed ? (
          <p role="alert" className="type-body text-pretty">
            {(q.error as Error).message}
          </p>
        ) : !s ? (
          <Reading />
        ) : (
          !yours &&
          s.aired !== 0 && (
            <div className={`transition-opacity ${reading ? "pointer-events-none opacity-40" : ""}`}>
              <h3 className="type-section mb-2.5">How far are you?</h3>
              <FarChoices key={key} label={title} aired={s.aired} total={s.total} finished={allOut(s)} seen={seen} said word={word} names={names} people={people} onSay={(n) => setAnswer({ key, seen: n })} />
              {o.beside && longOver({ status: s.status, lastAt: s.lastAt, premiere: s.premiere }) && <div className="mt-6">{o.beside}</div>}
            </div>
          )
        )}
      </div>
    ),
    foot: (
      <>
        {/* (With the yellow, in sight however long the season is: nobody adds a thing they meant to hide for not having scrolled.) */}
        {couch && !yours && (s ? <HideIt on={priv} under={s.aired !== 0} onChange={(v) => setHidden({ show: hideKey, on: v })} /> : !failed && <span aria-hidden className="block h-[57px] border-t border-border" />)}
        {yours ? (
          <GoLink href={paths.show(yours.seasonId)} onClick={o.onGo} data-where-go-to>
            Go to show
          </GoLink>
        ) : failed ? (
          <Go action={() => q.refetch()} data-where-again>
            Try again
          </Go>
        ) : (
          <Go action={add} disabled={off} line={s && !reading ? nextWords(s, seen, word) : null} data-where-save>
            Add it
          </Go>
        )}
        {tv != null && <ListingsCredit small />}
      </>
    ),
  };
}

/** Its picture across the sheet's top: a colour of its own first, then the small one, then the whole one over it. One that doesn't come leaves its poster. */
export function HeadArt({ wide, id, poster }: { wide: Wide | null; id: string; poster: string | null }) {
  const [on, setOn] = useState(false);
  const [broken, setBroken] = useState(false);
  const w = broken && wide?.from !== "poster" ? wideOf({ poster }) : broken ? null : wide;
  const { src, frame } = splitFrame(w?.src);
  const style = frame ? frameStyle(frame) : { objectPosition: w?.from === "poster" ? "50% 20%" : `${UNFRAMED.header.x}% ${UNFRAMED.header.y}%` };
  return (
    <span data-head-art={w?.from ?? "none"} className="absolute inset-0" style={{ background: plainField(id) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- any host's */}
      {w?.small && <img src={splitFrame(w.small).src!} alt="" draggable={false} className="absolute inset-0 size-full object-cover" style={style} />}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- any host's
        <img
          key={src}
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          // (One that's in already never says it loaded.)
          ref={(el) => {
            if (el?.complete && el.naturalWidth) setOn(true);
          }}
          onLoad={() => setOn(true)}
          onError={() => (setOn(false), setBroken(true))}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-300 motion-reduce:transition-none ${on ? "" : "opacity-0"}`}
          style={style}
        />
      )}
    </span>
  );
}

/** Which season: a pill that says it, and the phone's own picker under the finger, each season as seasonChoiceLine says it, latest first. */
function SeasonPill({ pick }: { pick: SeasonPick }) {
  const at = pick.seasons.find((c) => c.number === pick.number);
  return (
    <label data-where-season={pick.number} className="nd-press relative flex h-11 max-w-[46%] flex-none items-center gap-1 rounded-[3px] bg-background/75 pl-3 pr-2.5 text-row font-bold focus-within:outline-2 focus-within:outline-foreground">
      <span aria-hidden className="truncate">{pillOf(at ?? { number: pick.number })}</span>
      <ChevronDown className="size-4 flex-none text-muted-foreground" strokeWidth={2.75} aria-hidden />
      {/* (16px: a phone zooms in on a smaller one.) */}
      <select data-where-season-pick aria-label="Which season" value={pick.number} onChange={(e) => pick.onPick(Number(e.target.value))} className="absolute inset-0 size-full cursor-pointer appearance-none bg-card text-body text-foreground opacity-0">
        {pick.seasons.map((c) => {
          const have = !!pick.mine?.(c.number);
          return (
            <option key={c.number} value={c.number} disabled={have && c.number !== pick.number}>
              {`${seasonChoiceLine(c)}${have ? " · On your list" : ""}`}
            </option>
          );
        })}
      </select>
    </label>
  );
}

/** The one switch. What it does is a tap on its name away, in a line. */
function HideIt({ on, under, onChange }: { on: boolean; under: boolean; onChange: (on: boolean) => void }) {
  const [why, setWhy] = useState(false);
  return (
    <div className={`mb-1.5 ${under ? "border-t border-border" : ""}`}>
      <div className="flex min-h-14 items-center gap-2.5">
        <button type="button" data-hide-why aria-label="Hide it from my couch: what it does" aria-expanded={why} onClick={() => setWhy(!why)} className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5 text-left text-row font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
          <EyeOff className="size-5 flex-none text-muted-foreground" strokeWidth={2.5} aria-hidden />
          Hide it from my couch
        </button>
        <button type="button" role="switch" aria-checked={on} aria-label="Hide it from my couch" data-setting="where-private" data-on={on ? "on" : "off"} onClick={() => onChange(!on)} className="nd-press grid h-14 flex-none place-items-center rounded-[4px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
          <Switch on={on} />
        </button>
      </div>
      {why && (
        <p data-hide-line role="status" className="type-small -mt-1 pb-2 pl-[30px] text-muted-foreground">
          Only you see that you watch it. Chat and games still work.
        </p>
      )}
    </div>
  );
}

/** While the listing's read: the question's own shape, so little moves when it's in. */
const Reading = () => (
  <div data-where-reading aria-hidden className="animate-pulse">
    <span className="block h-6 w-44 rounded-[3px] bg-foreground/[.07]" />
    <span className="mt-2.5 grid grid-cols-2 gap-1.5">
      <i className="h-14 rounded-[4px] bg-foreground/[.07]" />
      <i className="h-14 rounded-[4px] bg-foreground/[.07]" />
    </span>
    <span className="mt-[46px] grid grid-cols-7 gap-1">
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} className="h-12 rounded-[3px] bg-foreground/[.07]" />
      ))}
    </span>
  </div>
);
