// Not a walk: a walk-app.js "scenario" that saves what a person's screens read about a show, as they read it (signed in, the seat lent
// when walk-app.js lends one), so a design's mock renders real data in the app's own shapes (docs/DESIGN-PROCESS.md: mocks on real
// content). One JSON a read into --var=out (outside the repo: real people's data never goes in git), with a manifest of what's there.
//
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/export-show-data.js --base=<server> [--lend=<username>
//        --db=restore_<name> | --user=<zt account> --pass=zt-pass-12345] --var=season:<id> --var=couch:<id> --var=out:<dir>
//        [--var=name:<label>]
// Reads: the show's space, its games (running, with tables), the couch's other games, episodes, how it works, waivers, the roster,
// the stats, the scoring page, and the couch's hub.
const fs = require("fs");
const path = require("path");

module.exports = (ctx) => {
  const v = ctx.vars;
  const S = v.season;
  const C = v.couch;
  const q = C ? `couch=${encodeURIComponent(C)}` : "";
  const reads = {
    space: `/api/seasons/${S}/space${q ? `?${q}` : ""}`,
    games: `/api/seasons/${S}/games?running=1${q ? `&${q}` : ""}`,
    others: `/api/seasons/${S}/games?${q}&others=1`,
    episodes: `/api/seasons/${S}/episodes${q ? `?${q}` : ""}`,
    how: `/api/seasons/${S}/how-it-works${q ? `?${q}` : ""}`,
    waivers: `/api/seasons/${S}/waivers${q ? `?${q}` : ""}`,
    roster: `/api/seasons/${S}/roster`,
    stats: `/api/seasons/${S}/stats${q ? `?${q}` : ""}`,
    scoring: `/api/seasons/${S}/scoring`,
    ...(C ? { hub: `/api/couches/${C}/hub` } : {}),
  };
  return [
    {
      id: "export",
      title: `Save what the screens read${v.name ? ` (${v.name})` : ""}`,
      why: "Real data for a design's mock, in the app's own shapes.",
      path: "/home",
      couch: C,
      steps: [
        {
          you: "Read each endpoint as this person",
          expect: "Every read answers",
          do: async (p) => {
            if (!v.out) throw new Error("--var=out:<dir>");
            fs.mkdirSync(v.out, { recursive: true });
            const manifest = {};
            for (const [name, url] of Object.entries(reads)) {
              const r = await p.request.get(`${ctx.base}${url}`);
              const body = await r.text();
              manifest[name] = { url, status: r.status(), bytes: body.length };
              if (r.ok()) fs.writeFileSync(path.join(v.out, `${name}.json`), body);
            }
            fs.writeFileSync(path.join(v.out, "manifest.json"), JSON.stringify({ season: S, couch: C, name: v.name ?? null, at: new Date().toISOString(), reads: manifest }, null, 1));
            console.log(Object.entries(manifest).map(([k, m]) => `${k} ${m.status}`).join(" · "));
          },
          check: async () => {
            const m = JSON.parse(fs.readFileSync(path.join(v.out, "manifest.json"), "utf8"));
            return Object.values(m.reads).every((x) => x.status === 200);
          },
        },
      ],
    },
  ];
};
