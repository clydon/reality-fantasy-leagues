"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { seasonChoiceLine, type SeasonChoice } from "@/lib/game/listing";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { useAiredEpisodes, type CatalogSeason, type StepEpisode } from "../data";
import { SwitchRow } from "../settings/controls";
import { Btn } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { whereCap, whereLabel } from "../way-in";
import { FarChoices } from "../welcome/how-far";

// Adding a show (Add a show, and a TV listing's Add to my shows): which one, then how far you are, in words, as the first evening asks it
// (welcome/how-far.tsx), never past what's aired (the guard shows nothing after it: guard.ts). Moving it later is where-you-are.tsx's; a season
// you play has none: where you are moves as you reveal each episode.
// Partway says which episode that is: when it aired, and its title (a sport's: the matchup).
// `pick` (Add a show): which season, when the show's listing has more than one (the user, 2026-11-05: Below Deck came up as
// its 13th, with no way to an earlier one): a picker over everything, since how far you are is of the season picked, each season with its name or when
// it aired; the row, the choices and the rest are that season's, read from its listing while the picker says so.

/** `mine`: which of them, by number, are on your list already (there, and not to be picked). */
export type SeasonPick = { seasons: SeasonChoice[]; number: number; onPick: (n: number) => void; reading?: boolean; mine?: (n: number) => boolean };

