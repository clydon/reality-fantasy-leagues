import { called as first } from "@/lib/game/cast-name.js";
import { replaceWords } from "@/lib/game/replace-words.js";
import { draftSoonWords, draftWhen } from "./draft-words";
import type { DraftGame, GameView, Move, WaiverWeek } from "../data";
import { ordinal } from "../games";
import { paths } from "../routes";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { andList } from "@/lib/game/modules";
import { surname } from "@/lib/sports/matchup-game";
import { lineupDueLine, lineupDueTitle } from "@/lib/sports/lineup-words";
import type { MovesTab } from "./moves";
import { beatWords, placesIn, placesLeft, placesWaiting, whenOf } from "./replace/turn";

// Your move in a game, as the Games tab's card under the game's name says it (the user, 2026-10-31: option D of the "Your moves
// on Games" canvas): what you've set or what's due, and one tap to it. The most pressing of a game's moves wins: anything due
// before anything already set, then a draft that isn't done, the mid-season draft (waivers: someone of yours to replace, your
// claim, optional swaps), the week's lineup or pick, and last a swap window set for a later episode. Nothing to show: null.
// Pure, for the tests.

export interface YourMove {
  /** What it's about (the card's data-your-move, for checks). */
  kind: "draft" | "waivers" | "swaps" | "lineup" | "pick" | "twist";
  title: string;
  line: string;
  /** Castaways to show (ids of the game's cast), and which of them are out (shown faded). */
  faces: string[];
  out: string[];
  /** Empty places after them: a lineup or a team still to fill. */
  empty: number;
  action: string;
  /** It needs you now: the one yellow. */
  due: boolean;
  /** Your moves on this game's tab, a page of its own (the draft room, Waivers), or the pick of somebody new (replace/open.ts). */
  go: { tab: MovesTab } | { href: string } | { pick: true };
}

export interface MoveContext {
  seasonId: string;
  /** The show's word for an episode ("Episode", "Game"). */
  episode: string;
  /** A sport's games by name ("Chiefs at Bills"): show-words.ts epName. */
  names?: Record<number, GameLabel> | null;
  /** A sport's season (its league, "basketball/nba"): its players said by surname. A one-game season sends no `names`. */
  sport?: string | null;
  /** A time as the app says it ("Wed 8:00 PM"): clock.ts airTime. */
  when: (iso: string) => string;
  draft?: DraftGame;
  waivers?: WaiverWeek;
  /** The top scorer's twist, while it's yours to choose (the home's move of that kind: only the server knows). */
  twist?: Move;
}

