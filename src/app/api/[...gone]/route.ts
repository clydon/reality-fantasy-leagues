// Any address under /api with no route: a tab open since before a release, asking for one that has gone since (the older design's all went in
// December 2026: docs/RELEASE-OLD-DESIGN-OUT.md). Screens show what `error` says, so it says what puts it right. No database, no session.
const gone = () => Response.json({ error: "Game Your Show has been updated since you opened this. Reload the page to carry on." }, { status: 404, headers: { "cache-control": "no-store" } });

export { gone as GET, gone as POST, gone as PUT, gone as PATCH, gone as DELETE };
