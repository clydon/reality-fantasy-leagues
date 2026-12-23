@AGENTS.md

# Reality Fantasy Leagues

Read `README.md` first: the map of the code and the app's words (its history is `docs/archive/README-until-2026-12-23.md`). This started as a proof-of-concept spike
validating the React/Next.js direction recommended in the separate `SurvivorDraft` repo's
`docs/ARCHITECTURE.md`, but **it has since become the real product** — it now has its own
standalone backend (Next.js API routes under `src/app/api/*`, its own Postgres database) and makes
**zero calls to the live SurvivorDraft server**. `src/lib/game/state-logic.js` **forked** from
SurvivorDraft's `shared/state-logic.js` (no longer a verbatim/synced copy — see the provenance
comment at its top) and is this app's own real game-logic engine now, not just a mock-mode
stand-in. Do not re-introduce a dependency on the SurvivorDraft repo (its Express server, CORS,
`NEXT_PUBLIC_API_BASE`) without explicit direction — that dependency was deliberately removed.

Identity is Better Auth (`src/lib/auth.ts`) with the `username` and `admin` plugins — the one real
account system for everything (league access, admin, all of it). There is no other login.

If you're picking this up in a fresh session: read `docs/HANDOFF.md` first (current state, what's next,
what's waiting on the user), then `docs/BACKLOG.md` (everything open) and `docs/PLANS.md` (every
plan's status and the order of the big work). Also check for a `docs/PLAN-*.md` file describing
in-flight feature work before assuming something is undesigned — one may already exist with a
concrete plan, routes, and schema ready to execute against. `docs/archive/` is history: never act on it.


**Deploying:** production is on Oracle's free machine; a release is `bash scripts/server/release.sh` and a push to master deploys
nothing. Read [docs/DEPLOY.md](docs/DEPLOY.md) (one page) first; `scripts/server/status.sh` and `logs.sh` answer most questions.

## Testing: build for reuse

Browser checks and fixtures live in `scripts/dev-test/` (see its scripts' header comments: headless browser helper, linked-league fixture, reveal check). Look there before writing a new test setup, and reuse or extend what exists.

**A game played through a whole season (E3), its checkpoints, looks, the planner, exploring a saved moment and the review round:** read [docs/E3-PLAYTHROUGH-GUIDE.md](docs/E3-PLAYTHROUGH-GUIDE.md) instead of the scripts. **Confirm every fix with `look --mark=<checkpoint>` (minutes), never by replaying a season** (the user, 2026-12-11: a huge time waste); the six-way replay runs once, as the final gate (`run --again --gate`).

**Sports leagues (a league's slate, its calendar, locks and own pace, the draft, scoring, the tape):** read [docs/SPORTS-NOTES.md](docs/SPORTS-NOTES.md) before changing them: what the code does underneath and what has bitten sessions (a slate's games are linked only 8 days ahead, so nothing may read a season's sport or people from its linked games alone).

When you write a test, script or fixture for a check, design it to be reusable: parameterize it (width, league type, episode), key any DB rows on a `zt-` prefix with an `up`/`down` pair so it cleans up after itself, and put it in `scripts/dev-test/` with a header comment saying what it needs and how to run it. If a one-off really is one-off, say so rather than leaving it half-reusable. Never touch real accounts or leagues from a test.

**The exception** (the user, 2026-12-18): a proof that has to read production's own games, such as PLAN-settle-once step 3's (`scripts/dev-test/cards-proof.js`, `cards-clock.js`), runs only on a throwaway local copy of a production backup (`restore_cards_<name>`: the scripts refuse any other database), with pushes, the AI keys and outside services blanked. It may write to that copy, which is dropped after, and never prints, logs or commits anyone's data: a difference is named by game id, seat, mark and path only.

## UI decisions: the impeccable skill

Every UI decision (a screen, a layout, a component, the words on a screen, a mock) goes through the `impeccable` skill before it's built or recommended: shape for something new, critique to review, and polish, harden or clarify to finish. Design phone first, at 390px (the user, 2026-11-06).

**Playthrough design round** (the user, 2026-12-11): a game played through by the E3 driver until it works, reviewed, designed
(Intent → PFD → Impeccable) and shown as a story at 390, then a pause: [docs/E3-PLAYTHROUGH-GUIDE.md](docs/E3-PLAYTHROUGH-GUIDE.md),
"A playthrough design round". When the user asks for a "design session", "walkthrough" or "design round" without naming which, ask
whether they mean a playthrough design round or something else.

**Human walkthrough design session:** only when the user names it, follow [docs/HUMAN-WALKTHROUGH-DESIGN.md](docs/HUMAN-WALKTHROUGH-DESIGN.md)
(walk it as a person first, mistakes and Back included; design the surprises; walk it again).
