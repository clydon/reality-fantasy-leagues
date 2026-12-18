# Deploying on Vercel (archived 2026-12-17)

**History, not instructions.** Production moved to Oracle's free tier on 2026-12-17 when Vercel paused the team for its free CPU
limit; deploys are docs/DEPLOY.md now.

How it worked from October to December 2026:

- **A push to master deployed production.** Vercel's build ran `npm run build`: `node db/migrate.js` (production's migrations),
  `node db/fetch-embedding-model.js`, then `next build`. Preview builds were off (the Ignored Build Step, "Only build production"),
  because a preview shared production's database and would have run its migrations.
- **Before a push with migrations:** two Neon branches of production made in the browser, `pre-<step>-<date>` (the snapshot to go
  back to, kept 7 days) and `rehearse-<step>-<date>` (kept a day); `scripts/rehearse-migrations.js` run against the rehearsal branch
  from a clipboard window in `.session-loop/` that took only the branch's own endpoint; then the push.
- **After it:** the deployment found with `gh api repos/<owner>/<repo>/deployments?sha=<sha>` and its statuses (about 3 to 8
  minutes); `npx vercel logs` for errors; a look at the live site. One push at a time: Vercel skipped a push that landed while the
  last build was still running.
- **The settings** lived in Vercel's project; the sensitive ones couldn't be read back, which is why the move to Oracle needed them
  copied in from their sources (docs/HOSTING.md, "Production on Oracle").
