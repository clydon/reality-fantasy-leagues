<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UI/UX review direction

Before continuing the full-app review or mock, read [the fresh-start design brief](docs/APP-REVIEW-DESIGN-BRIEF.md). It captures the intended experience, skill responsibilities, state coverage and reuse requirements. Present one redesigned page with its relevant situation variants, then pause for the user's review before extending that design across the app. Existing mockups are reference material, not assumed approval.

**How a design is made (the user, 2026-11-14): read [docs/DESIGN-PROCESS.md](docs/DESIGN-PROCESS.md) before any design work.**
- **The three skills run in order, once each per page:** Intent (structure) → Perception-First Design (what's noticed first, load) → Impeccable (craft and code), then one check and one batch of fixes.
- **Disagreements:** each skill wins only inside the question it owns. One the rules don't settle goes to the user as a named choice, never another pass.
- **The screenshot story:** every design reaches the user as one, from real renders at 390 px with captions, before and after, published as an Artifact. Then pause.
- **The round's frame** (the five lenses, three flavors, inspiration, and the lay-of-the-land and busy tests) is in [docs/DESIGN-ROUND-PACKET.md](docs/DESIGN-ROUND-PACKET.md).

An episode reveal applies across **all of the person's games for that episode**, with a full-screen visual recap and game/player results. Do not reintroduce per-game reveal selection from the superseded V3 mock. Tonight's order is identity/progress/people and watch controls, last-episode recap/reactions/discussion, then game updates; a small prominent top strip opens due game decisions or confirms readiness.

The 2026-11-12 component direction emphasizes **expressive data representation**, not decorative slogans or theatrical matchup graphics. The user likes the bold round's season overview A; the requested redesign also includes the actual Update episode popup. Compare shared viewing timelines (self, friends, latest release and next airing), and show one's own and permitted opponents' lineups with contributions, graphs and collapsible detail. Include the connected expanded, scoring and episode-position views. See [the data round](docs/show-soul-review/tonight-data-round3-2026-11-12.md). Earlier alternatives remain references, not blanket approval.

Use the reusable [UI Atlas](docs/UI-ATLAS.md) for source inventory, state/data fixtures, current/mock comparisons and focused design context before repeating a broad codebase scan. Start with `npm run ui:atlas` or `node scripts/ui-atlas.js inspect --case <id> --lens intent|impeccable|pfd`. Source discovery is not proof of rendered or verified state coverage; record missing adapters explicitly.

For generated-game UI work, use the [gameplay coverage matrix](docs/GAMEPLAY-COVERAGE.md) at `/__atlas/gameplay` and `node scripts/gameplay-matrix.js inspect <feature-id>` before rescanning the engine. Track creation/preview, mini, quick, full, detail and reveal coverage against quantity/content/privacy/lifecycle profiles. Compiler witnesses are not rendered fixtures or UX passes. Validate limits in actual show/sport context; record current fixture and artifact evidence for scoped gates. Proposed constraints do not enforce game restrictions. Start with one reviewable slice, then pause before extending its design.

The [Gameplay bench](docs/GAMEPLAY-BENCH.md) at `/__atlas/bench` is the executable lineup pilot. Reuse its seeded generator, real-engine projections/commands, production renderer and replay exports. `node scripts/gameplay-bench.js generate --seed=42 --out=.ui-atlas/fixture-v1.json` generates a fixture. Unknown reads/writes stay explicit gaps; ordinary Atlas frames remain read-only. Engine-only checks or exported notes are not UI coverage passes. Extend reusable adapters instead of duplicating engine rules or product markup.

The bench context selector also covers all nine app sport families (NFL/NBA/MLB first), with source-derived game defaults and stat fixtures. Unsupported decisions/surfaces stay explicit gaps; existing TV-event-based athlete/detail/history projections and reveal wording are review targets, not certified sports UI. See the bench guide before extending adapters.

The bench's Game type selector discovers show-wizard bases and sport defaults. Its spec-derived input contracts live in `tools/gameplay-bench/game-controls.cjs`: use roster/best count, whole-roster size, picks, questions or grids as appropriate; never force starter/bench semantics onto every game. Five show fixtures are connected (lineup, best ball, Outlast, fresh picks, survival pool). Other families are selectable adapter gaps that clear stale previews. Sports league/recipe counts are not counts of distinct game types. Multi-pick history/commands are supported, but the current production quick editor's single-choice limitation remains a coverage gap.

Before expanding the bench further, read the [scenario explorer implementation plan](docs/PLAN-GAMEPLAY-SCENARIO-EXPLORER.md). Follow its dependency-ordered chunks: a shared versioned scenario, capability/adapter composition and three-case proof precede further recipe expansion. Foundation, runnable breadth, product interaction, design review and user approval are distinct milestones; missing adapter labels are unfinished runnable coverage, not completion.

Explorer chunks 0–2 and Chunk 3's headless core have an [implementation guide](docs/GAMEPLAY-EXPLORER.md): v2 schema, lossless v1 archive, arbitrary-spec analysis, scoped planning, shared seeded worlds/stores, production projections/actions, atomic traces, explicit clocks and pinned checkpoint/replay. `node scripts/gameplay-bench.js execute --file=<scenario or execution.json> --out=<new result.json>` runs without recorded data, a browser or DB. CLI, HTTP and the stateless `window.__GAMEPLAY_EXPLORER__` browser transport call the same runtime. The visible bench now opens v2 definitions in the same runtime and, by default, materializes them as local zt-gb- rows so its frames read and write the REAL routes (`tools/gameplay-bench/live-db.cjs`; the user's decision, plan §3.4: never grow hand-shaped responses for new surfaces); snapshot reconciliation and caching remain before calling Chunk 3 complete. Three-definition checks are headless, not Chunk 4 browser/UI passes. Unknown modifiers remain gaps. Sports statistics run in the explorer for a first slice since 2026-11-14 (a generated sports world; a drafted team scored by a sport's stats, on the real routes and page: docs/GAMEPLAY-EXPLORER.md, "Capability: sports statistics"); a sport's results show straight away unless someone hides sports scores, so never cut a live sports game at a mark; a lock by the day or the week and head to head run too (the second slice: a real-route harness sets `session.calendar(shiftMs)`, since a day and a week are the real calendar's); categories and roto run too (the third slice: `tools/gameplay-bench/campaign/sports-oracle.cjs` restates their rule apart from the engine, for checks to use); points by place, by position and by a match's format run too (the fourth to sixth slices: a field's standings and a card's matches written in `sports_events.shape`; the oracle restates a line's points whole); a week of several games (a slate) and a lock at each game's start run too (the seventh slice); a week in progress and a postponed game remain gaps. Keep tests focused between changes and broaden at meaningful milestones, per user preference.

The explorer is for both manual use and unattended automation, including future long-running broad search campaigns. Design headless runtime/result/cleanup contracts from Chunk 3; Chunk 4A's resumable campaign runner exists for the engine/state tier (`node scripts/gameplay-bench.js campaign`, docs/GAMEPLAY-EXPLORER.md#campaigns); final scaling waits for Chunk 12. Require stable case IDs/seeds, durable checkpoints, worker isolation, bounded resources, failure minimization and separate attempt/case/coverage accounting. Large engine runs do not establish UI/design approval, and this preference does not itself request starting a long-running campaign now.

The bench now includes actual episode reveals with direct lineup/standings entry, the current creation wizard with its selected generated lineup recipe (inspection only), and independent viewing marks for each player. A viewer switch must retain that person's mark; a reveal advances only that person across the episode's games. Own-pace catch-up writes use the engine's viewer copy; live-only is explicit. Keep the current wizard baseline while designing its eventual overhaul; do not treat it as a new wizard or claim its edits already drive the running preview.

## When the engine changes, review its screens

When an engine capability is added or changed (a new kind of game, a dial value, a move, a pace or privacy rule, a span, results kept
outside a game's state), read [docs/UI-REVIEW-MAP.md](docs/UI-REVIEW-MAP.md): it lists every screen that kind of change reaches
(the game page, Tonight's rows, the Games tab, the strip, the drill sheets, the reveal, Start a game, notifications) and the checks
that fail until a screen has a design. Review each at 390 on a real game, update its registry (Tonight's: `src/lib/game/night-rows.ts`),
and put what's left unreviewed in BACKLOG.md.

## Visual asset tooling

Codex and Claude Code can use the `nano-banana` MCP server for generating and editing icons, user interface mockups, and visual assets. Consider it when an image-generation or image-editing tool would help the task. Use Impeccable for visual design, Intent for UX design and strategy, and Perception-First Design for perceptual hierarchy; asset generation supports those decisions.

- Codex connection: the user's `~/.codex/config.toml`, under `[mcp_servers.nano-banana]`.
- Claude Code connection: this project's `.mcp.json`, under `mcpServers.nano-banana`. `CLAUDE.md` imports this file, so this guidance applies to both agents.
- Server launch: `npx -y @seungmanchoi/nano-banana-mcp@1.2.1`, with `GEMINI_MODEL=gemini-3.1-flash-image`. The unscoped `nano-banana-mcp@1.0.3` hardcodes a retired preview model and fails generation with HTTP 404; do not switch back to it. Authentication uses `GEMINI_API_KEY`; the shared Claude configuration references that environment variable. This machine supplies it through the ignored `.claude/settings.local.json` environment settings. Keep actual credentials in private local configuration or environment variables.
- Configuration does not prove a live connection. Discover the tools exposed in the current session before claiming access or successful generation. If unavailable, report that accurately; do not claim the server produced an asset it did not generate.
- Cache every generated project image for reuse. Candidate implementation assets live under `public/art/generated/` with versioned filenames and a provenance manifest; see `docs/VISUAL-ASSETS.md`. Reuse saved bytes when implementing an approved study instead of regenerating. Keep previous versions when a deliberate visual change is requested. Never put credentials or private user data in asset metadata.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
