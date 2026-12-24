"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { seasonChoiceLine, type SeasonChoice } from "@/lib/game/listing";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { useAiredEpisodes, type CatalogSeason, type KeepUp, type StepEpisode } from "../data";
import { SwitchRow } from "../settings/controls";
import { Btn, Stepper } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { whereCap, whereLabel } from "../way-in";

// Where you are in a season (docs/PLAN-new-design.md step 9 part 2's first run, step 10 part 1's show space): a stepper
// from Haven't started to what's aired, never past it (the guard shows nothing after it: guard.ts). A season you play has
// none: where you are moves as you reveal each episode.
// Each step says which episode it is: when it aired, and its title once you've seen it (a sport's always: its titles are the
// matchups). I'm up to date (I've watched them all, on the ledger) jumps to the latest and turns nothing else on (settings Round 2,
// C14): what happens when a new episode airs is the show's settings page's ("When a new episode airs"), with Ask the default.
// `pick` (Add a show): which season, when the show's listing has more than one (the user, 2026-11-05: Below Deck came up as
// its 13th, with no way to an earlier one): a picker under the row, each season with its name or when it aired; the row,
// the stepper and the rest are the season picked, read from its listing while the picker says so.

export type SeasonPick = { seasons: SeasonChoice[]; number: number; onPick: (n: number) => void; reading?: boolean };

export type WhereSeason = Pick<CatalogSeason, "seasonId" | "label" | "show" | "artUrl" | "artPosition" | "aired" | "status" | "premiere"> & {
  /** Its show's TV listing, when it has one (Add a show adds from it if the season's gone since the list was read). */
  tvmazeId?: number | null;
  /** Its number, for the season picker (Add a show's) to start from. */
  seasonNumber?: number | null;
  /** Its aired episodes, when the caller has them (a TV listing's); else read for a season that's here. */
  episodes?: StepEpisode[];
  /** What the show calls an episode ("Game": lib/game/show-words.ts); Episode when not known. */
  episodeWord?: string;
  /** Its short word ("Ep"), for the ledger's lines. */
  epWord?: string;
  /** A team's season: each game's name (show-words.ts epName), said in place of "Game 4". */
  names?: Record<number, GameLabel> | null;
  /** How many episodes it has, when known, and the next to air: the ledger's Still to air. */
  total?: number | null;
  next?: { number: number; airAt: string | null } | null;
  /** A season you play: the next episode of yours whose results are in, and the last. */
  reveal?: number | null;
  revealTo?: number | null;
  /** Who left in each episode you've seen (the show's own read, through your mark): the ledger's faces. */
  outs?: Record<number, { name: string; photo: string | null }[]>;
};

