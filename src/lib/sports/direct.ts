// A game read from ESPN by the phone itself, only while both of ESPN's addresses refuse our server (2026-12-21: site.api began
// answering it 403 at its edge while home connections still got answers). Any other day the app asks ESPN and the phones ask the app
// (the user, 2026-11-15: live.ts, live-proxy.ts); the server says when it's refused (`refused` on its 502, X-GYS-Refused beside an
// older answer it still has), so a phone never guesses: a timeout, a 5xx or a 404 stays the app's own.
//   - the phone asks site.api.espn.com, then site.web.api, for the same page (ESPN allows it from a browser), a plain fetch;
//   - one ask at a time for a game, and none sooner than DIRECT_EVERY_MS after the last, whoever on the page wants it (the live view's
//     poller, the matchup's read); an address that refuses the phone too (403, 429) is left alone, twice as long each time;
//   - the app is asked again first every APP_AGAIN_MS;
//   - the answer is cut and read by the app's own readers (summary.ts, matchup-game.ts, sport.ts), so everything that holds a score holds
//     this one; nothing the phone reads is sent to the server.
// Pure but for `fetch` and the time, passed in by tests (tests/sports-direct.test.js); `espn`, below, is the phone's own.
import { ESPN_WEB } from "./live-event";
import { ESPN_SITE, LIVE_SITE, type Answer } from "./live";
import { matchupGameOf, type MatchupGame } from "./matchup-game";
import { trimSummary } from "./summary";

export const DIRECT_EVERY_MS = 15_000;
export const APP_AGAIN_MS = 10 * 60_000;
/** The longest an address that refuses the phone is left alone (it doubles from DIRECT_EVERY_MS). */
export const DIRECT_HOLD_MAX_MS = 5 * 60_000;

/** What a read needs of an answer: live.ts's, and its headers when it has them. */
type Got = Answer & { headers?: { get(name: string): string | null } };
const plain = (url: string): Promise<Got> => fetch(url, typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(10_000) } : {});
const answer = (status: number, body: unknown): Got => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const summaryPath = (league: string, event: string) => `/apis/site/v2/sports/${league.split("/").map(encodeURIComponent).join("/")}/summary?event=${encodeURIComponent(event)}`;

export class EspnDirect {
  private readonly fetcher: (url: string) => Promise<Got>;
  private readonly now: () => number;
  /** When the server last said ESPN refuses it; null while the app answers. */
  private refusedAt: number | null = null;
  private readonly hold = new Map<string, { until: number; ms: number }>();
  private readonly kept = new Map<string, { at: number; answer: Got }>();
  private readonly asking = new Map<string, Promise<Got>>();

  constructor(o: { fetch?: (url: string) => Promise<Got>; now?: () => number } = {}) {
    this.fetcher = o.fetch ?? plain;
    this.now = o.now ?? Date.now;
  }

  /** The live view's asks (LiveGame's `fetch`): the app's live route, else, refused, the same page from ESPN. */
  live = (url: string): Promise<Answer> => this.read(url, url.startsWith(LIVE_SITE) ? url.slice(LIVE_SITE.length) : null, (s) => s);

  /** One game for its matchup screen, as the app's /api/sports/matchup/game answers it; throws what the app said (its status). */
  async matchup(url: string, league: string, event: string): Promise<{ game: MatchupGame }> {
    const res = await this.read(url, summaryPath(league, event), (s) => ({ game: matchupGameOf(s, event) }));
    const body = (await res.json().catch(() => ({}))) as { game?: MatchupGame | null; error?: string };
    if (!res.ok) throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status });
    if (!body.game) throw Object.assign(new Error("That game has no two teams yet"), { status: 404 });
    return { game: body.game };
  }

  /** `url` from the app; refused, `path` from ESPN, as `make` answers it. */
  private async read(url: string, path: string | null, make: (summary: Record<string, unknown>) => unknown): Promise<Got> {
    let app: Got | null = null;
    if (!path || this.refusedAt === null || this.now() - this.refusedAt >= APP_AGAIN_MS) {
      app = await this.fetcher(url);
      const older = app.ok && app.headers?.get("x-gys-refused") === "1";
      const body = app.ok ? null : await app.json().catch(() => null);
      if (!app.ok) app = answer(app.status, body);
      if (!path || !(older || (body as { refused?: unknown } | null)?.refused === true)) {
        this.refusedAt = null;
        return app;
      }
      this.refusedAt = this.now();
    }
    const direct = await this.ask(path);
    if (direct.ok) return answer(200, make((await direct.json()) as Record<string, unknown>));
    // Refused here too: the app's older answer, when it had one.
    return app?.ok ? app : direct;
  }

  /** ESPN's summary, cut as the app cuts it: once at a time, the last answer again within DIRECT_EVERY_MS. */
  private ask(path: string): Promise<Got> {
    const had = this.kept.get(path);
    if (had && this.now() - had.at < DIRECT_EVERY_MS) return Promise.resolve(had.answer);
    let p = this.asking.get(path);
    if (!p) this.asking.set(path, (p = this.askEspn(path).finally(() => this.asking.delete(path))));
    return p;
  }

  private async askEspn(path: string): Promise<Got> {
    const at = this.now();
    let failed: Got | null = null;
    for (const host of [ESPN_SITE, ESPN_WEB]) {
      const held = this.hold.get(host);
      if (held && at < held.until) continue;
      let r: Got;
      try {
        r = await this.fetcher(host + path);
      } catch {
        // No answer a browser may read (ESPN's refusals can come without its permission to read them): as a refusal.
        r = answer(403, null);
      }
      if (r.status === 403 || r.status === 429) {
        const ms = Math.min((held?.ms ?? DIRECT_EVERY_MS / 2) * 2, DIRECT_HOLD_MAX_MS);
        this.hold.set(host, { until: at + ms, ms });
        failed = answer(502, { error: "ESPN isn't answering" });
        continue;
      }
      this.hold.delete(host);
      const got = r.ok ? answer(200, trimSummary((await r.json()) as Record<string, unknown>)) : answer(r.status === 404 ? 404 : 502, { error: `ESPN answered ${r.status}` });
      this.kept.set(path, { at, answer: got });
      return got;
    }
    return failed ?? answer(502, { error: "ESPN isn't answering" });
  }
}

/** The phone's own, shared by everything on the page that reads a game. */
export const espn = new EspnDirect();
