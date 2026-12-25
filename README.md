# Game Your Show

Pick a show or a sport, make a game of it, bring your friends: a phone-first web app (installable as a PWA) at
[gameyourshow.com](https://www.gameyourshow.com). People follow a season at their own pace, talk about it with their couch, and play games on
it: draft a team, call who goes home, bet points on tonight's match. Nobody is told a result before they've watched.

The repo is still called `reality-fantasy-leagues`, its first name. This page is the map; what's live and what's next is
[docs/HANDOFF.md](docs/HANDOFF.md). The page it replaced on 2026-12-23, the history of how the first version was built, section by section, is
[docs/archive/README-until-2026-12-23.md](docs/archive/README-until-2026-12-23.md): history, so never act on it.

## The words

| Word | What it is |
|---|---|
| **Show, season** | `shows`, `show_seasons`. One season's cast, episodes and accepted results are shared by every game on it. A sport's season is one too, underneath only. |
| **Couch** | The lasting group of friends (`couches`). It follows shows together, talks, and plays. |
| **Game** | One game a couch (or somebody alone) plays on a season: a row in `leagues`, whose `state` column holds the whole game. "League" is the code's word for it, never the app's. |
| **Marks** | How far each person has watched (`show_follows`), and how far a game has been shown to them. Every read is cut at the reader's own. |
| **Reveal** | Seeing an episode's results, once, across all your games on that season. |
| **Backstage** | What whoever runs a game does: results, waivers, rules, people. |
| **The desk** | The site admin's side, `/desk`: shows, casts, rulebooks, research, people. |

## Where things are

| Folder | What's in it |
|---|---|
| `src/app/(new)` | The pages. `(in)` is what needs signing in: `/home`, `/games`, `/show/…`, `/league/…` (a sport), `/settings`, `/desk`. Beside it: `/welcome`, `/signin`, `/start`, `/join`. |
| `src/new` | Every screen: `show/`, `sports/`, `hub/` (Home), `start/` (Start a game), `couch/`, `backstage/`, `desk/`, `settings/`, `welcome/`, `play/`, `stats/`; `ui/` has the shared parts; `routes.ts` every address; `data.ts` the reads. |
| `src/play`, `src/front` | `/play` (one game against computers, no account) and the front page: static files built by `scripts/play/`. |
| `src/app/api` | The API routes: thin, one function in `src/lib/server` behind each. |
| `src/lib/server` | What the routes do: database, marks and privacy, results settling, cards, chat, notifications. |
| `src/lib/game` | The games themselves, pure: `state-logic.js` (the engine: drafts, lineups, waivers, scoring), `game-spec/` (what a game is, as data), `start-gallery/` (what Start a game offers), `game-page/` (a game's page, from its spec), `sequence/` (seasons in stages), `wallet/` (points that are bet). |
| `src/lib/sports` | A sport's own words, clocks, stats and tables. |
| `db` | `migrations/`, and the jobs the server runs on a timer (`reminders.js`, `waivers.js`, `season-clock.js`, `bot-research.js`…): plain CommonJS under bare node, which is why the engine and what the jobs share are `.js` with a `.d.ts` beside. |
| `scripts/server` | Building and releasing. `scripts/dev-test` is the bench of browser checks, fixtures and measures: look there before writing one. |
| `tools` | The UI Atlas and the gameplay explorer ([docs/UI-ATLAS.md](docs/UI-ATLAS.md), [docs/GAMEPLAY-EXPLORER.md](docs/GAMEPLAY-EXPLORER.md)). |
| `tests` | The unit set: `npm test`. |

There was an older design, one page a tab around "the league you're in". It came out on 2026-12-23
([docs/RELEASE-OLD-DESIGN-OUT.md](docs/RELEASE-OLD-DESIGN-OUT.md)); its addresses still go to the page that does the job now
(`src/lib/old-addresses.ts`). "Classic" in a comment or a game's settings now means the game type `classic-draft`, "Outlast" to players.

## How it works, in six lines

1. **The engine is ours.** `state-logic.js` was forked from the `SurvivorDraft` repo and has long been this app's own. Nothing here calls that server.
2. **A season is settled once.** Research (an AI's, or somebody's pasted answer), the couch's own word and a sport's feed become facts on the
   season; the show's rulebook turns facts into points; every game on the season reads the same ones ([docs/PLAN-settle-once.md](docs/PLAN-settle-once.md)).
3. **Spoilers are held on the server.** A read is cut at the reader's mark before it's sent; a screen never hides what it was given.
4. **Reads are kept as cards.** What a person is shown of a game is made once and kept until something it was made from changes (`cards.ts`); a
   screen's reads go as one call (`/api/screen`); a phone keeps the last pages it had (`src/new/kept-reads.tsx`, `src/lib/kept-pages.ts`).
5. **One account system.** Better Auth (`src/lib/auth.ts`), a username and a password or a sign-in with Google, admin a role on it.
6. **Nothing here may need a paid AI key.** Research has a free way (copy, paste) and an automatic one ([docs/PLAN-diy.md](docs/PLAN-diy.md)).

## The stack

Next.js 16 (App Router; it differs from what you may know: read `node_modules/next/dist/docs/` first), React 19, TypeScript, Tailwind v4,
Better Auth, Postgres through `pg` with hand-written SQL, TanStack Query, Motion, Web Push. No ORM, no formatter: `tsc` and `eslint` only.

## Running it here

Postgres with the `pgvector` extension, and an `.env.local` (never committed):

```
AUTH_DATABASE_URL=postgres://<user>:<password>@localhost:5432/<a database just for this>
BETTER_AUTH_SECRET=<any long random string>
BETTER_AUTH_URL=http://localhost:3000
```

```bash
npm install
npx @better-auth/cli migrate     # Better Auth's own tables, once
npm run migrate                  # ours (a build runs it too)
node db/seed-dev-admin.js        # an admin to sign in with, on this database only
npm run dev
```

Every other setting (email, push, sports, the AI and GIF services) is optional: without it, that part says so or stays quiet. Before calling
something done: `npx tsc --noEmit`, `npx eslint src`, `npm test`, and the screen itself at 390 px wide.

**Releasing** is one command, never a push: [docs/DEPLOY.md](docs/DEPLOY.md).

## Read next

- [CLAUDE.md](CLAUDE.md) and [AGENTS.md](AGENTS.md): the standing rules.
- [docs/HANDOFF.md](docs/HANDOFF.md), [docs/BACKLOG.md](docs/BACKLOG.md), [docs/PLANS.md](docs/PLANS.md): now, what's open, the big work's order.
- [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md): who it's for, and the look (Prime Time, dark only).
- [docs/SPORTS-NOTES.md](docs/SPORTS-NOTES.md) before a sport; [docs/UI-REVIEW-MAP.md](docs/UI-REVIEW-MAP.md) after an engine change;
  [docs/HOSTING.md](docs/HOSTING.md) before anything that polls, runs on a timer or stores data.