/** An episode of the season by name: a team's game ("Chiefs at Bills"), else "Episode 4" / "Ep 4" as before. */
const nameOf = (s: Pick<WhereSeason, "episodeWord" | "epWord" | "names">, n: number, form: "long" | "short" = "long") =>
  epName({ episode: s.episodeWord ?? "Episode", ep: s.epWord ?? "Ep", names: s.names }, n, form);

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** "Game 2: Rays at Brewers · Sat, Oct 24", "Episode 5 · Tue, Oct 20": which episode a step is. */
function stepLine(ep: StepEpisode | undefined, s: Pick<WhereSeason, "episodeWord" | "epWord" | "names">): string | null {
  if (!ep) return null;
  const day = ep.airAt ? new Date(ep.airAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : null;
  return [ep.title ?? nameOf(s, ep.number), day].filter(Boolean).join(" · ");
}

/** One season's row: its art, where you are in words (and which episode that is), and the stepper (none before its premiere). */
export function WhereRow({
  s,
  seen,
  onChange,
  fixed,
  line,
  episodes,
}: {
  s: WhereSeason;
  seen: number;
  onChange: (n: number) => void;
  fixed?: boolean;
  line?: string;
  episodes?: StepEpisode[];
}) {
  const step = seen > 0 ? stepLine(episodes?.find((e) => e.number === seen), s) : null;
  return (
    <div className="flex min-h-[76px] items-center gap-3 border-t border-border py-2 first:border-t-0" data-where={s.label}>
      <ShowArt seasonId={`where-${s.seasonId}`} artUrl={s.artUrl} name={s.show[0]} position={s.artPosition} className="h-12 w-16 flex-none rounded-[3px] text-[22px]" />
      <div className="min-w-0 flex-1">
        <b className="type-caption block truncate text-[17px]">{s.label}</b>
        <small className="block text-[12px] leading-snug text-muted-foreground" data-where-line>
          {line ?? whereLabel(s, seen)}
        </small>
        {step && (
          <small className="block text-[12px] leading-snug font-semibold" data-where-step>
            {step}
          </small>
        )}
      </div>
      {!fixed && s.aired !== 0 && <Stepper value={seen} max={whereCap(s.aired)} label={s.label} onChange={onChange} />}
    </div>
  );
}

/**
 * Asking where someone is before a show goes on their list (Add a show; moving it later is where-you-are.tsx): the row, I'm up to date, a line
 * on what happens as new episodes air, and the one button. `plays`: they play it, so there's nothing to set here. `keepUp`: how it keeps up now
 * (said in the line; set on the show's settings page since settings Round 2). `couch`: Add a show offers Hide it from my couch (A8) while you're
 * on one; `onSave`'s second answer is that switch.
 */
export function WhereAsk({
  s,
  start,
  plays,
  keepUp = "off",
  cta,
  busy,
  lookUp,
  pick,
  onList,
  onSave,
  couch,
}: {
  s: WhereSeason;
  start: number;
  plays?: boolean;
  keepUp?: KeepUp;
  cta: string;
  busy?: boolean;
  /** Add a show's: ask whether to look up the episodes that are out (Getting it ready, docs/PLAN-getting-it-ready.md). */
  lookUp?: boolean;
  /** Add a show's: which of the listing's seasons, when it has more than one. */
  pick?: SeasonPick;
  /** Add a show's: this season's on your list already (the user, 2026-11-05: the row still opens, so another season can be
   *  picked here); nothing to set, and no save until a different one is. */
  onList?: boolean;
  /** Add a show's, on a couch: offer Hide it from my couch (settings Round 2, A8). */
  couch?: boolean;
  /** `priv`: hide it from your couch; `episodes`: look up the ones that are out (on unless switched off). */
  onSave: (seen: number, priv: boolean, episodes: boolean) => void;
}) {
  const cap = whereCap(s.aired);
  const [seen, setSeen] = useState(Math.min(start, cap));
  const [priv, setPriv] = useState(false);
  const [lookAll, setLookAll] = useState(true);
  const read = useAiredEpisodes(!plays && !s.episodes && isUuid(s.seasonId) && s.aired !== 0 ? s.seasonId : null);
  const episodes = s.episodes ?? read.data?.episodes;
  // What happens as new episodes air is for a season still on: a finished one has nothing new.
  const canLive = s.status !== "completed";
  const word = (s.episodeWord ?? "Episode").toLowerCase();
  if (plays) {
    return (
      <div data-where-plays>
        <WhereRow s={s} seen={start} onChange={() => {}} fixed />
        <p className="mt-3 text-detail leading-normal text-muted-foreground">
          You play {s.show}, so where you are moves as you reveal each episode on Tonight. Nothing past it shows, here or in your games.
        </p>
      </div>
    );
  }
  const reading = !!pick?.reading;
  if (onList) {
    return (
      <div data-where-ask data-where-on-list>
        <div className={reading ? "pointer-events-none opacity-40 transition-opacity" : "transition-opacity"}>
          <WhereRow s={s} seen={start} onChange={() => {}} fixed line="On your list" />
        </div>
        {pick && pick.seasons.length > 1 && <SeasonPicker pick={pick} />}
        <p className="mt-3 text-detail leading-normal text-muted-foreground">
          {s.label} is already on your list{pick && pick.seasons.length > 1 ? ": pick another season to add that one" : ""}. Where you are in it is on its show page.
        </p>
        <Btn tone="must" wide className="mt-4" data-where-save disabled>
          Already on your list
        </Btn>
      </div>
    );
  }
  return (
    <div data-where-ask aria-busy={reading || undefined}>
      <div className={reading ? "pointer-events-none opacity-40 transition-opacity" : "transition-opacity"}>
        <WhereRow s={s} seen={seen} onChange={setSeen} episodes={episodes} />
      </div>
      {pick && pick.seasons.length > 1 && <SeasonPicker pick={pick} />}
      {s.aired !== 0 && s.aired != null && seen < cap && (
        <Btn wide className="mt-2" data-where-up-to-date onClick={() => setSeen(cap)}>
          I&rsquo;m up to date
        </Btn>
      )}
      {canLive && (
        <p data-where-airs={keepUp} className="mt-3 text-detail leading-normal text-muted-foreground">
          {keepUp === "auto"
            ? `Each new ${word} counts as watched as it airs.`
            : `When a new ${word} airs, Tonight asks if you've seen it.`}
          {" Change it on the show's ⋯."}
        </p>
      )}
      {couch && (
        <div className="mt-2">
          <SwitchRow
            data="where-private"
            on={priv}
            title="Hide it from my couch"
            line={priv ? "Only you see it. Chat and the games still work" : "Your couch sees you watch it and how far you are"}
            onChange={setPriv}
          />
        </div>
      )}
      {/* The user (2026-11-01): with several out, you should be asked to get them all, not one at a time as you watch. */}
      {lookUp && !!s.aired && (
        <div className="mt-2">
          <SwitchRow
            data="where-look-up"
            on={lookAll}
            title={s.aired === 1 ? `Look up the ${(s.episodeWord ?? "Episode").toLowerCase()} that's out` : `Look up all ${s.aired} that are out`}
            line={lookAll ? "What happened in each, there once you've seen it. It takes a few minutes; you can carry on" : "Off: look them up later from its Episodes"}
            onChange={setLookAll}
          />
        </div>
      )}
      <p className="mt-2 text-detail leading-normal text-muted-foreground">Nothing past where you are shows: results, stats, the couch&rsquo;s chat. Change it any time.</p>
      <Btn tone="must" wide className="mt-4" data-where-save disabled={busy || reading} onClick={() => onSave(seen, !!couch && priv, !!lookUp && lookAll)}>
        {busy ? "Saving…" : cta}
      </Btn>
    </div>
  );
}

/** Which season: the phone's own picker (a select), each season as seasonChoiceLine says it, latest first. */
function SeasonPicker({ pick }: { pick: SeasonPick }) {
  return (
    <label
      data-where-season={pick.number}
      className="mt-2 flex min-h-12 items-center gap-2.5 rounded-[4px] bg-background px-3 outline-1 -outline-offset-1 outline-input focus-within:outline-2 focus-within:outline-chyron"
    >
      <span className="flex-none text-body-small font-semibold">Season</span>
      <select
        data-where-season-pick
        aria-label="Which season"
        value={pick.number}
        onChange={(e) => pick.onPick(Number(e.target.value))}
        className="min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent py-2.5 text-row font-semibold outline-none"
      >
        {pick.seasons.map((c) => (
          <option key={c.number} value={c.number}>
            {seasonChoiceLine(c)}
          </option>
        ))}
      </select>
      <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
    </label>
  );
}
