import type { NextConfig } from "next";
import { OLD_OVERVIEW, OLD_PAGES, OURS_AGAIN } from "./src/lib/old-addresses";

// Live previews (docs/PLAN-preview-release.md, step 6): their routes load the gameplay bench's runtime from disk at run time
// (src/lib/server/preview-live.ts and preview-definition.ts, createRequire), outside what the bundler sees, and the engine it plays
// (src/lib/game, some of it TypeScript compiled as it loads, by jiti). Shipped with those routes only.
// scripts/dev-test/preview-trace-check.js checks a build's trace holds everything a preview loads.
// The wall's route (src/lib/server/play-wall.ts) starts the same runtime in a process of its own.
const PREVIEW_ROUTES = ["/api/previews", "/api/preview-live", "/api/preview-live/make", "/api/preview-live/[id]", "/api/preview-live/sweep", "/api/desk/wall", "/api/seasons/[seasonId]/what-ifs"];
const PREVIEW_FILES = [
  "./tools/gameplay-bench/**/*.{cjs,js,json}",
  "./tools/ui-atlas/**/*.{cjs,js,json}",
  "./src/lib/**/*",
  // What the server's own code borrows of the screens' (routes, clocks, an episode's words). The engine borrows nothing: tests/engine-files.test.js.
  "./src/new/**/*.ts",
  "./tests/fixtures/gameplay-explorer/**/*",
  "./db/rulebooks.js",
  "./db/show-formats.js",
  "./scripts/dev-test/fixture-art.js",
  "./node_modules/jiti/**/*",
  "./node_modules/dotenv/**/*",
  // The live tier hashes its made-up people's password with `await import("better-auth/crypto")` (ESM, so the bundler doesn't follow
  // it): that entry and what it loads (scripts/dev-test/preview-trace-check.js follows ESM imports too). Step 16 found it missing.
  "./node_modules/better-auth/package.json",
  "./node_modules/better-auth/dist/**/*",
  "./node_modules/@better-auth/utils/**/*",
  "./node_modules/@noble/ciphers/**/*",
  "./node_modules/@noble/hashes/**/*",
  "./node_modules/jose/**/*",
];

// What makes a card (docs/PLAN-settle-once.md step 3f; src/lib/server/cards.ts): a hash of the code cards are made with, taken here so
// the build itself decides it (a release builds from the commit in scripts/server/build.sh's container). A deploy that only touches
// screens keeps every card. From the script's own folder, wherever the build runs; a file it needs missing fails the build. Under
// `next dev` it's taken once, when the server starts: after an edit to what makes a card, restart it before trusting a kept card.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a plain CommonJS script, also run alone (node scripts/cards-engine.js)
const { engineHash } = require("./scripts/cards-engine.js");

/** Better Auth's session cookie, whichever name it has on http and https. */
const SESSIONS = ["better-auth.session_token", "__Secure-better-auth.session_token"];
/** An old notification's link names its game (`/?league=<id>`). */
const LEAGUE = { type: "query" as const, key: "league" };

const nextConfig: NextConfig = {
  env: { CARDS_ENGINE: engineHash() },
  // A server build (NEXT_OUTPUT=standalone, scripts/server/build.sh) is one folder with its own server.js and only the node_modules
  // its routes use, copied to the Oracle machine as it is (docs/HOSTING.md, "Oracle"). Vercel's builds leave it unset.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  // A second dev server from this folder (another port, another local database: a real-data story's shoot, beside the dev server
  // already on :3000) needs its own build folder, since next dev locks its folder: NEXT_DIST_DIR=.next-real. Unset, it's .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The types are checked on their own before a release is built (scripts/server/types.sh: TypeScript 7, fifteen seconds for the whole app). Told so, the
  // build doesn't check them a second time with the older compiler, which took it two and a half minutes of its four (January 1, 2027).
  ...(process.env.TYPES_CHECKED === "1" ? { typescript: { ignoreBuildErrors: true } } : {}),
  // Metadata goes in <head>, never streamed into <body>. The root layout reads cookies (the landing
  // page decides signed in or out on the server), which made every page dynamic and its metadata
  // streamed into a hidden <div>; hydration then sometimes raced it and failed. Our metadata is
  // static, so streaming bought nothing. (Crawlers always got it in <head> anyway.)
  htmlLimitedBots: /.*/,
  // What a preview's routes load from disk ships with them.
  outputFileTracingIncludes: Object.fromEntries(PREVIEW_ROUTES.map((route) => [route.replace(/[[\]]/g, "\\$&"), PREVIEW_FILES])),
  // Signed in, "/" is Home (a session cookie, whichever name it has on http and https). Here rather than in a page, so it's answered before
  // anything renders; Home checks the session itself, and one that has run out signs in again. An old link about one game ("/?league=")
  // is the rewrite's, below.
  async redirects() {
    return [
      // The older design's page for asking for a new password: sign-in's own sheet asks now.
      { source: "/forgot-password", destination: "/signin?forgot=1", permanent: false },
      ...SESSIONS.map((session) => ({ source: "/", has: [{ type: "cookie" as const, key: session }], missing: [LEAGUE], destination: "/home", permanent: false })),
      // The older design's list of your games was only ever what Home is: the one old address that's the same for everybody.
      { source: "/dashboard", destination: "/home", permanent: true },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        // Nobody's signed in: the front page (src/lib/server/front.ts), at gameyourshow.com itself.
        { source: "/", missing: [...SESSIONS.map((key) => ({ type: "cookie" as const, key })), LEAGUE], destination: "/welcome" },
        // The older design's addresses, each to the page that does its job now, by who's asking (src/lib/old-addresses.ts).
        { source: "/", has: [LEAGUE], destination: `/was/${OLD_OVERVIEW}` },
        ...OLD_PAGES.flatMap((page) => [
          { source: `/${page}`, ...(OURS_AGAIN.includes(page) ? { has: [LEAGUE] } : {}), destination: `/was/${page}` },
          { source: `/${page}/:rest+`, destination: `/was/${page}/:rest+` },
        ]),
      ],
      // A friend's four letters (src/lib/letters.ts), or a slip at them: only where no page has that name (/home, /desk).
      fallback: [{ source: "/:letters([A-Za-z0-9]{4})", destination: "/letters/:letters" }],
    };
  },
  // The service worker must never be served from a cache: browsers only pick up a new sw.js when
  // they can fetch it fresh, so a cached copy would pin every installed phone to an old worker.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      // Everyone's faces (release 1.3: src/lib/faces.ts faceSrc): a versioned folder, so a phone keeps each drawing for good and a
      // face never waits on it twice. A new set is a new folder.
      {
        source: "/art/faces/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
