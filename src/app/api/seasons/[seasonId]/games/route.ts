import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, isUuid, requireAuthSession } from "@/lib/server/auth-helpers";
import { cardsMode, differences, fallBack, shadowNow } from "@/lib/server/cards";
import { requireSeason } from "@/lib/server/couches";
import { readOnlyFor } from "@/lib/server/read-only";
import { couchOthers, seasonGames, seasonGamesViaCards } from "@/lib/server/season-games";
import { noted } from "@/lib/server/request-once";

// Your games on a show (docs/PLAN-new-design.md step 1): with `?couch=` that couch's games here that you play, else
// all of yours. Each one's moves for the next episode, its table, its rules and its cast, as far as you've seen
// (season-games.ts, game-view.ts). The sheet that changes them writes through the league routes. Open read-only from the
// desk (read-only.ts): that couch game alone, as the couch sees it. With `&others=1`, instead the couch's games here that you
// don't play and that are still on, each at your own mark (couchOthers: the castaway sheet's In the couch's games). With
// `&running=1` (E2), only those not over as far as you've seen (the rest are the archive's: /archive; B3: a season-long game or a
// stage stays in it once over). `&only=<league id>` (B3), that one game: a finished game's page, opened from the archive; with
// `?couch=`, a couch game you don't play is read as its watcher's (show games slice 3, BACKLOG 319: couchOthers' only, at your mark).
// `&at=<ms>&event=<id>` with `only` (lane 6 part 43): that game at your moment behind live on that game of its, on your own clock (the
// watch along's, asked again as each play reaches you): its games being played cut there, nothing past it (season-games.ts momentMark).
//
// Cards (docs/PLAN-settle-once.md step 3, the Games tab and the archive): with CARDS_GAMES=on your games are read from their cards
// (season-games.ts seasonGamesViaCards: each game's view kept in its card), your mark from kept marks (marks.ts); =shadow serves today's
// read and, one read in twenty (CARDS_SHADOW_EVERY), reads it both ways and logs `[cards] differs games` with each game, seat, mark and
// path that differ, never a value; unset or off, today's read alone; and off whatever it says while 0480's versions are off (cardsMode).
// `only` (a game's page) the same way behind CARDS_PAGE; `ahead`, `others`, a watcher's page and the desk's read-only look are read today's way. An admin looking as someone (Act as them) reads cards
// without settling a game or keeping a card or a mark (cards.ts Reading), and their look is never one the shadow samples.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const session = await requireAuthSession(req);
  const user = session.user;
  const couchId = new URL(req.url).searchParams.get("couch");
  await requireSeason(user, seasonId, couchId);
  if (couchId && new URL(req.url).searchParams.get("others") === "1") return NextResponse.json(await couchOthers(user, seasonId, couchId, { over: new URL(req.url).searchParams.get("over") === "1" }));
  const running = new URL(req.url).searchParams.get("running") === "1";
  const one = new URL(req.url).searchParams.get("only");
  const only = one && isUuid(one) ? new Set([one]) : undefined;
  const readOnly = await readOnlyFor(req, user, seasonId, couchId);
  // `&ahead=blind` with `only`: that game with its lineup the one open ahead of a week locked for you, on the team as you've seen it
  // (set without spoilers). Nothing past your mark is read.
  const ahead = !!only && new URL(req.url).searchParams.get("ahead") === "blind";
  const atAsked = Number(new URL(req.url).searchParams.get("at"));
  const event = new URL(req.url).searchParams.get("event");
  const moment = only && !ahead && Number.isFinite(atAsked) && atAsked > 0 && event && /^[\w-]{1,64}$/.test(event) ? { at: Math.floor(atAsked), event } : undefined;
  // A game's page (`only` without `ahead`, for a game of yours: a finished game's, from the archive) through the Games tab's card
  // (CARDS_PAGE, as CARDS_GAMES is read below); a couch game you don't play is read as its watcher's, today's way, either way.
  if (!readOnly && only && !ahead && !running && !moment) {
    const acting = isImpersonating(session);
    const flag = await cardsMode("CARDS_PAGE");
    const page = async (got: { seenThrough: number | null; games: unknown[] }) =>
      NextResponse.json(couchId && !got.games.length ? await couchOthers(user, seasonId, couchId, { only: one! }) : got);
    if (flag === "on") {
      const got = await seasonGamesViaCards(user, seasonId, couchId, { only }, { readOnly: acting }).catch(fallBack("[cards] a game's page fell back to today's read:"));
      if (got) return page(got);
    } else if (flag === "shadow" && !acting && shadowNow()) {
      const where = new Map<string, string>();
      const viaCards = await seasonGamesViaCards(user, seasonId, couchId, { only }, { where }).catch(fallBack("[cards] a game's page's shadow failed:"));
      const today = await seasonGames(user, seasonId, couchId, null, { only });
      if (viaCards) for (const d of differences(today, viaCards, where)) console.warn(`[cards] differs page ${d}`);
      return page(today);
    }
  }
  if (!readOnly && !one) {
    const acting = isImpersonating(session);
    const flag = await cardsMode("CARDS_GAMES");
    if (flag === "on") {
      const got = await seasonGamesViaCards(user, seasonId, couchId, { running }, { readOnly: acting }).catch(fallBack("[cards] games fell back to today's read:"));
      // `settled`: the look settled something due in a game, so what Home said of your moves may be a read behind (useShow asks it again).
      if (got) return NextResponse.json(noted("settled") ? { ...got, settled: true } : got);
    } else if (flag === "shadow" && !acting && shadowNow()) {
      // Cards first: a miss settles what's due in a game, and today's read then sees the same games, so a settle never shows as a difference.
      const where = new Map<string, string>();
      const viaCards = await seasonGamesViaCards(user, seasonId, couchId, { running }, { where }).catch(fallBack("[cards] games' shadow failed:"));
      const today = await seasonGames(user, seasonId, couchId, null, { running });
      if (viaCards) for (const d of differences(today, viaCards, where)) console.warn(`[cards] differs games ${d}`);
      return NextResponse.json(today);
    }
  }
  const read = await seasonGames(user, seasonId, couchId, readOnly, { running, only, ahead, ...(moment ? { moment } : {}) });
  const mine = noted("settled") ? { ...read, settled: true } : read;
  if (one && only && couchId && !readOnly && !mine.games.length) return NextResponse.json(await couchOthers(user, seasonId, couchId, { only: one }));
  return NextResponse.json(mine);
});