const names = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** This game's moves, most pressing first. None once it's over, or once your seat can't score any more (seat-done.js). */
export function movesOf(g: GameView, o: MoveContext): YourMove[] {
  if (g.over || g.done) return [];
  const E = o.episode;
  // Mid-sentence: a team's game by its matchup ("Chiefs at Bills"), a show's by its whole word ("Episode 4").
  const epAt = (n: number) => epName({ episode: o.episode, ep: o.episode, names: o.names }, n, "short");
  // A show's cast by first name; a sport's players (a season with games by name) by surname, as everywhere a player shows.
  const castName = (id: string | null | undefined) => {
    const name = g.cast.find((c) => c.id === id)?.name;
    return !name ? "someone" : o.sport || o.names ? surname(name) : first(name);
  };
  const found: YourMove[] = [];

  // The draft, until it's done (the room has the rest).
  const d = o.draft;
  if (d && d.phase !== "done" && d.you) {
    const href = `${paths.showPage(o.seasonId, d.kind === "blind" ? "blind" : "draft")}?game=${g.leagueId}`;
    const mine = d.teams.find((t) => t.playerId === d.you)?.castawayIds ?? [];
    const faces = mine.slice(0, 3);
    const room = { kind: "draft" as const, faces, out: [], empty: Math.max(0, Math.min(3, d.size) - faces.length), go: { href } };
    const seat = (id: string | undefined) => d.seats.find((s) => s.playerId === id)?.name ?? "Someone";
    // Whose sheets aren't in, in a draft made in secret (picks or bids): by name, as every other view says it.
    const waiting = andList(d.seats.filter((s) => !d.locked.includes(s.playerId)).map((s) => first(s.name)));
    if (d.revealFirst) {
      found.push({ ...room, title: `Reveal ${epAt(d.revealFirst)} first`, line: "Who's left to draft depends on it", action: "Draft room", due: false });
    } else if (d.phase === "waiting") {
      // Before it starts (docs/design-round/draft-start-spec.md): whoever runs it has it to start (due: nobody can pick until they
      // do); everyone else is told who it waits for, or when it starts, in the strip's own words (draft-words.ts).
      const place = d.turns.indexOf(d.you);
      const soon = draftSoonWords({ kind: d.kind, at: d.scheduledAt, waits: d.waits, runBy: d.runBy, startDue: d.startDue, late: d.late, needs: d.startNeeds }, d.commissioner, (iso) => draftWhen(iso), E === "Episode" ? "Ep" : E);
      found.push({
        ...room,
        title: soon.title,
        line: soon.due ? soon.line : d.kind === "blind" ? "Pick in private, reveal together" : place >= 0 ? `You pick ${ordinal(place + 1)} · star who you want first` : "Star who you want first",
        action: "Draft room",
        due: soon.due,
      });
    } else if (d.kind === "auction") {
      found.push(
        d.locked.includes(d.you)
          ? { ...room, title: "Your bids are in", line: `Waiting for ${waiting} · change until everyone's in`, action: "Change", due: false }
          : { ...room, title: "Place your bids", line: `$${d.auction?.total ?? 100} for a team of ${d.size}, in secret`, action: "Bid", due: true }
      );
    } else if (d.kind === "blind") {
      const locked = d.locked.includes(d.you);
      found.push(
        locked
          ? { ...room, title: "You're in", line: `Waiting for ${waiting} · change until everyone's in`, action: "Edit", due: false }
          : { ...room, title: "Pick your team in private", line: "Reveal together once everyone's in", action: "Pick", due: true }
      );
    } else if (d.clock?.playerId === d.you) {
      const last = d.picks.at(-1);
      found.push({
        ...room,
        title: `Your turn · round ${d.clock.round}`,
        line: last?.castawayId ? `${first(seat(last.playerId))} just took ${castName(last.castawayId)}` : "First pick of the draft",
        action: "Draft",
        due: true,
      });
    } else {
      found.push({
        ...room,
        title: d.clock ? `${first(seat(d.clock.playerId))} is picking · round ${d.clock.round}` : "The draft is on",
        line: `Your team: ${mine.length} of ${d.size}`,
        action: "Draft room",
        due: false,
      });
    }
  }

  // Somebody of yours is out: pick someone new, there and then (docs/design-round/replacements-spec.md). Then who came in, till the next one's results; and
  // if you'd forgotten, that it was the app that picked; or, where a friend goes first, who you've picked and by when you'll know.
  const w = o.waivers;
  const turn = w?.asYouGo ? w.turn : null;
  if (turn) {
    const left = placesLeft(turn), made = placesIn(turn), waits = placesWaiting(turn);
    const when = whenOf(turn, { episode: o.episode, ep: o.episode, names: o.names });
    const base = { kind: "waivers" as const, empty: 0, go: { pick: true as const } };
    if (left.length)
      found.push({ ...base, title: replaceWords(left.map((p) => p.out.name)), line: when.by.replace(/^b/, "B"), faces: left.map((p) => p.out.id), out: left.map((p) => p.out.id), action: "Pick", due: true });
    else if (waits.length)
      found.push({ ...base, title: waits.length > 2 ? `You picked ${waits.length} new people` : `You picked ${names(waits.map((p) => p.asked!.name))} for ${names(waits.map((p) => p.out.name))}`, line: when.knows ? `You’ll know by ${when.knows}` : "", faces: waits.map((p) => p.asked!.id), out: [], action: "Change", due: false });
    // (Once they've started watching, only what they didn't choose is news.)
    else if (made.length && (turn.open || made.some((p) => p.how === "app")))
      found.push({
        ...base,
        title: made.length > 2 ? `${made.length} new people are in` : `${names(made.map((p) => p.now!.name))}${made.length > 1 ? " are" : "’s"} in for ${names(made.map((p) => p.out.name))}`,
        line: made.length === 1 && made[0].beat ? beatWords(made[0].beat) : made.some((p) => p.how === "app") ? "The app’s pick" : `Change it until ${when.until}`,
        faces: made.map((p) => p.now!.id),
        out: [],
        action: turn.open ? "Change" : "See",
        due: false,
        ...(turn.open ? {} : { go: { href: `${paths.gamePage(o.seasonId, g.leagueId)}?page=replacements` } }),
      });
  }

  // The mid-season draft (waivers): someone of yours to replace, your claim, optional swaps. A week waiting on a reveal says
  // nothing here (it would hint at who left).
  if (w && !w.revealFirst && w.stage === "open" && w.period) {
    const href = `${paths.showPage(o.seasonId, "waivers")}?game=${g.leagueId}`;
    const by = (id: string) => first((w.team.find((f) => f.id === id) ?? w.free.find((f) => f.id === id))?.name ?? castName(id));
    const closes = w.period.due ? o.when(w.period.due) : null;
    const stillIn = w.team.filter((f) => f.out == null).map((f) => f.id);
    // A show says it plainly ("Replace Kilby", "Choose by Tue 8 PM"); waivers and claims are the Waivers page's words, and a sport's.
    const sport = !!(o.sport || o.names);
    if (w.replace.length && !w.nobodyFree) {
      const claims = w.replace.map((id) => ({ drop: id, add: w.spots.find((s) => s.dropId === id)?.addIds[0] ?? null }));
      if (claims.every((c) => c.add)) {
        const one = claims.length === 1;
        found.push({
          kind: "waivers",
          title: one ? `${by(claims[0].add!)} for ${by(claims[0].drop)}` : sport ? "Your claims are in" : "Your choices are in",
          line: sport ? (closes ? `Runs ${closes} · change until then` : "Change until it runs") : closes ? `You find out ${closes} · change it until then` : "Change it until you find out",
          faces: one ? [claims[0].drop, claims[0].add!] : claims.map((c) => c.add!).slice(0, 3),
          out: one ? [claims[0].drop] : [],
          empty: 0,
          action: "Edit",
          due: false,
          go: { href },
        });
      } else {
        found.push({
          kind: "waivers",
          title: `Replace ${names(w.replace.map(by))}`,
          line: sport ? (closes ? `Claims close ${closes}` : "Pick who comes in") : closes ? `Choose by ${closes}` : "Choose who comes in",
          faces: [...w.replace, ...stillIn].slice(0, 3),
          out: w.replace,
          empty: 0,
          action: sport ? "Claim" : "Choose",
          due: true,
          go: { href },
        });
      }
    } else if (w.period.window && w.swapsLeft > 0) {
      found.push({
        kind: "swaps",
        title: "Optional add/drops open",
        line: `${closes ? `Until ${closes} · ` : ""}swap up to ${w.swapsLeft}`,
        faces: stillIn.slice(0, 3),
        out: [],
        empty: 0,
        action: "Add/drop",
        due: false,
        go: { href },
      });
    }
  }

  // The claims have run and someone of yours is still to replace: whoever's free, first come, till the week closes. Home and the strip
  // said so and the card said nothing (the due check, 2026-12-23). (Not somebody catching up: who's free has moved on past what they see.)
  if (w && !g.catchingUp && !w.revealFirst && w.stage === "processed" && w.freeAgency && w.replace.length && w.free.length) {
    found.push({
      kind: "waivers",
      title: `Replace ${names(w.replace.map((id) => first((w.team.find((f) => f.id === id))?.name ?? castName(id))))}`,
      line: `First to choose gets them${w.period?.until ? ` · until ${o.when(w.period.until)}` : ""}`,
      faces: w.replace.slice(0, 3),
      out: w.replace,
      empty: 0,
      action: "Choose",
      due: true,
      go: { href: `${paths.showPage(o.seasonId, "waivers")}?game=${g.leagueId}` },
    });
  }

  // Behind in a game played together, your week locked and a later one still open with nothing in it (game-view.ts `ahead`): the strip's
  // move, to the game's page, whose row asks before showing who's still in.
  if (g.ahead && !g.ahead.has && (g.lineup || g.pick)) {
    const isPick = !g.lineup;
    found.push({
      kind: isPick ? "pick" : "lineup",
      title: isPick ? `Make your ${epAt(g.ahead.episode)} pick` : `Set your ${epAt(g.ahead.episode)} lineup`,
      line: g.ahead.locksAt ? `Locks ${o.when(g.ahead.locksAt)}` : "Locks at airtime",
      faces: [],
      out: [],
      empty: 1,
      action: isPick ? "Pick" : "Set",
      due: true,
      go: { href: paths.gamePage(o.seasonId, g.leagueId) },
    });
  }

  // Playing at your own pace (docs/PLAN-own-pace-games.md): the episode aired and you haven't watched it, so its move is still yours
  // until you start watching it, in the episode-night strip's words, named by that moment (docs/design-round/strip-night-spec.md).
  // Something missing is the yellow; a full lineup carried in from last week is set, as before airtime (the user, 2026-11-19).
  const late = g.late;
  const lateWhy = "Before you start watching";
  const lateOpen = "Locks when you start watching";

  // The week's lineup.
  const L = g.lineup;
  // No team yet (before its draft): no lineup to set or change (round 5's check: never "Set" for a seat with nobody to start).
  if (L && g.gameType === "active-roster" && L.roster.length > 0) {
    const title = `Your ${epAt(L.episode)} lineup`;
    const faces = L.starters.slice(0, L.slots);
    const lineup = { kind: "lineup" as const, faces, out: [], go: { tab: "lineup" as const } };
    // What's missing: people, or only who counts double.
    // Why it's asking again: whoever was captain went home, or sits on your bench.
    const why = L.captainless && L.captainWas ? `${castName(L.captainWas.id)}${L.captainWas.out ? " went home" : "'s on your bench"} · ` : "";
    const setVerb = L.captainless ? "Pick" : "Set";
    const toSet = L.captainless ? "Pick a captain" : `Set your ${epAt(L.episode)} lineup`;
    const need = g.lineupDue;
    if (need) {
      // A sport's open week needs you (lane 6 part 57), whatever week your mark is on: Home's words, by the reminder's rule.
      found.push({
        ...lineup,
        faces: L.episode === need.episode ? faces : [],
        empty: need.needs.filter((n) => n.kind === "empty").length,
        title: lineupDueTitle(need.needs, epAt(need.episode)),
        line: lineupDueLine(need.needs, (ms) => o.when(new Date(ms).toISOString())),
        action: "Set",
        due: true,
      });
    } else if (late && late.episode === L.episode && !L.locked) {
      found.push(
        !L.set
          ? { ...lineup, empty: Math.max(0, L.need - faces.length), title: toSet, line: lateWhy, action: setVerb, due: true }
          : { ...lineup, empty: 0, title, line: L.carried ? "Last week's lineup · locks when you start watching" : lateOpen, action: "Edit", due: false }
      );
    } else if (g.revealFirst) {
      found.push({ ...lineup, faces: [], empty: 0, title: `Reveal ${epAt(g.revealFirst)} first`, line: "Who left decides who you can start", action: "Open", due: false });
    } else if (L.locked) {
      // (Locked by its day or its week before its own game: nothing has aired yet, and there's nothing to reveal. BACKLOG 76.)
      found.push({ ...lineup, empty: 0, title, line: L.lockedBy ? `Locked when the ${L.lockedBy}'s first game began` : "Locked at airtime · scores hidden until you reveal", action: "See", due: false });
    } else if (L.eachGame) {
      // Game by game (TEMP-UI, Designs needed item 38): each player locks at their own game, the whole lineup by the week's last.
      const by = L.eachGame.until ? ` · all by ${o.when(L.eachGame.until)}` : "";
      found.push(!L.set
        ? { ...lineup, empty: Math.max(0, L.need - faces.length), title: toSet, line: `Each player locks at their game${by}`, action: setVerb, due: true }
        : { ...lineup, empty: 0, title, line: `Each player locks at their game${by}`, action: "Edit", due: false });
    } else if (!L.set) {
      found.push({
        ...lineup,
        empty: Math.max(0, L.need - faces.length),
        title: toSet,
        line: (L.locksAt ?? L.airsAt) ? `${why}${why ? "locks" : "Locks"} ${o.when((L.locksAt ?? L.airsAt)!)}${L.carried && !L.captainless ? " · last week's stands in till then" : ""}` : g.catchingUp ? "Until you start watching" : "Locks at airtime",
        action: setVerb,
        due: true,
      });
    } else {
      found.push({ ...lineup, empty: 0, title, line: (L.locksAt ?? L.airsAt) ? `Change until ${o.when((L.locksAt ?? L.airsAt)!)}` : g.catchingUp ? "Change it until you start watching" : "Change until airtime", action: "Edit", due: false });
    }
  }

  // The week's pick.
  const P = g.pick;
  if (P && g.gameType === "pickem") {
    const pick = { kind: "pick" as const, out: [], go: { tab: "pool" as const } };
    if (late && late.episode === P.episode && P.open) {
      found.push(
        P.pick
          ? { ...pick, faces: [P.pick], empty: 0, title: `Your ${epAt(P.episode)} pick: ${castName(P.pick)}`, line: lateOpen, action: "Edit", due: false }
          : { ...pick, faces: [], empty: 1, title: `Pick a survivor for ${epAt(P.episode)}`, line: lateWhy, action: "Pick", due: true }
      );
    } else if (g.revealFirst) {
      found.push({ ...pick, faces: [], empty: 0, title: `Reveal ${epAt(g.revealFirst)} first`, line: "Who left decides who you can pick", action: "Open", due: false });
    } else if (!P.open) {
      if (P.pick) found.push({ ...pick, faces: [P.pick], empty: 0, title: `Your ${epAt(P.episode)} pick: ${castName(P.pick)}`, line: "Locked at airtime", action: "See", due: false });
    } else if (!P.pick) {
      // Catching up (a late joiner's week, or a game at your own pace): the episode aired long ago; your pick locks when you reveal it.
      found.push({ ...pick, faces: [], empty: 1, title: `Pick a survivor for ${epAt(P.episode)}`, line: P.airsAt ? `Locks ${o.when(P.airsAt)}` : g.catchingUp ? "Until you start watching" : "Locks at airtime", action: "Pick", due: true });
    } else {
      found.push({
        ...pick,
        faces: [P.pick],
        empty: 0,
        title: `Your ${epAt(P.episode)} pick: ${castName(P.pick)}`,
        line: P.airsAt ? `Change until ${o.when(P.airsAt)}` : g.catchingUp ? "Change it until you start watching" : "Change until airtime",
        action: "Edit",
        due: false,
      });
    }
  }

  // The top scorer's twist, for its chooser (lane 7 part 19).
  const tw = o.twist;
  if (tw?.episode != null) {
    found.push({
      kind: "twist",
      title: `Choose ${epAt(tw.episode)}'s twist`,
      line: [tw.detail, tw.deadline ? `by ${o.when(tw.deadline)}` : null].filter(Boolean).join(" · "),
      faces: [],
      out: [],
      empty: 0,
      action: "Choose",
      due: true,
      go: { href: paths.gamePage(o.seasonId, g.leagueId) },
    });
  }

  // Last, a swap window set for a later episode (a merge swap). Replacing someone after any episode isn't shown until it happens.
  const lanes = w?.how.lanes;
  if (w && lanes && w.stage !== "open") {
    const at = lanes.episodes.findIndex((n, i) => n > lanes.now && lanes.swap[i]);
    if (at >= 0) {
      found.push({
        kind: "swaps",
        title: `Add/drops open after ${epAt(lanes.episodes[at])}`,
        line: "Drop one of yours for someone free then",
        faces: w.team.filter((f) => f.out == null).map((f) => f.id).slice(0, 3),
        out: [],
        empty: 0,
        action: "How",
        due: false,
        go: { href: `${paths.showPage(o.seasonId, "waivers")}?game=${g.leagueId}` },
      });
    }
  }

  // Due first; otherwise the order above.
  return [...found.filter((m) => m.due), ...found.filter((m) => !m.due)];
}

/** The card for a game: its most pressing move, or null. */
export function yourMove(g: GameView, o: MoveContext): YourMove | null {
  return movesOf(g, o)[0] ?? null;
}