export type WhereSeason = Pick<CatalogSeason, "seasonId" | "label" | "show" | "artUrl" | "artPosition" | "aired" | "status" | "premiere"> & {
  /** Its show's TV listing, when it has one (Add a show adds from it if the season's gone since the list was read). */
  tvmazeId?: number | null;
  /** Its number, for the season picker (Add a show's) to start from. */
  seasonNumber?: number | null;
  seasonCalled?: string | null;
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

/** One season's row, with nothing to set: its art and where you are in words. */
function WhereRow({ s, seen, line }: { s: WhereSeason; seen: number; line?: string }) {
  return (
    <div className="flex min-h-[76px] items-center gap-3 border-t border-border py-2 first:border-t-0" data-where={s.label}>
      <ShowArt seasonId={`where-${s.seasonId}`} artUrl={s.artUrl} name={s.show[0]} position={s.artPosition} className="h-12 w-16 flex-none rounded-[3px] text-[22px]" />
      <div className="min-w-0 flex-1">
        <b className="type-caption block truncate text-[17px]">{s.label}</b>
        <small className="block text-[12px] leading-snug text-muted-foreground" data-where-line>
          {line ?? whereLabel(s, seen)}
        </small>
      </div>
    </div>
  );
}

/**
 * Asking how far someone is before a show goes on their list: the show, how far in words, and the one button. `plays`: they play it, so there's
 * nothing to set here. `couch`: Add a show offers Hide it from my couch (A8) while you're on one; `onSave`'s second answer is that switch.
 */
export function WhereAsk({
  s,
  start,
  plays,
  cta,
  busy,
  lookUp,
  pick,
  picking,
  onList,
  onSave,
  couch,
}: {
  s: WhereSeason;
  start: number;
  plays?: boolean;
  cta: string;
  busy?: boolean;
  /** Add a show's: ask whether to look up the episodes that are out (Getting it ready, docs/PLAN-getting-it-ready.md). */
  lookUp?: boolean;
  /** Add a show's: which of the listing's seasons, when it has more than one. */
  pick?: SeasonPick;
  /** Its seasons are still being asked for: their place is kept, so nothing moves under a finger when they come. */
  picking?: boolean;
  /** Add a show's: this season's on your list already (the user, 2026-11-05: the row still opens, so another season can be
   *  picked here). Whoever has it wants another, so which one is asked with none chosen, and nothing saves until one is. */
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
  if (plays) {
    return (
      <div data-where-plays>
        <WhereRow s={s} seen={start} />
        <p className="mt-3 text-detail leading-normal text-muted-foreground">
          You play {s.show}, so where you are moves as you reveal each episode on Tonight. Nothing past it shows, here or in your games.
        </p>
      </div>
    );
  }
  const reading = !!pick?.reading;
  const seasons = pick && pick.seasons.length > 1 ? <SeasonPicker pick={pick} /> : picking ? <PickerPlate /> : null;
  if (onList && seasons) {
    return (
      <div data-where-ask data-where-on-list aria-busy={reading || undefined}>
        <p className="mb-3 text-body-small leading-normal text-muted-foreground">{s.label} is already on your list. Pick another to add it too.</p>
        {pick && pick.seasons.length > 1 ? <SeasonPicker pick={pick} open={!reading} /> : seasons}
        <Btn tone="must" wide data-where-save disabled>
          {cta}
        </Btn>
      </div>
    );
  }
  if (onList) {
    return (
      <div data-where-ask data-where-on-list>
        <WhereRow s={s} seen={start} line="On your list" />
        <p className="mt-3 text-detail leading-normal text-muted-foreground">{s.label} is already on your list. Where you are in it is on its show page.</p>
        <Btn tone="must" wide className="mt-4" data-where-save disabled>
          Already on your list
        </Btn>
      </div>
    );
  }
  const step = seen > 0 ? stepLine(episodes?.find((e) => e.number === seen), s) : null;
  return (
    <div data-where-ask aria-busy={reading || undefined}>
      {seasons}
      <div className={reading ? "pointer-events-none opacity-40 transition-opacity" : "transition-opacity"}>
        {/* The show itself, so there's no doubt which; then how far, in words, as the first evening asks it (welcome/how-far.tsx). */}
        <div data-where={s.label} className="mb-4 flex items-center gap-3.5">
          <ShowArt seasonId={`where-${s.seasonId}`} artUrl={s.artUrl} name={s.show[0]} position={s.artPosition} className="h-[96px] w-16 flex-none rounded-[4px] text-num" />
          <span className="min-w-0 flex-1">
            <b className="line-clamp-2 text-body font-bold leading-tight">{s.label}</b>
            <small data-where-line className="mt-1 block text-detail leading-snug text-muted-foreground">
              {s.aired === 0 ? whereLabel(s, seen) : "We hide what you haven’t seen yet: results, stats and your couch’s chat"}
            </small>
            {step && (
              <small data-where-step className="mt-1 block text-detail font-semibold leading-snug">
                {step}
              </small>
            )}
          </span>
        </div>
        {s.aired !== 0 && <FarChoices key={s.seasonId} label={s.label} aired={s.aired} finished={s.status === "completed"} seen={seen} said word={s.episodeWord} onSay={setSeen} />}
      </div>
      {couch && (
        <div className="mt-2">
          <SwitchRow
            data="where-private"
            on={priv}
            title="Hide it from my couch"
            line={priv ? "Only you see it. Chat and the games still work" : "Off: your friends see you watch it, and how far you are"}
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
            title={s.aired === 1 ? `Get what happened in the ${(s.episodeWord ?? "Episode").toLowerCase()} that’s out` : `Get what happened in all ${s.aired} ${(s.episodeWord ?? "Episode").toLowerCase()}s`}
            line={lookAll ? "Each one shows once you’ve seen it" : "Off: look them up later from its Episodes"}
            onChange={setLookAll}
          />
        </div>
      )}
      <Btn tone="must" wide className="mt-4" data-where-save disabled={busy || reading} onClick={() => onSave(seen, !!couch && priv, !!lookUp && lookAll)}>
        {busy ? "Saving…" : cta}
      </Btn>
    </div>
  );
}

/** Where the season picker will be. */
export const PickerPlate = () => <span aria-hidden data-where-picking className="mb-4 block h-12 animate-pulse rounded-[4px] bg-background" />;

/** Which season: the phone's own picker (a select), each season as seasonChoiceLine says it, latest first. `open`: none is
 *  chosen yet, so it's the one thing to tap and has the screen's yellow. */
function SeasonPicker({ pick, open = false }: { pick: SeasonPick; open?: boolean }) {
  const on = open ? null : pick.seasons.find((c) => c.number === pick.number);
  return (
    <label
      data-where-season={open ? "" : pick.number}
      className={`mb-4 flex items-center gap-2.5 rounded-[4px] bg-background px-3 -outline-offset-1 focus-within:outline-2 focus-within:outline-chyron ${open ? "min-h-14 outline-2 outline-chyron" : "min-h-12 outline-1 outline-input"}`}
    >
      {/* ("Season 51: The Open Era" says it already; "New Blood" doesn't.) */}
      {on && !/^Season /.test(seasonChoiceLine(on)) && <span className="flex-none text-body-small font-semibold">Season</span>}
      <select
        data-where-season-pick
        aria-label="Which season"
        value={open ? "" : pick.number}
        onChange={(e) => pick.onPick(Number(e.target.value))}
        className="min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent py-2.5 text-row font-semibold outline-none"
      >
        {open && (
          <option value="" disabled hidden>
            Pick a season
          </option>
        )}
        {pick.seasons.map((c) => {
          const have = !!pick.mine?.(c.number);
          return (
            <option key={c.number} value={c.number} disabled={have}>
              {`${seasonChoiceLine(c)}${have ? " · On your list" : ""}`}
            </option>
          );
        })}
      </select>
      <ChevronDown className={`flex-none ${open ? "size-5 text-foreground" : "size-4 text-muted-foreground"}`} aria-hidden />
    </label>
  );
}
